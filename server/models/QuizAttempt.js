import mongoose from 'mongoose';

const AnswerEntrySchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    selectedIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
      validate: {
        validator: Number.isInteger,
        message: 'selectedIndex must be an integer',
      },
    },
    correct: {
      type: Boolean,
      required: true,
    },
    topicTag: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      required: true,
    },
  },
  { _id: false }
);

const QuizAttemptSchema = new mongoose.Schema(
  {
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
    answers: {
      type: [AnswerEntrySchema],
      default: [],
    },
    score: {
      type: Number,
      required: true,
      min: 0,
    },
    total: {
      type: Number,
      required: true,
      min: 1,
    },
    percent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    requiredScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    passed: {
      type: Boolean,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

QuizAttemptSchema.index({ user: 1, mission: 1, createdAt: -1 });

export default mongoose.model('QuizAttempt', QuizAttemptSchema);
