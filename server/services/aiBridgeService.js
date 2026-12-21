import Mission from '../models/Mission.js';
import QuizAttempt from '../models/QuizAttempt.js';
import UserProgress from '../models/UserProgress.js';
import { defaultAiClient } from './aiClient.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';
import { MAX_HINTS_PER_SESSION } from '../utils/rewards.js';

function summarizeAttempts(attempts) {
  const summaries = [];
  for (const attempt of attempts) {
    const createdAt = attempt.createdAt ? new Date(attempt.createdAt).toISOString() : undefined;
    for (const ans of attempt.answers || []) {
      if (summaries.length >= 50) break;
      summaries.push({
        questionId: String(ans.question),
        topicTag: String(ans.topicTag || 'javascript'),
        difficulty: ['easy', 'medium', 'hard'].includes(ans.difficulty) ? ans.difficulty : 'easy',
        isCorrect: Boolean(ans.correct),
        timeTakenSec: 15,
        ...(createdAt ? { createdAt } : {}),
      });
    }
    if (summaries.length >= 50) break;
  }
  return summaries;
}

function buildTopicStats(attempts) {
  const map = new Map();
  for (const attempt of attempts) {
    for (const ans of attempt.answers || []) {
      const tag = String(ans.topicTag || '').trim();
      if (!tag) continue;
      const cur = map.get(tag) || { topicTag: tag, correct: 0, attempts: 0 };
      cur.attempts += 1;
      if (ans.correct) cur.correct += 1;
      map.set(tag, cur);
    }
  }
  return Array.from(map.values())
    .slice(0, 50)
    .map((t) => ({
      topicTag: t.topicTag,
      accuracy: t.attempts > 0 ? Number((t.correct / t.attempts).toFixed(3)) : 0,
      attempts: t.attempts,
    }));
}

function buildFallbackRecommendations(unlockState, topicStats) {
  const nextMissionId = unlockState.currentQuestId ? String(unlockState.currentQuestId) : null;
  const recommendations = nextMissionId
    ? [{ missionId: nextMissionId, reason: 'Next unlocked quest in curriculum order', priority: 1 }]
    : [];

  const sortedTopics = [...topicStats].sort((a, b) => a.accuracy - b.accuracy || b.attempts - a.attempts);
  const weakTopics = sortedTopics.slice(0, 3).map((t) => t.topicTag);

  return { recommendations, weakTopics, source: 'fallback' };
}

