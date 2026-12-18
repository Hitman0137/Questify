import mongoose from 'mongoose';

const UserProgressSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User reference is required'],
  },
  mission: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Mission',
    required: [true, 'Mission reference is required'],
  },
  status: {
    type: String,
    enum: {
      values: ['in_progress', 'completed'],
      message: '{VALUE} is not a valid status',
    },
    default: 'in_progress',
  },
  score: {
    type: Number,
    min: [0, 'Score cannot be negative'],
    max: [100, 'Score cannot exceed 100'],
    default: 0,
  },
  xpEarned: {
    type: Number,
    min: [0, 'XP earned cannot be negative'],
    default: 0,
  },
  completedAt: {
    type: Date,
  },
  guideProgress: {
    viewedCards: {
      type: [Number],
      default: [],
    },
    skipped: {
      type: Boolean,
      default: false,
    },
    completedGuide: {
      type: Boolean,
      default: false,
    },
  },
}, {
  timestamps: true,
});

// Compound unique index: one progress document per (user, mission) pair
UserProgressSchema.index({ user: 1, mission: 1 }, { unique: true });

// Indexes for common queries
UserProgressSchema.index({ user: 1, status: 1 });
UserProgressSchema.index({ mission: 1 });

export default mongoose.model('UserProgress', UserProgressSchema);