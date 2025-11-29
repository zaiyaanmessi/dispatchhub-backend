const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true // Each user has one current location
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      index: '2dsphere'
    },
    accuracy: {
      type: Number, // in meters
      default: 0
    },
    speed: {
      type: Number, // in m/s
      default: 0
    },
    heading: {
      type: Number, // in degrees
      default: 0
    },
    status: {
      type: String,
      enum: ['available', 'on_job', 'offline', 'break'],
      default: 'offline'
    },
    battery: {
      type: Number,
      min: 0,
      max: 100
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

// Create geospatial index
locationSchema.index({ coordinates: '2dsphere' });

// Index for queries
locationSchema.index({ user: 1, lastUpdated: -1 });
locationSchema.index({ status: 1 });

// Method to check if location is stale (older than 5 minutes)
locationSchema.methods.isStale = function () {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  return this.lastUpdated < fiveMinutesAgo;
};

module.exports = mongoose.model('Location', locationSchema);