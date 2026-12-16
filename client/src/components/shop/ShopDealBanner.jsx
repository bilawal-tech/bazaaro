import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import API from '../../services/api';
import { getImageUrl } from '../../utils/imageUrl';
import { onSale, discountPercent, productImage, rs } from '../../utils/product';

// Shop ke upar discount banner: asli sale products mein se sab se zyada discount wale 3.
// Koi sale product na ho (ya fetch fail) to banner dikhta hi nahi.
function ShopDealBanner() {
  const [top, setTop] = useState([]);

  useEffect(() => {
    let cancelled = false;
    API.get('/products?page=1&limit=48&sortby=-createdAt')
      .then(({ data }) => {
        if (cancelled) return;
        const list = (data.products || []).filter(onSale).sort((a, b) => discountPercent(b) - discountPercent(a));
        setTop(list.slice(0, 3));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  if (top.length === 0) return null;
  const best = discountPercent(top[0]);

  return (
    <section aria-label="Discount deals" className="relative mb-8 overflow-hidden rounded-2xl bg-accent-400 text-on-accent shadow-card animate-fade-up">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <div className="relative grid gap-5 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <span className="inline-block rounded-full bg-on-accent/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">Sale</span>
          <h2 className="mt-3 font-display text-3xl font-semibold leading-tight text-on-accent sm:text-4xl">Up to {best}% off</h2>
          <p className="mt-1 max-w-sm text-sm opacity-90">Real price cuts on products in the store right now.</p>
          <Link to="/deals" className="btn mt-4 bg-on-accent text-accent-400 hover:-translate-y-px hover:opacity-90">
            See all deals <FiArrowRight size={16} />
          </Link>
        </div>

        <ul className="grid grid-cols-3 gap-3">
          {top.map((p) => (
            <li key={p._id}>
              <Link to={`/product/${p._id}`} className="group block w-full overflow-hidden rounded-xl bg-paper text-ink shadow-card transition hover:-translate-y-1 sm:w-40">
                <div className="relative aspect-square overflow-hidden bg-surface">
                  <img src={getImageUrl(productImage(p))} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-accent-400 px-2 py-0.5 text-xs font-bold text-on-accent">-{discountPercent(p)}%</span>
                </div>
                <div className="p-2">
                  <p className="line-clamp-1 text-xs font-medium">{p.name}</p>
                  <p className="text-xs font-bold">{rs(p.discountPrice)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default ShopDealBanner;