export function createAiBridgeService({
  aiClient = defaultAiClient,
  MissionModel = Mission,
  QuizAttemptModel = QuizAttempt,
  UserProgressModel = UserProgress,
  loadUnlockState = loadUserUnlockState,
  recordHintUsed,
} = {}) {
  const recordHintUsedFn =
    typeof recordHintUsed === 'function'
      ? recordHintUsed
      : async ({ userId, missionId }) =>
          UserProgressModel.findOneAndUpdate(
            {
              user: userId,
              mission: missionId,
              'battleSession.status': 'active',
              $or: [
                { 'battleSession.hintsUsed': { $lt: MAX_HINTS_PER_SESSION } },
                { 'battleSession.hintsUsed': { $exists: false } },
              ],
            },
            { $inc: { 'battleSession.hintsUsed': 1 } }
          );

  async function safeRecordHintUsed(userId, missionId) {
    let timer;
    try {
      await Promise.race([
        Promise.resolve().then(() => recordHintUsedFn({ userId, missionId })),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), 500);
        }),
      ]);
    } catch {
      console.warn('Hint counter update failed');
    } finally {
      clearTimeout(timer);
    }
  }
  async function resolveUnlockedMissionForUser(userId, missionId) {
    const mission = await MissionModel.findOne({ _id: missionId, isPublished: true })
      .select('_id title description exercise lessonSections isBoss world order')
      .lean();
    if (!mission) return { status: 404, code: 'NOT_FOUND', message: 'Mission not found' };

    const unlockStateResult = await loadUnlockState(userId);
    if (!unlockStateResult.unlockState.isMissionUnlocked(mission._id)) {
      return { status: 403, code: 'QUEST_LOCKED', message: 'Complete the previous mission to unlock this quest' };
    }
    return { mission, unlockState: unlockStateResult.unlockState };
  }

  async function getAdaptiveDifficulty({ userId, missionId, currentDifficulty = 'easy' }) {
    const resolved = await resolveUnlockedMissionForUser(userId, missionId);
    if (resolved.status) return { error: resolved };

    const attempts = await QuizAttemptModel.find({ user: userId, mission: missionId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('answers createdAt')
      .lean();

    const aiRes = await aiClient.getNextDifficulty({
      userId: String(userId),
      missionId: String(missionId),
      recentAttempts: summarizeAttempts(attempts.reverse()),
      currentDifficulty,
    });

    if (aiRes.ok) {
      return { data: { ...aiRes.data, source: 'ai' } };
    }

    return {
      data: {
        recommendedDifficulty: currentDifficulty,
        confidence: 0,
        topicWeights: {},
        reason: 'Fallback to mission default difficulty',
        source: 'fallback',
      },
    };
  }

  async function getHint({ userId, missionId, learnerCode, hintLevel = 1 }) {
    const resolved = await resolveUnlockedMissionForUser(userId, missionId);
    if (resolved.status) return { error: resolved };
    const { mission } = resolved;

    const aiRes = await aiClient.getHint({
      missionTitle: String(mission.title || 'Quest').slice(0, 200),
      missionDescription: String(mission.description || mission.title || 'JavaScript quest').slice(0, 2000),
      learnerCode,
      hintLevel,
    });

    const staticHint =
      mission.exercise?.hint ||
      mission.lessonSections?.[0]?.body?.slice(0, 300) ||
      'Hint unavailable right now — review the lesson examples and try again.';

    const response = aiRes.ok
      ? { data: { hint: aiRes.data.reply, source: 'ai' } }
      : { data: { hint: staticHint, source: 'fallback' } };

    await safeRecordHintUsed(userId, missionId);
    return response;
  }

  async function analyzeMistake({ userId, missionId, attemptId, learnerCode, errorOutput }) {
    const resolved = await resolveUnlockedMissionForUser(userId, missionId);
    if (resolved.status) return { error: resolved };
    const { mission } = resolved;

    if (attemptId) {
      const ownedAttempt = await QuizAttemptModel.findOne({ _id: attemptId, user: userId })
        .select('_id')
        .lean();
      if (!ownedAttempt) {
        return { error: { status: 404, code: 'NOT_FOUND', message: 'Attempt not found' } };
      }
    }

    const aiRes = await aiClient.analyzeMistake({
      missionTitle: String(mission.title || 'Quest').slice(0, 200),
      missionDescription: String(mission.description || mission.title || 'JavaScript quest').slice(0, 2000),
      learnerCode,
      ...(errorOutput ? { errorOutput } : {}),
    });

    if (aiRes.ok) {
      return { data: { analysis: aiRes.data.reply, source: 'ai' } };
    }

    return {
      data: {
        analysis: 'Check your syntax, variable names, and edge cases, then run your code again.',
        source: 'fallback',
      },
    };
  }

  async function getRecommendations({ userId, difficultyFilter }) {
    const [{ unlockState }, attempts] = await Promise.all([
      loadUnlockState(userId),
      QuizAttemptModel.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(20)
        .select('mission percent answers createdAt')
        .lean(),
    ]);

    const topicStats = buildTopicStats(attempts);
    const missionScoreMap = new Map();
    for (const a of attempts) {
      const mId = String(a.mission);
      const prev = missionScoreMap.get(mId) ?? -1;
      if (a.percent > prev) missionScoreMap.set(mId, a.percent);
    }

    const payload = {
      userId: String(userId),
      completedMissions: Array.from(unlockState.completedMissionIds),
      unlockedMissions: Array.from(unlockState.unlockedMissionIds),
      topicStats,
      missionScores: Array.from(missionScoreMap.entries()).map(([missionId, score]) => ({ missionId, score })),
      recentAttempts: summarizeAttempts([...attempts].reverse()),
      ...(difficultyFilter ? { difficultyFilter } : {}),
    };

    const aiRes = await aiClient.getRecommendations(payload);
    if (aiRes.ok) {
      return { data: { ...aiRes.data, source: 'ai' } };
    }

    return { data: buildFallbackRecommendations(unlockState, topicStats) };
  }

  /**
   * Internal-only helper for Day 26 Boss Battle session (never exposed as an HTTP route).
   */
  async function getBossMixWeights({ concepts, recentAttempts = [], difficultyFilter }) {
    const aiRes = await aiClient.getBossMixWeights({
      concepts,
      recentAttempts,
      ...(difficultyFilter ? { difficultyFilter } : {}),
    });
    if (aiRes.ok) {
      return { ...aiRes.data, source: 'ai' };
    }
    const uniform = concepts.length > 0 ? Number((1 / concepts.length).toFixed(4)) : 1;
    const weights = {};
    for (const c of concepts) {
      weights[c.concept] = uniform;
    }
    return { weights, source: 'fallback' };
  }

  return {
    getAdaptiveDifficulty,
    getHint,
    analyzeMistake,
    getRecommendations,
    getBossMixWeights,
  };
}

export const defaultAiBridgeService = createAiBridgeService();
