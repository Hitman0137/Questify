/**
 * In-memory per-user rate limiter middleware (requires authenticate to set req.user.id).
 */
export function createUserRateLimiter({ windowMs = 60_000, maxRequests = 30 } = {}) {
  const hits = new Map();

  return function userRateLimiter(req, res, next) {
    const userId = req.user?.id ? String(req.user.id) : null;
    if (!userId) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
      });
    }

    const now = Date.now();
    const entry = hits.get(userId);
    if (!entry || now >= entry.resetAt) {
      hits.set(userId, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (entry.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        error: { code: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
      });
    }

    entry.count += 1;
    return next();
  };
}
