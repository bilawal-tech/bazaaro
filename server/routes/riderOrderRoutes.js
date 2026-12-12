const express = require('express');
const router = express.Router();
const {
  listMyOrders, acceptOrder, releaseOrder, pickupOrder, outForDelivery, deliverOrder, failDelivery,
} = require('../controller/riderOrders');
const { protect, riderOnly } = require('../middleware/authMiddleware');

// Sirf rider. Admin ke liye assign/unassign orderRoutes mein hain.
router.use(protect, riderOnly);

router.get('/',             listMyOrders);      // ?tab=available | mine | done
router.put('/:id/accept',   acceptOrder);       // available se uthao ya admin ka diya hua maan lo
router.put('/:id/release',  releaseOrder);      // pickup se pehle wapas
router.put('/:id/pickup',   pickupOrder);
router.put('/:id/out',      outForDelivery);
router.put('/:id/deliver',  deliverOrder);
router.put('/:id/fail',     failDelivery);      // body: { reason }

module.exports = router;
