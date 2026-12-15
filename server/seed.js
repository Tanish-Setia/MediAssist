const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Pharmacy = require('./models/Pharmacy');
const HealthCamp = require('./models/HealthCamp');
const Hospital = require('./models/Hospital');

const MOCK_INVENTORY = [
  { name: 'Paracetamol (500mg)', price: 2.50, stock: 120 },
  { name: 'Ibuprofen (400mg)', price: 3.99, stock: 85 },
  { name: 'Amoxicillin (250mg)', price: 12.45, stock: 40 },
  { name: 'Cough Syrup (100ml)', price: 6.50, stock: 60 },
  { name: 'Antihistamine (Allergy Relief)', price: 8.90, stock: 95 },
  { name: 'Sterile Bandages (Pack of 50)', price: 4.50, stock: 150 },
  { name: 'Antiseptic Wipes (Pack of 100)', price: 5.99, stock: 75 },
  { name: 'Aspirin (325mg)', price: 3.00, stock: 110 },
  { name: 'Vitamin C (1000mg, 90 tablets)', price: 7.99, stock: 200 },
  { name: 'First Aid Elastic Bandage', price: 3.50, stock: 80 }
];

const CENTERS = [
  { name: 'San Francisco', lat: 37.7749, lon: -122.4194 },
  { name: 'New York', lat: 40.7128, lon: -74.0060 },
  { name: 'London', lat: 51.5074, lon: -0.1278 },
  { name: 'Bangalore', lat: 12.9716, lon: 77.5946 }
];

