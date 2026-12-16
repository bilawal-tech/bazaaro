// Har department mein demo products (alag brands, prices, kuch discount ke saath) banata hai.
// Pehle departments chahiye:  node scripts/seedDepartments.js
// Chalao:       node scripts/seedDemoProducts.js
// Sirf check:   node scripts/seedDemoProducts.js --dry
// Hatao:        node scripts/seedDemoProducts.js --remove   (sirf wo products jo isne banaye, description "[demo]")
// Dobara chalane se duplicate nahi banta (naam se check). Images: server/uploads/products ki files cycle hoti hain.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Product = require('../models/Product');
const { DEPARTMENTS } = require('../utils/departments');
const { DEMO_MARK, buildProducts } = require('../utils/demoCatalog');

const DRY = process.argv.includes('--dry');
const REMOVE = process.argv.includes('--remove');

const uploadDir = path.join(__dirname, '..', 'uploads', 'products');
const imageFiles = fs.existsSync(uploadDir)
  ? fs.readdirSync(uploadDir).filter((f) => /\.(jpe?g|png|webp|avif|gif)$/i.test(f))
  : [];
let cursor = 0;
const nextImage = () => (imageFiles.length ? [{ url: `/uploads/products/${imageFiles[cursor++ % imageFiles.length]}` }] : []);

async function main() {
  if (DRY) {
    let total = 0;
    for (const d of DEPARTMENTS) {
      const list = buildProducts(d.slug);
      total += list.length;
      const sale = list.filter((p) => p.discountPrice).length;
      const cheap = list.filter((p) => p.price <= 1000).length;
      console.log(`${d.name.padEnd(24)} ${String(list.length).padStart(2)} products, ${sale} on sale, ${cheap} at Rs.1000 or less, brands: ${[...new Set(list.map((p) => p.brand))].join(', ')}`);
    }
    console.log(`TOTAL ${total}`);
    return;
  }

  if (!process.env.MONGO_URI) throw new Error('MONGO_URI not set (server/.env)');
  await mongoose.connect(process.env.MONGO_URI);

  if (REMOVE) {
    const res = await Product.deleteMany({ description: new RegExp(`^${DEMO_MARK.replace(/[[\]]/g, '\\$&')}`) });
    console.log(`removed ${res.deletedCount} demo products`);
    return;
  }

  let created = 0;
  let skipped = 0;
  for (const d of DEPARTMENTS) {
    const cat = await Category.findOne({ slug: d.slug });
    if (!cat) { console.log(`department missing: ${d.name} (run seedDepartments.js first)`); continue; }
    for (const p of buildProducts(d.slug)) {
      if (await Product.findOne({ name: p.name })) { skipped += 1; continue; }
      await Product.create({
        ...p,
        category: cat._id,
        costPrice: Math.round(p.price * 0.7),
        description: `${DEMO_MARK} ${p.name}. Demo product for testing the store.`,
        images: nextImage(),
        unitType: 'unit',
      });
      created += 1;
    }
  }
  console.log(`created ${created}, already existed ${skipped}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
