const express = require('express');
const router = express.Router();
const HealthCamp = require('../models/HealthCamp');
const CampRegistration = require('../models/CampRegistration');
const authMiddleware = require('../middleware/auth');

// 1. Browse camps: Get camps near coordinates or all camps with optional category filter
const handleGetCamps = async (req, res) => {
  try {
    const { longitude, latitude, category, maxDistance } = req.query;

    let camps;
    if (longitude && latitude) {
      const distanceMeters = parseInt(maxDistance) || 50000;
      camps = await HealthCamp.findNearby(
        parseFloat(longitude),
        parseFloat(latitude),
        distanceMeters
      ).populate('organizer', 'name email phone');
    } else {
      camps = await HealthCamp.find({}).populate('organizer', 'name email phone');
    }

    // Filter by category if specified
    if (category && category !== 'All') {
      camps = camps.filter(camp => camp.category === category);
    }

    res.json(camps);
  } catch (error) {
    console.error('Error fetching camps:', error);
    res.status(500).json({ error: 'Server error searching health camps.' });
  }
};

router.get('/', handleGetCamps);
router.get('/nearby', handleGetCamps);

// 2. Patient: View all camp registrations for current logged-in user
router.get('/my-registrations', authMiddleware, async (req, res) => {
  try {
    const registrations = await CampRegistration.find({
      user: req.user.id,
      registrationStatus: { $ne: 'cancelled' }
    })
      .populate('camp')
      .sort({ registeredAt: -1 });

    res.json(registrations);
  } catch (error) {
    console.error('Error fetching user camp registrations:', error);
    res.status(500).json({ error: 'Server error retrieving your registrations.' });
  }
});

// 3. Organizer: View all attendee registrations for a specific camp
router.get('/:id/registrations', authMiddleware, async (req, res) => {
  try {
    const camp = await HealthCamp.findById(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Health camp not found.' });
    }

    const organizerId = camp.organizer?._id ? camp.organizer._id.toString() : (camp.organizer?.toString() || camp.organizerId);
    if (organizerId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Only the camp organizer can view registrations.' });
    }

    const registrations = await CampRegistration.find({ camp: req.params.id })
      .populate('user', 'name email phone bloodGroup')
      .sort({ registeredAt: -1 });

    res.json({
      campId: camp._id,
      campTitle: camp.title,
      totalRegistrations: registrations.length,
      registrations
    });
  } catch (error) {
    console.error('Error fetching camp registrations:', error);
    res.status(500).json({ error: 'Server error retrieving camp registrations.' });
  }
});

// 4. View single camp details
router.get('/:id', async (req, res) => {
  try {
    const camp = await HealthCamp.findById(req.params.id).populate('organizer', 'name email phone');
    if (!camp) {
      return res.status(404).json({ error: 'Health camp event not found.' });
    }
    res.json(camp);
  } catch (error) {
    console.error('Error fetching camp detail:', error);
    res.status(500).json({ error: 'Server error retrieving camp details.' });
  }
});

// 5. Organizer: Create a new health camp
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { 
      title, 
      category, 
      longitude, 
      latitude, 
      address, 
      dateTime, 
      date, 
      time, 
      description, 
      capacity, 
      registrationDetails 
    } = req.body;

    if (!title || !longitude || !latitude || !address || !description || !capacity) {
      return res.status(400).json({ error: 'Missing required health camp details.' });
    }

    const resolvedDateTime = dateTime || (date && time ? `${date}T${time}` : new Date().toISOString());
    const resolvedDate = date || (resolvedDateTime ? resolvedDateTime.split('T')[0] : '');
    const resolvedTime = time || (resolvedDateTime ? resolvedDateTime.split('T')[1] : '');

    const newCamp = await HealthCamp.create({
      title,
      category: category || 'General Health',
      organizer: req.user.id,
      organizerId: req.user.id,
      organizerName: req.user.name || 'Community Organizer',
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      },
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      address,
      dateTime: resolvedDateTime,
      date: resolvedDate,
      time: resolvedTime,
      description,
      capacity: parseInt(capacity),
      registrationDetails: registrationDetails || {
        requirements: 'Valid photo ID required',
        fee: 'Free'
      },
      interestedUsers: []
    });

    const populatedCamp = await HealthCamp.findById(newCamp._id).populate('organizer', 'name email phone');

    res.status(201).json(populatedCamp || newCamp);
  } catch (error) {
    console.error('Error creating health camp:', error);
    res.status(500).json({ error: 'Server error creating health camp.' });
  }
});

