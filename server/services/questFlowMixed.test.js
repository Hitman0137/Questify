import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { createQuestFlowService } from './questFlowService.js';
import { WORLD1_QUEST_QUESTIONS } from '../data/world1QuestQuestions.js';
import { WORLD2_QUEST_QUESTIONS } from '../data/world2QuestQuestions.js';
import { WORLD3_QUEST_QUESTIONS } from '../data/world3QuestQuestions.js';
import { WORLD4_QUEST_QUESTIONS } from '../data/world4QuestQuestions.js';
import { WORLD5_QUEST_QUESTIONS } from '../data/world5QuestQuestions.js';
import { evaluateTestResults } from '../../client/src/game/sandbox/sandboxUtils.js';

function createQueryChain(value) {
  return {
    select() {
      return this;
    },
    lean() {
      return Promise.resolve(value);
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function makeQuestFlowHarness({ missionOverrides = {}, rngValues = null } = {}) {
  const missionId = new mongoose.Types.ObjectId();
  const userId = new mongoose.Types.ObjectId();
  const worldId = new mongoose.Types.ObjectId();
  let progressDoc = null;

  const mission = {
    _id: missionId,
    title: 'Functions',
    slug: 'functions',
    order: 1,
    world: worldId,
    isBoss: false,
    isPublished: true,
    difficulty: 'easy',
    lessonSections: [],
    exercise: { prompt: '', starterCode: '', hint: '', blanks: [], tests: [] },
    ...missionOverrides,
  };

  const MissionModel = {
    findOne() {
      return createQueryChain(mission);
    },
  };

  const WorldModel = {
    findById() {
      return createQueryChain({ _id: worldId, slug: 'world-2', name: 'World 2', order: 2 });
    },
  };

  const UserModel = {
    findById() {
      return createQueryChain({ _id: userId, xp: 0, level: 1, trophies: [], dailyXp: { day: '', xp: 0 } });
    },
    async findOneAndUpdate() {
      return { _id: userId, xp: 20, level: 1, trophies: [] };
    },
  };

  const UserProgressModel = {
    findOne() {
      return createQueryChain(progressDoc);
    },
    async countDocuments() {
      return 1;
    },
    async findOneAndUpdate(filter, update) {
      if (filter?.['battleSession.status'] === 'active' && progressDoc?.battleSession?.status !== 'active') {
        return null;
      }
      if (!progressDoc) {
        progressDoc = {
          user: userId,
          mission: missionId,
          status: 'in_progress',
          battleSession: {},
        };
      }
      if (update?.$set) {
        for (const [k, v] of Object.entries(update.$set)) {
          if (k === 'battleSession') {
            progressDoc.battleSession = { ...v };
          } else if (k.startsWith('battleSession.')) {
            const sub = k.slice('battleSession.'.length);
            progressDoc.battleSession[sub] = v;
          } else {
            progressDoc[k] = v;
          }
        }
      }
      return progressDoc;
    },
  };

  let rngIdx = 0;
  const rngFn = rngValues
    ? () => {
        const val = rngValues[rngIdx % rngValues.length];
        rngIdx += 1;
        return val;
      }
    : () => 0.42;

  const service = createQuestFlowService({
    MissionModel,
    UserModel,
    UserProgressModel,
    WorldModel,
    loadUnlockState: async () => ({
      unlockState: { isMissionUnlocked: () => true },
    }),
    aiBridgeService: {
      getBossMixWeights: async () => ({ weights: {} }),
    },
    attackCooldownMs: 0,
    rngFn,
  });

  return {
    service,
    userId: String(userId),
    missionId: String(missionId),
    getProgress: () => progressDoc,
  };
}

describe('questFlowService: shuffle, 3 lives per question, and mixed code questions', () => {
  it('persists shuffled mcOrder across reload and reshuffles after defeat', async () => {
    const h = makeQuestFlowHarness({ rngValues: [0.1, 0.8, 0.3, 0.6, 0.2, 0.9] });

    const s1 = await h.service.startBattleSession({ userId: h.userId, missionId: h.missionId });
    assert.equal(s1.data.totalQuestions, 7);
    assert.equal(s1.data.question.correctIndex, undefined);
    const firstOrder = [...h.getProgress().battleSession.mcOrder];
    assert.equal(firstOrder.length, 7);

    // Reload keeps identical order and question
    const sReload = await h.service.startBattleSession({ userId: h.userId, missionId: h.missionId });
    assert.deepEqual(h.getProgress().battleSession.mcOrder, firstOrder);
    assert.equal(sReload.data.question.id, s1.data.question.id);

    // Lose 3 lives on first question -> defeated
    for (let i = 0; i < 3; i++) {
      const q = WORLD2_QUEST_QUESTIONS.functions.find((item) => item.id === s1.data.question.id);
      const res = await h.service.submitBattleMcAnswer({
        userId: h.userId,
        missionId: h.missionId,
        ...(q.type === 'code'
          ? { passedCount: 0, total: q.tests.length }
          : { choice: (q.correctIndex + 1) % 4 }),
      });
      if (i < 2) {
        assert.equal(res.data.status, 'active');
        assert.equal(res.data.lives, 2 - i);
      } else {
        assert.equal(res.data.status, 'defeated');
        assert.equal(res.data.lives, 0);
      }
    }

    // Try again reshuffles
    const sRetry = await h.service.startBattleSession({ userId: h.userId, missionId: h.missionId });
    assert.equal(sRetry.data.lives, 3);
    assert.equal(sRetry.data.currentIndex, 0);
    assert.equal(sRetry.data.status, 'active');
    assert.equal(h.getProgress().battleSession.mcOrder.length, 7);
  });

  it('refills lives to 3 when advancing to next question after wrong attempts', async () => {
    const h = makeQuestFlowHarness();
    const start = await h.service.startBattleSession({ userId: h.userId, missionId: h.missionId });
    const q1 = WORLD2_QUEST_QUESTIONS.functions.find((item) => item.id === start.data.question.id);

    // Two wrong answers -> 1 life remaining
    for (let i = 0; i < 2; i++) {
      const wrong = await h.service.submitBattleMcAnswer({
        userId: h.userId,
        missionId: h.missionId,
        ...(q1.type === 'code'
          ? { passedCount: 0, total: q1.tests.length }
          : { choice: (q1.correctIndex + 1) % 4 }),
      });
      assert.equal(wrong.data.lives, 2 - i);
      assert.equal(wrong.data.status, 'active');
    }

    // Correct answer -> next question starts with 3 lives
    const correct = await h.service.submitBattleMcAnswer({
      userId: h.userId,
      missionId: h.missionId,
      ...(q1.type === 'code'
        ? { passedCount: q1.tests.length, total: q1.tests.length }
        : { choice: q1.correctIndex }),
    });
    assert.equal(correct.data.correct, true);
    assert.equal(correct.data.currentIndex, 1);
    assert.equal(correct.data.lives, 3);
  });

  it('refills lives to 3 when advancing boss phases', async () => {
    const h = makeQuestFlowHarness({
      missionOverrides: {
        slug: 'functions-data-boss',
        isBoss: true,
      },
    });
    const start = await h.service.startBossSession({ userId: h.userId, missionId: h.missionId });
    const q1 = h.getProgress().battleSession.phaseQuestions[0];

    const wrong = await h.service.submitBossAnswer({
      userId: h.userId,
      missionId: h.missionId,
      body: { phase: 1, choice: (q1.correctIndex + 1) % 4 },
    });
    assert.equal(wrong.data.lives, 2);

    const right = await h.service.submitBossAnswer({
      userId: h.userId,
      missionId: h.missionId,
      body: { phase: 1, choice: q1.correctIndex },
    });
    assert.equal(right.data.correct, true);
    assert.equal(right.data.phase, 2);
    assert.equal(right.data.lives, 3);
  });

  it('every World 2 quest has 2 valid code questions whose solutions pass their own tests', () => {
    const solutions = {
      'w2-fn-code-1': 'function double(n) { return n * 2; }',
      'w2-fn-code-2': "function greet(name = 'Hero') { return 'Hello, ' + name; }",
      'w2-sc-code-1': 'function outerAdd(a, b) { function inner(x) { return x + b; } return inner(a); }',
      'w2-sc-code-2': 'function safeBonus(flag) { let total = 10; if (flag) { let bonus = 5; total += bonus; } return total; }',
      'w2-arr-code-1': 'function lastItem(arr) { return arr[arr.length - 1]; }',
      'w2-arr-code-2': 'function firstTwo(arr) { return arr.slice(0, 2); }',
      'w2-am-code-1': 'function getEvens(nums) { return nums.filter((n) => n % 2 === 0); }',
      'w2-am-code-2': 'function sumAll(nums) { return nums.reduce((acc, n) => acc + n, 0); }',
      'w2-obj-code-1': 'function getHp(hero) { return hero?.hp ?? 0; }',
      'w2-obj-code-2': 'function countKeys(obj) { return Object.keys(obj).length; }',
      'w2-ds-code-1': 'function mergeStats(base, extra) { return { ...base, ...extra }; }',
      'w2-ds-code-2': 'function sumRest(first, ...rest) { return rest.reduce((a, b) => a + b, 0); }',
    };

    const slugs = Object.keys(WORLD2_QUEST_QUESTIONS);
    assert.equal(slugs.length, 6);

    let totalCodeQuestions = 0;
    for (const slug of slugs) {
      const codeQs = WORLD2_QUEST_QUESTIONS[slug].filter((q) => q.type === 'code');
      assert.equal(codeQs.length, 2, `Expected 2 code questions in ${slug}`);
      for (const q of codeQs) {
        totalCodeQuestions += 1;
        const src = solutions[q.id];
        assert.ok(src, `Missing reference solution for ${q.id}`);
        const fn = new Function(`${src}; return (${q.tests[0].fn});`)();
        const results = evaluateTestResults(q.tests, {
          getVar: () => undefined,
          callFn: (name, args) => fn(...args),
          outputLines: [],
        });
        assert.equal(results.every((r) => r.pass), true, `Tests failed for ${q.id}`);
      }
    }
    assert.equal(totalCodeQuestions, 12);
  });

  it('every World 1 quest has 3 valid choice questions and 1 code question via questFlowService', async () => {
    const w1Slugs = Object.keys(WORLD1_QUEST_QUESTIONS);
    assert.equal(w1Slugs.length, 6);
    for (const slug of w1Slugs) {
      const choices = WORLD1_QUEST_QUESTIONS[slug];
      assert.equal(choices.length, 3);
      for (const q of choices) {
        assert.equal(q.choices.length, 4);
        assert.ok(Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3);
      }
      const h = makeQuestFlowHarness({
        missionOverrides: {
          slug,
          exercise: {
            prompt: `Solve ${slug}`,
            starterCode: '',
            hint: '',
            blanks: [],
            tests: [{ type: 'output', expected: ['ok'] }],
          },
        },
      });
      const play = await h.service.getPlayMission({ userId: h.userId, missionId: h.missionId });
      assert.equal(play.data.battleMode, 'mc');
      assert.equal(play.data.questionCount, 4);
    }
  });

  it('World 1 quest with blanks + choice + code plays directly as one shuffled quiz without Guide/Blanks steps', async () => {
    const h = makeQuestFlowHarness({
      missionOverrides: {
        slug: 'variables-data-types',
        exercise: {
          prompt: 'Declare const x = 5;',
          starterCode: 'const x = 0;',
          hint: '',
          blanks: [
            {
              prompt: 'Complete variable declaration',
              codeTemplate: '___ hero = "Bit";',
              answers: [['const']],
            },
          ],
          tests: [{ type: 'variable', name: 'x', expected: 5 }],
        },
      },
    });

    const start = await h.service.startBattleSession({ userId: h.userId, missionId: h.missionId });
    assert.equal(start.data.status, 'active');
    assert.equal(start.data.totalQuestions, 5);
    assert.equal(start.data.lives, 3);

    const bank = [
      ...WORLD1_QUEST_QUESTIONS['variables-data-types'],
      { id: 'variables-data-types-blank-1', type: 'blanks', answers: [['const']] },
      { id: 'variables-data-types-code-1', type: 'code', tests: [{ type: 'variable', name: 'x', expected: 5 }] },
    ];

    let current = start.data.question;
    let stepRes = null;
    for (let i = 0; i < 5; i++) {
      const full = bank.find((q) => q.id === current.id);
      assert.ok(full, `Question ${current.id} missing from bank`);
      if (full.type === 'blanks') {
        assert.equal(current.blankCount, 1);
        assert.equal(current.answers, undefined);
        stepRes = await h.service.submitBattleMcAnswer({
          userId: h.userId,
          missionId: h.missionId,
          answers: ['const'],
        });
      } else if (full.type === 'code') {
        stepRes = await h.service.submitBattleMcAnswer({
          userId: h.userId,
          missionId: h.missionId,
          passedCount: 1,
          total: 1,
        });
      } else {
        assert.equal(current.correctIndex, undefined);
        stepRes = await h.service.submitBattleMcAnswer({
          userId: h.userId,
          missionId: h.missionId,
          choice: full.correctIndex,
        });
      }
      current = stepRes.data.question;
    }

    assert.equal(stepRes.data.status, 'cleared');
    assert.equal(stepRes.data.question, null);
  });

  it('every World 3, 4, and 5 quest has 5 choice + 2 code questions whose solutions pass their own tests', () => {
    const solutions = {
      'w3-arr-code-1': 'const triple = (n) => n * 3;',
      'w3-arr-code-2': 'function uniqueCount(arr) { return new Set(arr).size; }',
      'w3-cl-code-1': 'function applyAdder(x, y) { const add = (n) => x + n; return add(y); }',
      'w3-cl-code-2': 'function runCounter(steps) { let count = 0; function inc() { count += 1; } for (let i = 0; i < steps; i++) inc(); return count; }',
      'w3-th-code-1': 'function readName(obj) { function getName() { return this.name; } return getName.call(obj); }',
      'w3-th-code-2': 'function boundAdd(obj, bonus) { function add(b) { return this.base + b; } return add.bind(obj)(bonus); }',
      'w3-cp-code-1': 'function createHeroHp(hp) { class Hero { constructor(hp) { this.hp = hp; } } return new Hero(hp).hp; }',
      'w3-cp-code-2': 'function getWarriorRole() { class Unit {} class Warrior extends Unit { role() { return "warrior"; } } return new Warrior().role(); }',
      'w3-mod-code-1': 'function clamp(val, min, max) { return Math.min(max, Math.max(min, val)); }',
      'w3-mod-code-2': 'function buildModuleBox(name, version) { return { name, version }; }',
      'w3-err-code-1': 'function safeJsonParse(str) { try { return JSON.parse(str); } catch { return null; } }',
      'w3-err-code-2': 'function requirePositive(n) { try { if (n <= 0) throw new Error("bad"); return n; } catch (e) { return e.message; } }',
      'w4-cb-code-1': 'function runWithDouble(n) { function apply(val, cb) { return cb(val); } return apply(n, (x) => x * 2); }',
      'w4-cb-code-2': 'function handleNodeCallback(err, data) { return err ? "error" : data; }',
      'w4-pr-code-1': 'function isSettled(state) { return state === "fulfilled" || state === "rejected"; }',
      'w4-pr-code-2': 'function allSettledCounts(results) { return results.reduce((acc, r) => { if (r.status === "fulfilled") acc.ok += 1; else acc.fail += 1; return acc; }, { ok: 0, fail: 0 }); }',
      'w4-aa-code-1': 'function isPromiseLike(val) { return val !== null && typeof val === "object" && typeof val.then === "function"; }',
      'w4-aa-code-2': 'function withFallback(fnResult, fallback) { return fnResult ?? fallback; }',
      'w4-fe-code-1': 'function isOkStatus(status) { return status >= 200 && status <= 299; }',
      'w4-fe-code-2': 'function buildPostOptions(data) { return { method: "POST", body: JSON.stringify(data) }; }',
      'w4-el-code-1': 'function orderQueues(syncItems, microItems, taskItems) { return [...syncItems, ...microItems, ...taskItems]; }',
      'w4-el-code-2': 'function popStack(stack) { return stack.length ? stack[stack.length - 1] : null; }',
      'w5-dom-code-1': 'function toggleClass(classes, cls) { return classes.includes(cls) ? classes.filter((c) => c !== cls) : [...classes, cls]; }',
      'w5-dom-code-2': 'function sanitizeText(text) { return text == null ? "" : String(text).trim(); }',
      'w5-ev-code-1': 'function isSubmitKey(event) { return event?.key === "Enter"; }',
      'w5-ev-code-2': 'function isSelfTarget(event) { return event.target === event.currentTarget; }',
      'w5-fm-code-1': 'function isNonEmpty(value) { return typeof value === "string" && value.trim().length > 0; }',
      'w5-fm-code-2': 'function normalizeEmail(email) { return email.trim().toLowerCase(); }',
      'w5-ws-code-1': 'function serializeState(obj) { return JSON.stringify(obj); }',
      'w5-ws-code-2': 'function parseStored(raw, fallback) { if (raw == null) return fallback; try { return JSON.parse(raw); } catch { return fallback; } }',
    };

    const banks = [WORLD3_QUEST_QUESTIONS, WORLD4_QUEST_QUESTIONS, WORLD5_QUEST_QUESTIONS];
    let verified = 0;
    for (const bank of banks) {
      for (const list of Object.values(bank)) {
        const mcQs = list.filter((q) => q.type !== 'code');
        const codeQs = list.filter((q) => q.type === 'code');
        assert.equal(mcQs.length, 5);
        assert.equal(codeQs.length, 2);
        for (const q of codeQs) {
          verified += 1;
          const src = solutions[q.id];
          assert.ok(src, `Missing solution for ${q.id}`);
          const fn = new Function(`${src}; return (${q.tests[0].fn});`)();
          const results = evaluateTestResults(q.tests, {
            getVar: () => undefined,
            callFn: (name, args) => fn(...args),
            outputLines: [],
          });
          assert.equal(results.every((r) => r.pass), true, `Tests failed for ${q.id}`);
        }
      }
    }
    assert.equal(verified, 30);
  });
});
