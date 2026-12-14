const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const { parsePagination } = require('../utils/query');
const { emit, TOPICS, orderData } = require('../utils/events');
const {
  ACTIVE_ORDER_STATUSES, STEPS, promiseMinutes, poolFilter, stepFilter, stepUpdate,
  assignUpdate, unassignUpdate, minutesBetween, poolView, fullView, cleanReason,
} = require('../utils/delivery');

// Admin ki list jaisa hi: customer aur rider ka naam saath, taake page par naam na ghaib hon
const ADMIN_POPULATE = [{ path: 'delivery.rider', select: 'name phone' }, { path: 'user', select: 'name email' }];

const fail = (res, code, message) => res.status(code).json({ success: false, message });
const validId = (id) => mongoose.Types.ObjectId.isValid(id);
const same = (a, b) => a && b && String(a) === String(b);

// Order ke saath payment theek ho (COD ya card ka paisa mil chuka) tabhi rider ko diya ja sakta hai
const payable = (order) => order.PaymentMethod === 'COD' || order.PaymentStatus === 'Completed';

// ── Events ────────────────────────────────────
// Silver in keys ko lazmi maanta hai (value null ho sakti hai): distance_km aur is_raining
// asli store ke paas nahi, to null bhejte hain.
function emitDelivery(order, status, { riderId, previous, extra = {} }) {
  const data = {
    order_id: String(order._id),
    rider_id: riderId ? String(riderId) : null,
    city: order.shippingAddress?.city ?? null,
    distance_km: null,
    status,
    previous_status: previous || null,
    ...extra,
  };
  if (status === 'assigned') Object.assign(data, { promised_minutes: extra.promised_minutes ?? promiseMinutes(), is_raining: null });
  emit(TOPICS.delivery, 'delivery.status_changed', data, { key: order._id, userId: order.user });
}

function emitOrderStatus(before, next, previous, paymentStatus, changedBy) {
  emit(TOPICS.orders, 'order.status_changed',
    { ...orderData(before), status: next, payment_status: paymentStatus, previous_status: previous, changed_by: changedBy },
    { key: before._id, userId: before.user });
}

// ── Rider: apni list ──────────────────────────
// tab=available: meri city ke bina-rider orders. mine: chal rahi. done: delivered ya failed.
async function listMyOrders(req, res) {
  try {
    const tab = ['available', 'mine', 'done'].includes(req.query.tab) ? req.query.tab : 'mine';
    const { page, limit, skip } = parsePagination(req.query);
    const me = req.user._id;

    let filter;
    let sort = { createdAt: -1 };
    let view = fullView;
    if (tab === 'available') {
      const city = req.user.rider?.city;
      if (!city) return res.status(200).json({ success: true, tab, total: 0, page, pages: 1, orders: [], message: 'No city set. Ask the admin.' });
      filter = poolFilter(city);
      sort = { createdAt: 1 };            // sabse purana pehle
      view = poolView;
    } else if (tab === 'mine') {
      filter = { 'delivery.rider': me, 'delivery.status': { $in: ['assigned', 'picked_up', 'out_for_delivery'] }, orderStatus: { $in: ACTIVE_ORDER_STATUSES } };
      sort = { 'delivery.assignedAt': 1 };
    } else {
      filter = { 'delivery.rider': me, 'delivery.status': { $in: ['delivered', 'failed'] } };
      sort = { updatedAt: -1 };
    }

    const total = await Order.countDocuments(filter);
    const orders = await Order.find(filter).sort(sort).skip(skip).limit(limit);
    return res.status(200).json({ success: true, tab, total, page, pages: Math.ceil(total / limit) || 1, orders: orders.map(view) });
  } catch (error) {
    console.error('listMyOrders error:', error);
    return fail(res, 500, 'Could not load orders');
  }
}

