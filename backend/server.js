const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const { connectRedis, redisClient } = require('./config/redis');

// Import routes
const routesRouter = require('./routes/routes');
const busesRouter = require('./routes/buses');
const etaRouter = require('./routes/eta');
const schedulesRouter = require('./routes/schedules');
const bookingsRouter = require('./routes/bookings');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/routes', routesRouter);
app.use('/api/buses', busesRouter);
app.use('/api/eta', etaRouter);
app.use('/api/schedules', schedulesRouter);
app.use('/api/bookings', bookingsRouter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// WebSocket connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Join route-specific rooms for targeted updates
  socket.on('join-route', (routeId) => {
    socket.join(`route-${routeId}`);
    console.log(`Client ${socket.id} joined route ${routeId}`);
  });
  
  socket.on('leave-route', (routeId) => {
    socket.leave(`route-${routeId}`);
    console.log(`Client ${socket.id} left route ${routeId}`);
  });
  
  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Redis subscriber for real-time updates
const subscribeToBusUpdates = async () => {
  try {
    await connectRedis();
    
    // Subscribe to bus position updates
    await redisClient.subscribe('bus-positions', (message) => {
      try {
        const data = JSON.parse(message);
        
        // Broadcast to all connected clients
        io.emit('bus-position-update', data);
        
        // Also broadcast to route-specific rooms
        if (data.route_id) {
          io.to(`route-${data.route_id}`).emit('bus-position-update', data);
        }
      } catch (error) {
        console.error('Error processing Redis message:', error);
      }
    });
    
    console.log('Subscribed to Redis bus-positions channel');
  } catch (error) {
    console.error('Redis subscription error:', error);
  }
};

// Start server
server.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  await subscribeToBusUpdates();
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('Shutting down server...');
  await redisClient.quit();
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = { app, io };
