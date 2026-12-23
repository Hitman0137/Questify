import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import { createQuestFlowService } from '../services/questFlowService.js';
import { createQuestFlowController } from '../controllers/questFlowController.js';
import { validateBattleMcAnswerBody } from '../utils/questFlowValidation.js';
import { getWorldConfig } from '../utils/worldConfig.js';
import { WORLD2_QUEST_QUESTIONS } from '../data/world2QuestQuestions.js';
import { WORLD3_QUEST_QUESTIONS } from '../data/world3QuestQuestions.js';
import { WORLD4_QUEST_QUESTIONS } from '../data/world4QuestQuestions.js';
import { WORLD5_QUEST_QUESTIONS } from '../data/world5QuestQuestions.js';
import { WORLD2_BOSS_PHASES } from '../data/world2BossQuestions.js';
import { WORLD3_BOSS_PHASES } from '../data/world3BossQuestions.js';
import { WORLD4_BOSS_PHASES } from '../data/world4BossQuestions.js';
import { WORLD5_BOSS_PHASES } from '../data/world5BossQuestions.js';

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

function createHarness({ missionDoc, worldDoc = null, unlocked = true, attackCooldownMs = 0 } = {}) {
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

  const WorldModel = {
    findById() {
      return {
        select() {
          return {
            async lean() {
              return worldDoc ? structuredClone(worldDoc) : null;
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

  const service = createQuestFlowService({
    MissionModel,
    UserModel,
    UserProgressModel,
    WorldModel,
    loadUnlockState: async () => ({ unlockState: { isMissionUnlocked: () => unlocked } }),
    aiBridgeService: {
      async getBossMixWeights() {
        return { weights: {}, source: 'fallback' };
      },
    },
    attackCooldownMs,
    nowFn: () => fakeNow,
  });

  return {
    controller: createQuestFlowController(service),
    getStoredUser: () => storedUser,
  };
}

describe('Day 27A Worlds 2-5 MC Quests, MC Bosses & World Config', () => {
  it('validates MC battle answer body', () => {
    assert.equal(validateBattleMcAnswerBody({ choice: 0 }).valid, true);
    assert.equal(validateBattleMcAnswerBody({ choice: 4 }).valid, false);
    assert.equal(validateBattleMcAnswerBody({ choice: 1, extra: true }).valid, false);
  });

  it('all Worlds 2-5 question sets have >= 5 quest questions and 3 phases x >= 3 boss questions', () => {
    for (const group of [WORLD2_QUEST_QUESTIONS, WORLD3_QUEST_QUESTIONS, WORLD4_QUEST_QUESTIONS, WORLD5_QUEST_QUESTIONS]) {
      for (const [slug, questions] of Object.entries(group)) {
        assert.ok(questions.length >= 5, `${slug} must have >= 5 questions`);
      }
    }
    for (const phases of [WORLD2_BOSS_PHASES, WORLD3_BOSS_PHASES, WORLD4_BOSS_PHASES, WORLD5_BOSS_PHASES]) {
      assert.equal(phases.length, 3);
      const concepts = new Set(phases.map((p) => p.concept));
      assert.equal(concepts.size, 3);
      for (const p of phases) {
        assert.ok(p.questions.length >= 3);
      }
    }
  });

  it('plays MC quest flow across Worlds 2-5, exposes worldConfig, awards one reward, and leaks no answers', async () => {
    const samples = [
      { worldSlug: 'world-2-functions-data', slug: 'functions', questions: WORLD2_QUEST_QUESTIONS.functions, expectedWorld: 2 },
      { worldSlug: 'world-3-modern-js', slug: 'closures', questions: WORLD3_QUEST_QUESTIONS.closures, expectedWorld: 3 },
      { worldSlug: 'world-4-async-js', slug: 'promises', questions: WORLD4_QUEST_QUESTIONS.promises, expectedWorld: 4 },
      { worldSlug: 'world-5-browser-js', slug: 'dom', questions: WORLD5_QUEST_QUESTIONS.dom, expectedWorld: 5 },
    ];

    for (const sample of samples) {
      const id = String(new mongoose.Types.ObjectId());
      const missionDoc = {
        _id: id,
        title: sample.slug,
        slug: sample.slug,
        description: 'MC quest',
        order: 10,
        world: new mongoose.Types.ObjectId(),
        isBoss: false,
        isPublished: true,
        difficulty: 'medium',
        lessonSections: [{ heading: 'Intro', body: 'Body' }],
        exercise: { prompt: 'MC', starterCode: '', hint: 'Hint', tests: [] },
      };
      const worldDoc = { _id: missionDoc.world, slug: sample.worldSlug, order: sample.expectedWorld };
      const harness = createHarness({ missionDoc, worldDoc });

      const playRes = makeMockRes();
      await harness.controller.getPlay({ user: { id: 'u1' }, params: { id } }, playRes, (e) => { throw e; });
      assert.equal(playRes.statusCode, 200);
      assert.equal(playRes.body.data.battleMode, 'mc');
      assert.equal(playRes.body.data.worldConfig.worldNumber, sample.expectedWorld);
      assert.deepEqual(playRes.body.data.worldConfig, getWorldConfig(sample.worldSlug));

      const startRes = makeMockRes();
      await harness.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, startRes, (e) => { throw e; });
      assert.equal(startRes.body.data.mode, 'mc');
      assert.equal(JSON.stringify(startRes.body).includes('correctIndex'), false);

      // One wrong answer costs 1 life
      const firstQ = sample.questions.find((q) => q.id === startRes.body.data.question.id);
      const wrongBody = firstQ.type === 'code'
        ? { passedCount: 0, total: firstQ.tests.length }
        : { choice: (firstQ.correctIndex + 1) % 4 };
      const wrongRes = makeMockRes();
      await harness.controller.postBattleAnswer(
        { user: { id: 'u1' }, params: { id }, body: wrongBody },
        wrongRes,
        (e) => { throw e; }
      );
      assert.equal(wrongRes.body.data.correct, false);
      assert.equal(wrongRes.body.data.lives, 2);
      assert.equal(wrongRes.body.data.reward, undefined);

      // Answer all shuffled questions correctly (refills lives to 3 on each next question)
      let currentQ = wrongRes.body.data.question;
      let lastRes;
      for (let step = 0; step < sample.questions.length; step++) {
        const fullQ = sample.questions.find((q) => q.id === currentQ.id);
        const answerBody = fullQ.type === 'code'
          ? { passedCount: fullQ.tests.length, total: fullQ.tests.length }
          : { choice: fullQ.correctIndex };
        lastRes = makeMockRes();
        await harness.controller.postBattleAnswer(
          { user: { id: 'u1' }, params: { id }, body: answerBody },
          lastRes,
          (e) => { throw e; }
        );
        assert.equal(JSON.stringify(lastRes.body).includes('correctIndex'), false);
        currentQ = lastRes.body.data.question;
      }
      assert.equal(lastRes.body.data.status, 'cleared');
      assert.ok(lastRes.body.data.reward);
      assert.ok(lastRes.body.data.reward.xpAwarded > 0);
      assert.equal(harness.getStoredUser().xp, lastRes.body.data.reward.xpAwarded);

      // Subsequent answer after clear gives no second reward
      const extraRes = makeMockRes();
      await harness.controller.postBattleAnswer(
        { user: { id: 'u1' }, params: { id }, body: { choice: 0 } },
        extraRes,
        (e) => { throw e; }
      );
      assert.equal(extraRes.body.data.alreadyFinal, true);
      assert.equal(extraRes.body.data.reward, undefined);
    }
  });

  it('defeat on 3 wrong MC answers sets defeated with recap and 0 XP', async () => {
    const id = String(new mongoose.Types.ObjectId());
    const missionDoc = {
      _id: id,
      title: 'Functions',
      slug: 'functions',
      order: 8,
      world: new mongoose.Types.ObjectId(),
      isBoss: false,
      isPublished: true,
      difficulty: 'easy',
      lessonSections: [],
      exercise: { prompt: '', starterCode: '', hint: '', tests: [] },
    };
    const harness = createHarness({ missionDoc });
    const startRes = makeMockRes();
    await harness.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, startRes, (e) => { throw e; });

    const firstQ = WORLD2_QUEST_QUESTIONS.functions.find((q) => q.id === startRes.body.data.question.id);
    const wrongBody = firstQ.type === 'code'
      ? { passedCount: 0, total: firstQ.tests.length }
      : { choice: (firstQ.correctIndex + 1) % 4 };
    for (let i = 1; i <= 3; i++) {
      const r = makeMockRes();
      await harness.controller.postBattleAnswer(
        { user: { id: 'u1' }, params: { id }, body: wrongBody },
        r,
        (e) => { throw e; }
      );
      assert.equal(r.body.data.lives, 3 - i);
      if (i === 3) {
        assert.equal(r.body.data.status, 'defeated');
        assert.equal(r.body.data.defeated, true);
        assert.equal(r.body.data.recapAvailable, true);
      }
    }
    assert.equal(harness.getStoredUser().xp, 0);
  });

  it('plays Worlds 2-5 MC boss across 3 phases and awards boss reward once', async () => {
    const id = String(new mongoose.Types.ObjectId());
    const missionDoc = {
      _id: id,
      title: 'Functions Boss Battle',
      slug: 'functions-data-boss',
      order: 14,
      world: new mongoose.Types.ObjectId(),
      isBoss: true,
      isPublished: true,
      difficulty: 'hard',
      lessonSections: [],
      exercise: { prompt: 'Boss', starterCode: '', hint: '', tests: [] },
    };
    const harness = createHarness({ missionDoc });

    const startRes = makeMockRes();
    await harness.controller.postBossStart({ user: { id: 'u1' }, params: { id } }, startRes, (e) => { throw e; });
    assert.equal(startRes.body.data.mode, 'mc');
    assert.equal(startRes.body.data.phase, 1);

    for (let p = 0; p < 3; p++) {
      const q = WORLD2_BOSS_PHASES[p].questions[0];
      const res = makeMockRes();
      await harness.controller.postBossAnswer(
        { user: { id: 'u1' }, params: { id }, body: { phase: p + 1, choice: q.correctIndex } },
        res,
        (e) => { throw e; }
      );
      assert.equal(res.statusCode, 200);
      assert.equal(JSON.stringify(res.body).includes('correctIndex'), false);
      if (p < 2) {
        assert.equal(res.body.data.phase, p + 2);
      } else {
        assert.equal(res.body.data.status, 'cleared');
        assert.equal(res.body.data.bossHp, 0);
        assert.ok(res.body.data.reward);
      }
    }
  });

  it('returns identical 404 for locked and missing MC missions and leaves World 1 unchanged', async () => {
    const id = String(new mongoose.Types.ObjectId());
    const mcMission = {
      _id: id,
      title: 'DOM',
      slug: 'dom',
      order: 28,
      world: new mongoose.Types.ObjectId(),
      isBoss: false,
      isPublished: true,
      lessonSections: [],
      exercise: { prompt: '', starterCode: '', hint: '', tests: [] },
    };
    const missing = createHarness({ missionDoc: null, unlocked: true });
    const locked = createHarness({ missionDoc: mcMission, unlocked: false });

    const r1 = makeMockRes();
    const r2 = makeMockRes();
    await missing.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, r1, (e) => { throw e; });
    await locked.controller.postBattleStart({ user: { id: 'u1' }, params: { id } }, r2, (e) => { throw e; });
    assert.equal(r1.statusCode, 404);
    assert.deepEqual(r1.body, r2.body);

    // World 1 quests now use unified quiz mode (choice + blanks + code)
    const w1Id = String(new mongoose.Types.ObjectId());
    const w1Mission = {
      _id: w1Id,
      title: 'Variables & Data Types',
      slug: 'variables-data-types',
      order: 1,
      world: new mongoose.Types.ObjectId(),
      isBoss: false,
      isPublished: true,
      lessonSections: [],
      exercise: { prompt: 'Code', starterCode: '', hint: '', tests: [{ type: 'variable', name: 'a', expected: 1 }] },
    };
    const w1Harness = createHarness({ missionDoc: w1Mission, worldDoc: { slug: 'world-1-foundations', order: 1 } });
    const w1Play = makeMockRes();
    await w1Harness.controller.getPlay({ user: { id: 'u1' }, params: { id: w1Id } }, w1Play, (e) => { throw e; });
    assert.equal(w1Play.body.data.battleMode, 'mc');
    assert.equal(w1Play.body.data.questionCount, 4);
    assert.equal(w1Play.body.data.worldConfig.worldNumber, 1);
  });
});
