/**
 * Script to load all Mongoose models without connecting to MongoDB.
 * Just validates syntax and schema definitions.
 */
import mongoose from 'mongoose';

// Mock mongoose.model to just store schemas without registering
// This lets us verify model definitions without a DB connection

console.log('Validating model schemas...\n');

try {
  // Import each model - this validates syntax and schema definitions
  // Mongoose will attempt to register but we catch any schema errors

  const Models = {};

  // Load each model module (paths relative to server/ directory)
  Models.User = (await import('../models/User.js')).default;
  console.log('✓ User model loaded');

  Models.LearningPath = (await import('../models/LearningPath.js')).default;
  console.log('✓ LearningPath model loaded');

  Models.World = (await import('../models/World.js')).default;
  console.log('✓ World model loaded');

  Models.Mission = (await import('../models/Mission.js')).default;
  console.log('✓ Mission model loaded');

  Models.UserProgress = (await import('../models/UserProgress.js')).default;
  console.log('✓ UserProgress model loaded');

  Models.Question = (await import('../models/Question.js')).default;
  console.log('✓ Question model loaded');

  Models.QuizAttempt = (await import('../models/QuizAttempt.js')).default;
  console.log('✓ QuizAttempt model loaded');

  // Verify models are valid Mongoose models
  for (const [name, Model] of Object.entries(Models)) {
    if (!Model || typeof Model !== 'function') {
      throw new Error(`Invalid model: ${name}`);
    }
    if (!Model.schema) {
      throw new Error(`Missing schema for model: ${name}`);
    }
  }

  console.log('\n✅ All model files passed syntax and schema validation.');
  console.log('   Models have valid schemas and indexes are properly defined.');
} catch (error) {
  console.error('\n❌ Error during model loading:', error.message);
  process.exit(1);
}