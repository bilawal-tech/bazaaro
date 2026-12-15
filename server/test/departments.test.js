const test = require('node:test');
const assert = require('node:assert/strict');
const slugify = require('slugify');
const Category = require('../models/Category');
const ctl = require('../controller/Category');
const { DEPARTMENTS, THEMES } = require('../utils/departments');

const mockRes = () => {
  const res = { code: 200, body: null };
  res.status = (c) => { res.code = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

test('departments: exactly 14, unique names and slugs, valid themes, ordered', () => {
  assert.equal(DEPARTMENTS.length, 14);
  assert.equal(new Set(DEPARTMENTS.map((d) => d.slug)).size, 14);
  assert.equal(new Set(DEPARTMENTS.map((d) => d.name)).size, 14);
  DEPARTMENTS.forEach((d, i) => {
    assert.ok(THEMES.includes(d.theme), d.name);
    assert.equal(d.sortOrder, i + 1);
    assert.equal(d.isDepartment, true);
  });
});

test('departments: slug is what slugify makes from the name (client relies on it)', () => {
  DEPARTMENTS.forEach((d) => assert.equal(d.slug, slugify(d.name, { lower: true, strict: true })));
});

test('departments: includes Grocery and the four hero banner targets', () => {
  const slugs = DEPARTMENTS.map((d) => d.slug);
  for (const s of ['men-wear', 'women-wear', 'phones-and-electronics', 'grocery']) assert.ok(slugs.includes(s), s);
});

test('create category: keeps valid department fields, drops bad theme', async (t) => {
  t.mock.method(Category, 'findOne', async () => null);
  let saved;
  t.mock.method(Category, 'create', async (doc) => { saved = doc; return doc; });
  const res = mockRes();
  await ctl.createCategory({ body: { name: 'Toys', theme: 'toys', tagline: ' Play ', sortOrder: '7', isDepartment: true } }, res);
  assert.equal(res.code, 201);
  assert.equal(saved.theme, 'toys');
  assert.equal(saved.tagline, 'Play');
  assert.equal(saved.sortOrder, 7);
  assert.equal(saved.isDepartment, true);

  await ctl.createCategory({ body: { name: 'Other', theme: 'not-a-theme', sortOrder: 'abc' } }, mockRes());
  assert.equal(saved.theme, undefined);
  assert.equal(saved.sortOrder, undefined);
});

test('get all categories: sorted by sortOrder then name', async (t) => {
  let sortArg;
  t.mock.method(Category, 'find', () => ({ sort: async (s) => { sortArg = s; return []; } }));
  const res = mockRes();
  await ctl.getAllCategories({}, res);
  assert.deepEqual(sortArg, { sortOrder: 1, name: 1 });
  assert.equal(res.code, 200);
});

test('model: default theme and isDepartment', () => {
  const c = new Category({ name: 'X' });
  assert.equal(c.theme, 'default');
  assert.equal(c.isDepartment, false);
  assert.equal(new Category({ name: 'Y', theme: 'bad' }).validateSync().errors.theme.kind, 'enum');
});
