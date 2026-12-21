import { Router } from 'express';
import User from '../models/User.js';
import UserProgress from '../models/UserProgress.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { getLevelProgress } from '../utils/rewards.js';

export function createMeProgressHandler({
  UserModel = User,
  UserProgressModel = UserProgress,
} = {}) {
  return async function getMyProgress(req, res, next) {
    try {
      const [user, clears] = await Promise.all([
        UserModel.findById(req.user.id).select('xp level trophies').lean(),
        UserProgressModel.countDocuments({ user: req.user.id, status: 'completed' }),
      ]);

      if (!user) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'User not found' },
        });
      }

      const totalXp = Number.isFinite(user.xp) ? user.xp : 0;
      const { level, xpIntoLevel, xpForNextLevel } = getLevelProgress(totalXp);

      return res.status(200).json({
        success: true,
        data: {
          totalXp,
          level,
          xpIntoLevel,
          xpForNextLevel,
          trophies: Array.isArray(user.trophies) ? user.trophies : [],
          clears,
        },
      });
    } catch (err) {
      return next(err);
    }
  };
}

export function createMeRoutes(deps = {}) {
  const router = Router();
  const meLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 60 });
  router.get('/progress', meLimiter, createMeProgressHandler(deps));
  return router;
}

export default createMeRoutes();
