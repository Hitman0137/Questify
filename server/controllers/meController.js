import bcrypt from 'bcryptjs';
import QuizAttempt from '../models/QuizAttempt.js';
import User from '../models/User.js';
import UserProgress from '../models/UserProgress.js';
import { deleteUserAndData } from '../utils/accountDeletion.js';

const SALT_ROUNDS = 12;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROFILE_ALLOWED_KEYS = new Set([
  'displayName',
  'email',
  'currentPassword',
  'newPassword',
]);
const DELETE_ALLOWED_KEYS = new Set(['currentPassword', 'confirmation']);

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
 * PATCH /api/me/profile
 * Update the authenticated user's displayName, email, and/or password.
 */
export function createUpdateProfileHandler({ UserModel = User } = {}) {
  return async function updateProfile(req, res, next) {
    try {
      const keyError = validateAllowedKeys(req.body, PROFILE_ALLOWED_KEYS);
      if (keyError) {
        return sendError(res, 400, 'VALIDATION_ERROR', keyError);
      }

      const { displayName, email, currentPassword, newPassword } = req.body;
      const hasDisplayName = displayName !== undefined;
      const hasEmail = email !== undefined;
      const hasNewPassword = newPassword !== undefined;

      if (!hasDisplayName && !hasEmail && !hasNewPassword) {
        return sendError(
          res,
          400,
          'VALIDATION_ERROR',
          'Provide at least one field to update'
        );
      }

      let trimmedDisplayName;
      if (hasDisplayName) {
        if (typeof displayName !== 'string') {
          return sendError(res, 400, 'VALIDATION_ERROR', 'Display name must be a string');
        }
        trimmedDisplayName = displayName.trim();
        if (trimmedDisplayName.length < 2 || trimmedDisplayName.length > 30) {
          return sendError(
            res,
            400,
            'VALIDATION_ERROR',
            'Display name must be between 2 and 30 characters'
          );
        }
      }

      let normalizedEmail;
      if (hasEmail) {
        if (typeof email !== 'string') {
          return sendError(res, 400, 'VALIDATION_ERROR', 'Email must be a string');
        }
        normalizedEmail = email.trim().toLowerCase();
        if (!EMAIL_REGEX.test(normalizedEmail)) {
          return sendError(res, 400, 'VALIDATION_ERROR', 'Please provide a valid email address');
        }
      }

      if (hasNewPassword) {
        if (typeof newPassword !== 'string' || newPassword.trim().length === 0) {
          return sendError(
            res,
            400,
            'VALIDATION_ERROR',
            'Password cannot be empty or whitespace only'
          );
        }
        const byteLength = Buffer.byteLength(newPassword, 'utf8');
        if (byteLength < 8 || byteLength > 72) {
          return sendError(
            res,
            400,
            'VALIDATION_ERROR',
            'Password must be between 8 and 72 bytes'
          );
        }
      }

      const user = await UserModel.findById(req.user.id).select('+passwordHash');
      if (!user) {
        return sendError(res, 404, 'NOT_FOUND', 'User not found');
      }

      const emailChanged = hasEmail && normalizedEmail !== user.email;
      const requiresPasswordCheck = emailChanged || hasNewPassword;

      if (requiresPasswordCheck) {
        if (typeof currentPassword !== 'string' || !currentPassword) {
          return sendError(
            res,
            400,
            'VALIDATION_ERROR',
            'Current password is required to change email or password'
          );
        }
        const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!isMatch) {
          return sendError(res, 401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
        }
      }

      if (emailChanged) {
        const existing = await UserModel.findOne({
          email: normalizedEmail,
          _id: { $ne: user._id },
        }).lean();
        if (existing) {
          return sendError(res, 409, 'EMAIL_TAKEN', 'An account with that email already exists');
        }
        user.email = normalizedEmail;
      }

      if (hasDisplayName) {
        user.displayName = trimmedDisplayName;
      }

      if (hasNewPassword) {
        user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
      }

      await user.save();

      return res.status(200).json({
        success: true,
        data: {
          user: user.toSafeObject(),
        },
      });
    } catch (err) {
      if (err?.code === 11000 && err?.keyPattern?.email) {
        return sendError(res, 409, 'EMAIL_TAKEN', 'An account with that email already exists');
      }
      return next(err);
    }
  };
}

/**
 * DELETE /api/me
 * Verify currentPassword and permanently delete the authenticated user and all their data.
 */
export function createDeleteAccountHandler({
  UserModel = User,
  UserProgressModel = UserProgress,
  QuizAttemptModel = QuizAttempt,
} = {}) {
  return async function deleteAccount(req, res, next) {
    try {
      const keyError = validateAllowedKeys(req.body ?? {}, DELETE_ALLOWED_KEYS);
      if (keyError) {
        return sendError(res, 400, 'VALIDATION_ERROR', keyError);
      }

      const { currentPassword, confirmation } = req.body ?? {};
      if (typeof currentPassword !== 'string' || !currentPassword) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Current password is required');
      }

      if (confirmation !== undefined && confirmation !== 'DELETE') {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Confirmation must be DELETE');
      }

      const user = await UserModel.findById(req.user.id).select('+passwordHash');
      if (!user) {
        return sendError(res, 404, 'NOT_FOUND', 'User not found');
      }

      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isMatch) {
        return sendError(res, 401, 'INVALID_CREDENTIALS', 'Current password is incorrect');
      }

      await deleteUserAndData(user._id, {
        UserModel,
        UserProgressModel,
        QuizAttemptModel,
      });

      return res.status(200).json({
        success: true,
        data: { deleted: true },
      });
    } catch (err) {
      return next(err);
    }
  };
}
