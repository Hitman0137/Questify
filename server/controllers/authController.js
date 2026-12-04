import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sendError(res, statusCode, code, message) {
  return res.status(statusCode).json({
    success: false,
    error: { code, message },
  });
}

/**
 * POST /api/auth/register
 * Create a new user account with a bcrypt-hashed password and return the safe user.
 */
export async function register(req, res, next) {
  try {
    const { username, email, password } = req.body ?? {};

    if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      return sendError(res, 400, 'BAD_REQUEST', 'username, email, and password are required');
    }

    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
      return sendError(res, 400, 'BAD_REQUEST', 'Username must be between 3 and 30 characters');
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return sendError(res, 400, 'BAD_REQUEST', 'Please provide a valid email address');
    }

    if (password.length < 6 || password.length > 128) {
      return sendError(res, 400, 'BAD_REQUEST', 'Password must be between 6 and 128 characters');
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: trimmedUsername }],
    }).lean();

    if (existingUser) {
      return sendError(
        res,
        409,
        'DUPLICATE_USER',
        'An account with that email or username already exists'
      );
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await User.create({
      username: trimmedUsername,
      email: normalizedEmail,
      passwordHash,
    });

    return res.status(201).json({
      success: true,
      data: {
        user: user.toSafeObject(),
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return sendError(
        res,
        409,
        'DUPLICATE_USER',
        'An account with that email or username already exists'
      );
    }
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Verify email and password credentials and return the safe user (no JWT on Day 4).
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body ?? {};

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return sendError(res, 400, 'BAD_REQUEST', 'email and password are required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    return res.status(200).json({
      success: true,
      data: {
        user: user.toSafeObject(),
      },
    });
  } catch (err) {
    return next(err);
  }
}