// ── Rider: accept ─────────────────────────────
// 1) Admin ne order diya tha: rider "maan leta" hai.
// 2) Available list se uthana: ek hi atomic update, do rider ek order nahi le sakte.
async function acceptOrder(req, res) {
  try {
    const { id } = req.params;
    if (!validId(id)) return fail(res, 400, 'Invalid order ID');
    const me = req.user._id;
    const now = new Date();

    const acknowledged = await Order.findOneAndUpdate(
      { _id: id, 'delivery.rider': me, 'delivery.status': 'assigned', 'delivery.acknowledgedAt': null, orderStatus: { $in: ACTIVE_ORDER_STATUSES } },
      { $set: { 'delivery.acknowledgedAt': now } },
      { returnDocument: 'after' },
    );
    if (acknowledged) return res.status(200).json({ success: true, order: fullView(acknowledged) });

    const city = req.user.rider?.city;
    if (!city) return fail(res, 400, 'No city set. Ask the admin.');
    const claimed = await Order.findOneAndUpdate(
      { _id: id, ...poolFilter(city) },
      assignUpdate(me, now, { acknowledged: true }),
      { returnDocument: 'after' },
    );
    if (!claimed) return fail(res, 409, 'This order is no longer available');

    emitDelivery(claimed, 'assigned', { riderId: me, previous: 'unassigned', extra: { promised_minutes: claimed.delivery.promisedMinutes } });
    return res.status(200).json({ success: true, order: fullView(claimed) });
  } catch (error) {
    console.error('acceptOrder error:', error);
    return fail(res, 500, 'Could not accept the order');
  }
}

// ── Rider: order wapas karna (pickup se pehle) ─
async function releaseOrder(req, res) {
  try {
    const { id } = req.params;
    if (!validId(id)) return fail(res, 400, 'Invalid order ID');
    const me = req.user._id;

    const before = await Order.findOneAndUpdate(
      { _id: id, 'delivery.rider': me, 'delivery.status': 'assigned', orderStatus: { $in: ACTIVE_ORDER_STATUSES } },
      unassignUpdate(),
      { returnDocument: 'before' },
    );
    if (!before) return explain(res, id, me, 'release');

    emitDelivery(before, 'unassigned', { riderId: me, previous: 'assigned' });
    return res.status(200).json({ success: true, message: 'Order released' });
  } catch (error) {
    console.error('releaseOrder error:', error);
    return fail(res, 500, 'Could not release the order');
  }
}

// ── Rider: pickup / out / deliver / fail ──────
const step = (name) => async (req, res) => {
  try {
    const { id } = req.params;
    if (!validId(id)) return fail(res, 400, 'Invalid order ID');
    const me = req.user._id;
    const rule = STEPS[name];
    const now = new Date();

    let reason;
    if (rule.needsReason) {
      reason = cleanReason(req.body?.reason);
      if (!reason) return fail(res, 400, 'Please give a reason (3 to 200 characters)');
    }

    const before = await Order.findOneAndUpdate(stepFilter(name, id, me), stepUpdate(name, now, reason), { returnDocument: 'before' });
    if (!before) return explain(res, id, me, name);

    // COD: paisa delivery par milta hai (idempotent)
    let paymentStatus = before.PaymentStatus;
    if (name === 'deliver' && before.PaymentMethod === 'COD' && paymentStatus !== 'Completed') {
      await Order.updateOne({ _id: id, PaymentStatus: { $ne: 'Completed' } }, { $set: { PaymentStatus: 'Completed', paidAt: now } });
      paymentStatus = 'Completed';
    }

    const extra = {};
    if (name === 'deliver' || name === 'fail') {
      const promised = before.delivery?.promisedMinutes ?? promiseMinutes();
      const actual = minutesBetween(before.delivery?.pickedUpAt, now);
      Object.assign(extra, {
        promised_minutes: promised,
        actual_minutes: actual,
        delay_minutes: actual === null ? null : actual - promised,
        is_raining: null,
      });
      if (name === 'fail') extra.reason = reason;
    }
    emitDelivery(before, rule.to, { riderId: me, previous: before.delivery?.status, extra });

    if (rule.orderStatus && rule.orderStatus !== before.orderStatus) {
      emitOrderStatus(before, rule.orderStatus, before.orderStatus, paymentStatus, 'rider');
    }

    const fresh = await Order.findById(id);
    return res.status(200).json({ success: true, order: fullView(fresh) });
  } catch (error) {
    console.error(`${name} error:`, error);
    return fail(res, 500, 'Could not update the delivery');
  }
};

