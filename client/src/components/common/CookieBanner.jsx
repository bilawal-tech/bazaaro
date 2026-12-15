import { useState } from 'react';
import { CONSENT_KEY, hasChosen } from '../../utils/consent';

function CookieBanner() {
  const [open, setOpen] = useState(() => !hasChosen());

  const choose = (value) => {
    try { localStorage.setItem(CONSENT_KEY, value); } catch { /* ignore */ }
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie notice"
      className="fixed inset-x-3 bottom-3 z-[70] mx-auto max-w-2xl animate-slide-up rounded-2xl border border-line bg-paper p-4 shadow-pop sm:bottom-5 sm:p-5"
    >
      <p className="text-sm leading-relaxed text-ink-soft">
        We use cookies and local storage to keep you signed in, remember your cart and count anonymous page views.
        Choose <span className="font-medium text-ink">Essential only</span> to turn off the page-view counting.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        <button type="button" onClick={() => choose('essential')} className="btn-secondary btn-sm">Essential only</button>
        <button type="button" onClick={() => choose('all')} className="btn-primary btn-sm">Accept all</button>
      </div>
    </div>
  );
}

export default CookieBanner;
