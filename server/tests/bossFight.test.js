import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import { createQuestFlowService } from '../services/questFlowService.js';
import { createQuestFlowController } from '../controllers/questFlowController.js';
import { validateBossAnswerBody } from '../utils/questFlowValidation.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { WORLD1_BOSS_QUESTIONS } from '../data/world1BossQuestions.js';
import { BOSS_XP_MULTIPLIER, computeXp } from '../utils/rewards.js';

function makeBossMissionDoc(overrides = {}) {
  return {
    _id: overrides._id || new mongoose.Types.ObjectId(),
    title: 'Foundations Boss',
    slug: 'foundations-boss',
    description: 'World 1 Boss',
    order: 7,
    gameName: 'Boss Battle',
    world: new mongoose.Types.ObjectId(),
    isBoss: true,
    isPublished: true,
    difficulty: 'hard',
    topicTags: ['variables', 'loops'],
    lessonSections: [{ heading: 'Recap', body: 'Boss recap' }],
    exercise: {
      prompt: 'Combo exercise',
      starterCode: '',
      hint: 'Check NaN',
      blanks: [],
      tests: [
        { type: 'variable', name: 'total', expected: 35 },
        { type: 'output', expected: ['Total XP: 35'] },
      ],
    },
    ...overrides,
  };
}

function makeMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function setNested(obj, pathStr, val) {
  const parts = pathStr.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = val;
}

function getNested(obj, pathStr) {
  return pathStr.split('.').reduce((acc, k) => (acc && typeof acc === 'object' ? acc[k] : undefined), obj);
}

