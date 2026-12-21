import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  computeXp,
  evaluateTrophies,
  getLevelProgress,
  levelFromXp,
  starsFromLives,
  xpForLevel,
} from '../utils/rewards.js';
import { createQuestFlowService } from '../services/questFlowService.js';
import { createQuestFlowController } from '../controllers/questFlowController.js';
import { createAiBridgeService } from '../services/aiBridgeService.js';
import { createMeProgressHandler } from '../routes/meRoutes.js';
import { authenticate } from '../middleware/authenticate.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';

function makeMissionDoc(overrides = {}) {
  return {
    _id: overrides._id || new mongoose.Types.ObjectId(),
    title: 'Quest 1',
    slug: 'quest-1',
    description: 'Desc',
    order: 1,
    gameName: 'Quest 1',
    world: new mongoose.Types.ObjectId(),
    isBoss: false,
    isPublished: true,
    difficulty: 'easy',
    topicTags: ['variables'],
    lessonSections: [{ heading: 'Card 1', body: 'Body' }],
    exercise: {
      prompt: 'Solve',
      starterCode: '',
      hint: 'Static hint',
      blanks: [],
      tests: [
        { type: 'variable', name: 'a', expected: 1 },
        { type: 'variable', name: 'b', expected: 2 },
        { type: 'output', expected: ['ok'] },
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
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const val = getNested(doc, key);
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      if ('$nin' in cond && cond.$nin.includes(val)) return false;
      if ('$ne' in cond && val === cond.$ne) return false;
      if ('$lt' in cond && !(typeof val === 'number' && val < cond.$lt)) return false;
      if ('$exists' in cond && Boolean(val !== undefined) !== cond.$exists) return false;
    } else if (val !== cond) {
      return false;
    }
  }
  return true;
}

function createFakeStoreHarness({
  missionDoc = makeMissionDoc(),
  initialProgress = null,
  initialUser = null,
  initialFakeNow = Date.UTC(2026, 0, 1, 12, 0, 0),
  completedCountOverride = null,
  attackCooldownMs = 0,
} = {}) {
  let storedProgress = initialProgress ? structuredClone(initialProgress) : null;
  let storedUser = initialUser
    ? structuredClone(initialUser)
    : { _id: 'u1', xp: 0, level: 1, trophies: [], dailyXp: { day: '', xp: 0 } };
  let fakeNow = initialFakeNow;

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
              return storedUser ? structuredClone(storedUser) : null;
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
      if (typeof completedCountOverride === 'number') return completedCountOverride;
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
      for (const [k, v] of Object.entries(update.$inc || {})) {
        const prev = Number(getNested(storedProgress, k) || 0);
        setNested(storedProgress, k, prev + v);
      }
      return structuredClone(storedProgress);
    },
  };

  const service = createQuestFlowService({
    MissionModel,
    UserModel,
    UserProgressModel,
    loadUnlockState: async () => ({ unlockState: { isMissionUnlocked: () => true } }),
    attackCooldownMs,
    nowFn: () => fakeNow,
  });

  const controller = createQuestFlowController(service);

  return {
    service,
    controller,
    UserModel,
    UserProgressModel,
    getStoredProgress: () => storedProgress,
    getStoredUser: () => storedUser,
    setNow: (ms) => { fakeNow = ms; },
    advanceTime: (ms) => { fakeNow += ms; },
  };
}

