import mongoose from 'mongoose';

const MissionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Mission title is required'],
    trim: true,
    maxlength: [100, 'Mission title cannot exceed 100 characters'],
  },
  slug: {
    type: String,
    required: [true, 'Mission slug is required'],
    unique: true,
    lowercase: true,
    trim: true,
    minlength: [3, 'Mission slug must be at least 3 characters'],
    maxlength: [100, 'Mission slug cannot exceed 100 characters'],
    match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Mission slug must contain only lowercase letters, numbers, and hyphens'],
  },
  description: {
    type: String,
    trim: true,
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
  gameName: {
    type: String,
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
  topicTags: [
    {
      type: String,
      trim: true,
      lowercase: true,
    },
  ],
  lessonSections: [
    {
      heading: {
        type: String,
        trim: true,
      },
      body: {
        type: String,
        trim: true,
      },
    },
  ],
  exercise: {
    prompt: {
      type: String,
      trim: true,
    },
    starterCode: {
      type: String,
      trim: true,
    },
    hint: {
      type: String,
      trim: true,
    },
  },
  isBoss: {
    type: Boolean,
    default: false,
  },
  isPublished: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Unique compound index: at most one mission at each order within a world
MissionSchema.index({ world: 1, order: 1 }, { unique: true });

// Partial unique index: at most one boss per world
MissionSchema.index({ world: 1, isBoss: 1 }, {
  unique: true,
  partialFilterExpression: { isBoss: true }
});

export default mongoose.model('Mission', MissionSchema);