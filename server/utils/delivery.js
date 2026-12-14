// Delivery ke rules: kaun sa qadam kab ho sakta hai, rider ko kya dikhana hai.
// Sab kuch yahan "pure" rakha hai (database nahi), taake test aasan ho.
const { escapeRegex } = require('./query');

const DELIVERY_STATUSES = ['unassigned', 'assigned', 'picked_up', 'out_for_delivery', 'delivered', 'failed'];

// Order ke ye orderStatus hon tabhi delivery chal sakti hai
const ACTIVE_ORDER_STATUSES = ['processing', 'shipped'];

// Rider ke qadam. from: abhi ka delivery status; to: naya; orderStatus: order ka status bhi badle to.
const STEPS = {
  pickup:  { from: ['assigned'],                      to: 'picked_up',        orderStatus: 'shipped',   stamp: 'pickedUpAt' },
  out:     { from: ['picked_up'],                     to: 'out_for_delivery', orderStatus: null,        stamp: 'outForDeliveryAt' },
  deliver: { from: ['out_for_delivery'],              to: 'delivered',        orderStatus: 'delivered', stamp: 'deliveredAt' },
  fail:    { from: ['picked_up', 'out_for_delivery'], to: 'failed',           orderStatus: null,        stamp: 'failedAt', needsReason: true },
};

// Customer ko jo waqt ka wada hai (minute). Env se badal sakte hain.
const promiseMinutes = () => Number(process.env.DELIVERY_PROMISE_MINUTES) || 45;

// Shehar ka naam case se qata nazar milao (poora naam, adha nahi)
const cityRegex = (city) => new RegExp(`^${escapeRegex(String(city || '').trim())}$`, 'i');

// Wo orders jo koi bhi rider (apne shehar mein) utha sakta hai:
// abhi processing, kisi ko diya nahi, aur COD ya paisa mil chuka.
function poolFilter(city) {
  return {
    orderStatus: 'processing',
    'shippingAddress.city': cityRegex(city),
    $and: [
      { $or: [{ 'delivery.status': 'unassigned' }, { 'delivery.status': { $exists: false } }] },
      { $or: [{ PaymentMethod: 'COD' }, { PaymentStatus: 'Completed' }] },
    ],
  };
}

// Rider ka qadam "guarded" update hota hai: sirf tab lagta hai jab order isi rider ka ho
// aur delivery sahi status par ho. Do requests ek saath aayen to sirf ek lagti hai.
function stepFilter(name, orderId, riderId) {
  const step = STEPS[name];
  const filter = {
    _id: orderId,
    'delivery.rider': riderId,
    'delivery.status': { $in: step.from },
    orderStatus: { $in: name === 'deliver' ? ['shipped'] : ACTIVE_ORDER_STATUSES },
  };
  // Pehle Accept (acknowledge), phir hi pickup
  if (name === 'pickup') filter['delivery.acknowledgedAt'] = { $ne: null };
  return filter;
}

function stepUpdate(name, now, reason) {
  const step = STEPS[name];
  const set = { 'delivery.status': step.to, [`delivery.${step.stamp}`]: now };
  if (step.orderStatus) set.orderStatus = step.orderStatus;
  if (name === 'pickup') set.shippedAt = now;
  if (name === 'deliver') set.deliveredAt = now;
  const update = { $set: set };
  if (step.needsReason) {
    set['delivery.failReason'] = reason;
    update.$inc = { 'delivery.attempts': 1 };
  }
  return update;
}

// Admin ya rider ke accept se order kisi rider ke naam hota hai
function assignUpdate(riderId, now, { acknowledged }) {
  return {
    $set: {
      'delivery.rider': riderId,
      'delivery.status': 'assigned',
      'delivery.assignedAt': now,
      'delivery.acknowledgedAt': acknowledged ? now : null,
      'delivery.promisedMinutes': promiseMinutes(),
      'delivery.failReason': '',
    },
  };
}

const unassignUpdate = () => ({
  $set: {
    'delivery.rider': null,
    'delivery.status': 'unassigned',
    'delivery.assignedAt': null,
    'delivery.acknowledgedAt': null,
  },
});

