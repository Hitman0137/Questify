import mongoose from 'mongoose';
import Mission from '../models/Mission.js';
import UserProgress from '../models/UserProgress.js';
import { defaultAiBridgeService } from './aiBridgeService.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';

function buildGuideCards(mission) {
  const sections = Array.isArray(mission?.lessonSections) ? mission.lessonSections : [];
  return sections.map((sec, index) => ({
    index,
    heading: sec.heading || `Card ${index + 1}`,
    body: sec.body || '',
    concept: sec.concept || null,
  }));
}

function sanitizePlayExercise(exercise) {
  if (!exercise) return null;
  const blanks = Array.isArray(exercise.blanks)
    ? exercise.blanks.map((b) => ({
        prompt: b.prompt,
        codeTemplate: b.codeTemplate,
        blankCount: Array.isArray(b.answers) ? b.answers.length : 0,
      }))
    : [];
  const tests = Array.isArray(exercise.tests) ? exercise.tests : [];
  return {
    prompt: exercise.prompt || '',
    starterCode: exercise.starterCode || '',
    hint: exercise.hint || '',
    blanks,
    tests,
  };
}

export function createQuestFlowService({
  MissionModel = Mission,
  UserProgressModel = UserProgress,
  loadUnlockState = loadUserUnlockState,
  aiBridgeService = defaultAiBridgeService,
  attackCooldownMs = 1000,
  nowFn = () => Date.now(),
} = {}) {
  const lastAttackAt = new Map();
  async function resolveAccessibleMission(userId, missionId) {
    if (!mongoose.isValidObjectId(missionId)) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Invalid mission id' } };
    }

    const mission = await MissionModel.findOne({ _id: missionId, isPublished: true })
      .select('_id title slug description order gameName world isBoss topicTags lessonSections exercise.prompt exercise.starterCode exercise.hint exercise.blanks exercise.tests')
      .lean();

    if (!mission) {
      return { error: { status: 404, code: 'NOT_FOUND', message: 'Mission not found' } };
    }

    const { unlockState } = await loadUnlockState(userId);
    if (!unlockState.isMissionUnlocked(mission._id)) {
      // Same not-found response as missing/foreign resource
      return { error: { status: 404, code: 'NOT_FOUND', message: 'Mission not found' } };
    }

    return { mission };
  }

  async function getPlayMission({ userId, missionId }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const progress = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('guideProgress')
      .lean();

    const guideCards = buildGuideCards(mission);
    const gp = progress?.guideProgress || {};
    const viewedCards = Array.isArray(gp.viewedCards) ? gp.viewedCards : [];
    const skipped = Boolean(gp.skipped);
    const completedGuide = Boolean(gp.completedGuide);

    return {
      data: {
        mission: {
          _id: mission._id,
          title: mission.title,
          slug: mission.slug,
          description: mission.description,
          order: mission.order,
          gameName: mission.gameName,
          isBoss: Boolean(mission.isBoss),
          topicTags: mission.topicTags || [],
        },
        guideCards,
        exercise: sanitizePlayExercise(mission.exercise),
        guideProgress: {
          viewedCards,
          skipped,
          completedGuide,
        },
      },
    };
  }

  async function saveGuideProgress({ userId, missionId, cardsViewed, skipped }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const guideCards = buildGuideCards(mission);
    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('guideProgress')
      .lean();

    const prevViewed = Array.isArray(existing?.guideProgress?.viewedCards)
      ? existing.guideProgress.viewedCards
      : [];
    const mergedSet = new Set([
      ...prevViewed.filter((i) => Number.isInteger(i) && i >= 0 && i < guideCards.length),
      ...cardsViewed.filter((i) => Number.isInteger(i) && i >= 0 && i < guideCards.length),
    ]);
    const nextViewed = Array.from(mergedSet).sort((a, b) => a - b);
    const completedGuide = guideCards.length > 0 && nextViewed.length >= guideCards.length;
    const nextSkipped = Boolean(skipped);

    await UserProgressModel.findOneAndUpdate(
      { user: userId, mission: mission._id },
      {
        $set: {
          guideProgress: {
            viewedCards: nextViewed,
            skipped: nextSkipped,
            completedGuide,
          },
        },
        $setOnInsert: {
          user: userId,
          mission: mission._id,
          status: 'in_progress',
        },
      },
      { upsert: true, new: true }
    );

    return {
      data: {
        guideProgress: {
          viewedCards: nextViewed,
          skipped: nextSkipped,
          completedGuide,
        },
      },
    };
  }

  async function checkBlanks({ userId, missionId, answers }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const blankGroups = Array.isArray(mission.exercise?.blanks) ? mission.exercise.blanks : [];
    const results = blankGroups.map((group, gIdx) => {
      const submittedGroup = answers[gIdx] || [];
      return (group.answers || []).map((acceptedList, bIdx) => {
        const submitted = typeof submittedGroup[bIdx] === 'string' ? submittedGroup[bIdx].trim() : '';
        const correct = Array.isArray(acceptedList) && acceptedList.some((acc) => acc.trim() === submitted);
        return { correct };
      });
    });

    const allCorrect = results.length > 0 && results.every((grp) => grp.every((item) => item.correct));

    return {
      data: {
        results,
        allCorrect,
      },
    };
  }

  async function getGuideRecap({ userId, missionId }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const guideCards = buildGuideCards(mission);
    const progress = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('guideProgress')
      .lean();
    const gp = progress?.guideProgress || {};
    const viewedSet = new Set(Array.isArray(gp.viewedCards) ? gp.viewedCards : []);

    // 1. Cards the learner skipped or never viewed
    const unviewed = guideCards.filter((c) => !viewedSet.has(c.index));
    if (unviewed.length > 0) {
      return {
        data: {
          cards: unviewed.slice(0, 3),
          reason: gp.skipped ? 'skipped_cards' : 'unviewed_cards',
        },
      };
    }

    // 2. Cards matching weakest concept from recommendations bridge (with fallback)
    let weakTopics = [];
    try {
      const rec = await aiBridgeService.getRecommendations({ userId });
      if (Array.isArray(rec?.data?.weakTopics)) {
        weakTopics = rec.data.weakTopics.map((t) => String(t).toLowerCase());
      }
    } catch {
      weakTopics = [];
    }

    if (weakTopics.length > 0) {
      const conceptMatches = guideCards.filter(
        (c) => c.concept && weakTopics.includes(String(c.concept).toLowerCase())
      );
      if (conceptMatches.length > 0) {
        return {
          data: {
            cards: conceptMatches.slice(0, 3),
            reason: 'weak_concept',
          },
        };
      }
    }

    // 3. Fallback to first cards
    return {
      data: {
        cards: guideCards.slice(0, 3),
        reason: 'review',
      },
    };
  }

  async function startBattleSession({ userId, missionId }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('battleSession')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowFn());

    let nextSession;
    if (!prev || !prev.startedAt) {
      nextSession = {
        lives: 3,
        attempts: 0,
        status: 'active',
        startedAt: now,
        updatedAt: now,
      };
    } else if (prev.status === 'defeated') {
      nextSession = {
        lives: 3,
        attempts: Number.isInteger(prev.attempts) ? prev.attempts : 0,
        status: 'active',
        startedAt: now,
        updatedAt: now,
      };
    } else {
      nextSession = {
        lives: Number.isInteger(prev.lives) ? prev.lives : 3,
        attempts: Number.isInteger(prev.attempts) ? prev.attempts : 0,
        status: prev.status || 'active',
        startedAt: prev.startedAt,
        updatedAt: now,
      };
    }

    await UserProgressModel.findOneAndUpdate(
      { user: userId, mission: mission._id },
      {
        $set: { battleSession: nextSession },
        $setOnInsert: {
          user: userId,
          mission: mission._id,
          status: 'in_progress',
        },
      },
      { upsert: true, new: true }
    );

    return {
      data: {
        lives: nextSession.lives,
        attempts: nextSession.attempts,
        status: nextSession.status,
      },
    };
  }

  async function recordBattleAttack({ userId, missionId, passedCount, total }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const nowMs = nowFn();
    const userKey = String(userId);
    const prevAttackMs = lastAttackAt.get(userKey) || 0;
    if (attackCooldownMs > 0 && nowMs - prevAttackMs < attackCooldownMs) {
      return {
        error: {
          status: 429,
          code: 'ATTACK_COOLDOWN',
          message: 'Please wait a moment before attacking again',
        },
      };
    }
    lastAttackAt.set(userKey, nowMs);

    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('battleSession')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowMs);

    let lives = Number.isInteger(prev?.lives) ? prev.lives : 3;
    let attempts = Number.isInteger(prev?.attempts) ? prev.attempts : 0;
    let status = prev?.status || 'active';

    if (status === 'defeated' || status === 'cleared') {
      const defeated = status === 'defeated';
      return {
        data: {
          lives,
          attempts,
          status,
          defeated,
          recapAvailable: defeated,
          alreadyFinal: true,
        },
      };
    }

    const startedAt = prev?.startedAt || now;

    attempts += 1;
    if (passedCount < total) {
      lives = Math.max(0, lives - 1);
      status = lives === 0 ? 'defeated' : 'active';
    } else if (lives > 0) {
      status = 'cleared';
    }

    const nextSession = {
      lives,
      attempts,
      status,
      startedAt,
      updatedAt: now,
    };

    await UserProgressModel.findOneAndUpdate(
      { user: userId, mission: mission._id },
      {
        $set: { battleSession: nextSession },
        $setOnInsert: {
          user: userId,
          mission: mission._id,
          status: 'in_progress',
        },
      },
      { upsert: true, new: true }
    );

    const defeated = status === 'defeated';
    return {
      data: {
        lives,
        attempts,
        status,
        defeated,
        recapAvailable: defeated,
      },
    };
  }

  return {
    resolveAccessibleMission,
    getPlayMission,
    saveGuideProgress,
    checkBlanks,
    getGuideRecap,
    startBattleSession,
    recordBattleAttack,
  };
}

export const defaultQuestFlowService = createQuestFlowService();
