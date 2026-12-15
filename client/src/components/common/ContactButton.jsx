import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMessageCircle, FiX, FiMail, FiPhone, FiPackage } from 'react-icons/fi';

// Niche-left mein floating "Help" button. Contact details client/.env se aate hain
// (VITE_SUPPORT_EMAIL, VITE_SUPPORT_PHONE, VITE_SUPPORT_WHATSAPP). Jo set nahi wo dikhta nahi.
const email = import.meta.env.VITE_SUPPORT_EMAIL;
const phone = import.meta.env.VITE_SUPPORT_PHONE;
const whatsapp = import.meta.env.VITE_SUPPORT_WHATSAPP;

function ContactButton() {
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onClick = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const row = 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink transition hover:bg-surface';

  return (
    <div ref={box} className="fixed bottom-5 left-5 z-40">
      {open && (
        <div className="absolute bottom-14 left-0 w-64 origin-bottom-left animate-pop-in rounded-2xl border border-line bg-paper p-2 shadow-pop">
          <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">Need help?</p>
          <Link to="/orders" onClick={() => setOpen(false)} className={row}>
            <FiPackage size={16} className="text-support" /> Track my order
          </Link>
          {whatsapp && (
            <a href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer" className={row}>
              <FiMessageCircle size={16} className="text-support" /> WhatsApp us
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className={row}>
              <FiMail size={16} className="text-support" /> {email}
            </a>
          )}
          {phone && (
            <a href={`tel:${phone.replace(/\s/g, '')}`} className={row}>
              <FiPhone size={16} className="text-support" /> {phone}
            </a>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close help' : 'Help and contact'}
        aria-expanded={open}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-400 text-on-accent shadow-pop transition hover:-translate-y-1 hover:bg-accent-500"
      >
        {open ? <FiX size={20} /> : <FiMessageCircle size={20} />}
      </button>
    </div>
  );
}

export default ContactButton;
