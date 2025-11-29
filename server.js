const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const morgan = require('morgan');
const helmet = require('helmet');
const mongoose = require('mongoose'); 
const connectDB = require('./config/db');

// Load env variables
dotenv.config();

// Connect to MongoDB
connectDB();

const app = express();

// Middleware
app.use(helmet()); // Security headers
app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true
}));
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies
app.use(morgan('dev')); // Logging

// ============= ROUTES =============
// Import routes (DECLARE ONLY ONCE HERE)
const authRoutes = require('./routes/authRoutes');
const workOrderRoutes = require('./routes/workOrderRoutes');
const userRoutes = require('./routes/userRoutes');
const locationRoutes = require('./routes/locationRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

// Mount API routes
app.use('/api/auth', authRoutes);
app.use('/api/workorders', workOrderRoutes);
app.use('/api/users', userRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/analytics', analyticsRoutes);

// Basic test route
app.get('/', (req, res) => {
  res.json({ 
    message: 'DispatchHub API is running!',
    version: '1.0.0',
    database: 'Connected'
  });
});

// Health check route
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK',
    timestamp: new Date().toISOString(),
    database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'
  });
});

// Test route to verify models
app.get('/api/test-models', async (req, res) => {
  const User = require('./models/User');
  const WorkOrder = require('./models/WorkOrder');
  const Message = require('./models/Message');
  const Rating = require('./models/Rating');
  
  res.json({
    message: 'All models loaded successfully!',
    models: ['User', 'WorkOrder', 'Message', 'Rating']
  });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
});