import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiTag } from 'react-icons/fi';
import API from '../../services/api';
import { selectCategories } from '../../redux/slices/categorySlice';
import { DEAL_GROUPS } from '../../config/heroSlides';
import { onSale, discountPercent } from '../../utils/product';
import ProductCard from '../../components/products/ProductCard';
import { HOME_GRID } from '../../components/products/productGrid';
import { ProductGridSkeleton } from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import { ErrorState } from '../../components/common/StateViews';

// Sale wale products. ?group=wear|electronics|crockery se ek group, warna sab departments.
// (Bundle deals, jaise pant + shirt + shoes, baad ke patch mein aayenge.)
function DealsPage() {
  const [params, setParams] = useSearchParams();
  const group = DEAL_GROUPS.find((g) => g.key === params.get('group'));
  const categories = useSelector(selectCategories) || [];

  const [products, setProducts] = useState([]);
  const [state, setState] = useState('loading'); // loading | ok | error
  const [reload, setReload] = useState(0);

  const catKey = categories.map((c) => c._id).join(',');
  const groupKey = group?.key || 'all';

  useEffect(() => {
    let cancelled = false;
    const ids = group
      ? categories.filter((c) => group.slugs.includes(c.slug)).map((c) => c._id)
      : [null];

    const run = async () => {
      setState('loading');
      try {
        const lists = await Promise.all(
          ids.map((id) => API.get(`/products?page=1&limit=48&sortby=-createdAt${id ? `&category=${id}` : ''}`)),
        );
        if (cancelled) return;
        const merged = lists.flatMap(({ data }) => data.products || []).filter(onSale);
        merged.sort((a, b) => discountPercent(b) - discountPercent(a));
        setProducts(merged);
        setState('ok');
      } catch {
        if (!cancelled) setState('error');
      }
    };
    run();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupKey, catKey, reload]);

  const tab = (active) =>
    `rounded-full px-4 py-2 text-sm font-medium transition ${
      active ? 'bg-brand-800 text-on-brand' : 'border border-line bg-paper text-ink-soft hover:border-brand-700 hover:text-brand-700'
    }`;

  return (
    <div className="container-page py-10">
      <h1 className="page-title">Deals</h1>
      <p className="mt-1 text-sm text-ink-soft">Products with a lower price right now, biggest discount first.</p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={tab(!group)} onClick={() => setParams({})}>All</button>
        {DEAL_GROUPS.map((g) => (
          <button key={g.key} type="button" className={tab(group?.key === g.key)} onClick={() => setParams({ group: g.key })}>
            {g.title.replace(' deals', '')}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {state === 'loading' && <ProductGridSkeleton count={8} />}
        {state === 'error' && (
          <ErrorState title="Could not load deals" message="Please check your connection and try again." onRetry={() => setReload((n) => n + 1)} />
        )}
        {state === 'ok' && products.length === 0 && (
          <EmptyState icon={<FiTag size={28} />} title="No deals here right now" text="Check back soon, or look at everything in the store.">
            <Link to="/shop" className="btn-primary">Shop all</Link>
          </EmptyState>
        )}
        {state === 'ok' && products.length > 0 && (
          <div className={`${HOME_GRID} animate-fade-in`}>
            {products.map((p) => <ProductCard key={p._id} product={p} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export default DealsPage;
