import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { getJwtConfig } from '../config/jwt.js';
import User from '../models/User.js';

const UNAUTHORIZED_MESSAGE = 'Invalid or expired authentication token';
const SAFE_USER_FIELDS =
  '_id username displayName email role xp level streak lastActiveDate trophies isActive createdAt';

function sendAuthError(res, statusCode, code, message) {
  return res.status(statusCode).json({
    success: false,
    error: { code, message },
  });
}

/**
 * Verify Bearer HS256 JWT, load the user from MongoDB on every request,
 * and enforce strict isActive === false blocking.
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string') {
      return sendAuthError(res, 401, 'UNAUTHORIZED', UNAUTHORIZED_MESSAGE);
    }

    const parts = authHeader.trim().split(/\s+/);
    if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
      return sendAuthError(res, 401, 'UNAUTHORIZED', UNAUTHORIZED_MESSAGE);
    }

    const token = parts[1];
    const { secret } = getJwtConfig();

    let payload;
    try {
      payload = jwt.verify(token, secret, { algorithms: ['HS256'] });
    } catch {
      return sendAuthError(res, 401, 'UNAUTHORIZED', UNAUTHORIZED_MESSAGE);
    }

    const userId = payload?.sub;
    if (typeof userId !== 'string' || !mongoose.isValidObjectId(userId)) {
      return sendAuthError(res, 401, 'UNAUTHORIZED', UNAUTHORIZED_MESSAGE);
    }

    const user = await User.findById(userId).select(SAFE_USER_FIELDS);
    if (!user) {
      return sendAuthError(res, 401, 'UNAUTHORIZED', UNAUTHORIZED_MESSAGE);
    }

    if (user.isActive === false) {
      return sendAuthError(res, 403, 'ACCOUNT_DISABLED', 'This account has been disabled');
    }

    req.user = user.toSafeObject();
    return next();
  } catch (err) {
    return next(err);
  }
}
