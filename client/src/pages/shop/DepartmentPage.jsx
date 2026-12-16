import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FiClock, FiTag, FiPackage } from 'react-icons/fi';
import API from '../../services/api';
import { getAllCategories, selectCategories, selectCatLoading } from '../../redux/slices/categorySlice';
import { onSale, discountPercent, rs } from '../../utils/product';
import { formatDate } from '../../utils/formatDate';
import DepartmentImage from '../../components/common/DepartmentImage';
import ProductCard from '../../components/products/ProductCard';
import { SHOP_GRID } from '../../components/products/productGrid';
import { ProductGridSkeleton, Skeleton } from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/StateViews';

const SORTS = [
  { label: 'Latest',             value: 'latest' },
  { label: 'Price: low to high', value: 'low' },
  { label: 'Price: high to low', value: 'high' },
  { label: 'Biggest discount',   value: 'discount' },
];

const price = (p) => (onSale(p) ? p.discountPrice : p.price);

function sortProducts(list, sort) {
  const a = [...list];
  if (sort === 'low') a.sort((x, y) => price(x) - price(y));
  if (sort === 'high') a.sort((x, y) => price(y) - price(x));
  if (sort === 'discount') a.sort((x, y) => discountPercent(y) - discountPercent(x));
  return a; // latest: server ka order (naye pehle)
}

