const test = require('node:test');
const assert = require('node:assert/strict');
const Order = require('../models/Order');
const C = require('../controller/order');

const ID = '64b7f0c2a1b2c3d4e5f60718';
const OWNER = '64b7f0c2a1b2c3d4e5f6071b';
const OTHER = '64b7f0c2a1b2c3d4e5f6071c';
const RIDER = '64b7f0c2a1b2c3d4e5f60719';

const makeRes = () => {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

const order = () => ({
  _id: ID, user: { _id: OWNER, name: 'Sara' }, orderStatus: 'shipped', totalPrice: 100,
  delivery: { status: 'failed', failReason: 'Customer not home', attempts: 1, rider: { _id: RIDER, name: 'Ali Raza', phone: '0300-9998887' } },
});
// findById(...).populate(...).populate(...) ke baad await
const chain = (doc) => { const q = { populate: () => q, then: (ok) => ok(doc) }; return q; };

test('the owner gets only the customer view of the delivery', async (t) => {
  t.mock.method(Order, 'findById', () => chain(order()));
  const res = makeRes();
  await C.getSingleOrder({ params: { id: ID }, user: { _id: OWNER, role: 'customer' } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body.order.delivery, { status: 'failed' });
  assert.ok(!JSON.stringify(res.body).includes('Customer not home'));
});

test('an admin still gets the full delivery details', async (t) => {
  t.mock.method(Order, 'findById', () => chain(order()));
  const res = makeRes();
  await C.getSingleOrder({ params: { id: ID }, user: { _id: OTHER, role: 'admin' } }, res);
  assert.equal(res.body.order.delivery.failReason, 'Customer not home');
  assert.equal(res.body.order.delivery.rider.name, 'Ali Raza');
});

test('another customer cannot open the order', async (t) => {
  t.mock.method(Order, 'findById', () => chain(order()));
  const res = makeRes();
  await C.getSingleOrder({ params: { id: ID }, user: { _id: OTHER, role: 'customer' } }, res);
  assert.equal(res.code, 403);
});

test('my orders list hides rider details the customer should not see', async (t) => {
  const q = { populate() { return q; }, sort() { return q; }, skip() { return q; }, limit: async () => [order()] };
  t.mock.method(Order, 'countDocuments', async () => 1);
  t.mock.method(Order, 'find', () => q);
  const res = makeRes();
  await C.getMyOrders({ query: {}, user: { _id: OWNER } }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(res.body.orders[0].delivery, { status: 'failed' });
});
