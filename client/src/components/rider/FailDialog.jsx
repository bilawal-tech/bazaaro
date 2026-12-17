import { useEffect, useState } from 'react';

// "Delivery failed" ka popup: rider ko wajah likhni parti hai (3 se 200 harf).
function FailDialog({ open, busy, onSubmit, onClose }) {
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const valid = reason.trim().length >= 3;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 animate-fade-in bg-black/50 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="fail-title"
        className="card relative w-full max-w-sm animate-pop-in p-6 shadow-pop"
        onSubmit={(e) => { e.preventDefault(); if (valid && !busy) onSubmit(reason.trim()); }}
      >
        <h2 id="fail-title" className="text-lg font-semibold">Delivery failed</h2>
        <p className="mt-2 text-sm text-ink-soft">Tell the admin what happened, so the order can be sent again.</p>
        <label htmlFor="fail-reason" className="label mt-4">Reason</label>
        <textarea
          id="fail-reason"
          className="input min-h-[5rem]"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          placeholder="Customer not home, wrong address..."
          autoFocus
        />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={!valid || busy} className="btn-danger">Mark failed</button>
        </div>
      </form>
    </div>
  );
}

export default FailDialog;
