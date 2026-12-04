const MIN_JWT_SECRET_LENGTH = 32;

/**
 * Validate and return JWT configuration from environment variables.
 * Throws without leaking secret values if JWT_SECRET is missing or too short.
 */
export function getJwtConfig() {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN?.trim() || '2h';

  if (!secret || secret.length < MIN_JWT_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must be set and at least ${MIN_JWT_SECRET_LENGTH} characters long`
    );
  }

  return { secret, expiresIn };
}
