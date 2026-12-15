const mongoose = require('mongoose');

const HospitalSchema = new mongoose.Schema({
  name: { type: String, required: true },
  address: { type: String, required: true },
  phone: { type: String, required: true },
  distance: { type: String, default: '' },
  specialties: [{ type: String }],
  coordinates: {
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true }
  },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  rating: { type: Number, default: 4.5 }
}, {
  timestamps: true
});

HospitalSchema.index({ location: '2dsphere' });

HospitalSchema.statics.findNearby = function (longitude, latitude, maxDistanceMeters = 50000) {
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

module.exports = mongoose.model('Hospital', HospitalSchema);
