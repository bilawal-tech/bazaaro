// Product ke chhote helpers (home banners, deals page). ProductCard apna hisaab khud karta hai.
export const onSale = (p) => p.discountPrice > 0 && p.discountPrice < p.price;

export const discountPercent = (p) =>
  onSale(p) ? Math.round(((p.price - p.discountPrice) / p.price) * 100) : 0;

// Product ki image, warna pehle variant ki
export function productImage(p) {
  const variants = p.variants || [];
  return (
    p.images?.[0] ||
    variants.find((v) => v.image)?.image ||
    variants.flatMap((v) => v.sizes || []).find((s) => s.image)?.image
  );
}

export const rs = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
