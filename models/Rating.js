const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema(
  {
    workOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'WorkOrder',
      required: true,
      unique: true // Each work order can only have one rating
    },
    fieldWorker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    ratedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    // Rating categories
    ratings: {
      quality: {
        type: Number,
        required: true,
        min: 1,
        max: 5
      },
      timeliness: {
        type: Number,
        required: true,
        min: 1,
        max: 5
      },
      professionalism: {
        type: Number,
        required: true,
        min: 1,
        max: 5
      },
      communication: {
        type: Number,
        required: true,
        min: 1,
        max: 5
      }
    },
    overallRating: {
      type: Number,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      maxlength: [500, 'Comment cannot be more than 500 characters']
    },
    wouldRecommend: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Calculate overall rating before saving
ratingSchema.pre('save', function (next) {
  const { quality, timeliness, professionalism, communication } = this.ratings;
  this.overallRating = (quality + timeliness + professionalism + communication) / 4;
  next();
});

// Indexes
ratingSchema.index({ fieldWorker: 1, createdAt: -1 });

module.exports = mongoose.model('Rating', ratingSchema);