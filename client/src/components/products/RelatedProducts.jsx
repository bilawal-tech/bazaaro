import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import API from '../../services/api';
import ProductCard from './ProductCard';
import { HOME_GRID } from './productGrid';

// Product page / cart ke neeche: usi department ke aur products, aur usi brand ke products.
// `categoryId` na ho to sab se naye products. Fail ho to kuch nahi dikhta.
function RelatedProducts({ categoryId, categorySlug, categoryName, excludeId, brand }) {
  const [list, setList] = useState({ key: '', items: [] });
  const key = `${categoryId || 'all'}|${excludeId || ''}`;

  useEffect(() => {
    let cancelled = false;
    const q = categoryId ? `&category=${categoryId}` : '';
    API.get(`/products?page=1&limit=40&sortby=-createdAt${q}`)
      .then(({ data }) => { if (!cancelled) setList({ key, items: (data.products || []).filter((p) => p._id !== excludeId) }); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [key, categoryId, excludeId]);

  const items = list.key === key ? list.items : [];
  const sameBrand = brand ? items.filter((p) => p.brand === brand).slice(0, 5) : [];
  const more = items.slice(0, 5);

  const row = (title, products, link) => (
    <section className="mt-12 animate-fade-in">
      <div className="mb-5 flex items-end justify-between gap-4">
        <h2 className="section-title">{title}</h2>
        {link && (
          <Link to={link} className="link flex shrink-0 items-center gap-1 py-2 text-sm">
            View all <FiArrowRight size={16} />
          </Link>
        )}
      </div>
      <div className={HOME_GRID}>
        {products.map((p) => <ProductCard key={p._id} product={p} />)}
      </div>
    </section>
  );

  return (
    <>
      {sameBrand.length >= 2 && row(`More from ${brand}`, sameBrand, categorySlug ? `/department/${categorySlug}?brand=${encodeURIComponent(brand)}` : null)}
      {more.length > 0 && row(categoryName ? `More in ${categoryName}` : 'You may also like', more, categorySlug ? `/department/${categorySlug}` : '/shop')}
    </>
  );
}

export default RelatedProducts;