function matchesFilter(doc, filter) {
  if (!doc) return false;
  for (const [key, cond] of Object.entries(filter || {})) {
    if (key === '_id' || key === 'user' || key === 'mission') continue;
    const val = getNested(doc, key);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      if ('$nin' in cond && cond.$nin.includes(val)) return false;
      if ('$ne' in cond && val === cond.$ne) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function createBossHarness({
  missionDoc = makeBossMissionDoc(),
  unlocked = true,
  aiImpl = null,
  attackCooldownMs = 0,
} = {}) {
  let storedProgress = null;
  let storedUser = { _id: 'u1', xp: 0, level: 1, trophies: [], dailyXp: { day: '', xp: 0 } };
  let fakeNow = Date.UTC(2026, 0, 1, 12, 0, 0);

  const MissionModel = {
    findOne() {
      return {
        select() {
          return {
            async lean() {
              return missionDoc ? structuredClone(missionDoc) : null;
            },
          };
        },
      };
    },
  };

  const UserModel = {
    findById() {
      return {
        select() {
          return {
            async lean() {
              return structuredClone(storedUser);
            },
          };
        },
      };
    },
    async findOneAndUpdate(filter, update) {
      if (!matchesFilter(storedUser, filter)) return null;
      for (const [k, v] of Object.entries(update.$set || {})) {
        setNested(storedUser, k, v);
      }
      if (update.$addToSet?.trophies?.$each) {
        const set = new Set(storedUser.trophies || []);
        for (const t of update.$addToSet.trophies.$each) set.add(t);
        storedUser.trophies = Array.from(set);
      }
      return structuredClone(storedUser);
    },
  };

  const UserProgressModel = {
    findOne() {
      return {
        select() {
          return {
            async lean() {
              return storedProgress ? structuredClone(storedProgress) : null;
            },
          };
        },
      };
    },
    async countDocuments(filter) {
      if (!storedProgress) return 0;
      if (filter?.status && storedProgress.status !== filter.status) return 0;
      return 1;
    },
    async findOneAndUpdate(filter, update, options = {}) {
      if (!storedProgress) {
        if (!options.upsert) return null;
        storedProgress = {};
        for (const [k, v] of Object.entries(update.$setOnInsert || {})) {
          setNested(storedProgress, k, v);
        }
      } else if (!matchesFilter(storedProgress, filter)) {
        return null;
      }
      for (const [k, v] of Object.entries(update.$set || {})) {
        setNested(storedProgress, k, v);
      }
      return structuredClone(storedProgress);
    },
  };

  const aiBridgeService = aiImpl || {
    async getBossMixWeights() {
      return {
        weights: { loops: 0.9, strings: 0.8, variables: 0.2 },
        source: 'ai',
      };
    },
  };

  const service = createQuestFlowService({
    MissionModel,
    UserModel,
    UserProgressModel,
    loadUnlockState: async () => ({ unlockState: { isMissionUnlocked: () => unlocked } }),
    aiBridgeService,
    attackCooldownMs,
    nowFn: () => fakeNow,
  });

  return {
    controller: createQuestFlowController(service),
    getStoredProgress: () => storedProgress,
    getStoredUser: () => storedUser,
    advanceTime: (ms) => { fakeNow += ms; },
  };
}

describe('Day 26 World 1 Boss Fight', () => {
  it('validates boss answer body and rejects unknown fields', () => {
    assert.equal(validateBossAnswerBody({ phase: 1, choice: 2, extra: 1 }).valid, false);
    assert.equal(validateBossAnswerBody({ phase: 3, choice: 0 }).valid, false);
    assert.equal(validateBossAnswerBody({ phase: 1, choice: 4 }).valid, false);
    assert.equal(validateBossAnswerBody({ phase: 2, choice: 1 }).valid, true);
  });

  it('serves 3 phases in order with no answer leakage and awards boss-multiplied reward once', async () => {
    const missionDoc = makeBossMissionDoc();
    const id = String(missionDoc._id);
    const harness = createBossHarness({ missionDoc });

    const startRes = makeMockRes();
    await harness.controller.postBossStart({ user: { id: 'u1' }, params: { id } }, startRes, (e) => { throw e; });
    assert.equal(startRes.statusCode, 200);
    assert.equal(startRes.body.data.phase, 1);
    assert.equal(startRes.body.data.bossHp, 3);
    assert.equal(startRes.body.data.question.concept, 'loops');
    assert.equal(JSON.stringify(startRes.body).includes('correctIndex'), false);

    // Phase 1 correct answer
    const ans1 = makeMockRes();
    await harness.controller.postBossAnswer(
      { user: { id: 'u1' }, params: { id }, body: { phase: 1, choice: WORLD1_BOSS_QUESTIONS.loops.correctIndex } },
      ans1,
      (e) => { throw e; }
    );
    assert.equal(ans1.statusCode, 200);
    assert.equal(ans1.body.data.correct, true);
    assert.equal(ans1.body.data.phase, 2);
    assert.equal(ans1.body.data.bossHp, 2);
    assert.equal(ans1.body.data.question.concept, 'strings');
    assert.equal(JSON.stringify(ans1.body).includes('correctIndex'), false);

    // Phase mismatch rejected
    const badPhase = makeMockRes();
    await harness.controller.postBossAnswer(
      { user: { id: 'u1' }, params: { id }, body: { phase: 1, choice: 0 } },
      badPhase,
      (e) => { throw e; }
    );
    assert.equal(badPhase.statusCode, 400);

    // Phase 2 correct answer -> phase 3 combo
    const ans2 = makeMockRes();
    await harness.controller.postBossAnswer(
      { user: { id: 'u1' }, params: { id }, body: { phase: 2, choice: WORLD1_BOSS_QUESTIONS.strings.correctIndex } },
      ans2,
      (e) => { throw e; }
    );
    assert.equal(ans2.statusCode, 200);
    assert.equal(ans2.body.data.phase, 3);
    assert.equal(ans2.body.data.bossHp, 1);
    assert.equal(ans2.body.data.question.type, 'combo');

    // Invalid total rejected with INVALID_TOTAL
    const badTotal = makeMockRes();
    await harness.controller.postBossCombo(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 1, total: 1 } },
      badTotal,
      (e) => { throw e; }
    );
    assert.equal(badTotal.statusCode, 400);
    assert.equal(badTotal.body.error.code, 'INVALID_TOTAL');

    // Phase 3 combo clear -> 1.5x boss multiplier reward
    harness.advanceTime(5000);
    const comboRes = makeMockRes();
    await harness.controller.postBossCombo(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 2, total: 2 } },
      comboRes,
      (e) => { throw e; }
    );
    assert.equal(comboRes.statusCode, 200);
    assert.equal(comboRes.body.data.status, 'cleared');
    assert.equal(comboRes.body.data.bossHp, 0);
    const expectedXp = computeXp({ difficulty: 'hard', livesLeft: 3, elapsedMs: 5000, hintsUsed: 0, isBoss: true });
    assert.equal(expectedXp, Math.floor(60 * BOSS_XP_MULTIPLIER));
    assert.equal(comboRes.body.data.reward.xpAwarded, expectedXp);

    // Second combo call after clear returns alreadyFinal with no second reward
    const replayRes = makeMockRes();
    await harness.controller.postBossCombo(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 2, total: 2 } },
      replayRes,
      (e) => { throw e; }
    );
    assert.equal(replayRes.body.data.alreadyFinal, true);
    assert.equal(replayRes.body.data.reward, undefined);
    assert.equal(harness.getStoredUser().xp, expectedXp);
  });

  it('wrong answers cost 1 life and 0 lives triggers defeat with recap', async () => {
    const missionDoc = makeBossMissionDoc();
    const id = String(missionDoc._id);
    const harness = createBossHarness({ missionDoc });

    await harness.controller.postBossStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });

    for (let i = 1; i <= 3; i++) {
      const r = makeMockRes();
      await harness.controller.postBossAnswer(
        { user: { id: 'u1' }, params: { id }, body: { phase: 1, choice: 0 } }, // loops correctIndex is 2
        r,
        (e) => { throw e; }
      );
      assert.equal(r.body.data.correct, false);
      assert.equal(r.body.data.lives, 3 - i);
      if (i === 3) {
        assert.equal(r.body.data.status, 'defeated');
        assert.equal(r.body.data.defeated, true);
        assert.equal(r.body.data.recapAvailable, true);
      }
    }
    assert.equal(harness.getStoredUser().xp, 0);
  });

  it('falls back to fixed concept order when AI is down', async () => {
    const missionDoc = makeBossMissionDoc();
    const id = String(missionDoc._id);
    const harness = createBossHarness({
      missionDoc,
      aiImpl: {
        async getBossMixWeights() {
          throw new Error('AI down');
        },
      },
    });

    const res = makeMockRes();
    await harness.controller.getBossPhase({ user: { id: 'u1' }, params: { id } }, res, (e) => { throw e; });
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.question.concept, 'variables');
  });

  it('returns identical 404 for locked and missing boss missions and enforces rate limit', async () => {
    const id = String(new mongoose.Types.ObjectId());
    const missionDoc = makeBossMissionDoc({ _id: id });
    const missing = createBossHarness({ missionDoc: null, unlocked: true });
    const locked = createBossHarness({ missionDoc, unlocked: false });

    const rMissing = makeMockRes();
    const rLocked = makeMockRes();
    await missing.controller.postBossStart({ user: { id: 'u1' }, params: { id } }, rMissing, (e) => { throw e; });
    await locked.controller.postBossStart({ user: { id: 'u1' }, params: { id } }, rLocked, (e) => { throw e; });
    assert.equal(rMissing.statusCode, 404);
    assert.deepEqual(rMissing.body, rLocked.body);

    const limiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 1 });
    let nextCalls = 0;
    limiter({ user: { id: 'u1' } }, makeMockRes(), () => { nextCalls += 1; });
    const limited = makeMockRes();
    limiter({ user: { id: 'u1' } }, limited, () => { nextCalls += 1; });
    assert.equal(nextCalls, 1);
    assert.equal(limited.statusCode, 429);
  });
});
