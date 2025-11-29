const mongoose = require('mongoose');

const workOrderSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a title'],
      trim: true,
      maxlength: [100, 'Title cannot be more than 100 characters']
    },
    description: {
      type: String,
      required: [true, 'Please provide a description'],
      maxlength: [1000, 'Description cannot be more than 1000 characters']
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    status: {
      type: String,
      enum: ['pending', 'assigned', 'in_progress', 'completed', 'cancelled'],
      default: 'pending'
    },
    // Customer information
    customer: {
      name: {
        type: String,
        required: true,
        trim: true
      },
      phone: {
        type: String,
        required: true,
        trim: true
      },
      email: {
        type: String,
        trim: true,
        lowercase: true
      }
    },
    // Location
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true
      },
      address: {
        type: String,
        required: [true, 'Please provide an address']
      },
      city: String,
      state: String,
      zipCode: String
    },
    // Assignment
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    // Time tracking
    scheduledDate: {
      type: Date
    },
    startTime: {
      type: Date
    },
    completionTime: {
      type: Date
    },
    estimatedDuration: {
      type: Number, // in minutes
      default: 60
    },
    actualDuration: {
      type: Number // in minutes
    },
    // Photos and documentation
    photos: {
      before: [{
        url: String,
        publicId: String,
        uploadedAt: Date
      }],
      during: [{
        url: String,
        publicId: String,
        uploadedAt: Date
      }],
      after: [{
        url: String,
        publicId: String,
        uploadedAt: Date
      }]
    },
    // Required skills
    requiredSkills: [{
      type: String,
      trim: true
    }],
    // Notes and updates
    notes: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      content: String,
      createdAt: {
        type: Date,
        default: Date.now
      }
    }],
    // Completion details
    completionNotes: {
      type: String,
      maxlength: [500, 'Completion notes cannot be more than 500 characters']
    },
    customerSignature: {
      type: String // Base64 or URL
    },
    // Rating (filled after completion)
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    feedback: {
      type: String,
      maxlength: [500, 'Feedback cannot be more than 500 characters']
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Create geospatial index
workOrderSchema.index({ 'location.coordinates': '2dsphere' });

// Indexes for common queries
workOrderSchema.index({ status: 1, priority: -1 });
workOrderSchema.index({ assignedTo: 1, status: 1 });
workOrderSchema.index({ createdAt: -1 });

// Virtual for checking if job is overdue
workOrderSchema.virtual('isOverdue').get(function () {
  if (this.status === 'completed' || this.status === 'cancelled') {
    return false;
  }
  if (this.scheduledDate) {
    return new Date() > this.scheduledDate;
  }
  return false;
});

// Virtual for completion time status
workOrderSchema.virtual('completedOnTime').get(function () {
  if (this.status !== 'completed' || !this.actualDuration) {
    return null;
  }
  return this.actualDuration <= this.estimatedDuration;
});

// Method to calculate actual duration when completed
workOrderSchema.methods.calculateDuration = function () {
  if (this.startTime && this.completionTime) {
    const duration = (this.completionTime - this.startTime) / (1000 * 60); // Convert to minutes
    this.actualDuration = Math.round(duration);
  }
};

module.exports = mongoose.model('WorkOrder', workOrderSchema);