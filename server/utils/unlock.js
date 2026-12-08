/**
 * Pure unlock state computation utility.
 * No database calls; compares all IDs using String().
 */

function getEntityId(entity) {
  if (entity == null) return '';
  if (typeof entity === 'object') {
    return entity._id != null ? String(entity._id) : entity.id != null ? String(entity.id) : '';
  }
  return String(entity);
}

/**
 * Compute sequential unlock state for published worlds and missions.
 *
 * Rules:
 * - Unpublished worlds and missions (isPublished === false) are skipped.
 * - Sequence = published missions ordered by world.order then mission.order.
 * - First mission in the sequence is always unlocked.
 * - Mission at index k (k > 0) is unlocked only if mission k - 1 is completed.
 * - Unknown or missing progress means locked.
 * - Final project unlocks only when ALL published missions in the sequence are completed
 *   (derived from sequence.length, never hardcoded).
 *
 * @param {Object} params
 * @param {Array} params.worlds
 * @param {Array} params.missions
 * @param {Set|Array} params.completedMissionIds
 * @returns {Object}
 */
export function computeUnlockState(params = {}) {
  const safeParams = params && typeof params === 'object' ? params : {};
  const rawWorlds = Array.isArray(safeParams.worlds) ? safeParams.worlds : [];
  const rawMissions = Array.isArray(safeParams.missions) ? safeParams.missions : [];
  const rawCompleted = safeParams.completedMissionIds;

  const completedSet = new Set();
  if (rawCompleted instanceof Set || Array.isArray(rawCompleted)) {
    for (const id of rawCompleted) {
      if (id != null && id !== '') {
        completedSet.add(String(id));
      }
    }
  }

  // Index published worlds by ID
  const publishedWorldById = new Map();
  for (const w of rawWorlds) {
    if (!w || typeof w !== 'object') continue;
    if (w.isPublished === false) continue;
    const worldId = getEntityId(w);
    if (!worldId) continue;
    publishedWorldById.set(worldId, w);
  }

  // Filter published missions belonging to a published world
  const publishedMissions = [];
  for (const m of rawMissions) {
    if (!m || typeof m !== 'object') continue;
    if (m.isPublished === false) continue;
    const missionId = getEntityId(m);
    const worldId = getEntityId(m.world);
    if (!missionId || !worldId || !publishedWorldById.has(worldId)) continue;
    publishedMissions.push(m);
  }

  // Order sequence by world.order then mission.order
  const sequence = [...publishedMissions].sort((a, b) => {
    const worldA = publishedWorldById.get(getEntityId(a.world));
    const worldB = publishedWorldById.get(getEntityId(b.world));
    const worldOrderDiff = (Number(worldA?.order) || 0) - (Number(worldB?.order) || 0);
    if (worldOrderDiff !== 0) return worldOrderDiff;
    return (Number(a.order) || 0) - (Number(b.order) || 0);
  });

  const unlockedMissionIds = new Set();
  const completedMissionIds = new Set();
  const firstMissionByWorldId = new Map();
  let nextMissionId = null;

  for (let i = 0; i < sequence.length; i += 1) {
    const mission = sequence[i];
    const missionId = getEntityId(mission);
    const worldId = getEntityId(mission.world);

    if (!firstMissionByWorldId.has(worldId)) {
      firstMissionByWorldId.set(worldId, missionId);
    }

    if (completedSet.has(missionId)) {
      completedMissionIds.add(missionId);
    }

    const isUnlocked = i === 0
      ? true
      : completedSet.has(getEntityId(sequence[i - 1]));

    if (isUnlocked) {
      unlockedMissionIds.add(missionId);
      if (nextMissionId === null && !completedSet.has(missionId)) {
        nextMissionId = missionId;
      }
    }
  }

  const finalProjectUnlocked =
    sequence.length > 0 &&
    sequence.every((m) => completedSet.has(getEntityId(m)));

  return {
    sequence,
    unlockedMissionIds,
    completedMissionIds,
    finalProjectUnlocked,
    nextMissionId,
    isMissionUnlocked(missionId) {
      if (missionId == null) return false;
      return unlockedMissionIds.has(String(missionId));
    },
    isWorldUnlocked(worldId) {
      if (worldId == null) return false;
      const firstId = firstMissionByWorldId.get(String(worldId));
      return firstId ? unlockedMissionIds.has(firstId) : false;
    },
  };
}
