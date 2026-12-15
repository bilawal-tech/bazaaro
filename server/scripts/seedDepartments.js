// 14 departments (Categories) banata hai ya update karta hai.
// Chalao:      node scripts/seedDepartments.js
// Sirf check:  node scripts/seedDepartments.js --dry   (database mein kuch nahi likhta)
// Slug se match hota hai, isliye dobara chalane se duplicate nahi banta.
// Purani categories (aur unke products) ko haath nahi lagata.
require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('../models/Category');
const { DEPARTMENTS } = require('../utils/departments');

const DRY = process.argv.includes('--dry');

async function main() {
  console.log(`${DEPARTMENTS.length} departments${DRY ? ' (dry run)' : ''}`);
  if (DRY) {
    DEPARTMENTS.forEach((d) => console.log(`  ${String(d.sortOrder).padStart(2)}. ${d.name}  [${d.slug}] theme=${d.theme}`));
    return;
  }
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI not set (server/.env)');
  await mongoose.connect(process.env.MONGO_URI);
  let created = 0;
  let updated = 0;
  for (const d of DEPARTMENTS) {
    // Pehle slug, phir naam se dhundo (purani category ka naam same ho to wahi department ban jaye)
    const found = (await Category.findOne({ slug: d.slug })) || (await Category.findOne({ name: d.name }));
    if (found) {
      found.set({ slug: d.slug, theme: d.theme, tagline: d.tagline, sortOrder: d.sortOrder, isDepartment: true });
      if (!found.description) found.description = d.description;
      await found.save();
      updated += 1;
    } else {
      await Category.create(d);
      created += 1;
    }
  }
  console.log(`created ${created}, updated ${updated}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
