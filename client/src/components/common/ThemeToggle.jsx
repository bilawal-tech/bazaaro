import { FiSun, FiMoon } from 'react-icons/fi';
import { useTheme } from '../../theme/ThemeContext';

// Sun/moon button. Icon ghoom kar badalta hai. Admin pages par nahi dikhta (wahan light hi hai).
function ThemeToggle({ className = '' }) {
  const { theme, toggle, locked } = useTheme();
  if (locked) return null;
  const dark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={dark}
      title={dark ? 'Light mode' : 'Dark mode'}
      className={`relative h-10 w-10 overflow-hidden rounded-lg text-ink transition hover:bg-surface ${className}`}
    >
      <FiSun
        size={20}
        className={`absolute inset-0 m-auto transition-all duration-500 ${dark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'}`}
      />
      <FiMoon
        size={20}
        className={`absolute inset-0 m-auto transition-all duration-500 ${dark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'}`}
      />
    </button>
  );
}

export default ThemeToggle;
