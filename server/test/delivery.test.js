const test = require('node:test');
const assert = require('node:assert/strict');
const Order = require('../models/Order');
const D = require('../utils/delivery');

const ID = '64b7f0c2a1b2c3d4e5f60718';
const RIDER = '64b7f0c2a1b2c3d4e5f60719';

test('steps follow one fixed order', () => {
  assert.deepEqual(D.STEPS.pickup.from, ['assigned']);
  assert.deepEqual(D.STEPS.out.from, ['picked_up']);
  assert.deepEqual(D.STEPS.deliver.from, ['out_for_delivery']);
  assert.deepEqual(D.STEPS.fail.from, ['picked_up', 'out_for_delivery']);
  assert.equal(D.STEPS.deliver.to, 'delivered');
});

test('every step lands on a status the Order model accepts', () => {
  const allowed = Order.schema.path('delivery.status').enumValues;
  for (const s of Object.values(D.STEPS)) assert.ok(allowed.includes(s.to), s.to);
});

test('stepFilter only matches the rider\'s own order in the right status', () => {
  const f = D.stepFilter('out', ID, RIDER);
  assert.equal(f._id, ID);
  assert.equal(f['delivery.rider'], RIDER);
  assert.deepEqual(f['delivery.status'], { $in: ['picked_up'] });
});

test('pickup needs the rider to have accepted first', () => {
  assert.deepEqual(D.stepFilter('pickup', ID, RIDER)['delivery.acknowledgedAt'], { $ne: null });
  assert.equal(D.stepFilter('out', ID, RIDER)['delivery.acknowledgedAt'], undefined);
});

test('deliver only works on a shipped order', () => {
  assert.deepEqual(D.stepFilter('deliver', ID, RIDER).orderStatus, { $in: ['shipped'] });
  assert.deepEqual(D.stepFilter('pickup', ID, RIDER).orderStatus, { $in: ['processing', 'shipped'] });
});

test('stepUpdate keeps orderStatus in sync', () => {
  const now = new Date();
  const pick = D.stepUpdate('pickup', now);
  assert.equal(pick.$set.orderStatus, 'shipped');
  assert.equal(pick.$set['delivery.status'], 'picked_up');
  assert.equal(pick.$set.shippedAt, now);

  assert.equal(D.stepUpdate('out', now).$set.orderStatus, undefined);

  const done = D.stepUpdate('deliver', now);
  assert.equal(done.$set.orderStatus, 'delivered');
  assert.equal(done.$set.deliveredAt, now);
  assert.equal(done.$set['delivery.deliveredAt'], now);
});

test('a failed delivery keeps the order shipped, counts the attempt and stores the reason', () => {
  const upd = D.stepUpdate('fail', new Date(), 'Customer not home');
  assert.equal(upd.$set['delivery.status'], 'failed');
  assert.equal(upd.$set.orderStatus, undefined);
  assert.equal(upd.$set['delivery.failReason'], 'Customer not home');
  assert.deepEqual(upd.$inc, { 'delivery.attempts': 1 });
});

test('cleanReason accepts 3 to 200 characters of text only', () => {
  assert.equal(D.cleanReason('  Customer not home '), 'Customer not home');
  assert.equal(D.cleanReason('no'), '');
  assert.equal(D.cleanReason('x'.repeat(201)), '');
  assert.equal(D.cleanReason({ $ne: '' }), '');
  assert.equal(D.cleanReason(undefined), '');
});

test('city match ignores case but needs the whole name', () => {
  const re = D.cityRegex(' Karachi ');
  assert.ok(re.test('karachi'));
  assert.ok(re.test('KARACHI'));
  assert.ok(!re.test('Karachi Saddar'));
  assert.ok(!re.test('New Karachi'));
});

test('city is escaped, so user text cannot become a regex', () => {
  assert.ok(!D.cityRegex('.*').test('Lahore'));
  assert.ok(D.cityRegex('a.b').test('a.b'));
  assert.ok(!D.cityRegex('a.b').test('axb'));
});

test('pool only holds processing, unassigned, paid-or-COD orders of the rider\'s city', () => {
  const f = D.poolFilter('Lahore');
  assert.equal(f.orderStatus, 'processing');
  assert.ok(f['shippingAddress.city'].test('lahore'));
  assert.equal(f.$and.length, 2);
});

test('the Mongoose model understands every filter (casting, no database needed)', () => {
  const queries = [
    D.poolFilter('Karachi'),
    D.stepFilter('pickup', ID, RIDER),
    D.stepFilter('deliver', ID, RIDER),
    { 'delivery.rider': RIDER, 'delivery.status': { $in: ['assigned'] }, 'delivery.acknowledgedAt': null },
  ];
  for (const q of queries) {
    const cast = Order.where(q).cast(Order);
    assert.ok(cast, 'cast failed');
  }
  const cast = Order.where(D.stepFilter('pickup', ID, RIDER)).cast(Order);
  assert.equal(String(cast['delivery.rider']), RIDER);
});

test('new orders start unassigned and old orders without delivery read as unassigned', () => {
  const fresh = new Order({});
  assert.equal(fresh.delivery.status, 'unassigned');
  assert.equal(fresh.delivery.rider, null);
  assert.equal(fresh.delivery.attempts, 0);
  assert.equal(D.fullView({ shippingAddress: {}, orderItems: [] }).delivery.status, 'unassigned');
});

test('assign and unassign updates', () => {
  const now = new Date();
  const admin = D.assignUpdate(RIDER, now, { acknowledged: false }).$set;
  assert.equal(admin['delivery.status'], 'assigned');
  assert.equal(admin['delivery.acknowledgedAt'], null);
  assert.equal(admin['delivery.promisedMinutes'], 45);
  const claim = D.assignUpdate(RIDER, now, { acknowledged: true }).$set;
  assert.equal(claim['delivery.acknowledgedAt'], now);
  const off = D.unassignUpdate().$set;
  assert.equal(off['delivery.rider'], null);
  assert.equal(off['delivery.status'], 'unassigned');
});

