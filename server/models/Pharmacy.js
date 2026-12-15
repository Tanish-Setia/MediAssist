const mongoose = require('mongoose');

const MedicineItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  stock: { type: Number, required: true, default: 0 }
}, { _id: false });

const PharmacySchema = new mongoose.Schema({
  name: { type: String, required: true },
  address: { type: String, required: true },
  phone: { type: String },
  contact: { type: String },
  latitude: { type: Number },
  longitude: { type: Number },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  medicines: [MedicineItemSchema],
  inventory: [MedicineItemSchema],
  rating: { type: Number, default: 4.0 }
}, {
  timestamps: true
});

// Synchronize phone/contact, latitude/longitude, and medicines/inventory
PharmacySchema.pre('save', function () {
  if (!this.phone && this.contact) {
    this.phone = this.contact;
  }
  if (!this.contact && this.phone) {
    this.contact = this.phone;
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

  // Synchronize medicines and inventory
  if ((!this.medicines || this.medicines.length === 0) && this.inventory && this.inventory.length > 0) {
    this.medicines = this.inventory;
  } else if ((!this.inventory || this.inventory.length === 0) && this.medicines && this.medicines.length > 0) {
    this.inventory = this.medicines;
  }
});


// 2dsphere index for geospatial queries on location
PharmacySchema.index({ location: '2dsphere' });



PharmacySchema.statics.findNearby = function (longitude, latitude, maxDistanceMeters = 50000) {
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

module.exports = mongoose.model('Pharmacy', PharmacySchema);

