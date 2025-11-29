const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
      maxlength: [50, 'Name cannot be more than 50 characters']
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
        'Please provide a valid email'
      ]
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false // Don't return password in queries by default
    },
    role: {
      type: String,
      enum: ['admin', 'manager', 'field_worker'],
      default: 'field_worker'
    },
    phone: {
      type: String,
      trim: true
    },
    avatar: {
      type: String, // Cloudinary URL
      default: 'https://res.cloudinary.com/demo/image/upload/avatar-placeholder.png'
    },
    // Field worker specific fields
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0]
      },
      address: String,
      lastUpdated: Date
    },
    availability: {
      type: String,
      enum: ['available', 'busy', 'offline'],
      default: 'offline'
    },
    skills: [{
      type: String,
      trim: true
    }],
    // Performance metrics
    stats: {
      totalJobsCompleted: {
        type: Number,
        default: 0
      },
      averageRating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
      },
      totalRatings: {
        type: Number,
        default: 0
      },
      onTimeCompletionRate: {
        type: Number,
        default: 0,
        min: 0,
        max: 100
      }
    },
    isActive: {
      type: Boolean,
      default: true
    },
    lastLogin: {
      type: Date
    }
  },
  {
    timestamps: true, // Adds createdAt and updatedAt automatically
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Create geospatial index for location-based queries
userSchema.index({ 'currentLocation.coordinates': '2dsphere' });

// Index for faster queries
userSchema.index({ role: 1, availability: 1 });

// Hash password before saving
// Hash password before saving
userSchema.pre('save', async function () {
    // Only hash if password is modified
    if (!this.isModified('password')) {
      return;
    }
  
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  });

// Method to compare passwords
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Method to update stats after job completion
userSchema.methods.updateStats = function (rating, onTime) {
  this.stats.totalJobsCompleted += 1;
  
  // Update average rating
  const totalRatings = this.stats.totalRatings + 1;
  const currentTotal = this.stats.averageRating * this.stats.totalRatings;
  this.stats.averageRating = (currentTotal + rating) / totalRatings;
  this.stats.totalRatings = totalRatings;
  
  // Update on-time completion rate
  const totalJobs = this.stats.totalJobsCompleted;
  const currentOnTime = (this.stats.onTimeCompletionRate / 100) * (totalJobs - 1);
  this.stats.onTimeCompletionRate = ((currentOnTime + (onTime ? 1 : 0)) / totalJobs) * 100;
  
  return this.save();
};

module.exports = mongoose.model('User', userSchema);