// Do waqton ke beech poore minute (nahi to null)
function minutesBetween(from, to) {
  if (!from || !to) return null;
  const ms = new Date(to) - new Date(from);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 60000)) : null;
}

const codToCollect = (order) =>
  order.PaymentMethod === 'COD' && order.PaymentStatus !== 'Completed' ? order.totalPrice : 0;

// "Available" list: phone aur poora address nahi, jab tak rider accept na kare
function poolView(order) {
  return {
    _id: order._id,
    city: order.shippingAddress?.city || '',
    itemCount: (order.orderItems || []).reduce((n, i) => n + (i.quantity || 0), 0),
    totalPrice: order.totalPrice,
    paymentMethod: order.PaymentMethod,
    collectAmount: codToCollect(order),
    createdAt: order.createdAt,
  };
}

// Accept ke baad: poora address, customer ka phone, items
function fullView(order) {
  const d = order.delivery || {};
  const a = order.shippingAddress || {};
  return {
    ...poolView(order),
    shippingAddress: { fullName: a.fullName, phone: a.phone, street: a.street, city: a.city, zip: a.zip },
    orderNote: order.orderNote || '',
    items: (order.orderItems || []).map((i) => ({ name: i.name, color: i.color, size: i.size, quantity: i.quantity })),
    orderStatus: order.orderStatus,
    delivery: {
      status: d.status || 'unassigned',
      needsAccept: d.status === 'assigned' && !d.acknowledgedAt,
      assignedAt: d.assignedAt || null,
      acknowledgedAt: d.acknowledgedAt || null,
      pickedUpAt: d.pickedUpAt || null,
      outForDeliveryAt: d.outForDeliveryAt || null,
      deliveredAt: d.deliveredAt || null,
      failedAt: d.failedAt || null,
      failReason: d.failReason || '',
      promisedMinutes: d.promisedMinutes ?? null,
    },
  };
}

// Customer ko delivery ka sirf utna hissa dikhao jo uske kaam ka hai:
// - rider ka naam tab jab rider ne order maan liya ho (admin ka assign kaafi nahi)
// - rider ka phone sirf pickup se delivery tak
// - failed ki wajah, rider ki id, koshishon ki ginti, wada: kuch nahi
function customerDelivery(order) {
  const d = order.delivery || {};
  const hidden = { status: 'unassigned' };
  if (order.orderStatus === 'cancelled') return hidden;
  // populate na hua ho (sirf id) to naam nahi, aur hum kuch bhi dikhane se pehle naam maangte hain
  const rider = d.rider && typeof d.rider === 'object' && d.rider.name ? d.rider : null;

  switch (d.status) {
    case 'assigned':
      return d.acknowledgedAt && rider ? { status: 'assigned', riderName: rider.name } : hidden;
    case 'picked_up':
    case 'out_for_delivery':
      return {
        status: d.status,
        riderName: rider?.name || null,
        riderPhone: rider?.phone || null,
        pickedUpAt: d.pickedUpAt || null,
        outForDeliveryAt: d.outForDeliveryAt || null,
      };
    case 'delivered':
      return { status: 'delivered', riderName: rider?.name || null, deliveredAt: d.deliveredAt || null };
    case 'failed':
      return { status: 'failed' };
    default:
      return hidden;
  }
}

// Order ka plain object, delivery ke customer wale hisse ke saath
function forCustomer(order) {
  const plain = typeof order.toJSON === 'function' ? order.toJSON() : { ...order };
  plain.delivery = customerDelivery(order);
  return plain;
}

// Fail ki wajah: sirf text, 3 se 200 harf
function cleanReason(value) {
  if (typeof value !== 'string') return '';
  const reason = value.trim();
  return reason.length >= 3 && reason.length <= 200 ? reason : '';
}

module.exports = {
  DELIVERY_STATUSES, ACTIVE_ORDER_STATUSES, STEPS,
  promiseMinutes, cityRegex, poolFilter, stepFilter, stepUpdate, assignUpdate, unassignUpdate,
  minutesBetween, codToCollect, poolView, fullView, cleanReason, customerDelivery, forCustomer,
};
