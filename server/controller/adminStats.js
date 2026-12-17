const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { TZ, buildDailySeries, weekCompare, pctChange, countsMap } = require('../utils/stats');

const DAYS = 30;
const LOW_STOCK_LIMIT = 5;

// Admin dashboard ke numbers, ek hi request mein. Cancelled orders revenue aur charts mein nahi ginte.
// GET /api/admin/stats
async function getDashboardStats(req, res) {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - DAYS * 24 * 60 * 60 * 1000);
    const live = { orderStatus: { $ne: 'cancelled' }, createdAt: { $gte: since } };

    const [daily, status, payment, products, cities, delivery, lowStock, productCount, userCount] = await Promise.all([
      Order.aggregate([
        { $match: live },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: TZ } }, revenue: { $sum: '$totalPrice' }, orders: { $sum: 1 } } },
      ]),
      Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
      Order.aggregate([{ $match: live }, { $group: { _id: '$PaymentMethod', count: { $sum: 1 } } }]),
      Order.aggregate([
        { $match: live },
        { $unwind: '$orderItems' },
        { $group: { _id: '$orderItems.name', quantity: { $sum: '$orderItems.quantity' }, revenue: { $sum: { $multiply: ['$orderItems.price', '$orderItems.quantity'] } } } },
        { $sort: { quantity: -1 } },
        { $limit: 5 },
      ]),
      Order.aggregate([
        { $match: live },
        { $group: { _id: { $toLower: { $trim: { input: { $ifNull: ['$shippingAddress.city', ''] } } } }, count: { $sum: 1 } } },
        { $match: { _id: { $ne: '' } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
      // Abhi chal rahi deliveries: processing ya shipped orders ka delivery status
      Order.aggregate([
        { $match: { orderStatus: { $in: ['processing', 'shipped'] } } },
        { $group: { _id: '$delivery.status', count: { $sum: 1 } } },
      ]),
      Product.find({ stock: { $lte: LOW_STOCK_LIMIT } }).sort({ stock: 1 }).limit(5).select('name stock'),
      Product.countDocuments({}),
      User.countDocuments({ role: 'user' }),
    ]);

    const series = buildDailySeries(daily, DAYS, now);
    const week = weekCompare(series);
    const totalRevenue = series.reduce((n, d) => n + d.revenue, 0);
    const totalOrders = series.reduce((n, d) => n + d.orders, 0);

    return res.status(200).json({
      success: true,
      generatedAt: now.toISOString(),
      days: DAYS,
      totals: {
        revenue: totalRevenue,
        orders: totalOrders,
        averageOrder: totalOrders ? Math.round(totalRevenue / totalOrders) : 0,
        products: productCount,
        customers: userCount,
      },
      weekChange: {
        revenue: pctChange(week.revenue.current, week.revenue.previous),
        orders: pctChange(week.orders.current, week.orders.previous),
      },
      daily: series,
      status: countsMap(status, ['processing', 'shipped', 'delivered', 'cancelled']),
      payment: countsMap(payment),
      delivery: countsMap(delivery, ['unassigned', 'assigned', 'picked_up', 'out_for_delivery', 'failed']),
      topProducts: products.map((p) => ({ name: p._id, quantity: p.quantity, revenue: p.revenue })),
      topCities: cities.map((c) => ({ city: c._id, orders: c.count })),
      lowStock: lowStock.map((p) => ({ _id: p._id, name: p.name, stock: p.stock })),
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = { getDashboardStats, DAYS, LOW_STOCK_LIMIT };
