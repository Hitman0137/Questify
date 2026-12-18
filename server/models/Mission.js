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
      concept: {
        type: String,
        trim: true,
        lowercase: true,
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
    blanks: {
      type: [
        new mongoose.Schema(
          {
            prompt: { type: String, required: true, trim: true, maxlength: 500 },
            codeTemplate: { type: String, required: true, trim: true, maxlength: 2000 },
            answers: {
              type: [[String]],
              required: true,
              validate: {
                validator: (arr) =>
                  Array.isArray(arr) &&
                  arr.length > 0 &&
                  arr.every((group) => Array.isArray(group) && group.length > 0 && group.every((s) => typeof s === 'string' && s.trim().length > 0)),
                message: 'Each blank must have at least one accepted non-empty string answer',
              },
            },
          },
          { _id: false }
        ),
      ],
      default: undefined,
    },
    tests: {
      type: [
        new mongoose.Schema(
          {
            type: {
              type: String,
              required: true,
              enum: {
                values: ['call', 'variable', 'output'],
                message: '{VALUE} is not a valid test type',
              },
            },
            fn: { type: String, trim: true, maxlength: 100 },
            args: { type: [mongoose.Schema.Types.Mixed], default: undefined },
            name: { type: String, trim: true, maxlength: 100 },
            expected: { type: mongoose.Schema.Types.Mixed, required: true },
          },
          { _id: false }
        ),
      ],
      default: undefined,
      validate: {
        validator: (arr) => {
          if (arr === undefined) return true;
          if (!Array.isArray(arr)) return false;
          return arr.every((tc) => {
            if (!tc || typeof tc !== 'object') return false;
            if (tc.type === 'call') {
              return typeof tc.fn === 'string' && tc.fn.trim().length > 0 && Array.isArray(tc.args) && tc.expected !== undefined;
            }
            if (tc.type === 'variable') {
              return typeof tc.name === 'string' && tc.name.trim().length > 0 && tc.expected !== undefined;
            }
            if (tc.type === 'output') {
              return Array.isArray(tc.expected) && tc.expected.every((s) => typeof s === 'string');
            }
            return false;
          });
        },
        message: 'Invalid exercise test case',
      },
    },
    solution: {
      type: String,
      select: false,
      maxlength: 10000,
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