import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import { getImageUrl } from '../../utils/imageUrl';
import { discountPercent, productImage, rs } from '../../utils/product';

// Sab se zyada discount wale products ke banners (asli discount database ke price se nikalta hai).
// Products ki list Home se aati hai, yahan sirf dikhana hai.
function DiscountBanners({ products = [] }) {
  const top = [...products].sort((a, b) => discountPercent(b) - discountPercent(a)).slice(0, 4);
  if (top.length === 0) return null;

  return (
    <section className="container-page pb-14" aria-label="Biggest discounts">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h2 className="section-title">Biggest discounts</h2>
          <p className="mt-1 text-sm text-ink-soft">Real price cuts on products in the store</p>
        </div>
        <Link to="/deals" className="link flex shrink-0 items-center gap-1 py-2 text-sm">
          All deals <FiArrowRight size={16} />
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {top.map((p) => (
          <article key={p._id} className="card hover-lift group flex overflow-hidden">
            <Link to={`/product/${p._id}`} className="relative block w-2/5 shrink-0 overflow-hidden bg-support-soft sm:w-[42%]">
              <img
                src={getImageUrl(productImage(p))}
                alt={p.name}
                loading="lazy"
                className="h-full min-h-[170px] w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <span className="absolute left-3 top-3 rounded-full bg-accent-400 px-3 py-1 text-sm font-bold text-on-accent shadow-card">
                -{discountPercent(p)}%
              </span>
            </Link>
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-2 p-4 sm:p-5">
              {p.brand && <span className="text-xs font-semibold uppercase tracking-wider text-support">{p.brand}</span>}
              <h3 className="line-clamp-2 text-base font-semibold leading-snug sm:text-lg">{p.name}</h3>
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-lg font-bold text-ink">{rs(p.discountPrice)}</span>
                <span className="text-sm text-ink-faint line-through">{rs(p.price)}</span>
              </p>
              <Link to={`/product/${p._id}`} className="btn-primary btn-sm mt-1 self-start">Buy now</Link>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default DiscountBanners;
