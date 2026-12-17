import { FiCheck, FiX } from 'react-icons/fi';

const STEPS = [
  { key: 'assigned', label: 'Accepted' },
  { key: 'picked_up', label: 'Picked up' },
  { key: 'out_for_delivery', label: 'On the way' },
  { key: 'delivered', label: 'Delivered' },
];

// Chhoti progress line: rider ko ek nazar mein dikhe order kis marhale par hai.
function DeliverySteps({ status, accepted = true }) {
  const failed = status === 'failed';
  let current = STEPS.findIndex((s) => s.key === status);
  if (status === 'assigned' && !accepted) current = -1;
  if (failed) current = 2;

  return (
    <ol className="flex items-start" aria-label={`Delivery progress: ${failed ? 'failed' : STEPS[current]?.label || 'waiting to be accepted'}`}>
      {STEPS.map((s, i) => {
        const done = i < current || (status === 'delivered' && i === current);
        const active = i === current && !done && !failed;
        const bad = failed && i === current;
        return (
          <li key={s.key} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && (
              <span
                aria-hidden="true"
                className={`absolute left-[-50%] right-[50%] top-3 h-0.5 transition-colors duration-500 ${i <= current ? 'bg-brand-700' : 'bg-line'}`}
              />
            )}
            <span
              className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-semibold transition-all duration-300 ${
                bad ? 'border-red-500 bg-red-500 text-white'
                  : done ? 'border-brand-700 bg-brand-700 text-on-brand'
                  : active ? 'border-brand-700 bg-paper text-brand-800 ring-4 ring-brand-300/40'
                  : 'border-line bg-paper text-ink-faint'
              }`}
            >
              {bad ? <FiX size={12} /> : done ? <FiCheck size={12} strokeWidth={3} /> : i + 1}
            </span>
            <span className={`mt-1 text-[11px] leading-tight ${active || done || bad ? 'font-medium text-ink' : 'text-ink-faint'}`}>
              {bad ? 'Failed' : s.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default DeliverySteps;
