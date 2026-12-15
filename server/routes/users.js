const express = require('express');
const router = express.Router();
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

// Update user profile fields (name, phone, bloodGroup)
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, phone, bloodGroup } = req.body;
    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (bloodGroup !== undefined) updateData.bloodGroup = bloodGroup;

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      updateData,
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({
      id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      phone: updatedUser.phone,
      bloodGroup: updatedUser.bloodGroup,
      role: updatedUser.role,
      addresses: updatedUser.addresses,
      emergencyContacts: updatedUser.emergencyContacts
    });
  } catch (error) {
    console.error('Error updating profile:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Add saved address
router.post('/addresses', authMiddleware, async (req, res) => {
  try {
    const { address } = req.body;
    if (!address) {
      return res.status(400).json({ error: 'Address string is required.' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.addresses = user.addresses || [];
    user.addresses.push(address);

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { addresses: user.addresses },
      { new: true }
    );

    res.json(updatedUser.addresses);
  } catch (error) {
    console.error('Error adding address:', error);
    res.status(500).json({ error: 'Failed to add address.' });
  }
});

// Delete saved address by index
router.delete('/addresses/:index', authMiddleware, async (req, res) => {
  try {
    const index = parseInt(req.params.index);
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.addresses = user.addresses || [];
    if (index < 0 || index >= user.addresses.length) {
      return res.status(400).json({ error: 'Invalid address index.' });
    }

    user.addresses.splice(index, 1);
    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { addresses: user.addresses },
      { new: true }
    );

    res.json(updatedUser.addresses);
  } catch (error) {
    console.error('Error deleting address:', error);
    res.status(500).json({ error: 'Failed to delete address.' });
  }
});

// Add emergency contact
router.post('/contacts', authMiddleware, async (req, res) => {
  try {
    const { name, phone, relationship } = req.body;
    if (!name || !phone || !relationship) {
      return res.status(400).json({ error: 'Name, phone, and relationship are required.' });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.emergencyContacts = user.emergencyContacts || [];
    
    const newContact = {
      _id: Math.random().toString(36).substr(2, 9),
      name,
      phone,
      relationship
    };
    
    user.emergencyContacts.push(newContact);

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { emergencyContacts: user.emergencyContacts },
      { new: true }
    );

    res.json(updatedUser.emergencyContacts);
  } catch (error) {
    console.error('Error adding contact:', error);
    res.status(500).json({ error: 'Failed to add contact.' });
  }
});

// Delete emergency contact by ID
router.delete('/contacts/:contactId', authMiddleware, async (req, res) => {
  try {
    const { contactId } = req.params;
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    user.emergencyContacts = user.emergencyContacts || [];
    user.emergencyContacts = user.emergencyContacts.filter(c => c._id !== contactId && c.id !== contactId);

    const updatedUser = await User.findByIdAndUpdate(
      req.user.id,
      { emergencyContacts: user.emergencyContacts },
      { new: true }
    );

    res.json(updatedUser.emergencyContacts);
  } catch (error) {
    console.error('Error deleting contact:', error);
    res.status(500).json({ error: 'Failed to delete contact.' });
  }
});

module.exports = router;
