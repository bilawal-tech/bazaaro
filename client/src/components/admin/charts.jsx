import { useRef, useState } from 'react';
import { shortRs } from '../../utils/shortRs';

// Chhote SVG charts (koi chart library nahi). Sab par mouse/keyboard se hover stats aate hain.
// Rang CSS variables se: cobalt (brand) aur terracotta (accent).

const brand = 'rgb(var(--brand-800))';

const niceMax = (max) => {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const n = max / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
};

// ── Sparkline: KPI card ke andar chhoti line ──
export function Sparkline({ values = [], color = brand, height = 32 }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const w = 100;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${height - 3 - (v / max) * (height - 6)}`);
  return (
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="h-8 w-full" aria-hidden="true">
      <polyline points={pts.join(' ')} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

// ── Area chart: roz ka data, hover par tooltip ──
export function AreaChart({ data = [], valueKey = 'revenue', format = (v) => v, color = brand, label = 'Chart' }) {
  const wrap = useRef(null);
  const [hover, setHover] = useState(null);
  const W = 640;
  const H = 220;
  const pad = { l: 44, r: 12, t: 12, b: 26 };
  const values = data.map((d) => d[valueKey] || 0);
  const top = niceMax(Math.max(...values, 0));
  const x = (i) => pad.l + (data.length > 1 ? (i / (data.length - 1)) * (W - pad.l - pad.r) : 0);
  const y = (v) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(values.length - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * top);

  const onMove = (e) => {
    const box = wrap.current.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); setHover((h) => Math.max(0, (h ?? data.length) - 1)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setHover((h) => Math.min(data.length - 1, (h ?? -1) + 1)); }
    if (e.key === 'Escape') setHover(null);
  };

  const hd = hover != null ? data[hover] : null;
  const fmtDate = (s) => new Date(`${s}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return (
    <div ref={wrap} className="relative" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full select-none"
        role="img"
        aria-label={`${label}, last ${data.length} days. Use left and right arrow keys to read values.`}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g-${valueKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.28" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--line))" strokeDasharray={t === 0 ? '0' : '3 4'} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgb(var(--ink-faint))">{shortRs(t)}</text>
          </g>
        ))}
        {data.map((d, i) => ((i % 7 === 0 && i <= data.length - 4) || i === data.length - 1) && (
          <text key={d.date} x={x(i)} y={H - 6} textAnchor="middle" fontSize="11" fill="rgb(var(--ink-faint))">{fmtDate(d.date)}</text>
        ))}
        <path d={area} fill={`url(#g-${valueKey})`} />
        <path d={line} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
        {hd && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={y(0)} stroke="rgb(var(--ink-faint))" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(hd[valueKey] || 0)} r="5" fill="rgb(var(--paper))" stroke={color} strokeWidth="2.5" />
          </g>
        )}
      </svg>
      {hd && (
        <div
          className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg border border-line bg-paper px-3 py-2 text-xs shadow-pop"
          style={{ left: `${(x(hover) / W) * 100}%` }}
          role="status"
        >
          <p className="font-medium text-ink-soft">{fmtDate(hd.date)}</p>
          <p className="text-sm font-semibold tabular-nums text-ink">{format(hd[valueKey] || 0)}</p>
        </div>
      )}
    </div>
  );
}

// ── Donut: hover par segment ki detail beech mein ──
export function Donut({ segments = [], centerLabel = 'Total' }) {
  const [active, setActive] = useState(null);
  const total = segments.reduce((n, s) => n + s.value, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  const shown = active != null ? segments[active] : null;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label="Orders by status">
          <circle cx="70" cy="70" r={R} fill="none" stroke="rgb(var(--line))" strokeWidth="16" />
          {total > 0 && segments.map((s, i) => {
            const len = (s.value / total) * C;
            const el = (
              <circle
                key={s.label}
                cx="70" cy="70" r={R} fill="none"
                stroke={s.color}
                strokeWidth={active === i ? 20 : 16}
                strokeDasharray={`${Math.max(0, len - 1.5)} ${C}`}
                strokeDashoffset={-offset}
                className="cursor-pointer transition-all duration-200"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-semibold tabular-nums text-ink">{shown ? shown.value : total}</span>
          <span className="max-w-[5.5rem] truncate text-xs text-ink-soft">{shown ? shown.label : centerLabel}</span>
        </div>
      </div>
      <ul className="w-full space-y-1.5 text-sm">
        {segments.map((s, i) => (
          <li
            key={s.label}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className={`flex items-center justify-between gap-3 rounded-md px-2 py-1 transition ${active === i ? 'bg-surface' : ''}`}
          >
            <span className="flex items-center gap-2 text-ink-soft"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.label}</span>
            <span className="tabular-nums text-ink">{s.value} <span className="text-xs text-ink-faint">({total ? Math.round((s.value / total) * 100) : 0}%)</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Bar list: label + lambi patti ──
export function BarList({ items = [], format = (v) => v, color = brand, empty = 'No data yet.' }) {
  const max = Math.max(...items.map((i) => i.value), 1);
  if (items.length === 0) return <p className="py-6 text-center text-sm text-ink-soft">{empty}</p>;
  return (
    <ul className="space-y-3">
      {items.map((it) => (
        <li key={it.label} className="group" title={it.title || `${it.label}: ${format(it.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink">{it.label}</span>
            <span className="shrink-0 tabular-nums text-ink-soft">{format(it.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full transition-all duration-700 group-hover:opacity-80" style={{ width: `${Math.max(3, (it.value / max) * 100)}%`, background: color }} />
          </div>
          {it.sub && <p className="mt-0.5 text-xs text-ink-faint">{it.sub}</p>}
        </li>
      ))}
    </ul>
  );
}
