const express = require('express');
const router = express.Router();
const { createRider, listRiders, updateRider } = require('../controller/riderController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// ── Admin Only ────────────────────────────────
router.get ('/',    protect, adminOnly, listRiders);
router.post('/',    protect, adminOnly, createRider);
router.put ('/:id', protect, adminOnly, updateRider);

module.exports = router;
