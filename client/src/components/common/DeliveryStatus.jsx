import { FiPhone, FiTruck } from 'react-icons/fi';

// Order page par delivery ka haal. Customer ko sirf wo maloomat milti hain jo server ne di
// (rider ka phone sirf pickup se delivery tak). Admin ko rider ka dhancha thora alag aata hai.
function DeliveryStatus({ delivery }) {
  if (!delivery || delivery.status === 'unassigned') return null;

  const name = delivery.riderName || delivery.rider?.name || 'Your rider';
  const phone = delivery.riderPhone || delivery.rider?.phone;
  const onTheWay = delivery.status === 'picked_up' || delivery.status === 'out_for_delivery';

  const text = {
    assigned:         `${name} will deliver your order.`,
    picked_up:        `${name} has picked up your order.`,
    out_for_delivery: `${name} is on the way with your order.`,
    delivered:        delivery.riderName ? `Delivered by ${delivery.riderName}.` : 'Your order was delivered.',
    failed:           'We could not deliver your order this time. We will contact you and try again.',
  }[delivery.status];
  if (!text) return null;

  const isFailed = delivery.status === 'failed';

  return (
    <section
      aria-label="Delivery"
      className={`mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
        isFailed ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-brand-100 bg-paper text-ink'
      }`}
    >
      <p className="flex items-center gap-2 font-medium">
        <FiTruck size={18} className={isFailed ? 'text-amber-700' : 'text-brand-700'} />
        {text}
      </p>
      {onTheWay && phone && (
        <a href={`tel:${String(phone).replace(/[^\d+]/g, '')}`} className="btn-secondary btn-sm">
          <FiPhone size={14} /> Call {phone}
        </a>
      )}
    </section>
  );
}

export default DeliveryStatus;
