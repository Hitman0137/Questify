import { Router } from 'express';
import {
  createDeleteAccountHandler,
  createUpdateProfileHandler,
} from '../controllers/meController.js';
import QuizAttempt from '../models/QuizAttempt.js';
import User from '../models/User.js';
import UserProgress from '../models/UserProgress.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';
import { getLevelProgress } from '../utils/rewards.js';

function buildCurriculumProgress(worlds, unlockState) {
  const sequence = Array.isArray(unlockState?.sequence) ? unlockState.sequence : [];
  const completedIds = unlockState?.completedMissionIds instanceof Set
    ? unlockState.completedMissionIds
    : new Set();
  const worldById = new Map(
    (Array.isArray(worlds) ? worlds : []).map((w) => [String(w._id), w])
  );

  let nextQuest = null;
  if (unlockState?.nextMissionId) {
    const nextMission = sequence.find((m) => String(m._id) === String(unlockState.nextMissionId));
    if (nextMission) {
      const world = worldById.get(String(nextMission.world));
      nextQuest = {
        _id: String(nextMission._id),
        title: nextMission.title,
        gameName: nextMission.gameName || '',
        order: nextMission.order,
        worldName: world?.name || '',
      };
    }
  }

  const worldsProgress = (Array.isArray(worlds) ? worlds : []).map((w) => {
    const worldMissions = sequence.filter((m) => String(m.world) === String(w._id));
    const completed = worldMissions.filter((m) => completedIds.has(String(m._id))).length;
    return {
      _id: String(w._id),
      name: w.name,
      order: w.order,
      completed,
      total: worldMissions.length,
      unlocked: typeof unlockState?.isWorldUnlocked === 'function'
        ? unlockState.isWorldUnlocked(w._id)
        : false,
    };
  });

  return {
    totalMissions: sequence.length,
    nextQuest,
    worldsProgress,
  };
}

export function createMeProgressHandler({
  UserModel = User,
  UserProgressModel = UserProgress,
  loadUnlockState = null,
} = {}) {
  return async function getMyProgress(req, res, next) {
    try {
      const [user, clears, unlockData] = await Promise.all([
        UserModel.findById(req.user.id).select('xp level trophies').lean(),
        UserProgressModel.countDocuments({ user: req.user.id, status: 'completed' }),
        typeof loadUnlockState === 'function' ? loadUnlockState(req.user.id) : null,
      ]);

      if (!user) {
        return res.status(404).json({
          success: false,
          error: { code: 'NOT_FOUND', message: 'User not found' },
        });
      }

      const totalXp = Number.isFinite(user.xp) ? user.xp : 0;
      const { level, xpIntoLevel, xpForNextLevel } = getLevelProgress(totalXp);

      const data = {
        totalXp,
        level,
        xpIntoLevel,
        xpForNextLevel,
        trophies: Array.isArray(user.trophies) ? user.trophies : [],
        clears,
      };

      if (unlockData) {
        Object.assign(data, buildCurriculumProgress(unlockData.worlds, unlockData.unlockState));
      }

      return res.status(200).json({
        success: true,
        data,
      });
    } catch (err) {
      return next(err);
    }
  };
}

export function createMeRoutes({
  UserModel = User,
  UserProgressModel = UserProgress,
  QuizAttemptModel = QuizAttempt,
  loadUnlockState = loadUserUnlockState,
} = {}) {
  const router = Router();
  const meLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 60 });
  const accountMutationLimiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 10 });
  router.get(
    '/progress',
    meLimiter,
    createMeProgressHandler({ UserModel, UserProgressModel, loadUnlockState })
  );
  router.patch(
    '/profile',
    accountMutationLimiter,
    createUpdateProfileHandler({ UserModel })
  );
  router.delete(
    '/',
    accountMutationLimiter,
    createDeleteAccountHandler({ UserModel, UserProgressModel, QuizAttemptModel })
  );
  return router;
}

export default createMeRoutes();
