const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Pharmacy = require('../models/Pharmacy');
const authMiddleware = require('../middleware/auth');

// Get all orders for the authenticated user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const orders = await Order.find({
      $or: [{ user: req.user.id }, { userId: req.user.id }]
    })
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Server error retrieving orders.' });
  }
});

// Get specific order status and details
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email phone')
      .populate('pharmacy');

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const orderUserId = order.user?._id ? order.user._id.toString() : (order.user?.toString() || order.userId);
    if (orderUserId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied.' });
    }
    res.json(order);
  } catch (error) {
    console.error('Error fetching order detail:', error);
    res.status(500).json({ error: 'Server error retrieving order.' });
  }
});

// Create a new order
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { pharmacyId, items, deliveryAddress } = req.body;

    if (!pharmacyId || !items || !items.length || !deliveryAddress) {
      return res.status(400).json({ error: 'Missing required order fields.' });
    }

    const pharmacy = await Pharmacy.findById(pharmacyId);
    if (!pharmacy) {
      return res.status(404).json({ error: 'Pharmacy not found.' });
    }

    // Calculate total amount and verify inventory stock
    let totalAmount = 0;
    const inventorySource = pharmacy.medicines && pharmacy.medicines.length > 0 ? pharmacy.medicines : pharmacy.inventory;
    const updatedInventory = [...inventorySource];

    for (let orderItem of items) {
      const dbItem = updatedInventory.find(i => i.name === orderItem.name);
      if (!dbItem) {
        return res.status(400).json({ error: `Item ${orderItem.name} not found in pharmacy inventory.` });
      }
      if (dbItem.stock < orderItem.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${orderItem.name}.` });
      }
      
      dbItem.stock -= orderItem.quantity;
      totalAmount += dbItem.price * orderItem.quantity;
    }

    // Save updated pharmacy inventory in MongoDB
    await Pharmacy.findByIdAndUpdate(pharmacyId, { 
      medicines: updatedInventory,
      inventory: updatedInventory 
    });

    const itemPayload = items.map(item => ({
      name: item.name,
      price: item.price,
      quantity: item.quantity
    }));

    // Create the order with Mongoose ObjectId reference to User & Pharmacy
    const newOrder = await Order.create({
      user: req.user.id,
      userId: req.user.id,
      pharmacy: pharmacy._id,
      pharmacyId: pharmacy._id.toString(),
      pharmacyName: pharmacy.name,
      items: itemPayload,
      medicines: itemPayload,
      deliveryAddress,
      status: 'placed',
      orderStatus: 'placed',
      totalAmount
    });

    const populatedOrder = await Order.findById(newOrder._id).populate('user', 'name email phone');

    res.status(201).json(populatedOrder || newOrder);
  } catch (error) {
    console.error('Error placing order:', error);
    res.status(500).json({ error: 'Server error placing order.' });
  }
});

// Update order status directly
router.patch('/:id/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['placed', 'confirmed', 'out_for_delivery', 'delivered', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      req.params.id,
      { status, orderStatus: status },
      { new: true }
    ).populate('user', 'name email phone');

    if (!updatedOrder) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`order_${req.params.id}`).emit('orderStatusUpdate', updatedOrder);
      io.emit('order_user_update', updatedOrder);
    }

    res.json(updatedOrder);
  } catch (error) {
    console.error('Error updating order status:', error);
    res.status(500).json({ error: 'Server error updating order status.' });
  }
});

module.exports = router;

