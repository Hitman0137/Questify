import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

import Mission from '../models/Mission.js';
import { createQuestFlowService } from '../services/questFlowService.js';
import { createQuestFlowController } from '../controllers/questFlowController.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import {
  validateBattleAttackBody,
  validateBlanksCheckBody,
  validateGuideProgressBody,
} from '../utils/questFlowValidation.js';
import { applyWorld1QuestData, WORLD1_EXERCISES } from '../data/world1QuestExercises.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CURRICULUM_PATH = path.join(__dirname, '../data/curriculum.json');

function makeMissionDoc(overrides = {}) {
  const id = overrides._id || new mongoose.Types.ObjectId();
  return {
    _id: id,
    title: 'Variables & Data Types',
    slug: 'variables-data-types',
    description: 'Learn const and let.',
    order: 1,
    gameName: 'Quest 1',
    world: new mongoose.Types.ObjectId(),
    isBoss: false,
    isPublished: true,
    topicTags: ['variables'],
    lessonSections: [
      { heading: 'Card 1', body: 'Intro to const', concept: 'variables' },
      { heading: 'Card 2', body: 'Intro to let', concept: 'variables' },
      { heading: 'Card 3', body: 'Intro to loops', concept: 'loops' },
      { heading: 'Card 4', body: 'Intro to strings', concept: 'strings' },
    ],
    exercise: {
      prompt: 'Declare variables.',
      starterCode: 'const x = 1;',
      hint: 'Use const',
      blanks: [
        {
          prompt: 'Fill in keywords',
          codeTemplate: '___ a = 1;\n___ b = 2;',
          answers: [['const'], ['let']],
        },
      ],
      tests: [
        { type: 'variable', name: 'a', expected: 1 },
        { type: 'variable', name: 'b', expected: 2 },
        { type: 'output', expected: ['1 2'] },
      ],
      solution: 'const a = 1;\nlet b = 2;\nconsole.log(a, b);',
    },
    ...overrides,
  };
}