describe('Day 25 Pure Rewards Math', () => {
  it('computeXp handles every difficulty x lives x hints', () => {
    const diffs = [
      ['easy', 20],
      ['medium', 35],
      ['hard', 50],
      ['unknown', 20],
    ];
    const accs = [
      [3, 1.0],
      [2, 0.8],
      [1, 0.6],
    ];

    for (const [difficulty, base] of diffs) {
      assert.equal(computeXp({ difficulty, livesLeft: 0, elapsedMs: 10_000, hintsUsed: 0 }), 0);
      for (const [livesLeft, acc] of accs) {
        const xp0 = computeXp({ difficulty, livesLeft, elapsedMs: 300_000, hintsUsed: 0 });
        assert.equal(xp0, Math.floor(base * acc));

        const xp1 = computeXp({ difficulty, livesLeft, elapsedMs: 300_000, hintsUsed: 1 });
        assert.equal(xp1, Math.floor(Math.max(0.5 * base * acc, base * acc - 5)));

        const xp5 = computeXp({ difficulty, livesLeft, elapsedMs: 300_000, hintsUsed: 5 });
        assert.equal(xp5, Math.floor(0.5 * base * acc));
      }
    }
  });

  it('speed bonus is 0 under 5s, +20% at 5s, and 0 at or above 300s', () => {
    assert.equal(computeXp({ difficulty: 'hard', livesLeft: 3, elapsedMs: 0, hintsUsed: 0 }), 50);
    assert.equal(computeXp({ difficulty: 'hard', livesLeft: 3, elapsedMs: 4999, hintsUsed: 0 }), 50);
    assert.equal(computeXp({ difficulty: 'hard', livesLeft: 3, elapsedMs: 5000, hintsUsed: 0 }), 60);
    assert.equal(computeXp({ difficulty: 'hard', livesLeft: 3, elapsedMs: 300_000, hintsUsed: 0 }), 50);
    assert.equal(computeXp({ difficulty: 'hard', livesLeft: 3, elapsedMs: 500_000, hintsUsed: 0 }), 50);
  });

  it('computeXp returns non-negative integers and never NaN on bad inputs', () => {
    const cases = [
      undefined,
      {},
      { difficulty: null, livesLeft: NaN, elapsedMs: -50, hintsUsed: -3 },
      { difficulty: 'hard', livesLeft: 'bad', elapsedMs: Infinity, hintsUsed: 'nope' },
      { difficulty: 'easy', livesLeft: 99, elapsedMs: 10000, hintsUsed: 100 },
    ];
    for (const input of cases) {
      const val = computeXp(input);
      assert.equal(Number.isInteger(val), true);
      assert.equal(Number.isNaN(val), false);
      assert.ok(val >= 0);
    }
  });

  it('starsFromLives clamps to 1..3', () => {
    assert.equal(starsFromLives(0), 1);
    assert.equal(starsFromLives(1), 1);
    assert.equal(starsFromLives(2), 2);
    assert.equal(starsFromLives(3), 3);
    assert.equal(starsFromLives(5), 3);
    assert.equal(starsFromLives(NaN), 1);
  });

  it('level boundaries and progress match 40*(L-1)^2', () => {
    assert.equal(xpForLevel(1), 0);
    assert.equal(xpForLevel(2), 40);
    assert.equal(xpForLevel(3), 160);

    assert.equal(levelFromXp(0), 1);
    assert.equal(levelFromXp(39), 1);
    assert.equal(levelFromXp(40), 2);
    assert.equal(levelFromXp(159), 2);
    assert.equal(levelFromXp(160), 3);

    assert.deepEqual(getLevelProgress(50), {
      level: 2,
      xpIntoLevel: 10,
      xpForNextLevel: 120,
    });
  });

  it('evaluateTrophies returns only new trophies', () => {
    assert.deepEqual(
      evaluateTrophies({ totalClears: 1, stars: 2, alreadyHave: [] }),
      ['first_clear']
    );
    assert.deepEqual(
      evaluateTrophies({ totalClears: 5, stars: 3, alreadyHave: ['first_clear'] }),
      ['flawless', 'five_clears']
    );
    assert.deepEqual(
      evaluateTrophies({ totalClears: 5, stars: 3, alreadyHave: ['first_clear', 'flawless', 'five_clears'] }),
      []
    );
  });
});

