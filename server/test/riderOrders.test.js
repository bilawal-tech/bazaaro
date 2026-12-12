const test = require('node:test');
const assert = require('node:assert/strict');
const Order = require('../models/Order');
const User = require('../models/User');
const events = require('../utils/events');
const C = require('../controller/riderOrders');

const ID = '64b7f0c2a1b2c3d4e5f60718';
const RIDER = '64b7f0c2a1b2c3d4e5f60719';
const OTHER = '64b7f0c2a1b2c3d4e5f6071a';
const USER = '64b7f0c2a1b2c3d4e5f6071b';

// Kafka ki jagah kagaz par likhne wala producer
const sent = [];
process.env.EVENTS_ENABLED = 'true';
events._setProducer({ send: async (m) => { sent.push(JSON.parse(m.messages[0].value)); sent[sent.length - 1].topic = m.topic; } });
const tick = () => new Promise((r) => setTimeout(r, 5));

const makeRes = () => {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};
const rider = { _id: RIDER, role: 'rider', rider: { city: 'Karachi', isActive: true } };

const baseOrder = (over = {}) => ({
  _id: ID, user: USER, orderStatus: 'processing', PaymentMethod: 'COD', PaymentStatus: 'Pending', totalPrice: 1500,
  itemsPrice: 1300, shippingPrice: 200, orderItems: [],
  shippingAddress: { fullName: 'Sara', phone: '0300', street: 'St 1', city: 'Karachi' },
  delivery: { status: 'assigned', rider: RIDER, acknowledgedAt: new Date(), pickedUpAt: null, promisedMinutes: 45 },
  ...over,
});

test.beforeEach(() => { sent.length = 0; });

test('accept: lost race gives 409 and sends no event', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => null);
  const res = makeRes();
  await C.acceptOrder({ params: { id: ID }, user: rider }, res);
  await tick();
  assert.equal(res.code, 409);
  assert.equal(sent.length, 0);
});

test('accept from the pool: delivery event with promised minutes and null distance/rain', async (t) => {
  const calls = [];
  t.mock.method(Order, 'findOneAndUpdate', async (filter) => {
    calls.push(filter);
    if (calls.length === 1) return null;                                  // admin ne diya hua nahi
    return baseOrder({ delivery: { status: 'assigned', rider: RIDER, acknowledgedAt: new Date(), promisedMinutes: 45 } });
  });
  const res = makeRes();
  await C.acceptOrder({ params: { id: ID }, user: rider }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.equal(res.body.order.delivery.status, 'assigned');
  assert.equal(sent.length, 1);
  const d = sent[0];
  assert.equal(d.topic, 'bazaaro.delivery');
  assert.equal(d.event_type, 'delivery.status_changed');
  assert.equal(d.user_id, USER);
  assert.equal(d.data.status, 'assigned');
  assert.equal(d.data.rider_id, RIDER);
  assert.equal(d.data.city, 'Karachi');
  assert.equal(d.data.promised_minutes, 45);
  assert.ok('distance_km' in d.data && d.data.distance_km === null);
  assert.ok('is_raining' in d.data && d.data.is_raining === null);
});

test('accept: rider without a city cannot take from the pool', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => null);
  const res = makeRes();
  await C.acceptOrder({ params: { id: ID }, user: { _id: RIDER, role: 'rider', rider: {} } }, res);
  assert.equal(res.code, 400);
});

test('accept: admin-assigned order is only acknowledged (no pipeline event)', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => baseOrder());
  const res = makeRes();
  await C.acceptOrder({ params: { id: ID }, user: rider }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.equal(sent.length, 0);
});

test('bad order id is rejected before touching the database', async () => {
  const res = makeRes();
  await C.deliverOrder({ params: { id: 'nope' }, user: rider, body: {} }, res);
  assert.equal(res.code, 400);
});

test('pickup: sends delivery event and order.status_changed (processing -> shipped, changed_by rider)', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => baseOrder());
  t.mock.method(Order, 'findById', async () => baseOrder({ orderStatus: 'shipped', delivery: { status: 'picked_up', rider: RIDER } }));
  const res = makeRes();
  await C.pickupOrder({ params: { id: ID }, user: rider, body: {} }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.equal(res.body.order.delivery.status, 'picked_up');
  assert.deepEqual(sent.map((e) => e.event_type), ['delivery.status_changed', 'order.status_changed']);
  assert.equal(sent[0].data.status, 'picked_up');
  assert.equal(sent[0].data.previous_status, 'assigned');
  assert.equal(sent[1].data.status, 'shipped');
  assert.equal(sent[1].data.previous_status, 'processing');
  assert.equal(sent[1].data.changed_by, 'rider');
  assert.equal(sent[1].topic, 'bazaaro.orders');
});

