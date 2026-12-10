import User from '../models/User.js';
import UserProgress from '../models/UserProgress.js';

/**
 * Pure decision helper for quest completion and one-time XP award.
 *
 * @param {Object} params
 * @param {boolean} params.passed
 * @param {boolean} params.alreadyCompleted
 * @param {number} params.xpReward
 * @returns {{ shouldComplete: boolean, xpToAward: number }}
 */
export function decideCompletion({ passed, alreadyCompleted, xpReward } = {}) {
  const safeXp = Number.isInteger(xpReward) && xpReward >= 0 ? xpReward : 0;
  if (passed !== true || alreadyCompleted === true) {
    return { shouldComplete: false, xpToAward: 0 };
  }
  return { shouldComplete: true, xpToAward: safeXp };
}

/**
 * Atomically mark a mission completed for a user and award XP at most once.
 *
 * @param {Object} params
 * @param {string|import('mongoose').Types.ObjectId} params.userId
 * @param {Object} params.mission - Mission document with _id and xpReward
 * @param {Object} params.scored - Output of scoreSubmission ({ passed, percent })
 * @returns {Promise<{ newlyCompleted: boolean, alreadyCompleted: boolean, xpAwarded: number }>}
 */
export async function completeQuest({ userId, mission, scored }) {
  if (!scored?.passed) {
    return { newlyCompleted: false, alreadyCompleted: false, xpAwarded: 0 };
  }

  const { xpToAward } = decideCompletion({
    passed: true,
    alreadyCompleted: false,
    xpReward: mission?.xpReward,
  });

  let newlyCompleted = false;
  try {
    const result = await UserProgress.updateOne(
      { user: userId, mission: mission._id, status: { $ne: 'completed' } },
      {
        $set: {
          status: 'completed',
          score: scored.percent,
          completedAt: new Date(),
          xpEarned: xpToAward,
        },
      },
      { upsert: true }
    );
    newlyCompleted = result.upsertedCount === 1 || result.modifiedCount === 1;
  } catch (err) {
    if (err?.code === 11000) {
      newlyCompleted = false;
    } else {
      throw err;
    }
  }

  let xpAwarded = 0;
  if (newlyCompleted) {
    xpAwarded = xpToAward;
    if (xpAwarded > 0) {
      await User.updateOne({ _id: userId }, { $inc: { xp: xpAwarded } });
    }
  }

  return {
    newlyCompleted,
    alreadyCompleted: !newlyCompleted,
    xpAwarded,
  };
}
