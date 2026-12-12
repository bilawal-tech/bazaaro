const test = require('node:test');
const assert = require('node:assert/strict');
const { validateRiderInput, riderView } = require('../utils/riders');

const good = {
  name: ' Ali Raza ',
  email: ' ALI@Example.com ',
  phone: '0300-1234567',
  city: ' Karachi ',
  password: 'secret123',
};

test('create: valid input is cleaned', () => {
  const { errors, value } = validateRiderInput(good);
  assert.deepEqual(errors, []);
  assert.equal(value.name, 'Ali Raza');
  assert.equal(value.email, 'ali@example.com');
  assert.equal(value.city, 'Karachi');
  assert.equal(value.phone, '0300-1234567');
});

test('create: every field is required', () => {
  const { errors } = validateRiderInput({});
  assert.equal(errors.length, 5);
});

test('create: rejects bad email, short phone and short password', () => {
  assert.ok(validateRiderInput({ ...good, email: 'nope' }).errors.length);
  assert.ok(validateRiderInput({ ...good, phone: '123' }).errors.length);
  assert.ok(validateRiderInput({ ...good, phone: 'abc1234567890' }).errors.length);
  assert.ok(validateRiderInput({ ...good, password: '12345' }).errors.length);
});

test('create: password longer than 72 bytes is rejected', () => {
  assert.ok(validateRiderInput({ ...good, password: 'a'.repeat(73) }).errors.length);
});

test('create: non-string values (NoSQL injection style) are rejected', () => {
  assert.ok(validateRiderInput({ ...good, email: { $ne: '' } }).errors.length);
  assert.ok(validateRiderInput({ ...good, name: ['x'] }).errors.length);
  assert.ok(validateRiderInput({ ...good, city: { a: 1 } }).errors.length);
});

test('update: only sent fields are checked', () => {
  const { errors, value } = validateRiderInput({ city: 'Lahore' }, { partial: true });
  assert.deepEqual(errors, []);
  assert.deepEqual(value, { city: 'Lahore' });
});

test('update: email cannot be changed', () => {
  const { value } = validateRiderInput({ email: 'x@y.com' }, { partial: true });
  assert.equal(value.email, undefined);
});

test('update: isActive must be a boolean', () => {
  assert.deepEqual(validateRiderInput({ isActive: false }, { partial: true }).value, { isActive: false });
  assert.ok(validateRiderInput({ isActive: 'no' }, { partial: true }).errors.length);
});

test('update: bad values still fail', () => {
  assert.ok(validateRiderInput({ phone: '1' }, { partial: true }).errors.length);
  assert.ok(validateRiderInput({ password: '1' }, { partial: true }).errors.length);
});

test('riderView hides the password and treats missing isActive as active', () => {
  const view = riderView({ _id: '1', name: 'A', email: 'a@b.co', phone: '0300', password: 'hash', rider: { city: 'Multan' } });
  assert.equal(view.password, undefined);
  assert.equal(view.isActive, true);
  assert.equal(view.city, 'Multan');
  assert.equal(riderView({ rider: { isActive: false } }).isActive, false);
});
