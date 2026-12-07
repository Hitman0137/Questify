const mongoose = require('mongoose');

const MissionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Mission title is required'],
    trim: true,
    maxlength: [100, 'Mission title cannot exceed 100 characters'],
  },
  description: {
    type: String,
    required: [true, 'Mission description is required'],
    trim: true,
  },
  type: {
    type: String,
    required: [true, 'Mission type is required'],
    enum: {
      values: ['lesson', 'quiz', 'boss'],
      message: '{VALUE} is not a valid mission type',
    },
    default: 'lesson',
  },
  world: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'World',
    required: [true, 'World reference is required'],
  },
  order: {
    type: Number,
    required: [true, 'Mission order is required'],
    min: 1,
  },
  content: {
    type: String,
    required: function() {
      return this.type !== 'quiz';
    },
    trim: true,
  },
  requiredScore: {
    type: Number,
    min: [0, 'Required score must be at least 0'],
    max: [100, 'Required score cannot exceed 100'],
    default: 60,
  },
  xpReward: {
    type: Number,
    required: [true, 'XP reward is required'],
    min: [0, 'XP reward cannot be negative'],
    default: 0,
  },
  streakBonus: {
    type: Number,
    min: [0, 'Streak bonus cannot be negative'],
    default: 0,
  },
  prerequisites: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mission',
    },
  ],
  isBoss: {
    type: Boolean,
    default: false,
  },
}, {
  timestamps: true,
});

// Unique index on order within a world
MissionSchema.index({ world: 1, order: 1 });

// Compound index for querying missions by user progress
MissionSchema.index({ prerequisites: 1 });

module.exports = mongoose.model('Mission', MissionSchema);