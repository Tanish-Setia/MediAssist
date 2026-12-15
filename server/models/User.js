const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  phone: { type: String, required: true },
  bloodGroup: { type: String, default: '' },
  addresses: [{ type: String }],
  role: { 
    type: String, 
    enum: ['patient', 'user', 'organizer', 'admin'], 
    default: 'patient' 
  },
  createdAt: { type: Date, default: Date.now },
  emergencyContacts: [{
    name: { type: String },
    phone: { type: String },
    relationship: { type: String }
  }]
});

// Normalize 'user' role to 'patient' on save
UserSchema.pre('save', function () {
  if (this.role === 'user') {
    this.role = 'patient';
  }
});


module.exports = mongoose.model('User', UserSchema);

