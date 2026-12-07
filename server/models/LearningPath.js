const mongoose = require('mongoose');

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
  worlds: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'World',
    },
  ],
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Unique index on slug is automatic due to `unique: true`
// Compound index for queries learning paths by order
LearningPathSchema.index({ order: 1 });

module.exports = mongoose.model('LearningPath', LearningPathSchema);