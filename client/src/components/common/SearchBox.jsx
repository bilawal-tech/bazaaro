import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { FiSearch, FiX, FiArrowRight } from 'react-icons/fi';
import API from '../../services/api';
import { selectCategories } from '../../redux/slices/categorySlice';
import { getImageUrl } from '../../utils/imageUrl';
import { productImage, rs, onSale } from '../../utils/product';
import { lookFor } from '../../config/departments';

// Navbar ka search: likhte hi products aur departments ki suggestions (250ms ruk kar).
// Up/Down se chuno, Enter se kholo, Esc se band. Enter bina chune = poore results (/shop?search=).
function SearchBox({ value, onChange, onSubmit, onNavigate, placeholder, className = '' }) {
  const navigate = useNavigate();
  const categories = useSelector(selectCategories) || [];
  const box = useRef(null);
  const term = value.trim();

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState({ term: '', items: [] });

  useEffect(() => {
    if (term.length < 2) return undefined;
    let cancelled = false;
    const t = window.setTimeout(() => {
      API.get(`/products?page=1&limit=5&search=${encodeURIComponent(term)}`)
        .then(({ data }) => { if (!cancelled) setResult({ term, items: data.products || [] }); })
        .catch(() => { if (!cancelled) setResult({ term, items: [] }); });
    }, 250);
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [term]);

  useEffect(() => {
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const lower = term.toLowerCase();
  const depts = term.length >= 2
    ? categories.filter((c) => c.name.toLowerCase().includes(lower)).slice(0, 2)
    : [];
  const products = result.term === term ? result.items : [];
  const loading = term.length >= 2 && result.term !== term;

  // Ek hi list: pehle departments phir products
  const rows = [
    ...depts.map((d) => ({ key: `d-${d._id}`, type: 'dept', d, to: `/department/${d.slug}` })),
    ...products.map((p) => ({ key: `p-${p._id}`, type: 'product', p, to: `/product/${p._id}` })),
  ];
  const show = open && term.length >= 2;

  const go = (to) => {
    setOpen(false);
    setActive(-1);
    onChange('');
    onNavigate?.();
    navigate(to);
  };

  const onKeyDown = (e) => {
    if (!show) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(rows.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
    else if (e.key === 'Escape') { setOpen(false); }
    else if (e.key === 'Enter' && active >= 0 && rows[active]) { e.preventDefault(); go(rows[active].to); }
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      <form
        onSubmit={(e) => { setOpen(false); setActive(-1); onSubmit(e); }}
        role="search"
        className="relative"
      >
        <FiSearch size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
        <input
          type="search"
          value={value}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label="Search products"
          role="combobox"
          aria-expanded={show}
          aria-autocomplete="list"
          autoComplete="off"
          className="input pl-9 pr-9"
        />
        {value && (
          <button type="button" onClick={() => { onChange(''); setOpen(false); }} aria-label="Clear search"
            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-ink-faint hover:bg-surface hover:text-ink">
            <FiX size={15} />
          </button>
        )}
      </form>

      {show && (
        <div role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 max-h-[70vh] animate-pop-in overflow-y-auto rounded-xl border border-line bg-paper p-1.5 shadow-pop">
          {loading && rows.length === 0 && <p className="px-3 py-3 text-sm text-ink-soft">Searching…</p>}
          {!loading && rows.length === 0 && <p className="px-3 py-3 text-sm text-ink-soft">No matches for “{term}”.</p>}

          {rows.map((r, i) => (
            <button
              key={r.key}
              type="button"
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => go(r.to)}
              className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition ${i === active ? 'bg-surface' : ''}`}
            >
              {r.type === 'dept' ? (
                <>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${lookFor(r.d.slug).color}22`, color: lookFor(r.d.slug).color }}>
                    {(() => { const Icon = lookFor(r.d.slug).icon; return <Icon size={18} />; })()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.d.name}</span>
                    <span className="text-xs text-ink-faint">Department</span>
                  </span>
                </>
              ) : (
                <>
                  <img src={getImageUrl(productImage(r.p))} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-surface object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.p.name}</span>
                    <span className="text-xs text-ink-faint">{r.p.brand}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold">{rs(onSale(r.p) ? r.p.discountPrice : r.p.price)}</span>
                </>
              )}
            </button>
          ))}

          <button
            type="button"
            onClick={() => go(`/shop?search=${encodeURIComponent(term)}`)}
            className="mt-1 flex w-full items-center justify-between rounded-lg border-t border-line px-3 py-2.5 text-sm font-medium text-brand-700 hover:bg-surface"
          >
            See all results for “{term}” <FiArrowRight size={15} />
          </button>
        </div>
      )}
    </div>
  );
}

export default SearchBox;
