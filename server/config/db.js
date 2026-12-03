import mongoose from 'mongoose';

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

/**
 * Strip any MongoDB connection URI or credential pattern from an error message
 * so secrets are never written to logs.
 */
export function sanitizeDbError(err) {
  const rawMessage = err?.message || 'Unknown database connection error';
  return rawMessage.replace(/mongodb(\+srv)?:\/\/[^\s'"]+/gi, 'mongodb://<redacted>');
}

/**
 * Return the human-readable Mongoose connection state.
 */
export function getDbState() {
  return DB_STATES[mongoose.connection.readyState] ?? 'unknown';
}

/**
 * Connect to MongoDB Atlas using Mongoose.
 */
export async function connectDB(uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required');
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}
