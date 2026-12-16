// Home ke 4 hero banners. slug = department ka slug (button usi department par le jata hai).
// align = text ki jagah: left, right, center ya bottom (neeche-left). Text yahan badlo. Wide picture (optional): public/images/departments/hero-<slug>.jpg
export const HERO_SLIDES = [
  { slug: 'men-wear',               align: 'left',   kicker: 'Men',         title: 'Dress sharp, spend smart',     text: 'Shirts, pants and everyday basics for him.',        cta: 'Shop men' },
  { slug: 'women-wear',             align: 'right',  kicker: 'Women',       title: 'Fresh looks, every day',        text: 'Find outfits you will love, delivered to your door.', cta: 'Shop women' },
  { slug: 'phones-and-electronics', align: 'center', kicker: 'Electronics', title: 'Phones, gadgets and more',      text: 'Accessories and electronics at fair prices.',        cta: 'Shop electronics' },
  { slug: 'grocery',                kicker: 'Grocery',     title: 'Daily essentials, delivered',   text: 'Stock up your kitchen and pay cash on delivery.',    cta: 'Shop grocery' },
];

// Deals wale 3 dabbe (Home ke neeche). groups = kin departments ke sale products dikhane hain.
export const DEAL_GROUPS = [
  { key: 'wear',        title: 'Wear deals',        text: 'Men, women and kids clothing on sale', slugs: ['men-wear', 'women-wear', 'kids-wear'], icon: 'shirt' },
  { key: 'electronics', title: 'Electronics deals', text: 'Phones and gadgets at a lower price',   slugs: ['phones-and-electronics'],             icon: 'phone' },
  { key: 'crockery',    title: 'Crockery deals',    text: 'Plates, cups and kitchen sets on sale', slugs: ['crockery'],                           icon: 'pot' },
];
