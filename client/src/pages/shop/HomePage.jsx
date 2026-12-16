import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { FiTruck, FiDollarSign, FiPackage, FiArrowRight, FiSearch, FiShoppingCart } from 'react-icons/fi';
import {
  getAllProducts,
  selectProducts,
  selectLoading,
  selectTotalProducts,
} from '../../redux/slices/productSlice';
import { selectCategories } from '../../redux/slices/categorySlice';
import { selectUser } from '../../redux/slices/authSlice';
import ProductCard from '../../components/products/ProductCard';
import { HOME_GRID } from '../../components/products/productGrid';
import { ProductGridSkeleton } from '../../components/common/Skeleton';
import EmptyState from '../../components/common/EmptyState';
import API from '../../services/api';
import { onSale } from '../../utils/product';
import HeroBanners from '../../components/home/HeroBanners';
import DepartmentSidebar from '../../components/home/DepartmentSidebar';
import DiscountBanners from '../../components/home/DiscountBanners';
import DealGroups from '../../components/home/DealGroups';

const STEPS = [
  { icon: <FiSearch size={20} />,       title: 'Choose',  text: 'Browse the store and pick what you like.' },
  { icon: <FiShoppingCart size={20} />, title: 'Order',   text: 'Add to cart and enter your delivery address.' },
  { icon: <FiDollarSign size={20} />,   title: 'Pay on delivery', text: 'Pay cash when your order arrives.' },
];

function HomePage() {
  const dispatch      = useDispatch();
  const products      = useSelector(selectProducts);
  const loading       = useSelector(selectLoading);
  const totalProducts = useSelector(selectTotalProducts);
  const categories    = useSelector(selectCategories);
  const user          = useSelector(selectUser);

  // Departments (seedDepartments chalane ke baad). Seed na hua ho to saari categories dikhao.
  const departments = (() => {
    const list = categories || [];
    const deps = list.filter((c) => c.isDepartment);
    return deps.length > 0 ? deps : list;
  })();

  // Pehli fetch ke baad hi "No products" dikhao, warna pehle frame par jhalak aati hai
  const [loaded, setLoaded]   = useState(false);
  const [deals, setDeals]       = useState([]);
  const [topRated, setTopRated]  = useState([]);

  useEffect(() => {
    dispatch(getAllProducts({ limit: 8 })).finally(() => setLoaded(true));
  }, [dispatch]);

  // Deals aur top rated: server par discount filter nahi, is liye taaza products mein se
  // discount wale chun lete hain. Fail ho to section bas chhup jata hai.
  useEffect(() => {
    let cancelled = false;
    API.get('/products?page=1&limit=24&sortby=-createdAt')
      .then(({ data }) => { if (!cancelled) setDeals((data.products || []).filter(onSale)); })
      .catch(() => {});
    API.get('/products?page=1&limit=8&sortby=-ratings')
      .then(({ data }) => { if (!cancelled) setTopRated((data.products || []).filter(p => p.numReviews > 0).slice(0, 4)); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Sirf wo baatein jo store mein sach mein hain:
  // product count database se, delivery rule Order model se (1000 se upar free), COD checkout par.
  const highlights = [
    { icon: <FiTruck size={20} />,      title: 'Free delivery',    text: 'On orders over Rs. 1,000' },
    { icon: <FiDollarSign size={20} />, title: 'Cash on delivery', text: 'Pay when your order arrives' },
    totalProducts > 0 && {
      icon: <FiPackage size={20} />,
      title: `${totalProducts} products`,
      text: 'In the store right now',
    },
  ].filter(Boolean);

  return (
    <div>

      {/* Hero: 4 banners */}
      <HeroBanners categories={categories || []} />

      {/* Store ki 3 baatein */}
      <section className="container-page pt-5" aria-label="Store highlights">
        <ul className="grid gap-3 sm:grid-cols-3">
          {highlights.map((h) => (
            <li key={h.title} className="card flex items-center gap-3 p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-support-soft text-support">
                {h.icon}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{h.title}</p>
                <p className="text-xs text-ink-soft">{h.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Featured products */}
      <section className="container-page grid gap-8 py-12 lg:grid-cols-[15rem_1fr] lg:py-14">
        <DepartmentSidebar departments={departments} className="lg:sticky lg:top-28 lg:self-start" />
        <div className="min-w-0">
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <h2 className="section-title">Featured products</h2>
            <p className="mt-1 text-sm text-ink-soft">Latest additions to the store</p>
          </div>
          <Link to="/shop" className="link flex shrink-0 items-center gap-1 py-2 text-sm">
            View all <FiArrowRight size={16} />
          </Link>
        </div>

        {!loaded || (loading && !products?.length) ? (
          <ProductGridSkeleton count={8} />
        ) : products && products.length > 0 ? (
          <div className={HOME_GRID}>
            {products.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        ) : (
          <EmptyState icon={<FiPackage size={28} />} title="No products yet" text="New products are on the way. Please check back soon." />
        )}
        </div>
      </section>

      {/* Discount banners (asli discount wale products) */}
      <DiscountBanners products={deals} />

      {/* Top rated */}
      {topRated.length > 0 && (
        <section className="container-page pb-14">
          <div className="mb-6">
            <h2 className="section-title">Top rated</h2>
            <p className="mt-1 text-sm text-ink-soft">Highest rated by customers</p>
          </div>
          <div className={HOME_GRID}>
            {topRated.map((product) => <ProductCard key={product._id} product={product} />)}
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="bg-surface">
        <div className="container-page py-14">
          <h2 className="section-title mb-8 text-center">How it works</h2>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="card flex flex-col items-center p-6 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-800">
                  {step.icon}
                </span>
                <p className="mt-4 text-sm font-medium text-ink-faint">Step {i + 1}</p>
                <h3 className="mt-1 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-1 text-sm text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Sign-up banner: sirf unko jinhon ne account nahi banaya */}
      {!user && (
        <section className="container-page py-14">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-brand-800 p-8 sm:flex-row sm:items-center md:p-10">
            <div>
              <h2 className="text-2xl font-semibold text-on-brand">Create an account to place orders</h2>
              <p className="mt-2 text-brand-200">Track every order from your profile.</p>
            </div>
            <Link to="/register" className="btn-accent btn-lg shrink-0">Create account</Link>
          </div>
        </section>
      )}

      {/* Footer se pehle: 3 deal dabbe */}
      <DealGroups />
    </div>
  );
}

export default HomePage;