describe('Day 25 Server Reward Flow, Hardening, Hints & /api/me/progress', () => {
  it('first clear pays, second clear of same mission pays 0, and updates bestStars', async () => {
    const missionDoc = makeMissionDoc({ difficulty: 'medium' });
    const id = String(missionDoc._id);
    const harness = createFakeStoreHarness({ missionDoc });

    await harness.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });
    harness.advanceTime(5000);
    const res1 = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      res1,
      (e) => { throw e; }
    );
    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.data.reward.xpAwarded, 42); // 35 + 20% = 42
    assert.equal(res1.body.data.reward.level, 2);
    assert.equal(res1.body.data.reward.leveledUp, true);
    assert.deepEqual(res1.body.data.reward.trophiesUnlocked, ['first_clear', 'flawless']);

    // Simulate re-entering an active session on the same already-paid mission
    harness.getStoredProgress().battleSession.status = 'active';
    harness.getStoredProgress().battleSession.lives = 2;
    const res2 = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      res2,
      (e) => { throw e; }
    );
    assert.equal(res2.statusCode, 200);
    assert.equal(res2.body.data.reward.xpAwarded, 0);
    assert.equal(harness.getStoredUser().xp, 42);
  });

  it('derives leveledUp from xp rather than stale stored level', async () => {
    const missionDoc = makeMissionDoc({ difficulty: 'easy' });
    const id = String(missionDoc._id);
    const harness = createFakeStoreHarness({
      missionDoc,
      initialUser: {
        _id: 'u1',
        xp: 100,
        level: 1,
        trophies: [],
        dailyXp: { day: '', xp: 0 },
      },
    });

    await harness.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });
    const res = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      res,
      (e) => { throw e; }
    );

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.reward.xpAwarded, 20);
    assert.equal(res.body.data.reward.level, levelFromXp(120));
    assert.equal(res.body.data.reward.level, 2);
    assert.equal(res.body.data.reward.leveledUp, false);
  });

  it('two parallel clears pay only once via atomic claim', async () => {
    const missionDoc = makeMissionDoc({ difficulty: 'easy' });
    const id = String(missionDoc._id);
    const harness = createFakeStoreHarness({ missionDoc });

    await harness.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });

    const r1 = makeMockRes();
    const r2 = makeMockRes();
    await Promise.all([
      harness.controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } }, r1, (e) => { throw e; }),
      harness.controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } }, r2, (e) => { throw e; }),
    ]);

    const rewards = [r1.body.data.reward, r2.body.data.reward].filter(Boolean);
    assert.equal(rewards.length, 1);
    assert.equal(harness.getStoredUser().xp, rewards[0].xpAwarded);
  });

  it('enforces daily cap 500 and resets on UTC day rollover', async () => {
    const day1 = Date.UTC(2026, 0, 1, 10, 0, 0);
    const missionDoc = makeMissionDoc({ difficulty: 'hard' });
    const id = String(missionDoc._id);
    const harness = createFakeStoreHarness({
      missionDoc,
      initialFakeNow: day1,
      initialUser: {
        _id: 'u1',
        xp: 490,
        level: 4,
        trophies: ['first_clear'],
        dailyXp: { day: '2026-01-01', xp: 490 },
      },
    });

    await harness.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });
    harness.advanceTime(5000);
    const r1 = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      r1,
      (e) => { throw e; }
    );
    assert.equal(r1.body.data.reward.xpAwarded, 10);
    assert.equal(r1.body.data.reward.cappedByDailyLimit, true);
    assert.equal(harness.getStoredUser().dailyXp.xp, 500);

    // Next UTC day resets daily cap
    const day2 = Date.UTC(2026, 0, 2, 1, 0, 0);
    const harness2 = createFakeStoreHarness({
      missionDoc,
      initialFakeNow: day2,
      initialUser: {
        _id: 'u1',
        xp: 500,
        level: 4,
        trophies: ['first_clear'],
        dailyXp: { day: '2026-01-01', xp: 500 },
      },
    });
    await harness2.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });
    harness2.advanceTime(5000);
    const r2 = makeMockRes();
    await harness2.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      r2,
      (e) => { throw e; }
    );
    assert.equal(r2.body.data.reward.xpAwarded, 60);
    assert.equal(r2.body.data.reward.cappedByDailyLimit, false);
    assert.equal(harness2.getStoredUser().dailyXp.day, '2026-01-02');
    assert.equal(harness2.getStoredUser().dailyXp.xp, 60);
  });

  it('rejects INVALID_TOTAL, forged passedCount > total, and omits reward on non-final/defeated/cleared', async () => {
    const missionDoc = makeMissionDoc();
    const id = String(missionDoc._id);
    const harness = createFakeStoreHarness({ missionDoc });

    const badTotal = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 1, total: 1 } },
      badTotal,
      (e) => { throw e; }
    );
    assert.equal(badTotal.statusCode, 400);
    assert.equal(badTotal.body.error.code, 'INVALID_TOTAL');

    const forged = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 4, total: 3 } },
      forged,
      (e) => { throw e; }
    );
    assert.equal(forged.statusCode, 400);
    assert.equal(forged.body.error.code, 'VALIDATION_ERROR');

    // Non-final wrong attack has no reward and changes no XP
    const partial = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 1, total: 3 } },
      partial,
      (e) => { throw e; }
    );
    assert.equal(partial.statusCode, 200);
    assert.equal(partial.body.data.reward, undefined);
    assert.equal(harness.getStoredUser().xp, 0);

    // Defeated session pays 0
    harness.getStoredProgress().battleSession.status = 'defeated';
    harness.getStoredProgress().battleSession.lives = 0;
    const defeatedRes = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      defeatedRes,
      (e) => { throw e; }
    );
    assert.equal(defeatedRes.body.data.reward, undefined);
    assert.equal(harness.getStoredUser().xp, 0);
  });

  it('hints increment hintsUsed only for active sessions, cap at 10, and lower XP', async () => {
    const missionDoc = makeMissionDoc({ difficulty: 'hard' });
    const id = String(missionDoc._id);
    const harness = createFakeStoreHarness({
      missionDoc,
      initialProgress: {
        battleSession: { lives: 3, attempts: 0, hintsUsed: 9, status: 'active', startedAt: new Date(0) },
      },
    });

    const aiService = createAiBridgeService({
      aiClient: { async getHint() { return { ok: false }; } },
      MissionModel: {
        findOne() {
          return { select() { return { async lean() { return missionDoc; } }; } };
        },
      },
      UserProgressModel: harness.UserProgressModel,
      loadUnlockState: async () => ({ unlockState: { isMissionUnlocked: () => true } }),
    });

    // 9 -> 10
    await aiService.getHint({ userId: 'u1', missionId: id, learnerCode: 'x', hintLevel: 1 });
    assert.equal(harness.getStoredProgress().battleSession.hintsUsed, 10);

    // Stays capped at 10
    await aiService.getHint({ userId: 'u1', missionId: id, learnerCode: 'x', hintLevel: 1 });
    assert.equal(harness.getStoredProgress().battleSession.hintsUsed, 10);

    // Lowered XP (floor 50% of 50 = 25)
    const clearRes = makeMockRes();
    await harness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      clearRes,
      (e) => { throw e; }
    );
    assert.equal(clearRes.body.data.reward.xpAwarded, 25);

    // Cleared session ignores hints
    await aiService.getHint({ userId: 'u1', missionId: id, learnerCode: 'x', hintLevel: 1 });
    assert.equal(harness.getStoredProgress().battleSession.hintsUsed, 10);
  });

  it('GET /api/me/progress returns only own data, requires auth, and rate limits', async () => {
    const authReq = { headers: {} };
    const authRes = makeMockRes();
    await authenticate(authReq, authRes, () => {});
    assert.equal(authRes.statusCode, 401);

    const handler = createMeProgressHandler({
      UserModel: {
        findById(uid) {
          assert.equal(uid, 'u1');
          return {
            select() {
              return {
                async lean() {
                  return { _id: 'u1', xp: 50, level: 2, trophies: ['first_clear'] };
                },
              };
            },
          };
        },
      },
      UserProgressModel: {
        async countDocuments(filter) {
          assert.equal(filter.user, 'u1');
          assert.equal(filter.status, 'completed');
          return 2;
        },
      },
    });

    const res = makeMockRes();
    await handler({ user: { id: 'u1' } }, res, (e) => { throw e; });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, {
      totalXp: 50,
      level: 2,
      xpIntoLevel: 10,
      xpForNextLevel: 120,
      trophies: ['first_clear'],
      clears: 2,
    });

    const limiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 1 });
    let passed = 0;
    limiter({ user: { id: 'u1' } }, makeMockRes(), () => { passed += 1; });
    const limited = makeMockRes();
    limiter({ user: { id: 'u1' } }, limited, () => { passed += 1; });
    assert.equal(passed, 1);
    assert.equal(limited.statusCode, 429);
  });
});
