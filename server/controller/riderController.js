const mongoose = require('mongoose');
const User = require('../models/User');
const { parsePagination } = require('../utils/query');
const { validateRiderInput, riderView } = require('../utils/riders');
const { clearAuthCache } = require('../middleware/authMiddleware');

// ── Rider banao (admin) ───────────────────────
async function createRider(req, res) {
  try {
    const { errors, value } = validateRiderInput(req.body);
    if (errors.length) {
      return res.status(400).json({ success: false, message: errors[0], errors });
    }

    if (await User.exists({ email: value.email })) {
      return res.status(400).json({ success: false, message: 'A user with this email already exists' });
    }

    const rider = await User.create({
      name: value.name,
      email: value.email,
      password: value.password,
      phone: value.phone,
      role: 'rider',
      rider: { city: value.city, isActive: true },
    });

    return res.status(201).json({ success: true, rider: riderView(rider) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'A user with this email already exists' });
    }
    console.error('createRider error:', error);
    return res.status(500).json({ success: false, message: 'Could not create rider' });
  }
}

// ── Riders ki list (admin) ────────────────────
async function listRiders(req, res) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = { role: 'rider' };
    const total = await User.countDocuments(filter);
    const riders = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    return res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      riders: riders.map(riderView),
    });
  } catch (error) {
    console.error('listRiders error:', error);
    return res.status(500).json({ success: false, message: 'Could not load riders' });
  }
}

// ── Rider badlo (admin): naam, phone, shehar, band/chalu, naya password ──
async function updateRider(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid rider ID' });
    }

    const { errors, value } = validateRiderInput(req.body, { partial: true });
    if (errors.length) {
      return res.status(400).json({ success: false, message: errors[0], errors });
    }

    const rider = await User.findOne({ _id: id, role: 'rider' }).select('+password');
    if (!rider) {
      return res.status(404).json({ success: false, message: 'Rider not found' });
    }

    if (value.name !== undefined) rider.name = value.name;
    if (value.phone !== undefined) rider.phone = value.phone;
    if (value.password !== undefined) rider.password = value.password;
    rider.rider = {
      city: value.city !== undefined ? value.city : rider.rider?.city,
      isActive: value.isActive !== undefined ? value.isActive : rider.rider?.isActive !== false,
    };

    await rider.save();
    clearAuthCache(rider._id);

    return res.status(200).json({ success: true, rider: riderView(rider) });
  } catch (error) {
    console.error('updateRider error:', error);
    return res.status(500).json({ success: false, message: 'Could not update rider' });
  }
}

module.exports = { createRider, listRiders, updateRider };