test('out for delivery: only a delivery event (orderStatus stays shipped)', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => baseOrder({ orderStatus: 'shipped', delivery: { status: 'picked_up', rider: RIDER, promisedMinutes: 45 } }));
  t.mock.method(Order, 'findById', async () => baseOrder({ orderStatus: 'shipped', delivery: { status: 'out_for_delivery', rider: RIDER } }));
  const res = makeRes();
  await C.outForDelivery({ params: { id: ID }, user: rider, body: {} }, res);
  await tick();
  assert.deepEqual(sent.map((e) => e.event_type), ['delivery.status_changed']);
});

test('deliver COD: marks the payment completed and reports minutes and delay', async (t) => {
  const pickedUpAt = new Date(Date.now() - 50 * 60000);
  t.mock.method(Order, 'findOneAndUpdate', async () =>
    baseOrder({ orderStatus: 'shipped', delivery: { status: 'out_for_delivery', rider: RIDER, pickedUpAt, promisedMinutes: 45 } }));
  const paid = t.mock.method(Order, 'updateOne', async () => ({}));
  t.mock.method(Order, 'findById', async () => baseOrder({ orderStatus: 'delivered', delivery: { status: 'delivered', rider: RIDER } }));
  const res = makeRes();
  await C.deliverOrder({ params: { id: ID }, user: rider, body: {} }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.equal(paid.mock.callCount(), 1);
  assert.equal(paid.mock.calls[0].arguments[1].$set.PaymentStatus, 'Completed');
  const delivery = sent.find((e) => e.event_type === 'delivery.status_changed').data;
  assert.equal(delivery.status, 'delivered');
  assert.equal(delivery.promised_minutes, 45);
  assert.equal(delivery.actual_minutes, 50);
  assert.equal(delivery.delay_minutes, 5);
  const order = sent.find((e) => e.event_type === 'order.status_changed').data;
  assert.equal(order.status, 'delivered');
  assert.equal(order.payment_status, 'Completed');
  assert.equal(order.previous_status, 'shipped');
});

test('deliver card order: payment is not touched', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () =>
    baseOrder({ PaymentMethod: 'Credit Card', PaymentStatus: 'Completed', orderStatus: 'shipped', delivery: { status: 'out_for_delivery', rider: RIDER, pickedUpAt: new Date() } }));
  const paid = t.mock.method(Order, 'updateOne', async () => ({}));
  t.mock.method(Order, 'findById', async () => baseOrder({ orderStatus: 'delivered', delivery: { status: 'delivered', rider: RIDER } }));
  await C.deliverOrder({ params: { id: ID }, user: rider, body: {} }, makeRes());
  assert.equal(paid.mock.callCount(), 0);
});

test('fail: needs a reason, keeps orderStatus, sends the reason', async (t) => {
  const noReason = makeRes();
  await C.failDelivery({ params: { id: ID }, user: rider, body: {} }, noReason);
  assert.equal(noReason.code, 400);

  t.mock.method(Order, 'findOneAndUpdate', async () =>
    baseOrder({ orderStatus: 'shipped', delivery: { status: 'out_for_delivery', rider: RIDER, pickedUpAt: new Date(), promisedMinutes: 45 } }));
  t.mock.method(Order, 'findById', async () => baseOrder({ orderStatus: 'shipped', delivery: { status: 'failed', rider: RIDER } }));
  const res = makeRes();
  await C.failDelivery({ params: { id: ID }, user: rider, body: { reason: 'Customer not home' } }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.deepEqual(sent.map((e) => e.event_type), ['delivery.status_changed']);
  assert.equal(sent[0].data.status, 'failed');
  assert.equal(sent[0].data.reason, 'Customer not home');
});

test('step on someone else\'s order is 403, on a wrong status is 409, missing order is 404', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => null);
  const find = t.mock.method(Order, 'findById', () => ({ select: async () => baseOrder({ delivery: { status: 'assigned', rider: OTHER } }) }));
  let res = makeRes();
  await C.pickupOrder({ params: { id: ID }, user: rider, body: {} }, res);
  assert.equal(res.code, 403);

  find.mock.mockImplementation(() => ({ select: async () => baseOrder({ delivery: { status: 'delivered', rider: RIDER } }) }));
  res = makeRes();
  await C.pickupOrder({ params: { id: ID }, user: rider, body: {} }, res);
  assert.equal(res.code, 409);
  assert.match(res.body.message, /delivery is delivered/);

  find.mock.mockImplementation(() => ({ select: async () => baseOrder({ delivery: { status: 'assigned', rider: RIDER, acknowledgedAt: null } }) }));
  res = makeRes();
  await C.pickupOrder({ params: { id: ID }, user: rider, body: {} }, res);
  assert.match(res.body.message, /Accept the order first/);

  find.mock.mockImplementation(() => ({ select: async () => baseOrder({ orderStatus: 'cancelled' }) }));
  res = makeRes();
  await C.pickupOrder({ params: { id: ID }, user: rider, body: {} }, res);
  assert.equal(res.code, 409);
  assert.match(res.body.message, /cancelled/);

  find.mock.mockImplementation(() => ({ select: async () => null }));
  res = makeRes();
  await C.pickupOrder({ params: { id: ID }, user: rider, body: {} }, res);
  assert.equal(res.code, 404);
});

