// Password likhte waqt strength bar. Sirf dikhawa hai; asli rules server aur form validation ke hain.
function score(pw) {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 6) s += 1;
  if (pw.length >= 10) s += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s += 1;
  return Math.min(4, s);
}

const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const COLORS = ['bg-line', 'bg-red-500', 'bg-accent-400', 'bg-touch', 'bg-brand-800'];

function PasswordStrength({ password }) {
  const s = score(password);
  if (!password) return null;
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={4} aria-valuenow={s} aria-label="Password strength">
        {[1, 2, 3, 4].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${i <= s ? COLORS[s] : 'bg-line'}`} />
        ))}
      </div>
      <p className="mt-1 text-xs text-ink-soft">{LABELS[s]}</p>
    </div>
  );
}

export default PasswordStrength;
