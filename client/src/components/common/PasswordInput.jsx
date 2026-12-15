import { forwardRef, useState } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';

// Password box jis mein "dikhao / chhupao" ki eye button hai.
// <input> ki saari props (register, id, autoComplete, className...) seedhi aage chali jati hain.
const PasswordInput = forwardRef(function PasswordInput({ className = 'input', ...props }, ref) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        ref={ref}
        {...props}
        type={visible ? 'text' : 'password'}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-faint transition hover:bg-surface hover:text-ink"
      >
        {visible ? <FiEyeOff size={17} /> : <FiEye size={17} />}
      </button>
    </div>
  );
});

export default PasswordInput;
