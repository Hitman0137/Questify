const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const USERNAME_REGEX = /^[A-Za-z0-9_]+$/
const textEncoder = new TextEncoder()

export function getUtf8ByteLength(value) {
  return textEncoder.encode(value).length
}

/**
 * Day 7 error mapping ready for POST /api/auth/login.
 * INVALID_CREDENTIALS intentionally uses one generic message.
 */
export const LOGIN_ERROR_MESSAGES = {
  VALIDATION_ERROR: 'Please enter a valid email and password.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  ACCOUNT_DISABLED: 'This account has been disabled. Contact an administrator.',
  UNAUTHORIZED: 'Your session is invalid or expired. Please log in again.',
  INTERNAL_ERROR: 'Server error while signing in. Please try again shortly.',
  NETWORK_ERROR: 'Unable to reach the server. Check your connection and try again.',
}

export function validateLoginForm({ email, password }) {
  const errors = {}
  const normalizedEmail = email.trim().toLowerCase()

  if (!normalizedEmail) {
    errors.email = 'Email is required.'
  } else if (!EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = 'Please provide a valid email address.'
  }

  if (!password) {
    errors.password = 'Password is required.'
  }

  return errors
}

/**
 * Mirrors server/controllers/authController.js & server/models/User.js rules:
 * - username: trimmed, 3..30 characters
 * - email: trimmed + lowercased, EMAIL_REGEX
 * - password: never trimmed, not whitespace-only, 8..72 UTF-8 bytes
 * - confirmPassword: client-only match check
 */
export function validateRegisterForm({ username, email, password, confirmPassword }) {
  const errors = {}
  const trimmedUsername = username.trim()
  const normalizedEmail = email.trim().toLowerCase()

  if (trimmedUsername.length < 3 || trimmedUsername.length > 30) {
    errors.username = 'Username must be between 3 and 30 characters.'
  } else if (!USERNAME_REGEX.test(trimmedUsername)) {
    errors.username = 'Username may only contain letters, numbers, and underscores.'
  }

  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    errors.email = 'Please provide a valid email address.'
  }

  if (password.trim().length === 0) {
    errors.password = 'Password cannot be empty or whitespace only.'
  } else {
    const byteLength = getUtf8ByteLength(password)
    if (byteLength < 8 || byteLength > 72) {
      errors.password = 'Password must be between 8 and 72 bytes.'
    }
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'Please confirm your password.'
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return errors
}

export function getPasswordStrength(password) {
  if (!password) {
    return { level: 0, label: 'Empty', barClass: 'w-0 bg-surface-highest' }
  }

  const bytes = getUtf8ByteLength(password)
  if (bytes < 8 || password.trim().length === 0) {
    return { level: 1, label: 'Too short', barClass: 'w-1/4 bg-neon-crimson' }
  }

  let score = 1
  if (bytes >= 12) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1

  if (score <= 2) {
    return { level: 2, label: 'Fair', barClass: 'w-2/4 bg-neon-gold' }
  }
  if (score === 3) {
    return { level: 3, label: 'Good', barClass: 'w-3/4 bg-neon-cyan' }
  }
  return { level: 4, label: 'Strong', barClass: 'w-full bg-neon-emerald' }
}
