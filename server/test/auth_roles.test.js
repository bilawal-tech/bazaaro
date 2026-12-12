const test = require('node:test');
const assert = require('node:assert/strict');
const { riderOnly, adminOnly, isDisabledRider } = require('../middleware/authMiddleware');

const run = (middleware, user) => {
  const out = { nextCalled: false, status: null };
  const res = { status(code) { out.status = code; return this; }, json() { return this; } };
  middleware({ user }, res, () => { out.nextCalled = true; });
  return out;
};

test('riderOnly lets riders in and keeps everyone else out', () => {
  assert.equal(run(riderOnly, { role: 'rider' }).nextCalled, true);
  assert.equal(run(riderOnly, { role: 'customer' }).status, 403);
  assert.equal(run(riderOnly, { role: 'admin' }).status, 403);
  assert.equal(run(riderOnly, undefined).status, 403);
});

test('adminOnly still refuses riders', () => {
  assert.equal(run(adminOnly, { role: 'rider' }).status, 403);
  assert.equal(run(adminOnly, { role: 'admin' }).nextCalled, true);
});

test('isDisabledRider: only a rider with isActive false is disabled', () => {
  assert.equal(isDisabledRider({ role: 'rider', rider: { isActive: false } }), true);
  assert.equal(isDisabledRider({ role: 'rider', rider: { isActive: true } }), false);
  assert.equal(isDisabledRider({ role: 'rider', rider: { city: 'Lahore' } }), false);
  assert.equal(isDisabledRider({ role: 'customer', rider: { isActive: false } }), false);
  assert.equal(isDisabledRider(null), false);
});
