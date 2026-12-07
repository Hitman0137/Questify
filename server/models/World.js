const mongoose = require('mongoose');

const WorldSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'World name is required'],
    trim: true,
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
  learningPath: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LearningPath',
    required: [true, 'Learning path reference is required'],
  },
  bossMission: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Mission',
    required: [true, 'Boss mission reference is required'],
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
});

// Unique index on order within a learning path context
// Compound index for querying worlds by learning path and order
WorldSchema.index({ learningPath: 1, order: 1 });

module.exports = mongoose.model('World', WorldSchema);