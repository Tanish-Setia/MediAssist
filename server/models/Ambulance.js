const mongoose = require('mongoose');

const AmbulanceSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  userId: { type: String }, // Synced for backward compatibility
  pickupLocation: { type: String, default: '' },
  destination: { type: String, default: '' },
  ambulanceStatus: {
    type: String,
    enum: ['requested', 'dispatched', 'arrived', 'completed', 'cancelled'],
    default: 'requested'
  },
  status: { // Synced with ambulanceStatus
    type: String,
    enum: ['requested', 'dispatched', 'arrived', 'completed', 'cancelled'],
    default: 'requested'
  },
  latitude: { type: Number },
  longitude: { type: Number },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  address: { type: String, default: '' },
  emergencyType: { type: String, required: true },
  severity: { type: String, enum: ['mild', 'moderate', 'severe', 'critical'], required: true },
  contactNumber: { type: String, required: true },
  driver: {
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    vehicleNo: { type: String, default: '' },
    location: {
      latitude: { type: Number },
      longitude: { type: Number }
    }
  },
  assignedDriver: { // Synced with driver
    name: { type: String, default: '' },
    phone: { type: String, default: '' },
    vehicleNo: { type: String, default: '' },
    location: {
      latitude: { type: Number },
      longitude: { type: Number }
    }
  }
}, {
  timestamps: true
});

AmbulanceSchema.index({ location: '2dsphere' });

// Pre-save synchronization
AmbulanceSchema.pre('save', function () {
  if (this.user && !this.userId) {
    this.userId = this.user.toString();
  }
  if (!this.user && this.userId) {
    try {
      this.user = new mongoose.Types.ObjectId(this.userId);
    } catch (e) {}
  }
  if (this.ambulanceStatus && !this.status) {
    this.status = this.ambulanceStatus;
  }
  if (this.status && !this.ambulanceStatus) {
    this.ambulanceStatus = this.status;
  }
  if (!this.pickupLocation && this.address) {
    this.pickupLocation = this.address;
  }
  if (!this.address && this.pickupLocation) {
    this.address = this.pickupLocation;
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
  if (this.driver && !this.assignedDriver) {
    this.assignedDriver = this.driver;
  } else if (this.assignedDriver && !this.driver) {
    this.driver = this.assignedDriver;
  }
});


module.exports = mongoose.model('Ambulance', AmbulanceSchema);