test('release sends an unassigned event for the rider who gave it back', async (t) => {
  t.mock.method(Order, 'findOneAndUpdate', async () => baseOrder());
  const res = makeRes();
  await C.releaseOrder({ params: { id: ID }, user: rider }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.equal(sent[0].data.status, 'unassigned');
  assert.equal(sent[0].data.rider_id, RIDER);
});

test('list: available tab for a rider without a city is empty, bad tab falls back to mine', async (t) => {
  let res = makeRes();
  await C.listMyOrders({ query: { tab: 'available' }, user: { _id: RIDER, role: 'rider', rider: {} } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body.orders, []);

  const chain = { sort() { return this; }, skip() { return this; }, limit: async () => [baseOrder()] };
  t.mock.method(Order, 'countDocuments', async () => 1);
  t.mock.method(Order, 'find', () => chain);
  res = makeRes();
  await C.listMyOrders({ query: { tab: 'weird' }, user: rider }, res);
  assert.equal(res.body.tab, 'mine');
  assert.equal(res.body.orders[0].shippingAddress.phone, '0300');
});

test('assign: needs a valid active rider and a paid order', async (t) => {
  let res = makeRes();
  await C.assignRider({ params: { id: ID }, body: { riderId: { $ne: '' } } }, res);
  assert.equal(res.code, 400);

  const findRider = t.mock.method(User, 'findOne', () => ({ select: async () => null }));
  res = makeRes();
  await C.assignRider({ params: { id: ID }, body: { riderId: RIDER } }, res);
  assert.equal(res.code, 400);

  findRider.mock.mockImplementation(() => ({ select: async () => ({ _id: RIDER, rider: { isActive: false } }) }));
  res = makeRes();
  await C.assignRider({ params: { id: ID }, body: { riderId: RIDER } }, res);
  assert.equal(res.code, 400);

  findRider.mock.mockImplementation(() => ({ select: async () => ({ _id: RIDER, rider: { isActive: true } }) }));
  t.mock.method(Order, 'findById', async () => baseOrder({ PaymentMethod: 'Credit Card', PaymentStatus: 'Pending' }));
  res = makeRes();
  await C.assignRider({ params: { id: ID }, body: { riderId: RIDER } }, res);
  assert.equal(res.code, 400);
  assert.match(res.body.message, /payment/i);
});

test('assign: refuses once the rider has picked the order up', async (t) => {
  t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: RIDER, rider: { isActive: true } }) }));
  t.mock.method(Order, 'findById', async () => baseOrder({ delivery: { status: 'picked_up', rider: OTHER } }));
  t.mock.method(Order, 'findOneAndUpdate', async () => null);
  const res = makeRes();
  await C.assignRider({ params: { id: ID }, body: { riderId: RIDER } }, res);
  assert.equal(res.code, 409);
  assert.match(res.body.message, /picked_up/);
});

test('assign: success sends an assigned event with assigned_by admin', async (t) => {
  t.mock.method(User, 'findOne', () => ({ select: async () => ({ _id: RIDER, rider: { isActive: true } }) }));
  const fresh = baseOrder({ delivery: { status: 'assigned', rider: { name: 'Ali' } } });
  t.mock.method(Order, 'findById', (id) => {
    const q = { populate: async () => fresh, then: (ok) => ok(baseOrder({ delivery: { status: 'unassigned' } })) };
    return q;
  });
  t.mock.method(Order, 'findOneAndUpdate', async () => baseOrder({ delivery: { status: 'unassigned' } }));
  const res = makeRes();
  await C.assignRider({ params: { id: ID }, body: { riderId: RIDER } }, res);
  await tick();
  assert.equal(res.code, 200);
  assert.equal(sent[0].data.status, 'assigned');
  assert.equal(sent[0].data.assigned_by, 'admin');
  assert.equal(sent[0].data.previous_status, 'unassigned');
});