function getRandomInventory() {
  const items = [...MOCK_INVENTORY];
  const count = 6 + Math.floor(Math.random() * 4);
  const shuffled = items.sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

async function seedData() {
  try {
    // 1. Seed demo organizer & patient users in MongoDB if needed
    let demoOrganizer = await User.findOne({ email: 'organizer@mediassist.org' });
    if (!demoOrganizer) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash('organizer123', salt);
      demoOrganizer = await User.create({
        name: 'Community Health Coordinator',
        email: 'organizer@mediassist.org',
        passwordHash: hash,
        phone: '+1-555-0199',
        bloodGroup: 'O+',
        role: 'organizer',
        addresses: ['742 Evergreen Terrace'],
        emergencyContacts: []
      });
      console.log('🌱 Seeded demo organizer account in MongoDB.');
    }

    let demoPatient = await User.findOne({ email: 'patient@mediassist.org' });
    if (!demoPatient) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash('patient123', salt);
      demoPatient = await User.create({
        name: 'Jane Doe',
        email: 'patient@mediassist.org',
        passwordHash: hash,
        phone: '+1-555-0188',
        bloodGroup: 'A+',
        role: 'patient',
        addresses: ['123 Main Street, Apt 4B'],
        emergencyContacts: [
          { name: 'John Doe', phone: '+1-555-0189', relationship: 'Spouse' }
        ]
      });
      console.log('🌱 Seeded demo patient account in MongoDB.');
    }

    // 2. Seed Pharmacies into MongoDB
    const countP = await Pharmacy.countDocuments();
    if (countP === 0) {
      console.log('🌱 Seeding pharmacies into MongoDB...');
      const pharmaciesToSeed = [];
      CENTERS.forEach((center, index) => {
        pharmaciesToSeed.push(
          {
            name: `Apex Care Pharmacy - ${center.name}`,
            location: { type: 'Point', coordinates: [center.lon + 0.003, center.lat - 0.002] },
            latitude: center.lat - 0.002,
            longitude: center.lon + 0.003,
            address: `102 Health Blvd, Near ${center.name} Center`,
            phone: `+1-555-010${index}1`,
            contact: `+1-555-010${index}1`,
            medicines: getRandomInventory(),
            inventory: getRandomInventory(),
            rating: 4.7
          },
          {
            name: `MediQuick 24/7 - ${center.name}`,
            location: { type: 'Point', coordinates: [center.lon - 0.004, center.lat + 0.003] },
            latitude: center.lat + 0.003,
            longitude: center.lon - 0.004,
            address: `409 Emergency Ave, ${center.name}`,
            phone: `+1-555-010${index}2`,
            contact: `+1-555-010${index}2`,
            medicines: getRandomInventory(),
            inventory: getRandomInventory(),
            rating: 4.2
          },
          {
            name: `Wellness Corner - ${center.name}`,
            location: { type: 'Point', coordinates: [center.lon + 0.005, center.lat + 0.005] },
            latitude: center.lat + 0.005,
            longitude: center.lon + 0.005,
            address: `77 Greenway Lane, ${center.name}`,
            phone: `+1-555-010${index}3`,
            contact: `+1-555-010${index}3`,
            medicines: getRandomInventory(),
            inventory: getRandomInventory(),
            rating: 4.5
          }
        );
      });
      await Pharmacy.insertMany(pharmaciesToSeed);
    } else {
      // Ensure all existing pharmacies in MongoDB have latitude, longitude, phone, and medicines populated
      const unmigrated = await Pharmacy.find({ 
        $or: [
          { latitude: { $exists: false } }, 
          { phone: { $exists: false } }, 
          { medicines: { $exists: false } }
        ] 
      });
      for (const p of unmigrated) {
        if (p.location && p.location.coordinates) {
          p.longitude = p.location.coordinates[0];
          p.latitude = p.location.coordinates[1];
        }
        if (!p.phone && p.contact) p.phone = p.contact;
        if (!p.medicines || p.medicines.length === 0) p.medicines = p.inventory;
        await p.save();
      }
    }

    // 3. Seed Hospitals into MongoDB

    const countH = await Hospital.countDocuments();
    if (countH === 0) {
      console.log('🌱 Seeding emergency hospitals into MongoDB...');
      const hospitalsToSeed = [];
      CENTERS.forEach((center, index) => {
        hospitalsToSeed.push(
          {
            name: `City Care Emergency Hospital - ${center.name}`,
            address: `45 Medical Center Drive, ${center.name}`,
            phone: `+1-555-911${index}1`,
            distance: '850m',
            specialties: ['Trauma Center', 'Cardiac Emergency', 'Pediatric ICU'],
            coordinates: { latitude: center.lat + 0.005, longitude: center.lon - 0.006 },
            location: { type: 'Point', coordinates: [center.lon - 0.006, center.lat + 0.005] },
            rating: 4.8
          },
          {
            name: `Metro General Medical Center - ${center.name}`,
            address: `880 Parkway Blvd, ${center.name}`,
            phone: `+1-555-911${index}2`,
            distance: '1.2km',
            specialties: ['Burn Care Center', 'Stroke Unit'],
            coordinates: { latitude: center.lat - 0.008, longitude: center.lon + 0.004 },
            location: { type: 'Point', coordinates: [center.lon + 0.004, center.lat - 0.008] },
            rating: 4.5
          },
          {
            name: `Mercy Sacred Heart Clinic - ${center.name}`,
            address: `12 Sanctuary Way, ${center.name}`,
            phone: `+1-555-911${index}3`,
            distance: '2.1km',
            specialties: ['General Outpatient', '24/7 First Aid'],
            coordinates: { latitude: center.lat + 0.012, longitude: center.lon - 0.011 },
            location: { type: 'Point', coordinates: [center.lon - 0.011, center.lat + 0.012] },
            rating: 4.2
          }
        );
      });
      await Hospital.insertMany(hospitalsToSeed);
    }

    // 4. Seed Health Camps into MongoDB
    const countC = await HealthCamp.countDocuments();
    if (countC === 0) {
      console.log('🌱 Seeding health camps into MongoDB...');
      const campsToSeed = [];
      CENTERS.forEach((center) => {
        campsToSeed.push(
          {
            title: `Blood Donation Campaign - ${center.name}`,
            category: 'Blood Donation',
            organizer: demoOrganizer._id,
            organizerId: demoOrganizer._id.toString(),
            organizerName: demoOrganizer.name,
            location: { type: 'Point', coordinates: [center.lon - 0.006, center.lat - 0.005] },
            latitude: center.lat - 0.005,
            longitude: center.lon - 0.006,
            address: `Community Hall, Center ${center.name}`,
            dateTime: '2026-09-15T09:00',
            date: '2026-09-15',
            time: '09:00',
            description: 'Donate blood, save lives. Free health checkups and snacks provided for all volunteers.',
            capacity: 100,
            registrationDetails: {
              requirements: 'Age 18+, Photo ID, Minimum weight 50kg',
              fee: 'Free',
              contactEmail: 'bloodhelp@mediassist.org',
              contactPhone: '+1-555-0100'
            },
            interestedUsers: []
          },
          {
            title: `Free Eye Checkup & Cataract Screening - ${center.name}`,
            category: 'Eye Checkup',
            organizer: demoOrganizer._id,
            organizerId: demoOrganizer._id.toString(),
            organizerName: demoOrganizer.name,
            location: { type: 'Point', coordinates: [center.lon + 0.007, center.lat - 0.001] },
            latitude: center.lat - 0.001,
            longitude: center.lon + 0.007,
            address: `Civic Center Annex, ${center.name}`,
            dateTime: '2026-10-02T10:00',
            date: '2026-10-02',
            time: '10:00',
            description: 'Comprehensive eye screening by certified ophthalmologists. Free prescription glasses distribution for eligible attendees.',
            capacity: 150,
            registrationDetails: {
              requirements: 'Bring previous prescription if available',
              fee: 'Free',
              contactEmail: 'eyescreening@mediassist.org',
              contactPhone: '+1-555-0102'
            },
            interestedUsers: []
          },
          {
            title: `Vaccination Drive & Booster Campaign - ${center.name}`,
            category: 'Vaccination',
            organizer: demoOrganizer._id,
            organizerId: demoOrganizer._id.toString(),
            organizerName: demoOrganizer.name,
            location: { type: 'Point', coordinates: [center.lon - 0.001, center.lat + 0.008] },
            latitude: center.lat + 0.008,
            longitude: center.lon - 0.001,
            address: `Central Park Pavilion, ${center.name}`,
            dateTime: '2026-09-28T08:00',
            date: '2026-09-28',
            time: '08:00',
            description: 'Annual influenza and emergency virus booster vaccine shots. Open to all age groups.',
            capacity: 250,
            registrationDetails: {
              requirements: 'Immunization card or government ID',
              fee: 'Free',
              contactEmail: 'vaccines@mediassist.org',
              contactPhone: '+1-555-0103'
            },
            interestedUsers: []
          }
        );
      });
      await HealthCamp.insertMany(campsToSeed);
    }

    console.log('✅ MongoDB Database Seeding Check Complete.');
  } catch (error) {
    console.error('⚠️ Seeding error:', error);
  }
}

module.exports = { seedData };
