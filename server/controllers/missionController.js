import mongoose from 'mongoose';
import Mission from '../models/Mission.js';
import UserProgress from '../models/UserProgress.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';

/**
 * GET /api/missions/:id
 * Return a single published mission if unlocked for the authenticated user.
 */
export async function getMission(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid mission id',
        },
      });
    }

    const userId = req.user._id;

    const mission = await Mission.findOne({ _id: id, isPublished: true })
      .select('_id title slug description order gameName world isBoss xpReward requiredScore topicTags lessonSections exercise')
      .lean();

    if (!mission) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Mission not found',
        },
      });
    }

    const [{ worlds, unlockState }, missionProgress] = await Promise.all([
      loadUserUnlockState(userId),
      UserProgress.findOne({ user: userId, mission: mission._id })
        .select('status completedAt')
        .lean(),
    ]);

    if (!unlockState.isMissionUnlocked(mission._id)) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'QUEST_LOCKED',
          message: 'Complete the previous mission to unlock this quest',
        },
      });
    }

    const world = worlds.find((w) => String(w._id) === String(mission.world)) || null;
    const isCompleted = unlockState.completedMissionIds.has(String(mission._id));

    return res.status(200).json({
      success: true,
      data: {
        mission: {
          _id: mission._id,
          title: mission.title,
          slug: mission.slug,
          description: mission.description,
          order: mission.order,
          gameName: mission.gameName,
          isBoss: Boolean(mission.isBoss),
          xpReward: mission.xpReward,
          requiredScore: mission.requiredScore,
          topicTags: mission.topicTags || [],
          lessonSections: mission.lessonSections || [],
          exercise: mission.exercise || null,
          isCompleted,
          unlocked: true,
          completedAt: missionProgress?.completedAt || null,
          world: world
            ? {
                _id: world._id,
                slug: world.slug,
                name: world.name,
                order: world.order,
              }
            : null,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}
