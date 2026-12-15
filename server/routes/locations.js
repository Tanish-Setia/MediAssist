const express = require('express');
const router = express.Router();
const {
  findNearbyPlaces,
  getDrivingRoute
} = require('../services/openStreetMapService');

// Discover nearby OpenStreetMap medical facilities.
router.get('/nearby', async (req, res) => {
  try {
    const { latitude, longitude, radius, category = 'all' } = req.query;
    const allowedCategories = ['all', 'medical', 'pharmacy'];
    if (!allowedCategories.includes(category)) {
      return res.status(400).json({ error: 'Category must be all, medical, or pharmacy.' });
    }

    const places = await findNearbyPlaces({ latitude, longitude, radius, category });
    res.json({ success: true, count: places.length, places });
  } catch (error) {
    console.error('OpenStreetMap nearby search failed:', error.message);
    res.status(error.status || 502).json({
      error: error.message || 'Unable to search nearby places right now.'
    });
  }
});

// Get a road route between two points using OSRM.
router.get('/route', async (req, res) => {
  try {
    const route = await getDrivingRoute({
      startLat: req.query.startLat,
      startLon: req.query.startLon,
      endLat: req.query.endLat,
      endLon: req.query.endLon
    });
    res.json({ success: true, route });
  } catch (error) {
    console.error('OSRM route lookup failed:', error.message);
    res.status(error.status || 502).json({
      error: error.message || 'Unable to calculate a route right now.'
    });
  }
});

module.exports = router;
