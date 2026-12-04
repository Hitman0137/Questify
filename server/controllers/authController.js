import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getJwtConfig } from '../config/jwt.js';
import User from '../models/User.js';

const SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[A-Za-z0-9_]+$/;
const REGISTER_ALLOWED_KEYS = new Set(['username', 'email', 'password']);
const LOGIN_ALLOWED_KEYS = new Set(['email', 'password']);
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('questify-dummy-password-for-timing', SALT_ROUNDS);

function sendError(res, statusCode, code, message) {
  return res.status(statusCode).json({
    success: false,
    error: { code, message },
  });
}

function validateAllowedKeys(body, allowedKeys) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return 'Request body must be a JSON object';
  }

  const unknownKeys = Object.keys(body).filter((key) => !allowedKeys.has(key));
  if (unknownKeys.length > 0) {
    return `Unknown field(s): ${unknownKeys.join(', ')}`;
  }

  return null;
}

/**
 * POST /api/auth/register
 * Create a new user account with a bcrypt-hashed password and return the safe user.
 */
export async function register(req, res, next) {
  try {
    const keyError = validateAllowedKeys(req.body, REGISTER_ALLOWED_KEYS);
    if (keyError) {
      return sendError(res, 400, 'VALIDATION_ERROR', keyError);
    }

    const { username, email, password } = req.body;

    if (typeof username !== 'string' || typeof email !== 'string' || typeof password !== 'string') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'username, email, and password are required');
    }

    const trimmedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Username must be between 3 and 30 characters'
      );
    }

    if (!USERNAME_REGEX.test(trimmedUsername)) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Username may only contain letters, numbers, and underscores'
      );
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'Please provide a valid email address');
    }

    if (password.trim().length === 0) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Password cannot be empty or whitespace only'
      );
    }

    const passwordByteLength = Buffer.byteLength(password, 'utf8');
    if (passwordByteLength < 8 || passwordByteLength > 72) {
      return sendError(
        res,
        400,
        'VALIDATION_ERROR',
        'Password must be between 8 and 72 bytes'
      );
    }

    const existingUser = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: trimmedUsername }],
    }).lean();

    if (existingUser) {
      if (existingUser.email === normalizedEmail) {
        return sendError(res, 409, 'EMAIL_TAKEN', 'An account with that email already exists');
      }
      return sendError(res, 409, 'USERNAME_TAKEN', 'An account with that username already exists');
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
      if (err?.keyPattern?.email) {
        return sendError(res, 409, 'EMAIL_TAKEN', 'An account with that email already exists');
      }
      if (err?.keyPattern?.username) {
        return sendError(
          res,
          409,
          'USERNAME_TAKEN',
          'An account with that username already exists'
        );
      }
      return sendError(
        res,
        409,
        'EMAIL_TAKEN',
        'An account with that email or username already exists'
      );
    }
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Verify email and password credentials and return an HS256 JWT plus the safe user.
 */
export async function login(req, res, next) {
  try {
    const keyError = validateAllowedKeys(req.body, LOGIN_ALLOWED_KEYS);
    if (keyError) {
      return sendError(res, 400, 'VALIDATION_ERROR', keyError);
    }

    const { email, password } = req.body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return sendError(res, 400, 'VALIDATION_ERROR', 'email and password are required');
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return sendError(res, 401, 'INVALID_CREDENTIALS', 'Invalid email or password');
    }

    if (user.isActive === false) {
      return sendError(res, 403, 'ACCOUNT_DISABLED', 'This account has been disabled');
    }

    const { secret, expiresIn } = getJwtConfig();
    const token = jwt.sign({ sub: user._id.toString() }, secret, {
      algorithm: 'HS256',
      expiresIn,
    });

    return res.status(200).json({
      success: true,
      data: {
        token,
        user: user.toSafeObject(),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Return the currently authenticated safe user loaded from the database.
 */
export function getMe(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}
