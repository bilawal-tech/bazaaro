import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

// Page badalte waqt upar patli progress bar (0 -> 80 -> 100). Sirf dikhawa hai, kuch fetch nahi karta.
function TopProgress() {
  const { pathname } = useLocation();
  const [width, setWidth] = useState(0);
  const [visible, setVisible] = useState(false);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    const timers = [];
    const at = (ms, fn) => timers.push(window.setTimeout(fn, ms));
    at(0,   () => { setVisible(true); setWidth(12); });
    at(60,  () => setWidth(70));
    at(350, () => setWidth(100));
    at(650, () => setVisible(false));
    at(900, () => setWidth(0));
    return () => timers.forEach(clearTimeout);
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[80] h-0.5 bg-support transition-all ease-out"
      style={{ width: `${width}%`, opacity: visible ? 1 : 0, transitionDuration: width === 0 ? '0ms' : '300ms' }}
    />
  );
}

export default TopProgress;