function makeMockRes() {
  const res = {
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
  return res;
}

describe('Day 22 Quest Flow Validation & Schema', () => {
  it('Mission schema rejects bad test types, missing test fields, and empty blank answers', () => {
    const base = {
      title: 'Test Mission',
      slug: 'test-mission',
      world: new mongoose.Types.ObjectId(),
      order: 1,
      xpReward: 50,
    };

    const badType = new Mission({
      ...base,
      exercise: {
        tests: [{ type: 'eval', expected: 'x' }],
      },
    });
    assert.ok(badType.validateSync()?.errors['exercise.tests.0.type']);

    const badCall = new Mission({
      ...base,
      exercise: {
        tests: [{ type: 'call', args: [1], expected: 2 }],
      },
    });
    assert.ok(badCall.validateSync()?.errors['exercise.tests']);

    const badVariable = new Mission({
      ...base,
      exercise: {
        tests: [{ type: 'variable', expected: 2 }],
      },
    });
    assert.ok(badVariable.validateSync()?.errors['exercise.tests']);

    const badOutput = new Mission({
      ...base,
      exercise: {
        tests: [{ type: 'output', expected: 'not-an-array' }],
      },
    });
    assert.ok(badOutput.validateSync()?.errors['exercise.tests']);

    const emptyAnswers = new Mission({
      ...base,
      exercise: {
        blanks: [{ prompt: 'p', codeTemplate: '___', answers: [[]] }],
      },
    });
    assert.ok(emptyAnswers.validateSync()?.errors['exercise.blanks.0.answers']);
  });

  it('request body validators reject unknown fields, out-of-range indices, and bad blank shapes', () => {
    assert.equal(validateGuideProgressBody({ cardsViewed: [0], extra: true }, 4).valid, false);
    assert.equal(validateGuideProgressBody({ cardsViewed: [-1] }, 4).valid, false);
    assert.equal(validateGuideProgressBody({ cardsViewed: [4] }, 4).valid, false);
    assert.equal(validateGuideProgressBody({ cardsViewed: [1.5] }, 4).valid, false);
    assert.equal(validateGuideProgressBody({ cardsViewed: [0, 2], skipped: true }, 4).valid, true);

    const blankGroups = [{ answers: [['const'], ['let']] }];
    assert.equal(validateBlanksCheckBody({ answers: [['const', 'let']], extra: 1 }, blankGroups).valid, false);
    assert.equal(validateBlanksCheckBody({ answers: [['const']] }, blankGroups).valid, false);
    assert.equal(validateBlanksCheckBody({ answers: [[123, 'let']] }, blankGroups).valid, false);
    assert.equal(validateBlanksCheckBody({ answers: [['const', 'let']] }, blankGroups).valid, true);
  });
});

describe('World 1 Seed Data & Reference Solutions', () => {
  const rawCurriculum = JSON.parse(fs.readFileSync(CURRICULUM_PATH, 'utf-8'));

  it('applyWorld1QuestData is pure and idempotent', () => {
    const snapshot = JSON.stringify(rawCurriculum);
    const once = applyWorld1QuestData(rawCurriculum);
    const twice = applyWorld1QuestData(once);
    assert.equal(JSON.stringify(rawCurriculum), snapshot);
    assert.deepEqual(twice, once);
  });

  it('every World 1 quest and boss has >= 3 tests, >= 1 blank group, and a combo boss', () => {
    const enriched = applyWorld1QuestData(rawCurriculum);
    const w1 = enriched.missions.filter((m) => m.world === 'world-1-foundations');
    assert.equal(w1.length, 7);

    for (const mission of w1) {
      assert.ok(Array.isArray(mission.exercise?.tests) && mission.exercise.tests.length >= 3, `${mission.slug} needs >= 3 tests`);
      assert.ok(Array.isArray(mission.exercise?.blanks) && mission.exercise.blanks.length >= 1, `${mission.slug} needs >= 1 blank group`);
      assert.ok(typeof mission.exercise?.solution === 'string' && mission.exercise.solution.length > 0, `${mission.slug} needs solution`);
    }

    const boss = w1.find((m) => m.isBoss);
    assert.ok(boss);
    assert.ok(boss.exercise.blanks[0].answers.length >= 3);
  });

  it('all World 1 reference solutions pass their own tests in node:vm with 1000ms timeout', () => {
    for (const [slug, ex] of Object.entries(WORLD1_EXERCISES)) {
      const logs = [];
      const ctx = vm.createContext({
        console: {
          log: (...args) => logs.push(args.map(String).join(' ')),
        },
        Number,
        Math,
        String,
        Boolean,
        Array,
      });

      const varNames = [...new Set(ex.tests.filter((t) => t.type === 'variable').map((t) => t.name))];
      const fnNames = [...new Set(ex.tests.filter((t) => t.type === 'call').map((t) => t.fn))];
      const probe = `\n;globalThis.__vars = { ${varNames.join(', ')} };\nglobalThis.__fns = { ${fnNames.join(', ')} };`;

      vm.runInContext(`${ex.solution}${probe}`, ctx, { timeout: 1000 });

      for (const tc of ex.tests) {
        if (tc.type === 'variable') {
          assert.deepEqual(ctx.__vars[tc.name], tc.expected, `${slug} variable ${tc.name}`);
        } else if (tc.type === 'call') {
          assert.deepEqual(ctx.__fns[tc.fn](...tc.args), tc.expected, `${slug} call ${tc.fn}`);
        } else if (tc.type === 'output') {
          assert.deepEqual(logs, tc.expected, `${slug} output`);
        }
      }
    }
  });
});

describe('Quest Flow Service, Controller & Rate Limiting', () => {
  function createHarness({ missionDoc, initialProgress = null, unlocked = true, aiImpl = null } = {}) {
    let storedProgress = initialProgress ? structuredClone(initialProgress) : null;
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
      async findOneAndUpdate(_filter, update) {
        storedProgress = {
          ...(storedProgress || {}),
          ...update.$set,
        };
        return storedProgress;
      },
    };
    const loadUnlockState = async () => ({
      unlockState: {
        isMissionUnlocked: () => unlocked,
      },
    });
    const aiBridgeService = aiImpl || {
      async getRecommendations() {
        return { data: { weakTopics: [] } };
      },
    };

    const service = createQuestFlowService({
      MissionModel,
      UserProgressModel,
      loadUnlockState,
      aiBridgeService,
    });
    const controller = createQuestFlowController(service);
    return { service, controller, getStoredProgress: () => storedProgress };
  }

  it('/play never contains blank answers or exercise solution', async () => {
    const missionDoc = makeMissionDoc();
    const { controller } = createHarness({ missionDoc });
    const req = { user: { id: 'u1' }, params: { id: String(missionDoc._id) } };
    const res = makeMockRes();

    await controller.getPlay(req, res, (e) => { throw e; });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.exercise.solution, undefined);
    assert.equal(res.body.data.exercise.blanks[0].answers, undefined);
    assert.equal(res.body.data.exercise.blanks[0].blankCount, 2);
    const serialized = JSON.stringify(res.body);
    assert.equal(serialized.includes('solution'), false);
  });

  it('/blanks/check trims, is case-sensitive, and never leaks answers', async () => {
    const missionDoc = makeMissionDoc();
    const { controller } = createHarness({ missionDoc });

    const req = {
      user: { id: 'u1' },
      params: { id: String(missionDoc._id) },
      body: { answers: [['  const  ', 'LET']] },
    };
    const res = makeMockRes();
    await controller.postBlanksCheck(req, res, (e) => { throw e; });

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data.results, [[{ correct: true }, { correct: false }]]);
    assert.equal(res.body.data.allCorrect, false);
    assert.equal(JSON.stringify(res.body).includes('let'), false);
  });

  it('locked, missing, and foreign missions return identical 404 NOT_FOUND', async () => {
    const id = String(new mongoose.Types.ObjectId());
    const missionDoc = makeMissionDoc({ _id: id });

    const missingHarness = createHarness({ missionDoc: null, unlocked: true });
    const lockedHarness = createHarness({ missionDoc, unlocked: false });

    for (const action of ['getPlay', 'getGuideRecap']) {
      const r1 = makeMockRes();
      const r2 = makeMockRes();
      await missingHarness.controller[action]({ user: { id: 'u1' }, params: { id } }, r1, (e) => { throw e; });
      await lockedHarness.controller[action]({ user: { id: 'u1' }, params: { id } }, r2, (e) => { throw e; });
      assert.equal(r1.statusCode, 404);
      assert.deepEqual(r1.body, r2.body);
    }

    const rInvalid = makeMockRes();
    await lockedHarness.controller.getPlay({ user: { id: 'u1' }, params: { id: 'not-an-id' } }, rInvalid, (e) => { throw e; });
    assert.equal(rInvalid.statusCode, 400);
    assert.equal(rInvalid.body.error.code, 'VALIDATION_ERROR');
  });

  it('guide progress is idempotent and validates indices', async () => {
    const missionDoc = makeMissionDoc();
    const { controller, getStoredProgress } = createHarness({ missionDoc });
    const id = String(missionDoc._id);

    const r1 = makeMockRes();
    await controller.postGuide({ user: { id: 'u1' }, params: { id }, body: { cardsViewed: [1, 0], skipped: false } }, r1, (e) => { throw e; });
    assert.equal(r1.statusCode, 200);
    assert.deepEqual(r1.body.data.guideProgress, {
      viewedCards: [0, 1],
      skipped: false,
      completedGuide: false,
    });

    const r2 = makeMockRes();
    await controller.postGuide({ user: { id: 'u1' }, params: { id }, body: { cardsViewed: [0, 1], skipped: false } }, r2, (e) => { throw e; });
    assert.deepEqual(r2.body.data.guideProgress.viewedCards, [0, 1]);

    const r3 = makeMockRes();
    await controller.postGuide({ user: { id: 'u1' }, params: { id }, body: { cardsViewed: [2, 3], skipped: false } }, r3, (e) => { throw e; });
    assert.equal(r3.body.data.guideProgress.completedGuide, true);
    assert.deepEqual(getStoredProgress().guideProgress.viewedCards, [0, 1, 2, 3]);

    const rBad = makeMockRes();
    await controller.postGuide({ user: { id: 'u1' }, params: { id }, body: { cardsViewed: [99] } }, rBad, (e) => { throw e; });
    assert.equal(rBad.statusCode, 400);
  });

  it('recap orders unviewed/skipped first, then weak concept, and works when AI is down', async () => {
    const missionDoc = makeMissionDoc();
    const id = String(missionDoc._id);

    // 1. Unviewed/skipped cards first
    const h1 = createHarness({
      missionDoc,
      initialProgress: { guideProgress: { viewedCards: [0, 2], skipped: true, completedGuide: false } },
    });
    const r1 = makeMockRes();
    await h1.controller.getGuideRecap({ user: { id: 'u1' }, params: { id } }, r1, (e) => { throw e; });
    assert.equal(r1.statusCode, 200);
    assert.equal(r1.body.data.reason, 'skipped_cards');
    assert.deepEqual(r1.body.data.cards.map((c) => c.index), [1, 3]);

    // 2. Weak concept match when all viewed
    const h2 = createHarness({
      missionDoc,
      initialProgress: { guideProgress: { viewedCards: [0, 1, 2, 3], skipped: false, completedGuide: true } },
      aiImpl: {
        async getRecommendations() {
          return { data: { weakTopics: ['loops'] } };
        },
      },
    });
    const r2 = makeMockRes();
    await h2.controller.getGuideRecap({ user: { id: 'u1' }, params: { id } }, r2, (e) => { throw e; });
    assert.equal(r2.body.data.reason, 'weak_concept');
    assert.deepEqual(r2.body.data.cards.map((c) => c.index), [2]);

    // 3. Fallback when AI is down
    const h3 = createHarness({
      missionDoc,
      initialProgress: { guideProgress: { viewedCards: [0, 1, 2, 3], skipped: false, completedGuide: true } },
      aiImpl: {
        async getRecommendations() {
          throw new Error('AI service unreachable');
        },
      },
    });
    const r3 = makeMockRes();
    await h3.controller.getGuideRecap({ user: { id: 'u1' }, params: { id } }, r3, (e) => { throw e; });
    assert.equal(r3.statusCode, 200);
    assert.equal(r3.body.data.reason, 'review');
    assert.equal(r3.body.data.cards.length, 3);
  });

  it('per-user rate limiter blocks requests above maxRequests with 429', () => {
    const limiter = createUserRateLimiter({ windowMs: 60_000, maxRequests: 2 });
    let nextCalls = 0;
    const req = { user: { id: 'rate-user' } };

    limiter(req, makeMockRes(), () => { nextCalls += 1; });
    limiter(req, makeMockRes(), () => { nextCalls += 1; });
    const res3 = makeMockRes();
    limiter(req, res3, () => { nextCalls += 1; });

    assert.equal(nextCalls, 2);
    assert.equal(res3.statusCode, 429);
    assert.equal(res3.body.error.code, 'RATE_LIMITED');
  });
});

