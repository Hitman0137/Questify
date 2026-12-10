import World from '../models/World.js';
import Mission from '../models/Mission.js';
import UserProgress from '../models/UserProgress.js';
import { computeUnlockState } from './unlock.js';

/**
 * Load published curriculum and user's completed progress (by req.user.id only)
 * and compute read-only sequential unlock state.
 *
 * @param {string|import('mongoose').Types.ObjectId} userId
 * @returns {Promise<{ worlds: Array, unlockState: ReturnType<typeof computeUnlockState> }>}
 */
export async function loadUserUnlockState(userId) {
  const [worlds, allMissions, completedProgress] = await Promise.all([
    World.find({ isPublished: true })
      .select('_id slug name order isPublished')
      .sort({ order: 1 })
      .lean(),
    Mission.find({ isPublished: true })
      .select('_id slug title gameName world order isPublished')
      .lean(),
    UserProgress.find({ user: userId, status: 'completed' })
      .select('mission')
      .lean(),
  ]);

  const unlockState = computeUnlockState({
    worlds,
    missions: allMissions,
    completedMissionIds: completedProgress.map((p) => String(p.mission)),
  });

  return { worlds, unlockState };
}
