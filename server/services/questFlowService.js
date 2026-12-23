import mongoose from 'mongoose';
import Mission from '../models/Mission.js';
import User from '../models/User.js';
import UserProgress from '../models/UserProgress.js';
import World from '../models/World.js';
import { defaultAiBridgeService } from './aiBridgeService.js';
import { loadUserUnlockState } from '../utils/missionAccess.js';
import { getWorldConfig } from '../utils/worldConfig.js';
import {
  validateBossAnswerBody,
  validateBossMcAnswerBody,
} from '../utils/questFlowValidation.js';
import {
  DAILY_XP_CAP,
  computeXp,
  evaluateTrophies,
  getUtcDayString,
  levelFromXp,
  starsFromLives,
} from '../utils/rewards.js';
import {
  BOSS_PHASE_CONCEPTS,
  sanitizeBossQuestion,
  selectBossPhaseQuestions,
} from '../data/world1BossQuestions.js';
import { WORLD1_QUEST_QUESTIONS } from '../data/world1QuestQuestions.js';
import { WORLD2_QUEST_QUESTIONS } from '../data/world2QuestQuestions.js';
import { WORLD3_QUEST_QUESTIONS } from '../data/world3QuestQuestions.js';
import { WORLD4_QUEST_QUESTIONS } from '../data/world4QuestQuestions.js';
import { WORLD5_QUEST_QUESTIONS } from '../data/world5QuestQuestions.js';
import { WORLD2_BOSS_PHASES } from '../data/world2BossQuestions.js';
import { WORLD3_BOSS_PHASES } from '../data/world3BossQuestions.js';
import { WORLD4_BOSS_PHASES } from '../data/world4BossQuestions.js';
import { WORLD5_BOSS_PHASES } from '../data/world5BossQuestions.js';

const ALL_MC_QUEST_QUESTIONS = {
  ...WORLD2_QUEST_QUESTIONS,
  ...WORLD3_QUEST_QUESTIONS,
  ...WORLD4_QUEST_QUESTIONS,
  ...WORLD5_QUEST_QUESTIONS,
};

const ALL_MC_BOSS_PHASES = {
  'functions-data-boss': WORLD2_BOSS_PHASES,
  'modern-js-boss': WORLD3_BOSS_PHASES,
  'async-js-boss': WORLD4_BOSS_PHASES,
  'browser-js-boss': WORLD5_BOSS_PHASES,
};

function getMcQuestQuestions(mission) {
  if (!mission || mission.isBoss) return null;
  const list = ALL_MC_QUEST_QUESTIONS[mission.slug];
  if (Array.isArray(list) && list.length > 0) return list;

  const w1Choices = WORLD1_QUEST_QUESTIONS[mission.slug];
  if (Array.isArray(w1Choices) && w1Choices.length > 0) {
    const blanks = Array.isArray(mission.exercise?.blanks) ? mission.exercise.blanks : [];
    const blankQuestions = blanks.map((b, idx) => ({
      id: `${mission.slug}-blank-${idx + 1}`,
      type: 'blanks',
      concept: mission.topicTags?.[0] || mission.slug,
      difficulty: mission.difficulty || 'easy',
      prompt: b.prompt || 'Fill in the blanks.',
      codeTemplate: b.codeTemplate || '',
      answers: Array.isArray(b.answers) ? b.answers : [],
    }));
    const codeQuestion = {
      id: `${mission.slug}-code-1`,
      type: 'code',
      concept: mission.topicTags?.[0] || mission.slug,
      difficulty: mission.difficulty || 'easy',
      prompt: mission.exercise?.prompt || 'Complete the coding challenge.',
      starterCode: mission.exercise?.starterCode || '',
      tests: Array.isArray(mission.exercise?.tests) ? mission.exercise.tests : [],
    };
    return [...w1Choices, ...blankQuestions, codeQuestion];
  }
  return null;
}

