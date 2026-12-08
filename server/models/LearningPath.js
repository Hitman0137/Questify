import mongoose from 'mongoose';

const LearningPathSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Learning path name is required'],
    trim: true,
    maxlength: [100, 'Learning path name cannot exceed 100 characters'],
  },
  slug: {
    type: String,
    required: [true, 'Learning path slug is required'],
    unique: true,
    lowercase: true,
    trim: true,
    minlength: [3, 'Learning path slug must be at least 3 characters'],
    maxlength: [100, 'Learning path slug cannot exceed 100 characters'],
    match: [/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Learning path slug must contain only lowercase letters, numbers, and hyphens'],
  },
  description: {
    type: String,
    required: [true, 'Learning path description is required'],
    trim: true,
  },
  order: {
    type: Number,
    default: 0,
  },
  gameName: {
    type: String,
    trim: true,
  },
  isPublished: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Unique index on slug is automatic due to `unique: true`
// Compound index for queries learning paths by order
LearningPathSchema.index({ order: 1 });

export default mongoose.model('LearningPath', LearningPathSchema);