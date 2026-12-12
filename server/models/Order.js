const mongoose = require('mongoose');
const { DELIVERY_STATUSES } = require('../utils/delivery');

const OrderItemSchema = new mongoose.Schema({
    product: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Product',
        required: true,
    },
    name: {
        type: String,
        required: true,
    },
    image: {
        type: String,
    },
    color: {
        type: String,
        default: null,
    },
    size: {
        type: String,
        default: null,
    },
    quantity: {
        type: Number,
        required: true,
        min: [1, 'Quantity must be at least 1'],
        default: 1,
    },
    price: {
        type: Number,
        required: true,
        min: [0, 'Price must be a positive number'],
    }
});

const OrderSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    orderItems: [OrderItemSchema],

    // Shipping details
    shippingAddress: {
        fullName: {
            type: String,
            required: [true, 'Please enter full name'],
            trim: true,
        },
        phone: {
            type: String,
            required: [true, 'Please enter phone number'],
            trim: true,
        },
        street: {
            type: String,
            required: [true, 'Please enter street address'],
            trim: true,
        },
        city: {
            type: String,
            required: [true, 'Please enter city'],
            trim: true,
        },
        zip: {
            type: String,
            trim: true,
        },
    },

    // Payment details
    PaymentMethod: {
        type: String,
        enum: ['COD', 'Credit Card', 'Jazzcash', 'Bank Transfer', 'Easypaisa'],
        required: [true, 'Payment method is required'],
        default: 'COD',
    },
    PaymentStatus: {
        type: String,
        enum: ['Pending', 'Completed', 'Failed', 'Refunded'],
        required: [true, 'Payment status is required'],
        default: 'Pending',
    },
    paidAt: {
        type: Date,
        default: null,
    },
    // Stripe (sirf 'Credit Card' orders ke liye)
    paymentIntentId: {
        type: String,
        default: null,
        index: true,
    },
    paymentFailedAt: {
        type: Date,
        default: null,
    },

    //pircing details
    itemsPrice: {
        type: Number,
        required: true,
        default: 0,
    },
    shippingPrice: {
        type: Number,
        required: true,
        default: 0,
    },
    totalPrice: {
        type: Number,
        required: true,
        default: 0,
    },

    // Order status
    orderStatus: {
        type: String,
        enum: ['processing', 'shipped', 'delivered', 'cancelled'],
        required: [true, 'Order status is required'],
        default: 'processing',
        lowercase: true,
    },
    // Order tracking timeline mein "Shipped" ka waqt dikhane ke liye
    shippedAt: {
        type: Date,
        default: null,
    },
    deliveredAt: {
        type: Date,
        default: null,
    },
    cancelledAt: {
        type: Date,
        default: null,
    },
    // Delivery: rider ka kaam. orderStatus (customer ko dikhne wala) iske saath sync rehta hai.
    // Purane orders mein ye hissa nahi hota; khali ka matlab 'unassigned'.
    delivery: {
        rider:            { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
        status:           { type: String, enum: DELIVERY_STATUSES, default: 'unassigned' },
        assignedAt:       { type: Date, default: null },
        acknowledgedAt:   { type: Date, default: null },   // rider ne order maan liya (accept)
        pickedUpAt:       { type: Date, default: null },
        outForDeliveryAt: { type: Date, default: null },
        deliveredAt:      { type: Date, default: null },
        failedAt:         { type: Date, default: null },
        failReason:       { type: String, default: '' },
        attempts:         { type: Number, default: 0 },     // kitni baar delivery fail hui
        promisedMinutes:  { type: Number, default: null },  // customer se kiya gaya wada
    },
    // 💡 Order Note field added strictly here
    orderNote: {
        type: String,
        trim: true,
        default: '',
    },
}, { timestamps: true });

// Rider ki list aur "available" orders ki talash tez rahe
OrderSchema.index({ 'delivery.rider': 1, 'delivery.status': 1 });
OrderSchema.index({ orderStatus: 1, 'delivery.status': 1, 'shippingAddress.city': 1 });

OrderSchema.methods.calculateTotals = function () {
    this.itemsPrice = this.orderItems.reduce((acc,items)=> {
        return acc + items.price * items.quantity;
    }, 0);
    
    this.shippingPrice = this.itemsPrice > 1000 ? 0 : 200;
    this.totalPrice = this.itemsPrice + this.shippingPrice;
}

OrderSchema.methods.UpdateOrderStatus = function (newStatus) {
    this.orderStatus = newStatus;

    if (newStatus === 'shipped') {
        this.shippedAt = Date.now();
    }
    if (newStatus === 'delivered') {
        this.deliveredAt = Date.now();
        // COD ka paisa delivery par milta hai; card ka webhook se pehle hi Completed hota hai
        if (this.PaymentMethod === 'COD') {
            this.PaymentStatus = 'Completed';
            this.paidAt = Date.now();
        }
    }
    if (newStatus === 'cancelled') {
        this.cancelledAt = Date.now();
    }
}

OrderSchema.pre('save', function () {
    if (this.isModified('orderItems')) {
        this.calculateTotals();
    }   
});

module.exports = mongoose.model('Order', OrderSchema);