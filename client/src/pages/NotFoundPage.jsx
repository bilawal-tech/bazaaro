import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiSearch } from 'react-icons/fi';
import { selectCategories } from '../redux/slices/categorySlice';
import { lookFor } from '../config/departments';

function NotFoundPage() {
  const navigate = useNavigate();
  const categories = useSelector(selectCategories) || [];
  const [term, setTerm] = useState('');
  const departments = categories.filter((c) => c.isDepartment).slice(0, 8);

  const search = (e) => {
    e.preventDefault();
    const t = term.trim();
    if (t) navigate(`/shop?search=${encodeURIComponent(t)}`);
  };

  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p aria-hidden="true" className="animate-fade-up font-display text-[7rem] font-semibold leading-none text-support/80 sm:text-[9rem]">404</p>
      <h1 className="mt-2 animate-fade-up text-3xl font-semibold sm:text-4xl" style={{ animationDelay: '80ms' }}>Page not found</h1>
      <p className="mt-3 max-w-md animate-fade-up text-ink-soft" style={{ animationDelay: '140ms' }}>
        The page you are looking for does not exist or may have been moved. Try a search or pick a department.
      </p>

      <form onSubmit={search} role="search" className="relative mt-7 w-full max-w-md animate-fade-up" style={{ animationDelay: '200ms' }}>
        <FiSearch size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search products" aria-label="Search products" className="input pl-9" />
      </form>

      {departments.length > 0 && (
        <ul className="mt-5 flex max-w-xl flex-wrap justify-center gap-2">
          {departments.map((d) => {
            const { icon: Icon } = lookFor(d.slug);
            return (
              <li key={d._id}>
                <Link to={`/department/${d.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3.5 py-2 text-sm font-medium text-ink-soft transition hover:border-brand-700 hover:text-brand-700">
                  <Icon size={15} /> {d.name}
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">Go to home</Link>
        <Link to="/shop" className="btn-secondary">Browse the shop</Link>
      </div>
    </div>
  );
}

export default NotFoundPage;
