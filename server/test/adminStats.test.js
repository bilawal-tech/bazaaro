const test = require('node:test');
const assert = require('node:assert/strict');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { buildDailySeries, weekCompare, pctChange, countsMap, dayKey } = require('../utils/stats');
const { getDashboardStats } = require('../controller/adminStats');

const NOW = new Date('2026-12-16T10:00:00Z');

test('dayKey: uses Pakistan day (UTC+5)', () => {
  assert.equal(dayKey(new Date('2026-12-15T19:30:00Z')), '2026-12-16'); // 00:30 PKT next day
  assert.equal(dayKey(new Date('2026-12-15T18:30:00Z')), '2026-12-15');
});

test('series: fills missing days with zero, oldest first, ends today', () => {
  const s = buildDailySeries([{ _id: '2026-12-16', revenue: 500, orders: 2 }, { _id: '2026-12-14', revenue: 100, orders: 1 }], 5, NOW);
  assert.deepEqual(s.map((d) => d.date), ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']);
  assert.deepEqual(s.map((d) => d.revenue), [0, 0, 100, 0, 500]);
  assert.equal(s.length, 5);
});

test('series: ignores rows outside the window', () => {
  const s = buildDailySeries([{ _id: '2020-01-01', revenue: 999, orders: 9 }], 3, NOW);
  assert.equal(s.reduce((n, d) => n + d.revenue, 0), 0);
});

test('weekCompare: last 7 days vs the 7 before', () => {
  const rows = [];
  for (let i = 0; i < 14; i += 1) rows.push({ date: `d${i}`, revenue: i < 7 ? 100 : 200, orders: i < 7 ? 1 : 3 });
  const w = weekCompare(rows);
  assert.deepEqual(w.revenue, { current: 1400, previous: 700 });
  assert.deepEqual(w.orders, { current: 21, previous: 7 });
});

test('pctChange: rounds to one decimal, null when previous is zero', () => {
  assert.equal(pctChange(150, 100), 50);
  assert.equal(pctChange(80, 100), -20);
  assert.equal(pctChange(101, 300), -66.3);
  assert.equal(pctChange(50, 0), null);
});

test('countsMap: wanted keys start at zero, unknown keys kept, null keys dropped', () => {
  assert.deepEqual(countsMap([{ _id: 'cod', count: 3 }, { _id: null, count: 9 }], []), { cod: 3 });
  assert.deepEqual(countsMap([{ _id: 'shipped', count: 2 }], ['processing', 'shipped']), { processing: 0, shipped: 2 });
});

test('dashboard: shapes everything from the aggregates', async (t) => {
  const calls = [];
  const today = dayKey(new Date());
  t.mock.method(Order, 'aggregate', async (pipe) => {
    calls.push(pipe);
    const k = JSON.stringify(pipe);
    if (k.includes('$dateToString')) return [{ _id: today, revenue: 3000, orders: 3 }];
    if (k.includes('$unwind')) return [{ _id: 'Phone Case', quantity: 4, revenue: 3200 }];
    if (k.includes('shippingAddress.city')) return [{ _id: 'karachi', count: 2 }];
    if (k.includes('$delivery.status') || k.includes('delivery.status')) return [{ _id: 'assigned', count: 1 }];
    if (k.includes('$PaymentMethod')) return [{ _id: 'COD', count: 3 }];
    return [{ _id: 'processing', count: 2 }, { _id: 'delivered', count: 5 }];
  });
  t.mock.method(Product, 'find', () => ({ sort: () => ({ limit: () => ({ select: async () => [{ _id: 'p1', name: 'Low item', stock: 2 }] }) }) }));
  t.mock.method(Product, 'countDocuments', async () => 206);
  t.mock.method(User, 'countDocuments', async () => 12);

  const res = { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await getDashboardStats({}, res);
  assert.equal(res.code, 200);
  const b = res.body;
  assert.equal(b.totals.revenue, 3000);
  assert.equal(b.totals.orders, 3);
  assert.equal(b.totals.averageOrder, 1000);
  assert.equal(b.totals.products, 206);
  assert.equal(b.totals.customers, 12);
  assert.equal(b.daily.length, 30);
  assert.equal(b.daily.at(-1).revenue, 3000);
  assert.deepEqual(b.status, { processing: 2, shipped: 0, delivered: 5, cancelled: 0 });
  assert.equal(b.delivery.assigned, 1);
  assert.equal(b.delivery.unassigned, 0);
  assert.deepEqual(b.topProducts, [{ name: 'Phone Case', quantity: 4, revenue: 3200 }]);
  assert.deepEqual(b.topCities, [{ city: 'karachi', orders: 2 }]);
  assert.deepEqual(b.lowStock, [{ _id: 'p1', name: 'Low item', stock: 2 }]);
  assert.equal(b.weekChange.revenue, null); // pichhle hafte kuch nahi tha
  // cancelled orders chart/revenue wali queries se bahar
  const live = calls.filter((p) => JSON.stringify(p).includes('"$ne":"cancelled"'));
  assert.ok(live.length >= 4);
});

test('dashboard: database error gives 500 with message', async (t) => {
  t.mock.method(Order, 'aggregate', async () => { throw new Error('db down'); });
  t.mock.method(Product, 'find', () => ({ sort: () => ({ limit: () => ({ select: async () => [] }) }) }));
  t.mock.method(Product, 'countDocuments', async () => 0);
  t.mock.method(User, 'countDocuments', async () => 0);
  const res = { code: 0, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await getDashboardStats({}, res);
  assert.equal(res.code, 500);
  assert.equal(res.body.success, false);
});
