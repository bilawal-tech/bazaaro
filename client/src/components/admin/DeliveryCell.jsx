import { useState } from 'react';
import { useDispatch } from 'react-redux';
import toast from 'react-hot-toast';
import { assignRider, unassignRider } from '../../redux/slices/orderSlice';
import { getDeliveryMeta } from '../../utils/orderStatus';

const CAN_CHANGE_ORDER    = ['processing', 'shipped'];
const CAN_CHANGE_DELIVERY = ['unassigned', 'assigned', 'failed'];

// Admin ki orders table ka "Delivery" khana: status, rider ka naam, aur rider badalne ka dropdown.
function DeliveryCell({ order, riders }) {
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);

  const delivery = order.delivery || { status: 'unassigned' };
  const meta = getDeliveryMeta(delivery.status);
  const current = delivery.rider || null;           // {_id, name, phone} ya null
  const paid = order.PaymentMethod === 'COD' || order.PaymentStatus === 'Completed';
  const editable = CAN_CHANGE_ORDER.includes(order.orderStatus) && CAN_CHANGE_DELIVERY.includes(delivery.status);

  // Order ke shehar wale rider pehle, phir baqi
  const city = (order.shippingAddress?.city || '').trim().toLowerCase();
  const options = [...riders].sort((a, b) => {
    const am = (a.city || '').trim().toLowerCase() === city ? 0 : 1;
    const bm = (b.city || '').trim().toLowerCase() === city ? 0 : 1;
    return am - bm || a.name.localeCompare(b.name);
  });
  // Maujooda rider band ho chuka ho to bhi dropdown mein dikhe
  if (current && !options.some((r) => r._id === current._id)) {
    options.unshift({ _id: current._id, name: current.name, city: '' });
  }

  const onChange = async (e) => {
    const riderId = e.target.value;
    if (busy || riderId === (current?._id || '')) return;
    setBusy(true);
    const result = riderId
      ? await dispatch(assignRider({ id: order._id, riderId }))
      : await dispatch(unassignRider(order._id));
    setBusy(false);
    // Error ka toast Toast.jsx dikha deta hai
    if (!result.error) toast.success(riderId ? 'Rider assigned' : 'Rider removed');
  };

  return (
    <div className="min-w-[10rem] space-y-1">
      <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${meta.cls}`}>{meta.label}</span>

      {delivery.status === 'assigned' && !delivery.acknowledgedAt && (
        <p className="text-xs text-slate-500">Waiting for rider to accept</p>
      )}
      {delivery.status === 'failed' && delivery.failReason && (
        <p className="text-xs text-red-600">{delivery.failReason}</p>
      )}

      {editable && paid && (
        <select
          value={current?._id || ''}
          onChange={onChange}
          disabled={busy}
          aria-label={`Rider for order ${order._id.slice(-8)}`}
          className="block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-700 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:opacity-60"
        >
          <option value="">{current ? 'Remove rider' : 'Assign rider...'}</option>
          {options.map((r) => (
            <option key={r._id} value={r._id}>{r.name}{r.city ? ` (${r.city})` : ''}</option>
          ))}
        </select>
      )}

      {editable && !paid && <p className="text-xs text-slate-500">Waiting for card payment</p>}

      {!editable && current && <p className="text-xs text-slate-600">{current.name}</p>}
    </div>
  );
}

export default DeliveryCell;
