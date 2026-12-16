// Demo products ki list: har department ke brands aur items. Seed script (scripts/seedDemoProducts.js) isse
// products banati hai. Naam = brand + item, price = base * brand factor (kuch 1000 se neeche, kuch discount ke saath).
// Ye sirf test data hai; description "[demo]" se shuru hoti hai taake alag pehchana aur hataya ja sake.
const DEMO_MARK = '[demo]';

const CATALOG = {
  'men-wear': {
    brands: [['Outfitters', 1.0], ['Breakout', 0.9], ['Bonanza', 1.15]],
    items: [['Cotton T-Shirt', 1200], ['Denim Jeans', 3200], ['Polo Shirt', 1800], ['Casual Shirt', 2400], ['Cargo Trouser', 2800]],
  },
  'women-wear': {
    brands: [['Khaadi', 1.2], ['Sapphire', 1.1], ['Limelight', 0.85]],
    items: [['Printed Lawn Suit', 3800], ['Kurti', 1600], ['Cotton Dupatta', 900], ['Embroidered Shirt', 3200], ['Trouser', 1100]],
  },
  'kids-wear': {
    brands: [['Minnie', 1.0], ['Junior', 0.85], ['Little Star', 1.1]],
    items: [['Kids T-Shirt', 700], ['Kids Shorts', 650], ['Kids Frock', 1400], ['Kids Pajama Set', 1200]],
  },
  'phones-and-electronics': {
    brands: [['Samsung', 1.0], ['iPhone', 3.2], ['Oppo', 0.8], ['Xiaomi', 0.75]],
    items: [['Phone Case', 800], ['Fast Charger', 1500], ['Earbuds', 3500], ['Power Bank', 4200], ['Smart Watch', 7500]],
  },
  grocery: {
    brands: [['National', 1.0], ['Shan', 0.95], ['Dalda', 1.05]],
    items: [['Basmati Rice 5kg', 1900], ['Cooking Oil 1L', 650], ['Tea 475g', 1100], ['Spice Mix', 180], ['Sugar 1kg', 170]],
  },
  shoes: {
    brands: [['Bata', 1.0], ['Service', 0.95], ['Nike', 2.2]],
    items: [['Running Shoes', 4500], ['Casual Sneakers', 3500], ['Formal Shoes', 3900], ['Sandals', 1500], ['Slippers', 600]],
  },
  toys: {
    brands: [['Lego', 2.4], ['Hasbro', 1.4], ['Funskool', 0.9]],
    items: [['Building Blocks', 1800], ['Toy Car', 700], ['Puzzle Set', 900], ['Soft Teddy', 1300]],
  },
  crockery: {
    brands: [['Lucky', 1.0], ['Marie', 1.2], ['Tuffware', 0.8]],
    items: [['Dinner Set 24pc', 6500], ['Tea Cup Set', 1800], ['Glass Set 6pc', 900], ['Serving Bowl', 750], ['Water Jug', 650]],
  },
  'home-decor': {
    brands: [['Interwood', 1.3], ['Dream Home', 0.9], ['Habitt', 1.5]],
    items: [['Wall Clock', 1400], ['Table Lamp', 2100], ['Cushion Cover Set', 1200], ['Wall Frame', 800], ['Artificial Plant', 950]],
  },
  fitness: {
    brands: [['Adidas', 1.5], ['Reebok', 1.3], ['Domyos', 0.8]],
    items: [['Yoga Mat', 1800], ['Dumbbell Set 10kg', 4200], ['Skipping Rope', 500], ['Resistance Bands', 900], ['Gym Bag', 2600]],
  },
  medicine: {
    brands: [['Panadol', 1.0], ['Abbott', 1.2], ['GSK', 1.1]],
    items: [['Pain Relief Tablets', 120], ['Vitamin C 60 Tabs', 850], ['First Aid Kit', 1400], ['Digital Thermometer', 700]],
  },
  'skin-care': {
    brands: [['Nivea', 1.0], ['Neutrogena', 1.5], ['Garnier', 0.9]],
    items: [['Face Wash', 650], ['Moisturizer', 950], ['Sunscreen SPF 50', 1500], ['Night Cream', 1100], ['Lip Balm', 280]],
  },
  'baby-and-maternity-care': {
    brands: [['Johnson', 1.1], ['Pampers', 1.3], ['Himalaya', 0.9]],
    items: [['Baby Lotion', 600], ['Diapers Pack', 2400], ['Baby Powder', 450], ['Feeding Bottle', 700], ['Maternity Pillow', 3600]],
  },
  'hair-care': {
    brands: [['Pantene', 1.0], ['Dove', 1.1], ['Sunsilk', 0.85]],
    items: [['Shampoo', 550], ['Conditioner', 600], ['Hair Oil', 420], ['Hair Mask', 950], ['Styling Gel', 380]],
  },
};

// Bina random ke, har baar wahi list: har 3rd product par 10-40% discount.
function buildProducts(slug) {
  const entry = CATALOG[slug];
  if (!entry) return [];
  const out = [];
  let n = 0;
  for (const [brand, factor] of entry.brands) {
    for (const [item, base] of entry.items) {
      n += 1;
      const price = Math.max(50, Math.round((base * factor) / 10) * 10);
      const onSale = n % 3 === 0;
      const pct = [10, 15, 20, 25, 30, 40][n % 6];
      out.push({
        name: `${brand} ${item}`,
        brand,
        price,
        discountPrice: onSale ? Math.round((price * (100 - pct)) / 100 / 10) * 10 : 0,
        stock: 5 + ((n * 7) % 40),
      });
    }
  }
  return out;
}

module.exports = { CATALOG, DEMO_MARK, buildProducts };
