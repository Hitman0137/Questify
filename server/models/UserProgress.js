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
  xpAwarded: {
    type: Number,
    min: [0, 'XP awarded cannot be negative'],
    default: 0,
  },
  bestStars: {
    type: Number,
    min: 0,
    max: 3,
    default: 0,
  },
  completedAt: {
    type: Date,
  },
  clearedAt: {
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
  battleSession: {
    lives: {
      type: Number,
      min: 0,
      max: 3,
      default: 3,
    },
    attempts: {
      type: Number,
      min: 0,
      default: 0,
    },
    mcIndex: {
      type: Number,
      min: 0,
      default: 0,
    },
    mcOrder: {
      type: [String],
      default: undefined,
    },
    hintsUsed: {
      type: Number,
      min: 0,
      max: 10,
      default: 0,
    },
    status: {
      type: String,
      enum: {
        values: ['active', 'defeated', 'cleared'],
        message: '{VALUE} is not a valid battle session status',
      },
      default: 'active',
    },
    startedAt: {
      type: Date,
    },
    updatedAt: {
      type: Date,
    },
    bossPhase: {
      type: Number,
      min: 1,
      max: 3,
    },
    bossHp: {
      type: Number,
      min: 0,
      max: 3,
    },
    phaseConcepts: {
      type: [String],
      default: undefined,
    },
    phaseQuestions: {
      type: [mongoose.Schema.Types.Mixed],
      default: undefined,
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