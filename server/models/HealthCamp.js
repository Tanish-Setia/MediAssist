const mongoose = require('mongoose');

const HealthCampSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  category: { type: String, default: 'General Health' },
  organizer: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User',
    required: true
  },
  organizerId: { type: String }, // Synced for backward compatibility
  organizerName: { type: String, default: 'Community Organizer' },
  date: { type: String },
  time: { type: String },
  dateTime: { type: String }, // ISO string or format e.g. 2026-09-15T09:00
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  address: { type: String, required: true },
  latitude: { type: Number },
  longitude: { type: Number },
  capacity: { type: Number, required: true, default: 100 },
  registrationDetails: {
    requirements: { type: String, default: 'Valid photo ID required' },
    fee: { type: String, default: 'Free' },
    contactEmail: { type: String, default: '' },
    contactPhone: { type: String, default: '' }
  },
  interestedUsers: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  }]
}, {
  timestamps: true
});

HealthCampSchema.index({ location: '2dsphere' });

// Pre-save synchronization
HealthCampSchema.pre('save', function () {
  if (this.organizer && !this.organizerId) {
    this.organizerId = this.organizer.toString();
  }
  if (!this.organizer && this.organizerId) {
    try {
      this.organizer = new mongoose.Types.ObjectId(this.organizerId);
    } catch (e) {}
  }
  if (this.dateTime && (!this.date || !this.time)) {
    const parts = this.dateTime.split('T');
    if (parts[0] && !this.date) this.date = parts[0];
    if (parts[1] && !this.time) this.time = parts[1];
  } else if (this.date && this.time && !this.dateTime) {
    this.dateTime = `${this.date}T${this.time}`;
  }
  if (this.location && this.location.coordinates && this.location.coordinates.length === 2) {
    if (this.longitude === undefined || this.longitude === null) {
      this.longitude = this.location.coordinates[0];
    }
    if (this.latitude === undefined || this.latitude === null) {
      this.latitude = this.location.coordinates[1];
    }
  } else if (this.longitude !== undefined && this.latitude !== undefined) {
    this.location = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude]
    };
  }
});


HealthCampSchema.statics.findNearby = function (longitude, latitude, maxDistanceMeters = 50000) {
  return this.find({
    location: {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [Number(longitude), Number(latitude)]
        },
        $maxDistance: Number(maxDistanceMeters)
      }
    }
  });
};

module.exports = mongoose.model('HealthCamp', HealthCampSchema);
