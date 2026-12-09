import mongoose from 'mongoose';

const QuestionSchema = new mongoose.Schema(
  {
    mission: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Mission',
      required: [true, 'Mission reference is required'],
    },
    key: {
      type: String,
      required: [true, 'Question key is required'],
      trim: true,
      lowercase: true,
    },
    order: {
      type: Number,
      required: [true, 'Question order is required'],
      min: [1, 'Question order must be at least 1'],
    },
    kind: {
      type: String,
      enum: ['mcq', 'predict-output'],
      default: 'mcq',
    },
    topicTag: {
      type: String,
      required: [true, 'Topic tag is required'],
      trim: true,
      lowercase: true,
    },
    difficulty: {
      type: String,
      enum: {
        values: ['easy', 'medium', 'hard'],
        message: '{VALUE} is not a valid difficulty',
      },
      required: [true, 'Difficulty is required'],
    },
    prompt: {
      type: String,
      required: [true, 'Question prompt is required'],
      trim: true,
    },
    options: {
      type: [String],
      required: [true, 'Options are required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4,
        message: 'Question must have exactly 4 options',
      },
    },
    correctIndex: {
      type: Number,
      required: [true, 'Correct index is required'],
      min: [0, 'correctIndex must be between 0 and 3'],
      max: [3, 'correctIndex must be between 0 and 3'],
      select: false,
      validate: {
        validator: Number.isInteger,
        message: 'correctIndex must be an integer',
      },
    },
    explanation: {
      type: String,
      required: [true, 'Explanation is required'],
      trim: true,
    },
    isPublished: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

QuestionSchema.index({ mission: 1, key: 1 }, { unique: true });
QuestionSchema.index({ mission: 1, order: 1 });

export default mongoose.model('Question', QuestionSchema);
