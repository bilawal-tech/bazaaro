import { Link } from 'react-router-dom';
import DepartmentImage from '../common/DepartmentImage';

// "Shop by department": gol pictures. Desktop par bayen taraf seedhi list (sticky),
// mobile par upar ek line jo left-right scroll hoti hai.
function DepartmentSidebar({ departments = [], className = '' }) {
  if (departments.length === 0) return null;

  return (
    <nav aria-label="Departments" className={className}>
      <h2 className="section-title mb-3 lg:mb-4">Departments</h2>

      {/* Mobile: ek line */}
      <ul className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-3 lg:hidden [scrollbar-width:none]">
        {departments.map((d) => (
          <li key={d._id} className="w-20 shrink-0 text-center">
            <Link to={`/shop?category=${d._id}`} className="group block">
              <DepartmentImage dept={d} className="mx-auto h-16 w-16 ring-2 ring-line transition group-hover:ring-support" iconSize={24} />
              <span className="mt-2 block text-xs font-medium leading-tight text-ink-soft group-hover:text-ink">{d.name}</span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Desktop: seedhi list */}
      <ul className="hidden max-h-[calc(100vh-9rem)] gap-1 overflow-y-auto pr-1 lg:grid">
        {departments.map((d) => (
          <li key={d._id}>
            <Link
              to={`/shop?category=${d._id}`}
              className="group flex items-center gap-3 rounded-xl p-2 transition hover:bg-paper hover:shadow-card"
            >
              <DepartmentImage dept={d} className="h-12 w-12 ring-2 ring-line transition group-hover:scale-105 group-hover:ring-support" iconSize={20} />
              <span className="text-sm font-medium text-ink-soft transition group-hover:text-ink">{d.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default DepartmentSidebar;