test('promise minutes can be set from the environment', () => {
  process.env.DELIVERY_PROMISE_MINUTES = '60';
  assert.equal(D.promiseMinutes(), 60);
  delete process.env.DELIVERY_PROMISE_MINUTES;
  assert.equal(D.promiseMinutes(), 45);
});

test('minutesBetween rounds and never goes negative', () => {
  assert.equal(D.minutesBetween('2026-12-12T10:00:00Z', '2026-12-12T10:29:40Z'), 30);
  assert.equal(D.minutesBetween('2026-12-12T10:30:00Z', '2026-12-12T10:00:00Z'), 0);
  assert.equal(D.minutesBetween(null, new Date()), null);
});

const order = {
  _id: ID, totalPrice: 2500, PaymentMethod: 'COD', PaymentStatus: 'Pending', createdAt: new Date(),
  orderNote: 'Ring the bell',
  shippingAddress: { fullName: 'Sara', phone: '0300-1112223', street: 'House 5, Street 2', city: 'Karachi', zip: '75000' },
  orderItems: [{ name: 'Shirt', color: 'Red', size: 'M', quantity: 2, price: 1000 }, { name: 'Cap', quantity: 1, price: 500 }],
};

test('available list hides the customer\'s phone, name and street', () => {
  const v = D.poolView(order);
  const text = JSON.stringify(v);
  assert.ok(!text.includes('0300-1112223'));
  assert.ok(!text.includes('Sara'));
  assert.ok(!text.includes('House 5'));
  assert.equal(v.city, 'Karachi');
  assert.equal(v.itemCount, 3);
});

test('after accepting, the rider sees the address, phone and items', () => {
  const v = D.fullView({ ...order, delivery: { status: 'assigned', rider: RIDER, acknowledgedAt: new Date() } });
  assert.equal(v.shippingAddress.phone, '0300-1112223');
  assert.equal(v.shippingAddress.street, 'House 5, Street 2');
  assert.equal(v.items.length, 2);
  assert.equal(v.delivery.needsAccept, false);
  assert.equal(v.delivery.rider, undefined);
});

test('an order the admin assigned still needs the rider to accept', () => {
  const v = D.fullView({ ...order, delivery: { status: 'assigned', acknowledgedAt: null } });
  assert.equal(v.delivery.needsAccept, true);
});

test('cash to collect: COD unpaid shows the total, card or paid shows 0', () => {
  assert.equal(D.codToCollect(order), 2500);
  assert.equal(D.codToCollect({ ...order, PaymentStatus: 'Completed' }), 0);
  assert.equal(D.codToCollect({ ...order, PaymentMethod: 'Credit Card' }), 0);
});

// ── Customer ko kya dikhta hai ──
const riderDoc = { _id: RIDER, name: 'Ali Raza', phone: '0300-9998887' };
const cd = (delivery, over = {}) => D.customerDelivery({ orderStatus: 'shipped', delivery, ...over });

test('customer sees nothing until the rider has accepted', () => {
  assert.deepEqual(cd({ status: 'unassigned' }), { status: 'unassigned' });
  assert.deepEqual(cd({ status: 'assigned', acknowledgedAt: null, rider: riderDoc }), { status: 'unassigned' });
  assert.deepEqual(D.customerDelivery({ orderStatus: 'processing' }), { status: 'unassigned' });
});

test('after accept the customer sees the rider name but not the phone', () => {
  const v = cd({ status: 'assigned', acknowledgedAt: new Date(), rider: riderDoc }, { orderStatus: 'processing' });
  assert.deepEqual(v, { status: 'assigned', riderName: 'Ali Raza' });
});

test('the rider phone is shown only while the order is picked up or out for delivery', () => {
  const out = cd({ status: 'out_for_delivery', rider: riderDoc });
  assert.equal(out.riderPhone, '0300-9998887');
  assert.equal(cd({ status: 'picked_up', rider: riderDoc }).riderPhone, '0300-9998887');
  const done = cd({ status: 'delivered', rider: riderDoc }, { orderStatus: 'delivered' });
  assert.equal(done.riderName, 'Ali Raza');
  assert.equal(done.riderPhone, undefined);
});

test('a failed delivery shows no reason and no rider to the customer', () => {
  const v = cd({ status: 'failed', failReason: 'Customer not home', attempts: 1, rider: riderDoc });
  assert.deepEqual(v, { status: 'failed' });
});

test('a cancelled order shows no delivery', () => {
  assert.deepEqual(cd({ status: 'out_for_delivery', rider: riderDoc }, { orderStatus: 'cancelled' }), { status: 'unassigned' });
});

test('an unpopulated rider (only an id) is never exposed', () => {
  const v = cd({ status: 'out_for_delivery', rider: RIDER });
  assert.equal(v.riderName, null);
  assert.equal(v.riderPhone, null);
  assert.ok(!JSON.stringify(v).includes(RIDER));
});

test('forCustomer replaces delivery and drops internal fields', () => {
  const plain = D.forCustomer({
    _id: ID, orderStatus: 'shipped', totalPrice: 100,
    delivery: { status: 'failed', failReason: 'secret', attempts: 2, promisedMinutes: 45, rider: riderDoc },
  });
  assert.equal(plain.totalPrice, 100);
  assert.deepEqual(plain.delivery, { status: 'failed' });
  const text = JSON.stringify(plain);
  assert.ok(!text.includes('secret') && !text.includes('0300-9998887') && !text.includes(RIDER));
});
