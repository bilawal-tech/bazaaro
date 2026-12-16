import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronLeft, FiChevronRight, FiArrowRight } from 'react-icons/fi';
import { HERO_SLIDES } from '../../config/heroSlides';
import { lookFor, heroImagePath } from '../../config/departments';

// Har banner mein text ki jagah alag hai (config/heroSlides.js mein align).
// 4 banners ka slider: har banner ka apna text aur button (us department par). 6 second par khud badalta hai,
// mouse upar ho ya tab chhupa ho to ruk jata hai. Left/right arrow keys aur dots se bhi chalta hai.
const ALIGN = {
  left:   'max-w-xl items-start justify-center text-left',
  right:  'ml-auto max-w-xl items-end justify-center text-right',
  center: 'mx-auto max-w-2xl items-center justify-center text-center',
  bottom: 'max-w-xl items-start justify-end pb-14 text-left sm:pb-16',
};

function HeroBanners({ categories = [] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [noImage, setNoImage] = useState({});
  const count = HERO_SLIDES.length;

  const go = useCallback((i) => setIndex((i + count) % count), [count]);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (paused || reduce) return undefined;
    const t = window.setInterval(() => setIndex((i) => (i + 1) % count), 6000);
    return () => window.clearInterval(t);
  }, [paused, count]);

  const linkFor = (slug) => {
    const cat = categories.find((c) => c.slug === slug);
    return cat ? `/shop?category=${cat._id}` : '/shop';
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured departments"
      className="container-page pt-5"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      }}
    >
      <div className="relative overflow-hidden rounded-2xl shadow-card">
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {HERO_SLIDES.map((s, i) => {
            const { icon: Icon, color } = lookFor(s.slug);
            const img = heroImagePath(s.slug);
            return (
              <div
                key={s.slug}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={i !== index}
                className="relative min-h-[300px] w-full shrink-0 text-white sm:min-h-[380px]"
                style={{ background: `linear-gradient(120deg, ${color}, color-mix(in srgb, ${color} 45%, #000))` }}
              >
                {!noImage[s.slug] && (
                  <img
                    src={img}
                    alt=""
                    onError={() => setNoImage((m) => ({ ...m, [s.slug]: true }))}
                    className="absolute inset-0 h-full w-full object-cover opacity-45"
                  />
                )}
                <Icon
                  aria-hidden="true"
                  className={`absolute -bottom-10 h-64 w-64 text-white/10 sm:h-80 sm:w-80 ${
                    s.align === 'right' ? '-left-6' : s.align === 'center' ? 'left-1/2 -translate-x-1/2 opacity-60' : '-right-6'
                  }`}
                />
                <div className={`relative flex h-full min-h-[300px] flex-col gap-4 px-6 py-10 sm:min-h-[380px] sm:px-12 ${ALIGN[s.align || 'left']}`}>
                  <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider backdrop-blur-sm">
                    {s.kicker}
                  </span>
                  <h2 key={index === i ? 'on' : 'off'} className={`font-display text-3xl font-semibold leading-tight text-white sm:text-5xl ${index === i ? 'animate-fade-up' : ''}`}>
                    {s.title}
                  </h2>
                  <p className="max-w-md text-base text-white/90 sm:text-lg">{s.text}</p>
                  <Link
                    to={linkFor(s.slug)}
                    tabIndex={i === index ? 0 : -1}
                    className="btn mt-1 bg-white px-6 py-3 text-base text-slate-900 shadow-pop hover:-translate-y-px hover:bg-white/90"
                  >
                    {s.cta} <FiArrowRight size={18} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <button type="button" onClick={() => go(index - 1)} aria-label="Previous banner"
          className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50 sm:flex">
          <FiChevronLeft size={22} />
        </button>
        <button type="button" onClick={() => go(index + 1)} aria-label="Next banner"
          className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50 sm:flex">
          <FiChevronRight size={22} />
        </button>

        <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-2">
          {HERO_SLIDES.map((s, i) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => go(i)}
              aria-label={`Show banner ${i + 1}`}
              aria-current={i === index}
              className={`h-2 rounded-full bg-white transition-all duration-300 ${i === index ? 'w-7 opacity-100' : 'w-2 opacity-50 hover:opacity-80'}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export default HeroBanners;
