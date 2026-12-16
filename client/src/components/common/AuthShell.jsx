import { Link } from 'react-router-dom';
import { LuShirt, LuSmartphone, LuShoppingBasket, LuSparkles, LuTruck } from 'react-icons/lu';
import { LogoMark } from './Logo';

const POINTS = [
  { icon: LuShoppingBasket, text: '14 departments, one cart' },
  { icon: LuTruck, text: 'Cash on delivery, free over Rs. 1,000' },
  { icon: LuSparkles, text: 'Real discounts on real products' },
];

// Login / Register / Password pages ka frame. Bade screen par bayen taraf rangeen panel,
// dayen taraf form ka card. Chhote screen par sirf card.
function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid min-h-[78vh] w-full max-w-6xl items-stretch gap-0 px-4 py-8 sm:py-12 lg:grid-cols-2 lg:gap-10">

      {/* Side panel */}
      <aside className="relative hidden overflow-hidden rounded-3xl bg-brand-800 p-10 text-on-brand lg:flex lg:flex-col lg:justify-between animate-fade-in">
        <LuShirt aria-hidden="true" className="absolute -right-10 top-10 h-56 w-56 text-on-brand/10" />
        <LuSmartphone aria-hidden="true" className="absolute -bottom-8 left-6 h-44 w-44 -rotate-12 text-on-brand/10" />
        <div className="relative">
          <span className="inline-block rounded-2xl bg-paper p-2 shadow-card"><LogoMark size={40} /></span>
          <h2 className="mt-8 font-display text-4xl font-semibold leading-tight text-on-brand">Everyday products,<br />one store.</h2>
          <p className="mt-3 max-w-sm text-on-brand/80">Sign in to track your orders, save your cart and check out faster.</p>
        </div>
        <ul className="relative mt-10 space-y-3">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm font-medium">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-on-brand/15"><Icon size={18} /></span>
              {text}
            </li>
          ))}
        </ul>
      </aside>

      {/* Form */}
      <div className="flex items-center justify-center">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-6 flex flex-col items-center text-center lg:items-start lg:text-left">
            <Link to="/" aria-label="Bazaaro home" className="lg:hidden">
              <LogoMark size={44} />
            </Link>
            <h1 className="mt-4 font-display text-3xl font-semibold lg:mt-0">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-ink-soft">{subtitle}</p>}
          </div>

          <div className="card p-6 sm:p-8">{children}</div>

          {footer && <p className="mt-5 text-center text-sm text-ink-soft">{footer}</p>}
        </div>
      </div>
    </div>
  );
}

export default AuthShell;
