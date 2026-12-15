require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const { connectDB } = require('./config/db');
const { seedData } = require('./seed');

// Import routes
const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const pharmaciesRouter = require('./routes/pharmacies');
const ordersRouter = require('./routes/orders');
const ambulanceRouter = require('./routes/ambulance');
const campsRouter = require('./routes/camps');
const assistantRouter = require('./routes/assistant');
const locationsRouter = require('./routes/locations');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // Allow all origins for local dev/testing simplicity
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Configure database connection
connectDB().then(() => {
  seedData();
});

// Middleware
app.use(cors());
app.use(express.json());

// Expose Socket.IO server to routers
app.set('io', io);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'MediAssist Backend is running successfully.' });
});

// Register API Routes
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/pharmacies', pharmaciesRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/ambulance', ambulanceRouter);
app.use('/api/camps', campsRouter);
app.use('/api/assistant', assistantRouter);
app.use('/api/locations', locationsRouter);

// Socket.io Connection Logic
io.on('connection', (socket) => {
  console.log(`🔌 Client connected: ${socket.id}`);

  // Room subscription for live order updates
  socket.on('join_order', (orderId) => {
    socket.join(`order_${orderId}`);
    console.log(`📦 Socket ${socket.id} joined room: order_${orderId}`);
  });

  // Room subscription for live ambulance tracking updates
  socket.on('join_ambulance', (requestId) => {
    socket.join(`ambulance_${requestId}`);
    console.log(`🚑 Socket ${socket.id} joined room: ambulance_${requestId}`);
  });

  // Real-time ambulance location updates via Socket.io persisted in MongoDB
  socket.on('update_ambulance_location', async (data) => {
    try {
      const { requestId, latitude, longitude } = data || {};
      if (!requestId || latitude === undefined || longitude === undefined) return;

      const Ambulance = require('./models/Ambulance');
      const lat = parseFloat(latitude);
      const lon = parseFloat(longitude);

      const updated = await Ambulance.findByIdAndUpdate(
        requestId,
        {
          latitude: lat,
          longitude: lon,
          'assignedDriver.location.latitude': lat,
          'assignedDriver.location.longitude': lon,
          'driver.location.latitude': lat,
          'driver.location.longitude': lon,
          location: {
            type: 'Point',
            coordinates: [lon, lat]
          }
        },
        { new: true }
      );

      if (updated) {
        io.to(`ambulance_${requestId}`).emit('ambulanceLocationUpdate', {
          requestId,
          latitude: lat,
          longitude: lon,
          driver: updated.driver
        });
        io.to(`ambulance_${requestId}`).emit('ambulanceStatusUpdate', updated);
      }
    } catch (err) {
      console.error('Socket ambulance location update error:', err);
    }
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`🚀 MediAssist Backend running on port ${PORT}`);
});
