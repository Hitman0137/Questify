import mongoose from 'mongoose';

const WorldSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'World name is required'],
    trim: true,
  },
  slug: {
    type: String,
    required: [true, 'World slug is required'],
    unique: true,
    lowercase: true,
    trim: true,
    minlength: [3, 'World slug must be at least 3 characters'],
    maxlength: [100, 'World slug cannot exceed 100 characters'],
    match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'World slug must contain only lowercase letters, numbers, and hyphens'],
  },
  description: {
    type: String,
    required: [true, 'World description is required'],
    trim: true,
  },
  order: {
    type: Number,
    required: [true, 'World order is required'],
    min: 1,
  },
  gameName: {
    type: String,
    trim: true,
  },
  learningPath: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LearningPath',
    required: [true, 'Learning path reference is required'],
  },
  isPublished: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Unique compound index: at most one world per learning path at each order position
WorldSchema.index({ learningPath: 1, order: 1 }, { unique: true });

export default mongoose.model('World', WorldSchema);