// Update na lagne par saaf wajah batao
async function explain(res, id, riderId, action) {
  const order = await Order.findById(id).select('delivery orderStatus');
  if (!order) return fail(res, 404, 'Order not found');
  if (!same(order.delivery?.rider, riderId)) return fail(res, 403, 'This order is not assigned to you');
  if (!ACTIVE_ORDER_STATUSES.includes(order.orderStatus)) return fail(res, 409, `Order is ${order.orderStatus}`);
  const d = order.delivery;
  if (action === 'pickup' && d.status === 'assigned' && !d.acknowledgedAt) return fail(res, 409, 'Accept the order first');
  return fail(res, 409, `Cannot ${action} — delivery is ${d.status}`);
}

// ── Admin: rider ko order dena ────────────────
async function assignRider(req, res) {
  try {
    const { id } = req.params;
    const { riderId } = req.body || {};
    if (!validId(id)) return fail(res, 400, 'Invalid order ID');
    if (typeof riderId !== 'string' || !validId(riderId)) return fail(res, 400, 'Choose a rider');

    const rider = await User.findOne({ _id: riderId, role: 'rider' }).select('rider');
    if (!rider || rider.rider?.isActive === false) return fail(res, 400, 'Rider not found or disabled');

    const order = await Order.findById(id);
    if (!order) return fail(res, 404, 'Order not found');
    if (!payable(order)) return fail(res, 400, 'Card payment is not completed yet');

    const before = await Order.findOneAndUpdate(
      {
        _id: id,
        orderStatus: { $in: ACTIVE_ORDER_STATUSES },
        $or: [{ 'delivery.status': { $in: ['unassigned', 'assigned', 'failed'] } }, { 'delivery.status': { $exists: false } }],
      },
      assignUpdate(rider._id, new Date(), { acknowledged: false }),
      { returnDocument: 'before' },
    );
    if (!before) {
      const status = order.delivery?.status;
      return fail(res, 409, ACTIVE_ORDER_STATUSES.includes(order.orderStatus)
        ? `Cannot change rider — delivery is ${status}`
        : `Order is ${order.orderStatus}`);
    }

    emitDelivery(before, 'assigned', { riderId: rider._id, previous: before.delivery?.status || 'unassigned', extra: { assigned_by: 'admin' } });
    const fresh = await Order.findById(id).populate(ADMIN_POPULATE);
    return res.status(200).json({ success: true, order: fresh });
  } catch (error) {
    console.error('assignRider error:', error);
    return fail(res, 500, 'Could not assign the rider');
  }
}

// ── Admin: rider hata do ──────────────────────
async function unassignRider(req, res) {
  try {
    const { id } = req.params;
    if (!validId(id)) return fail(res, 400, 'Invalid order ID');

    const before = await Order.findOneAndUpdate(
      { _id: id, 'delivery.status': { $in: ['assigned', 'failed'] } },
      unassignUpdate(),
      { returnDocument: 'before' },
    );
    if (!before) {
      const order = await Order.findById(id).select('delivery');
      if (!order) return fail(res, 404, 'Order not found');
      return fail(res, 409, `Cannot remove rider — delivery is ${order.delivery?.status || 'unassigned'}`);
    }

    emitDelivery(before, 'unassigned', { riderId: before.delivery?.rider, previous: before.delivery?.status, extra: { assigned_by: 'admin' } });
    const fresh = await Order.findById(id).populate(ADMIN_POPULATE);
    return res.status(200).json({ success: true, order: fresh });
  } catch (error) {
    console.error('unassignRider error:', error);
    return fail(res, 500, 'Could not remove the rider');
  }
}

module.exports = {
  listMyOrders, acceptOrder, releaseOrder,
  pickupOrder: step('pickup'), outForDelivery: step('out'), deliverOrder: step('deliver'), failDelivery: step('fail'),
  assignRider, unassignRider,
};