describe('Day 23B Battle Session & Lives', () => {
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
      if (key === 'user' || key === 'mission') continue;
      const val = getNested(doc, key);
      if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
        if ('$nin' in cond && cond.$nin.includes(val)) return false;
        if ('$ne' in cond && val === cond.$ne) return false;
        if ('$lt' in cond && !(val < cond.$lt)) return false;
      } else if (val !== cond) {
        return false;
      }
    }
    return true;
  }

  function createBattleHarness({ missionDoc, initialProgress = null, initialUser = null, unlocked = true, attackCooldownMs = 1000 } = {}) {
    let storedProgress = initialProgress ? structuredClone(initialProgress) : null;
    let storedUser = initialUser
      ? structuredClone(initialUser)
      : { _id: 'u1', xp: 0, level: 1, trophies: [], dailyXp: { day: '', xp: 0 } };
    let fakeNow = 10_000;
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
    const service = createQuestFlowService({
      MissionModel,
      UserModel,
      UserProgressModel,
      loadUnlockState: async () => ({ unlockState: { isMissionUnlocked: () => unlocked } }),
      attackCooldownMs,
      nowFn: () => fakeNow,
    });
    const controller = createQuestFlowController(service);
    return {
      controller,
      getStoredProgress: () => storedProgress,
      getStoredUser: () => storedUser,
      advanceTime: (ms) => { fakeNow += ms; },
    };
  }

  it('validateBattleAttackBody rejects bad numbers, out-of-range values, and unknown fields', () => {
    assert.equal(validateBattleAttackBody({ passedCount: 1, total: 3, extra: true }).valid, false);
    assert.equal(validateBattleAttackBody({ passedCount: 1.5, total: 3 }).valid, false);
    assert.equal(validateBattleAttackBody({ passedCount: -1, total: 3 }).valid, false);
    assert.equal(validateBattleAttackBody({ passedCount: 4, total: 3 }).valid, false);
    assert.equal(validateBattleAttackBody({ passedCount: 1, total: 21 }).valid, false);
    assert.equal(validateBattleAttackBody({ passedCount: 3, total: 3 }).valid, true);
  });

  it('battle/start creates and resumes session, and resets lives after defeat while keeping attempts', async () => {
    const missionDoc = makeMissionDoc({ slug: 'code-only-test-mission' });
    const id = String(missionDoc._id);
    const { controller, advanceTime } = createBattleHarness({ missionDoc });

    const r1 = makeMockRes();
    await controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, r1, (e) => { throw e; });
    assert.equal(r1.statusCode, 200);
    assert.deepEqual(r1.body.data, { lives: 3, attempts: 0, status: 'active' });

    // Wrong attack drops 1 life
    const a1 = makeMockRes();
    await controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 1, total: 3 } }, a1, (e) => { throw e; });
    assert.equal(a1.body.data.lives, 2);
    assert.equal(a1.body.data.attempts, 1);

    // Resuming returns existing active session
    const r2 = makeMockRes();
    await controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, r2, (e) => { throw e; });
    assert.deepEqual(r2.body.data, { lives: 2, attempts: 1, status: 'active' });

    // Two more wrong attacks trigger defeat at 0 lives
    advanceTime(1100);
    await controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 0, total: 3 } }, makeMockRes(), (e) => { throw e; });
    advanceTime(1100);
    const a3 = makeMockRes();
    await controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 2, total: 3 } }, a3, (e) => { throw e; });
    assert.deepEqual(a3.body.data, {
      lives: 0,
      attempts: 3,
      status: 'defeated',
      defeated: true,
      recapAvailable: true,
    });

    // Starting after defeat resets lives to 3, preserves attempts
    const r3 = makeMockRes();
    await controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, r3, (e) => { throw e; });
    assert.deepEqual(r3.body.data, { lives: 3, attempts: 3, status: 'active' });
  });

  it('cleared attack sets cleared status and awards Day 25 first-clear reward', async () => {
    const missionDoc = makeMissionDoc();
    const id = String(missionDoc._id);
    const { controller, getStoredProgress } = createBattleHarness({ missionDoc });

    await controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, makeMockRes(), (e) => { throw e; });
    const res = makeMockRes();
    await controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } }, res, (e) => { throw e; });

    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.status, 'cleared');
    assert.equal(res.body.data.lives, 3);
    assert.equal(res.body.data.defeated, false);
    assert.ok(res.body.data.reward);
    assert.equal(res.body.data.reward.xpAwarded, 20);
    assert.equal(res.body.data.reward.stars, 3);
    assert.equal(getStoredProgress().xpAwarded, 20);
    assert.equal(getStoredProgress().status, 'completed');
  });

  it('enforces per-user attack cooldown and rate limit, and returns 404 for locked/missing', async () => {
    const missionDoc = makeMissionDoc();
    const id = String(missionDoc._id);
    const { controller } = createBattleHarness({ missionDoc, attackCooldownMs: 1000 });

    const r1 = makeMockRes();
    await controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } }, r1, (e) => { throw e; });
    assert.equal(r1.statusCode, 200);

    const r2 = makeMockRes();
    await controller.postBattleAttack({ user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } }, r2, (e) => { throw e; });
    assert.equal(r2.statusCode, 429);
    assert.equal(r2.body.error.code, 'ATTACK_COOLDOWN');

    const missing = createBattleHarness({ missionDoc: null });
    const locked = createBattleHarness({ missionDoc, unlocked: false });
    const mRes = makeMockRes();
    const lRes = makeMockRes();
    await missing.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, mRes, (e) => { throw e; });
    await locked.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, lRes, (e) => { throw e; });
    assert.equal(mRes.statusCode, 404);
    assert.deepEqual(mRes.body, lRes.body);
  });

  it('attack after defeated or cleared changes nothing and returns alreadyFinal: true', async () => {
    const missionDoc = makeMissionDoc({ slug: 'code-only-test-mission' });
    const id = String(missionDoc._id);

    // 1. Attack after defeated
    const defeatedHarness = createBattleHarness({
      missionDoc,
      initialProgress: {
        battleSession: { lives: 0, attempts: 3, status: 'defeated', startedAt: new Date('2026-01-01T00:00:00Z') },
      },
    });
    const dRes = makeMockRes();
    await defeatedHarness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 3, total: 3 } },
      dRes,
      (e) => { throw e; }
    );
    assert.equal(dRes.statusCode, 200);
    assert.deepEqual(dRes.body.data, {
      lives: 0,
      attempts: 3,
      status: 'defeated',
      defeated: true,
      recapAvailable: true,
      alreadyFinal: true,
    });
    assert.deepEqual(defeatedHarness.getStoredProgress().battleSession, {
      lives: 0,
      attempts: 3,
      status: 'defeated',
      startedAt: new Date('2026-01-01T00:00:00Z'),
    });

    // battle/start after defeated still resets lives to 3
    const startAfterDefeat = makeMockRes();
    await defeatedHarness.controller.postBattleStart(
      { user: { id: 'u1' }, params: { id } },
      startAfterDefeat,
      (e) => { throw e; }
    );
    assert.deepEqual(startAfterDefeat.body.data, { lives: 3, attempts: 3, status: 'active' });

    // 2. Attack after cleared
    const clearedHarness = createBattleHarness({
      missionDoc,
      initialProgress: {
        battleSession: { lives: 2, attempts: 2, status: 'cleared', startedAt: new Date('2026-01-01T00:00:00Z') },
      },
    });
    const cRes = makeMockRes();
    await clearedHarness.controller.postBattleAttack(
      { user: { id: 'u1' }, params: { id }, body: { passedCount: 0, total: 3 } },
      cRes,
      (e) => { throw e; }
    );
    assert.equal(cRes.statusCode, 200);
    assert.deepEqual(cRes.body.data, {
      lives: 2,
      attempts: 2,
      status: 'cleared',
      defeated: false,
      recapAvailable: false,
      alreadyFinal: true,
    });
    assert.deepEqual(clearedHarness.getStoredProgress().battleSession, {
      lives: 2,
      attempts: 2,
      status: 'cleared',
      startedAt: new Date('2026-01-01T00:00:00Z'),
    });
  });
});