// Department page: upar brand slider (All | Samsung | iPhone | Oppo ...). Brand badalne par
// neeche ke products aur brand ki info animation ke saath badal jate hain.
// Brands products ke `brand` field se aate hain.
function DepartmentPage() {
  const { slug } = useParams();
  const dispatch = useDispatch();
  const categories = useSelector(selectCategories) || [];
  const catLoading = useSelector(selectCatLoading);
  const [params, setParams] = useSearchParams();
  const brand = params.get('brand') || '';
  const sort = params.get('sort') || 'latest';

  const dept = categories.find((c) => c.slug === slug);

  // Fetch ka nateeja apni key ke saath rakhte hain; key badle to "loading" khud ban jata hai
  const [result, setResult] = useState({ key: '', products: [], error: false });
  const [reload, setReload] = useState(0);
  const fetchKey = dept ? `${dept._id}|${reload}` : '';
  const state = result.key !== fetchKey ? 'loading' : result.error ? 'error' : 'ok';
  const products = useMemo(() => (result.key === fetchKey ? result.products : []), [result, fetchKey]);

  useEffect(() => { if (categories.length === 0) dispatch(getAllCategories()); }, [dispatch, categories.length]);

  useEffect(() => {
    if (!dept) return undefined;
    let cancelled = false;
    const key = `${dept._id}|${reload}`;
    API.get(`/products?page=1&limit=100&sortby=-createdAt&category=${dept._id}`)
      .then(({ data }) => { if (!cancelled) setResult({ key, products: data.products || [], error: false }); })
      .catch(() => { if (!cancelled) setResult({ key, products: [], error: true }); });
    return () => { cancelled = true; };
  }, [dept, reload]);

  // Brands: jin ke zyada products wo pehle
  const brands = useMemo(() => {
    const map = new Map();
    products.forEach((p) => {
      const b = (p.brand || '').trim();
      if (b) map.set(b, (map.get(b) || 0) + 1);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
  }, [products]);

  const shown = useMemo(
    () => sortProducts(brand ? products.filter((p) => p.brand === brand) : products, sort),
    [products, brand, sort],
  );

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  // Brand ki info (products, sab se sasta, sale kitne)
  const info = useMemo(() => {
    const list = brand ? products.filter((p) => p.brand === brand) : products;
    if (list.length === 0) return null;
    return {
      count: list.length,
      from: Math.min(...list.map(price)),
      sale: list.filter(onSale).length,
      updated: list.reduce((m, p) => (p.updatedAt && p.updatedAt > m ? p.updatedAt : m), ''),
    };
  }, [products, brand]);

  if (!dept && catLoading !== false && categories.length === 0) {
    return (
      <div className="container-page py-8">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="mt-6"><ProductGridSkeleton count={8} /></div>
      </div>
    );
  }

  if (!dept) {
    return (
      <div className="container-page">
        <ErrorState
          title="Department not found"
          message="This department does not exist or was removed."
          onRetry={() => { window.location.assign('/shop'); }}
          retryLabel="Go to shop"
        />
      </div>
    );
  }

  const pill = (active) =>
    `relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-semibold transition-all duration-300 ${
      active
        ? 'bg-brand-800 text-on-brand shadow-card scale-105'
        : 'border border-line bg-paper text-ink-soft hover:border-brand-700 hover:text-brand-700'
    }`;

  return (
    <div data-dept={dept.theme || 'default'}>
      <div className="container-page py-8">

        {/* Header */}
        <header className="animate-fade-up overflow-hidden rounded-2xl bg-support-soft p-5 sm:p-8">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-ink-soft">
            <Link to="/" className="hover:text-ink">Home</Link> / <Link to="/shop" className="hover:text-ink">Shop</Link> / <span className="text-ink">{dept.name}</span>
          </nav>
          <div className="flex items-center gap-4 sm:gap-6">
            <DepartmentImage dept={dept} className="h-20 w-20 sm:h-28 sm:w-28" iconSize={40} />
            <div className="min-w-0">
              <h1 className="page-title sm:text-4xl">{dept.name}</h1>
              {dept.tagline && <p className="mt-1 text-sm text-ink-soft sm:text-base">{dept.tagline}</p>}
            </div>
          </div>

          {/* Brand slider */}
          {brands.length > 0 && (
            <div className="mt-6">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-support">Shop by brand</p>
              <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 py-2 [scrollbar-width:none]" aria-label="Brands">
                <li><button type="button" onClick={() => setParam('brand', '')} className={pill(!brand)} aria-pressed={!brand}>All brands</button></li>
                {brands.map((b) => (
                  <li key={b.name}>
                    <button type="button" onClick={() => setParam('brand', b.name)} className={pill(brand === b.name)} aria-pressed={brand === b.name}>
                      {b.name}
                      <span className={`rounded-full px-1.5 text-xs ${brand === b.name ? 'bg-on-brand/20' : 'bg-surface text-ink-faint'}`}>{b.count}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </header>

        {/* Brand info + sort */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div key={brand || 'all'} className="animate-fade-up">
            <h2 className="text-lg font-semibold">{brand || `All ${dept.name}`}</h2>
            {info && (
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
                <span className="inline-flex items-center gap-1"><FiPackage size={14} /> {info.count} {info.count === 1 ? 'product' : 'products'}</span>
                <span>from {rs(info.from)}</span>
                {info.sale > 0 && <span className="inline-flex items-center gap-1 text-support"><FiTag size={14} /> {info.sale} on sale</span>}
                {info.updated && <span className="inline-flex items-center gap-1"><FiClock size={14} /> Updated {formatDate(info.updated)}</span>}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="dept-sort" className="hidden text-sm text-ink-soft sm:block">Sort by</label>
            <select id="dept-sort" value={sort} onChange={(e) => setParam('sort', e.target.value === 'latest' ? '' : e.target.value)} className="input w-auto cursor-pointer py-2">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>

        {/* Products */}
        <div className="mt-5">
          {state === 'loading' && <ProductGridSkeleton count={8} />}
          {state === 'error' && (
            <ErrorState title="Could not load products" message="Please check your connection and try again." onRetry={() => setReload((n) => n + 1)} />
          )}
          {state === 'ok' && shown.length === 0 && (
            <EmptyState icon={<FiPackage size={28} />} title="No products here yet" text="New products for this department are on the way.">
              <Link to="/shop" className="btn-primary">Shop all</Link>
            </EmptyState>
          )}
          {state === 'ok' && shown.length > 0 && (
            <div key={`${brand}|${sort}`} className={SHOP_GRID.replace('md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', 'md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5')}>
              {shown.map((p, i) => (
                <div key={p._id} className="animate-fade-up" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default DepartmentPage;