export function shuffleQuestionIds(questions, rngFn = Math.random) {
  const ids = (Array.isArray(questions) ? questions : []).map((q) => q.id);
  for (let i = ids.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rngFn() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

export function resolveOrderedMcQuestions(mcQuestions, mcOrder) {
  if (!Array.isArray(mcQuestions) || mcQuestions.length === 0) return [];
  if (!Array.isArray(mcOrder) || mcOrder.length !== mcQuestions.length) {
    return mcQuestions;
  }
  const byId = new Map(mcQuestions.map((q) => [q.id, q]));
  const ordered = [];
  for (const id of mcOrder) {
    const found = byId.get(id);
    if (!found) return mcQuestions;
    ordered.push(found);
  }
  return ordered;
}

function getMcBossPhases(mission) {
  if (!mission || !mission.isBoss) return null;
  const phases = ALL_MC_BOSS_PHASES[mission.slug];
  return Array.isArray(phases) && phases.length === 3 ? phases : null;
}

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
  UserModel = User,
  UserProgressModel = UserProgress,
  WorldModel = World,
  loadUnlockState = loadUserUnlockState,
  aiBridgeService = defaultAiBridgeService,
  attackCooldownMs = 1000,
  nowFn = () => Date.now(),
  rngFn = Math.random,
} = {}) {
  const lastAttackAt = new Map();
  async function resolveAccessibleMission(userId, missionId) {
    if (!mongoose.isValidObjectId(missionId)) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Invalid mission id' } };
    }

    const mission = await MissionModel.findOne({ _id: missionId, isPublished: true })
      .select('_id title slug description order gameName world isBoss difficulty topicTags lessonSections exercise.prompt exercise.starterCode exercise.hint exercise.blanks exercise.tests')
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

    let worldDoc = null;
    if (mission.world && typeof WorldModel?.findById === 'function') {
      try {
        worldDoc = await WorldModel.findById(mission.world).select('slug name order').lean();
      } catch {
        worldDoc = null;
      }
    }
    const worldConfig = getWorldConfig(worldDoc || mission.world);
    const mcQuestions = getMcQuestQuestions(mission);
    const mcBossPhases = getMcBossPhases(mission);
    const battleMode = mcQuestions || mcBossPhases ? 'mc' : 'code';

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
        worldConfig,
        battleMode,
        ...(mcQuestions ? { questionCount: mcQuestions.length } : {}),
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
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowFn());

    const mcQuestions = getMcQuestQuestions(mission);
    const hasValidOrder =
      Boolean(mcQuestions) &&
      Array.isArray(prev?.mcOrder) &&
      prev.mcOrder.length === mcQuestions.length;

    let nextSession;
    if (!prev || !prev.startedAt) {
      nextSession = {
        lives: 3,
        attempts: 0,
        mcIndex: 0,
        ...(mcQuestions ? { mcOrder: shuffleQuestionIds(mcQuestions, rngFn) } : {}),
        hintsUsed: 0,
        status: 'active',
        startedAt: now,
        updatedAt: now,
      };
    } else if (prev.status === 'defeated') {
      nextSession = {
        lives: 3,
        attempts: Number.isInteger(prev.attempts) ? prev.attempts : 0,
        mcIndex: 0,
        ...(mcQuestions ? { mcOrder: shuffleQuestionIds(mcQuestions, rngFn) } : {}),
        hintsUsed: 0,
        status: 'active',
        startedAt: now,
        updatedAt: now,
      };
    } else {
      nextSession = {
        lives: Number.isInteger(prev.lives) ? prev.lives : 3,
        attempts: Number.isInteger(prev.attempts) ? prev.attempts : 0,
        mcIndex: Number.isInteger(prev.mcIndex) ? prev.mcIndex : 0,
        ...(mcQuestions
          ? { mcOrder: hasValidOrder ? prev.mcOrder : shuffleQuestionIds(mcQuestions, rngFn) }
          : {}),
        hintsUsed: Number.isInteger(prev.hintsUsed) ? prev.hintsUsed : 0,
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

    if (mcQuestions) {
      const orderedQuestions = resolveOrderedMcQuestions(mcQuestions, nextSession.mcOrder);
      const idx = Math.min(orderedQuestions.length - 1, Math.max(0, nextSession.mcIndex));
      return {
        data: {
          lives: nextSession.lives,
          attempts: nextSession.attempts,
          status: nextSession.status,
          mode: 'mc',
          currentIndex: nextSession.mcIndex,
          totalQuestions: orderedQuestions.length,
          question: nextSession.status === 'cleared' ? null : sanitizeBossQuestion(orderedQuestions[idx]),
        },
      };
    }

    return {
      data: {
        lives: nextSession.lives,
        attempts: nextSession.attempts,
        status: nextSession.status,
      },
    };
  }

  async function submitBattleMcAnswer({ userId, missionId, choice, passedCount, total, answers }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const mcQuestions = getMcQuestQuestions(mission);
    if (!mcQuestions) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Mission is not in multiple-choice mode' } };
    }

    const nowMs = nowFn();
    const userKey = String(userId);
    const prevAttackMs = lastAttackAt.get(userKey) || 0;
    if (attackCooldownMs > 0 && nowMs - prevAttackMs < attackCooldownMs) {
      return {
        error: {
          status: 429,
          code: 'ATTACK_COOLDOWN',
          message: 'Please wait a moment before answering again',
        },
      };
    }
    lastAttackAt.set(userKey, nowMs);

    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowMs);

    const orderedQuestions = resolveOrderedMcQuestions(mcQuestions, prev?.mcOrder);
    const lives = Number.isInteger(prev?.lives) ? prev.lives : 3;
    const attempts = Number.isInteger(prev?.attempts) ? prev.attempts : 0;
    const status = prev?.status || 'active';
    const currentIndex = Number.isInteger(prev?.mcIndex) ? prev.mcIndex : 0;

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
          mode: 'mc',
          currentIndex,
          totalQuestions: orderedQuestions.length,
        },
      };
    }

    const startedAt = prev?.startedAt || now;
    const nextAttempts = attempts + 1;
    const question = orderedQuestions[Math.min(orderedQuestions.length - 1, Math.max(0, currentIndex))];
    let isCorrect = false;
    if (question?.type === 'code') {
      if (!Number.isInteger(passedCount) || !Number.isInteger(total)) {
        return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Code test results are required for this question' } };
      }
      const expectedTotal = Array.isArray(question.tests) ? question.tests.length : 0;
      if (expectedTotal > 0 && total !== expectedTotal) {
        return { error: { status: 400, code: 'INVALID_TOTAL', message: `total must equal question test count (${expectedTotal})` } };
      }
      isCorrect = total > 0 && passedCount === total;
    } else if (question?.type === 'blanks') {
      const expectedGroups = Array.isArray(question.answers) ? question.answers : [];
      if (!Array.isArray(answers) || answers.length !== expectedGroups.length) {
        return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'answers must match the expected blank count' } };
      }
      isCorrect =
        expectedGroups.length > 0 &&
        expectedGroups.every((acceptedList, bIdx) => {
          const submitted = typeof answers[bIdx] === 'string' ? answers[bIdx].trim() : '';
          return Array.isArray(acceptedList) && acceptedList.some((acc) => acc.trim() === submitted);
        });
    } else {
      if (!Number.isInteger(choice)) {
        return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'choice is required for multiple-choice questions' } };
      }
      isCorrect = Boolean(question && choice === question.correctIndex);
    }

    if (!isCorrect) {
      const nextLives = Math.max(0, lives - 1);
      const nextStatus = nextLives === 0 ? 'defeated' : 'active';
      await UserProgressModel.findOneAndUpdate(
        { user: userId, mission: mission._id },
        {
          $set: {
            'battleSession.lives': nextLives,
            'battleSession.attempts': nextAttempts,
            'battleSession.status': nextStatus,
            'battleSession.mcIndex': currentIndex,
            'battleSession.startedAt': startedAt,
            'battleSession.updatedAt': now,
          },
          $setOnInsert: {
            user: userId,
            mission: mission._id,
            status: 'in_progress',
            'battleSession.hintsUsed': 0,
          },
        },
        { upsert: true, new: true }
      );

      const defeated = nextStatus === 'defeated';
      return {
        data: {
          correct: false,
          lives: nextLives,
          attempts: nextAttempts,
          status: nextStatus,
          defeated,
          recapAvailable: defeated,
          mode: 'mc',
          currentIndex,
          totalQuestions: orderedQuestions.length,
          question: sanitizeBossQuestion(question),
        },
      };
    }

    const nextIndex = currentIndex + 1;
    if (nextIndex < orderedQuestions.length) {
      const refilledLives = 3;
      await UserProgressModel.findOneAndUpdate(
        { user: userId, mission: mission._id },
        {
          $set: {
            'battleSession.lives': refilledLives,
            'battleSession.attempts': nextAttempts,
            'battleSession.status': 'active',
            'battleSession.mcIndex': nextIndex,
            'battleSession.startedAt': startedAt,
            'battleSession.updatedAt': now,
          },
          $setOnInsert: {
            user: userId,
            mission: mission._id,
            status: 'in_progress',
            'battleSession.hintsUsed': 0,
          },
        },
        { upsert: true, new: true }
      );

      return {
        data: {
          correct: true,
          lives: refilledLives,
          attempts: nextAttempts,
          status: 'active',
          defeated: false,
          recapAvailable: false,
          mode: 'mc',
          currentIndex: nextIndex,
          totalQuestions: orderedQuestions.length,
          question: sanitizeBossQuestion(orderedQuestions[nextIndex]),
        },
      };
    }

    const hasActiveDoc = existing?.battleSession?.status === 'active';
    const claimFilter = hasActiveDoc
      ? { user: userId, mission: mission._id, 'battleSession.status': 'active' }
      : { user: userId, mission: mission._id, 'battleSession.status': { $nin: ['cleared', 'defeated'] } };

    let claimed = null;
    try {
      claimed = await UserProgressModel.findOneAndUpdate(
        claimFilter,
        {
          $set: {
            'battleSession.lives': lives,
            'battleSession.attempts': nextAttempts,
            'battleSession.status': 'cleared',
            'battleSession.mcIndex': nextIndex,
            'battleSession.startedAt': startedAt,
            'battleSession.updatedAt': now,
            status: 'completed',
          },
          $setOnInsert: {
            user: userId,
            mission: mission._id,
            'battleSession.hintsUsed': 0,
          },
        },
        { upsert: !hasActiveDoc, new: true }
      );
    } catch (err) {
      if (err?.code !== 11000) throw err;
      claimed = null;
    }

    if (!claimed) {
      return {
        data: {
          lives,
          attempts,
          status: 'cleared',
          defeated: false,
          recapAvailable: false,
          alreadyFinal: true,
          mode: 'mc',
          currentIndex: nextIndex,
          totalQuestions: mcQuestions.length,
        },
      };
    }

    const reward = await applyClearRewards({
      userId,
      mission,
      existing,
      lives,
      nowMs,
      now,
    });

    return {
      data: {
        correct: true,
        lives,
        attempts: nextAttempts,
        status: 'cleared',
        defeated: false,
        recapAvailable: false,
        mode: 'mc',
        currentIndex: nextIndex,
        totalQuestions: mcQuestions.length,
        question: null,
        reward,
      },
    };
  }

  async function applyClearRewards({ userId, mission, existing, lives, nowMs, now }) {
    const prev = existing?.battleSession;
    const startedAt = prev?.startedAt || now;
    const elapsedMs = Math.max(0, nowMs - new Date(startedAt).getTime());
    const hintsUsed = Number.isInteger(prev?.hintsUsed) ? prev.hintsUsed : 0;
    const stars = starsFromLives(lives);
    const prevBestStars = Number.isInteger(existing?.bestStars) ? existing.bestStars : 0;
    const nextBestStars = Math.max(prevBestStars, stars);
    const alreadyPaidMission = (existing?.xpAwarded || 0) > 0;
    const rawXp = alreadyPaidMission
      ? 0
      : computeXp({
          difficulty: mission.difficulty,
          livesLeft: lives,
          elapsedMs,
          hintsUsed,
          isBoss: Boolean(mission.isBoss),
        });

    const today = getUtcDayString(nowMs);
    const totalClears = await UserProgressModel.countDocuments({ user: userId, status: 'completed' });

    let awardedXp = 0;
    let rewardLevel = 1;
    let leveledUp = false;
    let trophiesUnlocked = [];
    let rewardTotalXp = 0;
    let cappedByDailyLimit = false;
    let userUpdated = false;

    for (let retry = 0; retry < 3; retry++) {
      const user = await UserModel.findById(userId).select('xp level trophies dailyXp').lean();
      if (!user) break;

      const prevXp = Number.isFinite(user.xp) ? user.xp : 0;
      const prevLevel = levelFromXp(prevXp);
      const prevDailyDay = typeof user.dailyXp?.day === 'string' ? user.dailyXp.day : '';
      const prevDailyXp = Number.isFinite(user.dailyXp?.xp) ? user.dailyXp.xp : 0;
      const usedToday = prevDailyDay === today ? prevDailyXp : 0;
      const remainingCap = Math.max(0, DAILY_XP_CAP - usedToday);
      const candidateXp = rawXp > 0 ? Math.min(rawXp, remainingCap) : 0;
      const isCapped = rawXp > 0 && candidateXp < rawXp;
      const nextTotalXp = prevXp + candidateXp;
      const nextLevel = levelFromXp(nextTotalXp);
      const newTrophies = evaluateTrophies({
        totalClears,
        stars,
        alreadyHave: user.trophies || [],
      });

      const filter = { _id: userId, xp: prevXp };
      if (user.dailyXp && typeof user.dailyXp.day === 'string') {
        filter['dailyXp.day'] = user.dailyXp.day;
        filter['dailyXp.xp'] = prevDailyXp;
      }

      const update = {
        $set: {
          xp: nextTotalXp,
          level: nextLevel,
          dailyXp: {
            day: today,
            xp: usedToday + candidateXp,
          },
        },
      };
      if (newTrophies.length > 0) {
        update.$addToSet = { trophies: { $each: newTrophies } };
      }

      const updatedUser = await UserModel.findOneAndUpdate(filter, update, { new: true });
      if (updatedUser) {
        awardedXp = candidateXp;
        rewardLevel = nextLevel;
        leveledUp = nextLevel > prevLevel;
        trophiesUnlocked = newTrophies;
        rewardTotalXp = nextTotalXp;
        cappedByDailyLimit = isCapped;
        userUpdated = true;
        break;
      }
    }

    if (!userUpdated) {
      awardedXp = 0;
      trophiesUnlocked = [];
      leveledUp = false;
      cappedByDailyLimit = false;
    }

    await UserProgressModel.findOneAndUpdate(
      { user: userId, mission: mission._id },
      {
        $set: {
          bestStars: nextBestStars,
          clearedAt: existing?.clearedAt || now,
          completedAt: existing?.completedAt || now,
          ...(awardedXp > 0 ? { xpAwarded: awardedXp, xpEarned: awardedXp } : {}),
        },
      },
      { new: true }
    );

    return {
      xpAwarded: awardedXp,
      stars,
      level: rewardLevel,
      leveledUp,
      trophiesUnlocked,
      totalXp: rewardTotalXp,
      cappedByDailyLimit,
    };
  }

  async function recordBattleAttack({ userId, missionId, passedCount, total }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;

    const missionTests = Array.isArray(mission.exercise?.tests) ? mission.exercise.tests : [];
    if (missionTests.length > 0 && total !== missionTests.length) {
      return {
        error: {
          status: 400,
          code: 'INVALID_TOTAL',
          message: `total must equal mission test count (${missionTests.length})`,
        },
      };
    }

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
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowMs);

    const lives = Number.isInteger(prev?.lives) ? prev.lives : 3;
    const attempts = Number.isInteger(prev?.attempts) ? prev.attempts : 0;
    const status = prev?.status || 'active';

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
    const nextAttempts = attempts + 1;

    if (passedCount < total) {
      const nextLives = Math.max(0, lives - 1);
      const nextStatus = nextLives === 0 ? 'defeated' : 'active';
      await UserProgressModel.findOneAndUpdate(
        { user: userId, mission: mission._id },
        {
          $set: {
            'battleSession.lives': nextLives,
            'battleSession.attempts': nextAttempts,
            'battleSession.status': nextStatus,
            'battleSession.startedAt': startedAt,
            'battleSession.updatedAt': now,
          },
          $setOnInsert: {
            user: userId,
            mission: mission._id,
            status: 'in_progress',
            'battleSession.hintsUsed': 0,
          },
        },
        { upsert: true, new: true }
      );

      const defeated = nextStatus === 'defeated';
      return {
        data: {
          lives: nextLives,
          attempts: nextAttempts,
          status: nextStatus,
          defeated,
          recapAvailable: defeated,
        },
      };
    }

    if (passedCount === total && lives > 0 && status === 'active') {
      const hasActiveDoc = existing?.battleSession?.status === 'active';
      const claimFilter = hasActiveDoc
        ? { user: userId, mission: mission._id, 'battleSession.status': 'active' }
        : { user: userId, mission: mission._id, 'battleSession.status': { $nin: ['cleared', 'defeated'] } };

      let claimed = null;
      try {
        claimed = await UserProgressModel.findOneAndUpdate(
          claimFilter,
          {
            $set: {
              'battleSession.lives': lives,
              'battleSession.attempts': nextAttempts,
              'battleSession.status': 'cleared',
              'battleSession.startedAt': startedAt,
              'battleSession.updatedAt': now,
              status: 'completed',
            },
            $setOnInsert: {
              user: userId,
              mission: mission._id,
              'battleSession.hintsUsed': 0,
            },
          },
          { upsert: !hasActiveDoc, new: true }
        );
      } catch (err) {
        if (err?.code !== 11000) throw err;
        claimed = null;
      }

      if (!claimed) {
        const latest = await UserProgressModel.findOne({ user: userId, mission: mission._id })
          .select('battleSession')
          .lean();
        const latestStatus = latest?.battleSession?.status || 'cleared';
        const defeated = latestStatus === 'defeated';
        return {
          data: {
            lives: Number.isInteger(latest?.battleSession?.lives) ? latest.battleSession.lives : lives,
            attempts: Number.isInteger(latest?.battleSession?.attempts) ? latest.battleSession.attempts : attempts,
            status: latestStatus,
            defeated,
            recapAvailable: defeated,
            alreadyFinal: true,
          },
        };
      }

      const reward = await applyClearRewards({
        userId,
        mission,
        existing,
        lives,
        nowMs,
        now,
      });

      return {
        data: {
          lives,
          attempts: nextAttempts,
          status: 'cleared',
          defeated: false,
          recapAvailable: false,
          reward,
        },
      };
    }

    return {
      data: {
        lives,
        attempts,
        status,
        defeated: false,
        recapAvailable: false,
      },
    };
  }

  async function pickBossQuestions(mission) {
    const mcBossPhases = getMcBossPhases(mission);
    if (mcBossPhases) {
      let weights = {};
      try {
        const concepts = mcBossPhases.map((p) => ({ concept: p.concept }));
        const mix = await aiBridgeService.getBossMixWeights({ concepts });
        weights = mix?.weights || {};
      } catch {
        weights = {};
      }
      const ordered = [...mcBossPhases].sort((a, b) => {
        const wa = Number.isFinite(Number(weights?.[a.concept])) ? Number(weights[a.concept]) : 0;
        const wb = Number.isFinite(Number(weights?.[b.concept])) ? Number(weights[b.concept]) : 0;
        if (wb !== wa) return wb - wa;
        return a.phase - b.phase;
      });
      return ordered.map((p) => ({ ...p.questions[0] }));
    }

    try {
      const concepts = BOSS_PHASE_CONCEPTS.map((concept) => ({ concept }));
      const mix = await aiBridgeService.getBossMixWeights({ concepts });
      return selectBossPhaseQuestions(mix?.weights || {});
    } catch {
      return selectBossPhaseQuestions({});
    }
  }

  function buildBossPhasePayload(session, mission) {
    const mcBossPhases = getMcBossPhases(mission);
    const phase = Number.isInteger(session?.bossPhase) ? session.bossPhase : 1;
    const bossHp = Number.isInteger(session?.bossHp) ? session.bossHp : 3;
    if (mcBossPhases) {
      const questions = Array.isArray(session?.phaseQuestions) ? session.phaseQuestions : [];
      const q = questions[phase - 1] || mcBossPhases[phase - 1]?.questions?.[0];
      return {
        phase,
        bossHp,
        maxBossHp: 3,
        mode: 'mc',
        question: session?.status === 'cleared' ? null : sanitizeBossQuestion(q),
      };
    }

    if (phase === 3) {
      return {
        phase: 3,
        bossHp,
        maxBossHp: 3,
        question: {
          type: 'combo',
          prompt: mission?.exercise?.prompt || 'Complete the final combo challenge.',
          testCount: Array.isArray(mission?.exercise?.tests) ? mission.exercise.tests.length : 0,
        },
      };
    }
    const questions = Array.isArray(session?.phaseQuestions) ? session.phaseQuestions : [];
    const q = questions[phase - 1] || selectBossPhaseQuestions({})[phase - 1];
    return {
      phase,
      bossHp,
      maxBossHp: 3,
      question: sanitizeBossQuestion(q),
    };
  }

  async function startBossSession({ userId, missionId }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;
    if (!mission.isBoss) {
      return { error: { status: 404, code: 'NOT_FOUND', message: 'Boss mission not found' } };
    }

    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowFn());
    const expectedMinQuestions = getMcBossPhases(mission) ? 3 : 2;

    let nextSession;
    if (!prev || !prev.startedAt || prev.status === 'defeated' || !Array.isArray(prev.phaseQuestions) || prev.phaseQuestions.length < expectedMinQuestions) {
      const phaseQuestions = await pickBossQuestions(mission);
      nextSession = {
        lives: 3,
        attempts: prev && Number.isInteger(prev.attempts) ? prev.attempts : 0,
        hintsUsed: 0,
        status: 'active',
        startedAt: now,
        updatedAt: now,
        bossPhase: 1,
        bossHp: 3,
        phaseConcepts: phaseQuestions.map((q) => q.concept),
        phaseQuestions,
      };
    } else {
      nextSession = {
        lives: Number.isInteger(prev.lives) ? prev.lives : 3,
        attempts: Number.isInteger(prev.attempts) ? prev.attempts : 0,
        hintsUsed: Number.isInteger(prev.hintsUsed) ? prev.hintsUsed : 0,
        status: prev.status || 'active',
        startedAt: prev.startedAt,
        updatedAt: now,
        bossPhase: Number.isInteger(prev.bossPhase) ? prev.bossPhase : 1,
        bossHp: Number.isInteger(prev.bossHp) ? prev.bossHp : 3,
        phaseConcepts: prev.phaseConcepts || [],
        phaseQuestions: prev.phaseQuestions,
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
        defeated: nextSession.status === 'defeated',
        recapAvailable: nextSession.status === 'defeated',
        ...buildBossPhasePayload(nextSession, mission),
      },
    };
  }

  async function getBossPhase({ userId, missionId }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;
    if (!mission.isBoss) {
      return { error: { status: 404, code: 'NOT_FOUND', message: 'Boss mission not found' } };
    }

    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const session = existing?.battleSession;
    if (!session || !Array.isArray(session.phaseQuestions) || session.phaseQuestions.length < 2) {
      return startBossSession({ userId, missionId });
    }

    const status = session.status || 'active';
    const defeated = status === 'defeated';
    return {
      data: {
        lives: Number.isInteger(session.lives) ? session.lives : 3,
        attempts: Number.isInteger(session.attempts) ? session.attempts : 0,
        status,
        defeated,
        recapAvailable: defeated,
        ...buildBossPhasePayload(session, mission),
      },
    };
  }

  async function submitBossAnswer({ userId, missionId, body, phase: rawPhase, choice: rawChoice }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;
    if (!mission.isBoss) {
      return { error: { status: 404, code: 'NOT_FOUND', message: 'Boss mission not found' } };
    }

    const isMcBoss = Boolean(getMcBossPhases(mission));
    const rawBody = body !== undefined ? body : { phase: rawPhase, choice: rawChoice };
    const parsed = isMcBoss ? validateBossMcAnswerBody(rawBody) : validateBossAnswerBody(rawBody);
    if (!parsed.valid) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: parsed.message } };
    }
    const { phase, choice } = parsed.value;

    const existing = await UserProgressModel.findOne({ user: userId, mission: mission._id })
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const prev = existing?.battleSession;
    if (!prev || !Array.isArray(prev.phaseQuestions) || prev.phaseQuestions.length < 2) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Boss session has not been started' } };
    }

    const status = prev.status || 'active';
    const lives = Number.isInteger(prev.lives) ? prev.lives : 3;
    const attempts = Number.isInteger(prev.attempts) ? prev.attempts : 0;
    const currentPhase = Number.isInteger(prev.bossPhase) ? prev.bossPhase : 1;
    const currentBossHp = Number.isInteger(prev.bossHp) ? prev.bossHp : 3;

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
          ...buildBossPhasePayload(prev, mission),
        },
      };
    }

    if (phase !== currentPhase || (!getMcBossPhases(mission) && phase > 2)) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Submitted phase does not match active boss phase' } };
    }

    const nowMs = nowFn();
    const now = new Date(nowMs);
    const question = prev.phaseQuestions[currentPhase - 1];
    const isCorrect = Boolean(question && choice === question.correctIndex);
    const nextAttempts = attempts + 1;

    if (isCorrect) {
      if (isMcBoss && currentPhase === 3) {
        const claimed = await UserProgressModel.findOneAndUpdate(
          { user: userId, mission: mission._id, 'battleSession.status': 'active' },
          {
            $set: {
              'battleSession.attempts': nextAttempts,
              'battleSession.status': 'cleared',
              'battleSession.bossHp': 0,
              'battleSession.updatedAt': now,
              status: 'completed',
            },
          },
          { new: true }
        );

        if (!claimed) {
          return {
            data: {
              lives,
              attempts,
              status: 'cleared',
              defeated: false,
              recapAvailable: false,
              alreadyFinal: true,
              phase: 3,
              bossHp: 0,
              maxBossHp: 3,
              mode: 'mc',
            },
          };
        }

        const reward = await applyClearRewards({
          userId,
          mission,
          existing,
          lives,
          nowMs,
          now,
        });

        return {
          data: {
            correct: true,
            lives,
            attempts: nextAttempts,
            status: 'cleared',
            defeated: false,
            recapAvailable: false,
            phase: 3,
            bossHp: 0,
            maxBossHp: 3,
            mode: 'mc',
            question: null,
            reward,
          },
        };
      }

      const nextPhase = currentPhase + 1;
      const nextBossHp = Math.max(1, currentBossHp - 1);
      const refilledLives = 3;
      const updatedSession = {
        ...prev,
        lives: refilledLives,
        attempts: nextAttempts,
        bossPhase: nextPhase,
        bossHp: nextBossHp,
        updatedAt: now,
      };

      await UserProgressModel.findOneAndUpdate(
        { user: userId, mission: mission._id },
        {
          $set: {
            'battleSession.lives': refilledLives,
            'battleSession.attempts': nextAttempts,
            'battleSession.bossPhase': nextPhase,
            'battleSession.bossHp': nextBossHp,
            'battleSession.updatedAt': now,
          },
        }
      );

      return {
        data: {
          correct: true,
          lives: refilledLives,
          attempts: nextAttempts,
          status: 'active',
          defeated: false,
          recapAvailable: false,
          ...buildBossPhasePayload(updatedSession, mission),
        },
      };
    }

    const nextLives = Math.max(0, lives - 1);
    const nextStatus = nextLives === 0 ? 'defeated' : 'active';
    await UserProgressModel.findOneAndUpdate(
      { user: userId, mission: mission._id },
      {
        $set: {
          'battleSession.lives': nextLives,
          'battleSession.attempts': nextAttempts,
          'battleSession.status': nextStatus,
          'battleSession.updatedAt': now,
        },
      }
    );

    const defeated = nextStatus === 'defeated';
    return {
      data: {
        correct: false,
        lives: nextLives,
        attempts: nextAttempts,
        status: nextStatus,
        defeated,
        recapAvailable: defeated,
        ...buildBossPhasePayload(prev, mission),
      },
    };
  }

  async function submitBossCombo({ userId, missionId, passedCount, total }) {
    const resolved = await resolveAccessibleMission(userId, missionId);
    if (resolved.error) return resolved;
    const { mission } = resolved;
    if (!mission.isBoss) {
      return { error: { status: 404, code: 'NOT_FOUND', message: 'Boss mission not found' } };
    }

    const missionTests = Array.isArray(mission.exercise?.tests) ? mission.exercise.tests : [];
    if (missionTests.length > 0 && total !== missionTests.length) {
      return {
        error: {
          status: 400,
          code: 'INVALID_TOTAL',
          message: `total must equal mission test count (${missionTests.length})`,
        },
      };
    }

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
      .select('battleSession status bestStars xpAwarded clearedAt completedAt')
      .lean();
    const prev = existing?.battleSession;
    const now = new Date(nowMs);

    const lives = Number.isInteger(prev?.lives) ? prev.lives : 3;
    const attempts = Number.isInteger(prev?.attempts) ? prev.attempts : 0;
    const status = prev?.status || 'active';
    const currentPhase = Number.isInteger(prev?.bossPhase) ? prev.bossPhase : 1;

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
          phase: currentPhase,
          bossHp: status === 'cleared' ? 0 : (Number.isInteger(prev?.bossHp) ? prev.bossHp : 1),
          maxBossHp: 3,
        },
      };
    }

    if (currentPhase !== 3) {
      return { error: { status: 400, code: 'VALIDATION_ERROR', message: 'Complete boss phases 1 and 2 before combo attack' } };
    }

    const nextAttempts = attempts + 1;
    if (passedCount < total) {
      const nextLives = Math.max(0, lives - 1);
      const nextStatus = nextLives === 0 ? 'defeated' : 'active';
      await UserProgressModel.findOneAndUpdate(
        { user: userId, mission: mission._id },
        {
          $set: {
            'battleSession.lives': nextLives,
            'battleSession.attempts': nextAttempts,
            'battleSession.status': nextStatus,
            'battleSession.updatedAt': now,
          },
        }
      );

      const defeated = nextStatus === 'defeated';
      return {
        data: {
          lives: nextLives,
          attempts: nextAttempts,
          status: nextStatus,
          defeated,
          recapAvailable: defeated,
          phase: 3,
          bossHp: Number.isInteger(prev?.bossHp) ? prev.bossHp : 1,
          maxBossHp: 3,
        },
      };
    }

    const claimed = await UserProgressModel.findOneAndUpdate(
      { user: userId, mission: mission._id, 'battleSession.status': 'active' },
      {
        $set: {
          'battleSession.lives': lives,
          'battleSession.attempts': nextAttempts,
          'battleSession.status': 'cleared',
          'battleSession.bossHp': 0,
          'battleSession.updatedAt': now,
          status: 'completed',
        },
      },
      { new: true }
    );

    if (!claimed) {
      return {
        data: {
          lives,
          attempts,
          status: 'cleared',
          defeated: false,
          recapAvailable: false,
          alreadyFinal: true,
          phase: 3,
          bossHp: 0,
          maxBossHp: 3,
        },
      };
    }

    const reward = await applyClearRewards({
      userId,
      mission,
      existing,
      lives,
      nowMs,
      now,
    });

    return {
      data: {
        lives,
        attempts: nextAttempts,
        status: 'cleared',
        defeated: false,
        recapAvailable: false,
        phase: 3,
        bossHp: 0,
        maxBossHp: 3,
        reward,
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
    submitBattleMcAnswer,
    startBossSession,
    getBossPhase,
    submitBossAnswer,
    submitBossCombo,
  };
}

export const defaultQuestFlowService = createQuestFlowService();
