const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const slugify = require('slugify');
const Product = require('../models/Product');
const { DEPARTMENTS } = require('../utils/departments');
const { CATALOG, buildProducts } = require('../utils/demoCatalog');

test('demo catalog: every department has products and 2+ brands', () => {
  for (const d of DEPARTMENTS) {
    const list = buildProducts(d.slug);
    assert.ok(list.length >= 10, d.slug);
    assert.ok(new Set(list.map((p) => p.brand)).size >= 3, d.slug);
  }
  assert.deepEqual(Object.keys(CATALOG).sort(), DEPARTMENTS.map((d) => d.slug).sort());
});

test('demo catalog: names and slugs are unique across the whole store', () => {
  const all = DEPARTMENTS.flatMap((d) => buildProducts(d.slug));
  assert.equal(new Set(all.map((p) => p.name)).size, all.length);
  assert.equal(new Set(all.map((p) => slugify(p.name, { lower: true, strict: true }))).size, all.length);
});

test('demo catalog: every product passes the Product schema, discounts are real', () => {
  for (const d of DEPARTMENTS) {
    for (const p of buildProducts(d.slug)) {
      const doc = new Product({ ...p, category: new mongoose.Types.ObjectId(), description: '[demo] x' });
      assert.equal(doc.validateSync(), undefined, p.name);
      if (p.discountPrice) assert.ok(p.discountPrice > 0 && p.discountPrice < p.price, p.name);
    }
  }
});

test('demo catalog: has cheap products (Rs.1000 or less) and a mix of sale products', () => {
  const all = DEPARTMENTS.flatMap((d) => buildProducts(d.slug));
  assert.ok(all.filter((p) => p.price <= 1000).length >= 30);
  assert.ok(all.filter((p) => p.discountPrice > 0).length >= 30);
});
