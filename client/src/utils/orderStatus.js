// Order status ke labels aur rang. Backend ki values case-insensitive match hoti hain.
export const STATUS_META = {
  processing: { label: 'Processing', cls: 'bg-blue-100 text-blue-800' },
  shipped:    { label: 'Shipped',    cls: 'bg-amber-100 text-amber-800' },
  delivered:  { label: 'Delivered',  cls: 'bg-brand-100 text-brand-800' },
  cancelled:  { label: 'Cancelled',  cls: 'bg-red-100 text-red-700' },
};

// Delivery (rider ka kaam) ke labels aur rang
export const DELIVERY_META = {
  unassigned:       { label: 'Not assigned',     cls: 'bg-slate-100 text-slate-600' },
  assigned:         { label: 'Assigned',         cls: 'bg-blue-100 text-blue-800' },
  picked_up:        { label: 'Picked up',        cls: 'bg-amber-100 text-amber-800' },
  out_for_delivery: { label: 'Out for delivery', cls: 'bg-amber-100 text-amber-800' },
  delivered:        { label: 'Delivered',        cls: 'bg-brand-100 text-brand-800' },
  failed:           { label: 'Failed',           cls: 'bg-red-100 text-red-700' },
};

export function getDeliveryMeta(status) {
  return DELIVERY_META[status] || DELIVERY_META.unassigned;
}

export function getStatusMeta(status) {
  return STATUS_META[status?.toLowerCase()] || STATUS_META.processing;
}
