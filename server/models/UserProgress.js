const mongoose = require('mongoose');

const UserProgressSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required'],
    unique: true,
  },
  mission: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Mission',
    required: true,
  },
  status: {
    type: String,
    enum: {
      values: ['locked', 'in_progress', 'completed'],
      message: '{VALUE} is not a valid status',
    },
    default: 'locked',
  },
  score: {
    type: Number,
    min: [0, 'Score cannot be negative'],
    max: [100, 'Score cannot exceed 100'],
  },
  xpEarned: {
    type: Number,
    min: [0, 'XP earned cannot be negative'],
    default: 0,
  },
  attempts: [
    {
      attempt: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'QuizAttempt',
      },
      completedAt: {
        type: Date,
      },
    },
  ],
  completedAt: {
    type: Date,
  },
  lockedUntil: {
    type: Date,
  },
}, {
  timestamps: true,
  // Indexes defined inline for clarity
});

// Unique index on user (one progress doc per user)
UserProgressSchema.index({ user: 1 }, { unique: true });

// Compound index for quickly finding a user's missions and their status
UserProgressSchema.index({ user: 1, mission: 1 });

// Index for querying by status
UserProgressSchema.index({ status: 1 });

module.exports = mongoose.model('UserProgress', UserProgressSchema);