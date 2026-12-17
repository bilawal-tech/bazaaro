import { FiMapPin, FiPhone } from 'react-icons/fi';
import { getDeliveryMeta } from '../../utils/orderStatus';
import DeliverySteps from './DeliverySteps';

const money = (n) => `Rs. ${Number(n || 0).toLocaleString()}`;
const when = (d) => (d ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const shortId = (id) => `#${String(id).slice(-8).toUpperCase()}`;

// Google Maps mein address kholne ka link (koi key nahi chahiye)
const mapsUrl = (a) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([a?.street, a?.city].filter(Boolean).join(', '))}`;

const ACCENT = {
  assigned: 'border-l-brand-700',
  picked_up: 'border-l-amber-500',
  out_for_delivery: 'border-l-amber-500',
  delivered: 'border-l-brand-700',
  failed: 'border-l-red-500',
};

// Ek order ka card. tab: 'available' | 'mine' | 'done'. onAction(order, action) parent sambhalta hai.
function RiderOrderCard({ order, tab, busy, onAction }) {
  const d = order.delivery;
  const meta = getDeliveryMeta(d?.status);
  const a = order.shippingAddress;

  return (
    <article className={`card hover-lift animate-fade-up border-l-4 p-4 sm:p-5 ${tab === 'available' ? 'border-l-support' : ACCENT[d?.status] || 'border-l-line'}`}>
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-semibold text-ink">{shortId(order._id)}</p>
          <p className="text-xs text-ink-faint">Placed {when(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tab !== 'available' && (
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${meta.cls}`}>
              {d?.needsAccept ? 'Waiting for you to accept' : meta.label}
            </span>
          )}
          {order.collectAmount > 0 ? (
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              Collect {money(order.collectAmount)}
            </span>
          ) : (
            <span className="rounded bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Paid</span>
          )}
        </div>
      </header>

      {tab === 'mine' && d && (
        <div className="mt-4 rounded-lg bg-surface px-2 py-3">
          <DeliverySteps status={d.status} accepted={!d.needsAccept} />
        </div>
      )}

      {tab === 'available' ? (
        <p className="mt-3 text-sm text-ink-soft">
          {order.city} · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} · {money(order.totalPrice)}
        </p>
      ) : (
        <div className="mt-3 space-y-3 text-sm">
          <div>
            <p className="font-medium text-ink">{a?.fullName}</p>
            <p className="text-ink-soft">{[a?.street, a?.city, a?.zip].filter(Boolean).join(', ')}</p>
            {tab === 'mine' && (
              <div className="mt-2 flex flex-wrap gap-2">
                {a?.phone && (
                  <a href={`tel:${String(a.phone).replace(/[^\d+]/g, '')}`} className="btn-secondary btn-sm">
                    <FiPhone size={14} /> {a.phone}
                  </a>
                )}
                <a href={mapsUrl(a)} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm">
                  <FiMapPin size={14} /> Open in Maps
                </a>
              </div>
            )}
          </div>

          <ul className="space-y-0.5 text-ink-soft">
            {(order.items || []).map((i, idx) => (
              <li key={idx}>
                {i.quantity} × {i.name}
                {(i.color || i.size) && <span className="text-ink-faint"> ({[i.color, i.size].filter(Boolean).join(', ')})</span>}
              </li>
            ))}
          </ul>

          {order.orderNote && <p className="rounded bg-surface px-3 py-2 text-ink-soft">Note: {order.orderNote}</p>}
          <p className="flex items-center justify-between border-t border-line pt-3 font-medium text-ink"><span>Total</span><span className="tabular-nums">{money(order.totalPrice)}</span></p>

          {tab === 'done' && d?.status === 'delivered' && <p className="text-xs text-ink-faint">Delivered {when(d.deliveredAt)}</p>}
          {tab === 'done' && d?.status === 'failed' && (
            <p className="text-xs text-red-600">Failed {when(d.failedAt)}{d.failReason ? `: ${d.failReason}` : ''}</p>
          )}
        </div>
      )}

      {tab === 'available' && (
        <div className="mt-4">
          <button type="button" disabled={busy} onClick={() => onAction(order, 'accept')} className="btn-primary btn-lg w-full">
            Accept order
          </button>
        </div>
      )}

      {tab === 'mine' && (
        <div className="mt-4 grid gap-2 sm:grid-cols-2 [&>button]:min-h-12">
          {d.status === 'assigned' && d.needsAccept && (
            <button type="button" disabled={busy} onClick={() => onAction(order, 'accept')} className="btn-primary btn-lg">Accept order</button>
          )}
          {d.status === 'assigned' && !d.needsAccept && (
            <button type="button" disabled={busy} onClick={() => onAction(order, 'pickup')} className="btn-primary btn-lg">Picked up</button>
          )}
          {d.status === 'assigned' && (
            <button type="button" disabled={busy} onClick={() => onAction(order, 'release')} className="btn-secondary btn-lg">Give back</button>
          )}
          {d.status === 'picked_up' && (
            <button type="button" disabled={busy} onClick={() => onAction(order, 'out')} className="btn-primary btn-lg">Out for delivery</button>
          )}
          {d.status === 'out_for_delivery' && (
            <button type="button" disabled={busy} onClick={() => onAction(order, 'deliver')} className="btn-primary btn-lg">Delivered</button>
          )}
          {(d.status === 'picked_up' || d.status === 'out_for_delivery') && (
            <button type="button" disabled={busy} onClick={() => onAction(order, 'fail')} className="btn-secondary btn-lg">Delivery failed</button>
          )}
        </div>
      )}
    </article>
  );
}

export default RiderOrderCard;