// 6. Organizer: Edit an existing health camp
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const camp = await HealthCamp.findById(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Health camp not found.' });
    }

    const organizerId = camp.organizer?._id ? camp.organizer._id.toString() : (camp.organizer?.toString() || camp.organizerId);
    if (organizerId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: You can only edit camps you created.' });
    }

    const { 
      title, 
      category, 
      longitude, 
      latitude, 
      address, 
      dateTime, 
      date, 
      time, 
      description, 
      capacity, 
      registrationDetails 
    } = req.body;

    if (title) camp.title = title;
    if (category) camp.category = category;
    if (address) camp.address = address;
    if (description) camp.description = description;
    if (capacity) camp.capacity = parseInt(capacity);
    if (dateTime) camp.dateTime = dateTime;
    if (date) camp.date = date;
    if (time) camp.time = time;
    if (registrationDetails) camp.registrationDetails = { ...camp.registrationDetails, ...registrationDetails };

    if (longitude !== undefined && latitude !== undefined) {
      camp.latitude = parseFloat(latitude);
      camp.longitude = parseFloat(longitude);
      camp.location = {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)]
      };
    }

    await camp.save();
    const updated = await HealthCamp.findById(camp._id).populate('organizer', 'name email phone');

    res.json(updated);
  } catch (error) {
    console.error('Error updating health camp:', error);
    res.status(500).json({ error: 'Server error updating health camp.' });
  }
});

// 7. Organizer: Delete a health camp and cascade delete its registrations
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const camp = await HealthCamp.findById(req.params.id);
    if (!camp) {
      return res.status(404).json({ error: 'Health camp not found.' });
    }

    const organizerId = camp.organizer?._id ? camp.organizer._id.toString() : (camp.organizer?.toString() || camp.organizerId);
    if (organizerId !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: You can only delete camps you created.' });
    }

    await HealthCamp.findByIdAndDelete(req.params.id);
    await CampRegistration.deleteMany({ camp: req.params.id });

    res.json({ message: 'Health camp and its registrations successfully deleted.' });
  } catch (error) {
    console.error('Error deleting health camp:', error);
    res.status(500).json({ error: 'Server error deleting health camp.' });
  }
});

// 8. Patient / User: Register or Toggle RSVP for a health camp
const handleRSVP = async (req, res) => {
  try {
    const campId = req.params.id;
    const userId = req.user.id;

    const camp = await HealthCamp.findById(campId);
    if (!camp) {
      return res.status(404).json({ error: 'Health camp event not found.' });
    }

    camp.interestedUsers = camp.interestedUsers || [];
    const isAlreadyRsvped = camp.interestedUsers.some(u => 
      (u._id ? u._id.toString() : u.toString()) === userId
    );

    let message = '';
    let registration = null;

    if (!isAlreadyRsvped) {
      // RSVP Join: check capacity
      if (camp.interestedUsers.length >= camp.capacity) {
        return res.status(400).json({ error: 'Registration failed. Camp is at full capacity.' });
      }

      camp.interestedUsers.push(userId);
      message = 'Successfully registered RSVP for the health camp!';

      // Create or reactivate persistent CampRegistration in MongoDB
      registration = await CampRegistration.findOneAndUpdate(
        { camp: campId, user: userId },
        { 
          registrationStatus: 'registered',
          registeredAt: new Date(),
          notes: req.body.notes || ''
        },
        { upsert: true, new: true }
      );
    } else {
      // RSVP Cancel
      camp.interestedUsers = camp.interestedUsers.filter(u => 
        (u._id ? u._id.toString() : u.toString()) !== userId
      );
      message = 'Successfully cancelled RSVP for the health camp.';

      // Update registration status to cancelled in MongoDB
      registration = await CampRegistration.findOneAndUpdate(
        { camp: campId, user: userId },
        { registrationStatus: 'cancelled' },
        { new: true }
      );
    }

    await camp.save();
    const updatedCamp = await HealthCamp.findById(campId).populate('organizer', 'name email phone');

    res.json({ 
      message, 
      interestedUsers: updatedCamp.interestedUsers, 
      camp: updatedCamp,
      registration 
    });
  } catch (error) {
    console.error('Error updating RSVP/registration:', error);
    res.status(500).json({ error: 'Server error processing registration.' });
  }
};

router.post('/:id/rsvp', authMiddleware, handleRSVP);
router.post('/:id/register', authMiddleware, handleRSVP);

module.exports = router;

