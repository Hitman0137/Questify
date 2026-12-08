import World from '../models/World.js';
import Mission from '../models/Mission.js';
import UserProgress from '../models/UserProgress.js';
import { computeUnlockState } from '../utils/unlock.js';

/**
 * GET /api/worlds
 * Return all published worlds with their missions and unlock status for the authenticated user.
 */
export async function getWorlds(req, res, next) {
  try {
    const userId = req.user._id;

    const [worlds, missions, completedProgress] = await Promise.all([
      World.find({ isPublished: true })
        .select('_id name slug description order gameName isPublished')
        .sort({ order: 1 })
        .lean(),
      Mission.find({ isPublished: true })
        .select('_id title slug description order gameName world isBoss xpReward requiredScore topicTags isPublished')
        .sort({ order: 1 })
        .lean(),
      UserProgress.find({ user: userId, status: 'completed' })
        .select('mission completedAt')
        .lean(),
    ]);

    const completedAtByMissionId = new Map(
      completedProgress.map((p) => [String(p.mission), p.completedAt || null])
    );

    const unlockState = computeUnlockState({
      worlds,
      missions,
      completedMissionIds: [...completedAtByMissionId.keys()],
    });

    const missionsByWorldId = new Map();
    for (const m of unlockState.sequence) {
      const worldId = String(m.world);
      if (!missionsByWorldId.has(worldId)) {
        missionsByWorldId.set(worldId, []);
      }
      const missionId = String(m._id);
      missionsByWorldId.get(worldId).push({
        _id: m._id,
        title: m.title,
        slug: m.slug,
        description: m.description,
        order: m.order,
        gameName: m.gameName,
        isBoss: Boolean(m.isBoss),
        xpReward: m.xpReward,
        requiredScore: m.requiredScore,
        topicTags: m.topicTags || [],
        isCompleted: unlockState.completedMissionIds.has(missionId),
        unlocked: unlockState.isMissionUnlocked(missionId),
        completedAt: completedAtByMissionId.get(missionId) || null,
      });
    }

    const shapedWorlds = worlds.map((w) => ({
      _id: w._id,
      name: w.name,
      slug: w.slug,
      description: w.description,
      order: w.order,
      gameName: w.gameName,
      unlocked: unlockState.isWorldUnlocked(w._id),
      missions: missionsByWorldId.get(String(w._id)) || [],
    }));

    return res.status(200).json({
      success: true,
      data: {
        worlds: shapedWorlds,
        finalProjectUnlocked: unlockState.finalProjectUnlocked,
        nextMissionId: unlockState.nextMissionId,
      },
    });
  } catch (err) {
    return next(err);
  }
}
