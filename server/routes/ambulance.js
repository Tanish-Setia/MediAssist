const express = require('express');
const router = express.Router();
const Ambulance = require('../models/Ambulance');
const Hospital = require('../models/Hospital');
const authMiddleware = require('../middleware/auth');

// Get requests history for the logged-in user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const requests = await Ambulance.find({
      $or: [{ user: req.user.id }, { userId: req.user.id }]
    })
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 });
    res.json(requests);
  } catch (error) {
    console.error('Error fetching ambulance requests:', error);
    res.status(500).json({ error: 'Server error retrieving ambulance requests.' });
  }
});

// Get detailed request status
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const request = await Ambulance.findById(req.params.id).populate('user', 'name email phone');
    if (!request) {
      return res.status(404).json({ error: 'Ambulance request not found.' });
    }
    const requestUserId = request.user?._id ? request.user._id.toString() : (request.user?.toString() || request.userId);
    if (requestUserId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied.' });
    }
    res.json(request);
  } catch (error) {
    console.error('Error fetching request details:', error);
    res.status(500).json({ error: 'Server error retrieving request details.' });
  }
});

// Book an ambulance
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { 
      longitude, 
      latitude, 
      address, 
      pickupLocation, 
      destination, 
      emergencyType, 
      severity, 
      contactNumber 
    } = req.body;

    if (!longitude || !latitude || !emergencyType || !severity || !contactNumber) {
      return res.status(400).json({ error: 'Missing required ambulance request details.' });
    }

    const userLat = parseFloat(latitude);
    const userLon = parseFloat(longitude);
    const resolvedPickup = pickupLocation || address || 'Current Location';

    const driverInfo = {
      name: 'Officer David Vance',
      phone: '+1-555-0991',
      vehicleNo: 'AMB-EMER-409X',
      location: {
        latitude: userLat + 0.005,
        longitude: userLon - 0.005
      }
    };

    // Save persistent ambulance request in MongoDB
    const newRequest = await Ambulance.create({
      user: req.user.id,
      userId: req.user.id,
      pickupLocation: resolvedPickup,
      address: resolvedPickup,
      destination: destination || 'Nearest Emergency Center',
      latitude: userLat,
      longitude: userLon,
      location: {
        type: 'Point',
        coordinates: [userLon, userLat]
      },
      status: 'requested',
      ambulanceStatus: 'requested',
      emergencyType,
      severity,
      contactNumber,
      driver: driverInfo,
      assignedDriver: driverInfo
    });

    const populatedRequest = await Ambulance.findById(newRequest._id).populate('user', 'name email phone');

    // Notify user in real-time via Socket.io
    const io = req.app.get('io');
    if (io) {
      io.emit('ambulance_created', populatedRequest);
      io.to(`ambulance_${newRequest._id}`).emit('ambulanceStatusUpdate', populatedRequest);
    }

    // Simulate driver dispatch status progression via Socket.io and update MongoDB
    setTimeout(async () => {
      try {
        const updated = await Ambulance.findByIdAndUpdate(
          newRequest._id,
          { status: 'dispatched', ambulanceStatus: 'dispatched' },
          { new: true }
        ).populate('user', 'name email phone');

        if (io && updated) {
          io.to(`ambulance_${newRequest._id}`).emit('ambulanceStatusUpdate', updated);
          io.emit('ambulance_user_update', updated);
        }
      } catch (err) {
        console.error('Dispatch simulation error:', err);
      }
    }, 3000);

    res.status(201).json(populatedRequest || newRequest);
  } catch (error) {
    console.error('Error booking ambulance:', error);
    res.status(500).json({ error: 'Server error booking ambulance.' });
  }
});

// Update ambulance status (e.g., dispatched, arrived, completed)
router.patch('/:id/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['requested', 'dispatched', 'arrived', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status value.' });
    }

    const updated = await Ambulance.findByIdAndUpdate(
      req.params.id,
      { status, ambulanceStatus: status },
      { new: true }
    ).populate('user', 'name email phone');

    if (!updated) {
      return res.status(404).json({ error: 'Ambulance request not found.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`ambulance_${req.params.id}`).emit('ambulanceStatusUpdate', updated);
      io.emit('ambulance_user_update', updated);
    }

    res.json(updated);
  } catch (error) {
    console.error('Error updating ambulance status:', error);
    res.status(500).json({ error: 'Server error updating status.' });
  }
});

// Real-time ambulance location update (e.g. driver GPS progression)
router.patch('/:id/location', authMiddleware, async (req, res) => {
  try {
    const { latitude, longitude } = req.body;
    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'Coordinates are required.' });
    }

    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);

    const updated = await Ambulance.findByIdAndUpdate(
      req.params.id,
      {
        latitude: lat,
        longitude: lon,
        'assignedDriver.location.latitude': lat,
        'assignedDriver.location.longitude': lon,
        'driver.location.latitude': lat,
        'driver.location.longitude': lon,
        location: {
          type: 'Point',
          coordinates: [lon, lat]
        }
      },
      { new: true }
    ).populate('user', 'name email phone');

    if (!updated) {
      return res.status(404).json({ error: 'Ambulance request not found.' });
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`ambulance_${req.params.id}`).emit('ambulanceLocationUpdate', {
        requestId: req.params.id,
        latitude: lat,
        longitude: lon,
        driver: updated.driver
      });
      io.to(`ambulance_${req.params.id}`).emit('ambulanceStatusUpdate', updated);
    }

    res.json(updated);
  } catch (error) {
    console.error('Error updating ambulance location:', error);
    res.status(500).json({ error: 'Server error updating ambulance location.' });
  }
});

// Fetch nearby reference hospitals from MongoDB
router.get('/hospitals/nearby', async (req, res) => {
  try {
    const { latitude, longitude, maxDistance } = req.query;
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Coordinates are required to find nearby hospitals.' });
    }

    const lat = parseFloat(latitude);
    const lon = parseFloat(longitude);
    const distanceMeters = parseInt(maxDistance) || 50000;

    let hospitals = await Hospital.findNearby(lon, lat, distanceMeters);

    if (!hospitals || hospitals.length === 0) {
      // Fallback to all hospitals in MongoDB if no 2dsphere matches in tight range
      hospitals = await Hospital.find({}).limit(10);
    }

    res.json(hospitals);
  } catch (error) {
    console.error('Error locating nearby hospitals:', error);
    res.status(500).json({ error: 'Server error retrieving nearby hospitals list.' });
  }
});

module.exports = router;

