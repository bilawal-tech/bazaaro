// Store ke 14 departments. Har department ek Category hai (alag model nahi).
// Seed: node scripts/seedDepartments.js   (dobara chalane se duplicate nahi banta)
// `theme` ka matlab: us department ke page par halka rang badlav (client/src/index.css: [data-dept]).
const THEMES = [
  'default', 'men', 'women', 'kids', 'electronics', 'grocery', 'skincare',
  'baby', 'hair', 'medicine', 'home', 'fitness', 'toys', 'shoes',
];

const DEPARTMENTS = [
  { name: 'Men Wear',              slug: 'men-wear',              theme: 'men',         tagline: 'Shirts, pants and everyday style' },
  { name: 'Women Wear',            slug: 'women-wear',            theme: 'women',       tagline: 'Fresh looks for every day' },
  { name: 'Kids Wear',             slug: 'kids-wear',             theme: 'kids',        tagline: 'Comfortable clothes for little ones' },
  { name: 'Phones & Electronics',  slug: 'phones-and-electronics',    theme: 'electronics', tagline: 'Phones, accessories and gadgets' },
  { name: 'Grocery',               slug: 'grocery',               theme: 'grocery',     tagline: 'Daily essentials at your door' },
  { name: 'Shoes',                 slug: 'shoes',                 theme: 'shoes',       tagline: 'Sneakers, sandals and formal pairs' },
  { name: 'Toys',                  slug: 'toys',                  theme: 'toys',        tagline: 'Play, learn and have fun' },
  { name: 'Crockery',              slug: 'crockery',              theme: 'home',        tagline: 'Plates, cups and kitchen sets' },
  { name: 'Home Decor',            slug: 'home-decor',            theme: 'home',        tagline: 'Make your space feel like home' },
  { name: 'Fitness',               slug: 'fitness',               theme: 'fitness',     tagline: 'Gear to keep you moving' },
  { name: 'Medicine',              slug: 'medicine',              theme: 'medicine',    tagline: 'Health and wellness needs' },
  { name: 'Skin Care',             slug: 'skin-care',             theme: 'skincare',    tagline: 'Cleansers, creams and sunscreen' },
  { name: 'Baby & Maternity Care', slug: 'baby-and-maternity-care',   theme: 'baby',        tagline: 'Gentle care for mother and baby' },
  { name: 'Hair Care',             slug: 'hair-care',             theme: 'hair',        tagline: 'Shampoo, oil and styling' },
].map((d, i) => ({ ...d, sortOrder: i + 1, isDepartment: true, description: d.tagline }));

module.exports = { THEMES, DEPARTMENTS };
