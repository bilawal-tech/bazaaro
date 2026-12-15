import { useEffect, useState } from 'react';
import { FiArrowUp } from 'react-icons/fi';

// 500px neeche jane ke baad niche-right mein dikhta hai, click par smooth upar le jata hai.
function BackToTop() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 500);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      tabIndex={show ? 0 : -1}
      className={`fixed bottom-5 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-brand-800 text-on-brand shadow-pop transition-all duration-300 hover:-translate-y-1 hover:bg-brand-700 ${
        show ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0'
      }`}
    >
      <FiArrowUp size={20} />
    </button>
  );
}

export default BackToTop;
