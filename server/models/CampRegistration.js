const mongoose = require('mongoose');

const CampRegistrationSchema = new mongoose.Schema({
  camp: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'HealthCamp',
    required: true
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  registrationStatus: {
    type: String,
    enum: ['registered', 'confirmed', 'cancelled', 'attended'],
    default: 'registered'
  },
  registeredAt: {
    type: Date,
    default: Date.now
  },
  notes: {
    type: String,
    default: ''
  }
}, {
  timestamps: true
});

// Composite unique index so a user cannot have duplicate active registrations for the same camp
CampRegistrationSchema.index({ camp: 1, user: 1 });

module.exports = mongoose.model('CampRegistration', CampRegistrationSchema);
