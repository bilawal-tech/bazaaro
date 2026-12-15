import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Light / dark theme.
// - Choice localStorage mein 'theme' key par save hoti hai (try/catch: private window mein bhi chale).
// - Kuch save na ho to device ki setting (prefers-color-scheme) follow hoti hai.
// - /admin pages hamesha light rehte hain (admin redesign tak), isliye wahan toggle nahi dikhta.
const ThemeContext = createContext({ theme: 'light', toggle: () => {}, locked: false });

function readSaved() {
  try {
    const t = localStorage.getItem('theme');
    if (t === 'dark' || t === 'light') return t;
  } catch { /* ignore */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const { pathname } = useLocation();
  const [mode, setMode] = useState(readSaved);
  const locked = pathname.startsWith('/admin');
  const theme = locked ? 'light' : mode;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#181538' : '#F3EBDD');
  }, [theme]);

  const toggle = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-fade');
    window.setTimeout(() => root.classList.remove('theme-fade'), 450);
    setMode((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const value = useMemo(() => ({ theme, toggle, locked }), [theme, toggle, locked]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  return useContext(ThemeContext);
}
