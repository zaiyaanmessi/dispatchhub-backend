const express = require('express');
const router = express.Router();
const Location = require('../models/Location');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');

// @desc    Get all active locations (for map view)
// @route   GET /api/locations
// @access  Private (Admin/Manager only)
router.get('/', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { status } = req.query;
    let filter = {};
    
    if (status) {
      filter.status = status;
    }

    const locations = await Location.find(filter)
      .populate('user', 'name email role phone')
      .sort({ lastUpdated: -1 });

    res.json(locations);
  } catch (error) {
    console.error('Error fetching locations:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Get single user's location
// @route   GET /api/locations/user/:userId
// @access  Private
router.get('/user/:userId', protect, async (req, res) => {
  try {
    // Field workers can only view their own location
    if (req.user.role === 'field_worker' && req.params.userId !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const location = await Location.findOne({ user: req.params.userId })
      .populate('user', 'name email role phone');

    if (!location) {
      return res.status(404).json({ message: 'Location not found' });
    }

    res.json(location);
  } catch (error) {
    console.error('Error fetching location:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update user's location
// @route   POST /api/locations
// @access  Private
router.post('/', protect, async (req, res) => {
  try {
    const { latitude, longitude, accuracy, speed, heading, status, battery } = req.body;

    if (!latitude || !longitude) {
      return res.status(400).json({ message: 'Latitude and longitude are required' });
    }

    // Find existing location or create new one
    let location = await Location.findOne({ user: req.user._id });

    if (location) {
      // Update existing location
      location.coordinates = [longitude, latitude];
      location.accuracy = accuracy || location.accuracy;
      location.speed = speed || location.speed;
      location.heading = heading || location.heading;
      location.status = status || location.status;
      location.battery = battery !== undefined ? battery : location.battery;
      location.lastUpdated = new Date();
      
      await location.save();
    } else {
      // Create new location
      location = new Location({
        user: req.user._id,
        coordinates: [longitude, latitude],
        accuracy: accuracy || 0,
        speed: speed || 0,
        heading: heading || 0,
        status: status || 'available',
        battery: battery || 100,
        lastUpdated: new Date()
      });
      
      await location.save();
    }

    const populatedLocation = await Location.findById(location._id)
      .populate('user', 'name email role phone');

    res.json(populatedLocation);
  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Update user's status
// @route   PUT /api/locations/status
// @access  Private
router.put('/status', protect, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['available', 'on_job', 'offline', 'break'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }

    let location = await Location.findOne({ user: req.user._id });

    if (!location) {
      return res.status(404).json({ message: 'Location not found. Please update location first.' });
    }

    location.status = status;
    location.lastUpdated = new Date();
    await location.save();

    const populatedLocation = await Location.findById(location._id)
      .populate('user', 'name email role phone');

    res.json(populatedLocation);
  } catch (error) {
    console.error('Error updating status:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Find nearby workers
// @route   GET /api/locations/nearby
// @access  Private (Admin/Manager only)
router.get('/nearby', protect, async (req, res) => {
  try {
    if (req.user.role === 'field_worker') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { longitude, latitude, maxDistance = 10000 } = req.query; // maxDistance in meters, default 10km

    if (!longitude || !latitude) {
      return res.status(400).json({ message: 'Longitude and latitude are required' });
    }

    const locations = await Location.find({
      coordinates: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          $maxDistance: parseInt(maxDistance)
        }
      },
      status: { $in: ['available', 'on_job'] } // Only active workers
    }).populate('user', 'name email role phone');

    res.json(locations);
  } catch (error) {
    console.error('Error finding nearby workers:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @desc    Delete location (logout/offline)
// @route   DELETE /api/locations
// @access  Private
router.delete('/', protect, async (req, res) => {
  try {
    const location = await Location.findOneAndUpdate(
      { user: req.user._id },
      { status: 'offline', lastUpdated: new Date() },
      { new: true }
    );

    if (!location) {
      return res.status(404).json({ message: 'Location not found' });
    }

    res.json({ message: 'Status updated to offline' });
  } catch (error) {
    console.error('Error updating location:', error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;