const express = require('express');
const router = express.Router();
const Pharmacy = require('../models/Pharmacy');

// Search nearby pharmacies
router.get('/nearby', async (req, res) => {
  try {
    const { longitude, latitude, maxDistance } = req.query;

    if (!longitude || !latitude) {
      return res.status(400).json({ error: 'Latitude and longitude coordinates are required.' });
    }

    // Default max distance is 10km (10000 meters)
    const distanceMeters = parseInt(maxDistance) || 10000;

    const pharmacies = await Pharmacy.findNearby(
      parseFloat(longitude),
      parseFloat(latitude),
      distanceMeters
    );

    res.json(pharmacies);
  } catch (error) {
    console.error('Error finding nearby pharmacies:', error);
    res.status(500).json({ error: 'Server error searching nearby pharmacies.' });
  }
});

// Get pharmacy details + inventory
router.get('/:id', async (req, res) => {
  try {
    const pharmacy = await Pharmacy.findById(req.params.id);
    if (!pharmacy) {
      return res.status(404).json({ error: 'Pharmacy not found.' });
    }
    res.json(pharmacy);
  } catch (error) {
    console.error('Error retrieving pharmacy:', error);
    res.status(500).json({ error: 'Server error retrieving pharmacy.' });
  }
});

module.exports = router;
