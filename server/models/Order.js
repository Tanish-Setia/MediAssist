const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 }
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  userId: { type: String }, // Synced for backwards compatibility
  pharmacy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Pharmacy' 
  },
  pharmacyId: { type: String, required: true },
  pharmacyName: { type: String, required: true },
  items: [OrderItemSchema],
  medicines: [OrderItemSchema], // Alias for items
  deliveryAddress: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['placed', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled'], 
    default: 'placed' 
  },
  orderStatus: { // Explicit prompt requirement
    type: String, 
    enum: ['placed', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled'], 
    default: 'placed' 
  },
  totalAmount: { type: Number, required: true }
}, {
  timestamps: true
});

// Pre-save synchronization for user/userId, status/orderStatus, items/medicines
OrderSchema.pre('save', function () {
  if (this.user && !this.userId) {
    this.userId = this.user.toString();
  }
  if (!this.user && this.userId) {
    try {
      this.user = new mongoose.Types.ObjectId(this.userId);
    } catch (e) {}
  }
  if (this.status && !this.orderStatus) {
    this.orderStatus = this.status;
  }
  if (this.orderStatus && !this.status) {
    this.status = this.orderStatus;
  }
  if ((!this.items || this.items.length === 0) && this.medicines && this.medicines.length > 0) {
    this.items = this.medicines;
  } else if ((!this.medicines || this.medicines.length === 0) && this.items && this.items.length > 0) {
    this.medicines = this.items;
  }
});


module.exports = mongoose.model('Order', OrderSchema);

