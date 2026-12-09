import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { validateQuizzes } from '../scripts/seedQuizzes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUIZZES_PATH = path.resolve(__dirname, '../data/quizzes.json');
const CURRICULUM_PATH = path.resolve(__dirname, '../data/curriculum.json');

const [quizzesRaw, curriculumRaw] = await Promise.all([
  fs.readFile(QUIZZES_PATH, 'utf8'),
  fs.readFile(CURRICULUM_PATH, 'utf8'),
]);

const quizzes = JSON.parse(quizzesRaw);
const curriculum = JSON.parse(curriculumRaw);

function extractJsFence(prompt) {
  const match = prompt.match(/```js\s*\n([\s\S]*?)```/);
  return match ? match[1] : null;
}

function runSnippetInVm(code) {
  const logs = [];
  const sandbox = {
    console: {
      log: (...args) => {
        logs.push(args.map((arg) => String(arg)).join(' '));
      },
    },
  };
  const context = vm.createContext(sandbox);
  vm.runInContext(code, context, { timeout: 1000 });
  return logs.join('\n');
}

test('quizzes.json passes structural and content validation', () => {
  const errors = validateQuizzes(quizzes, curriculum);
  assert.deepEqual(errors, []);
});

test('every topicTag of each World 1 quest is tested at least once', () => {
  const w1Quests = curriculum.missions.filter(
    (m) => m.world === 'world-1-foundations' && !m.isBoss
  );

  for (const mission of w1Quests) {
    const questions = quizzes[mission.slug] || [];
    const testedTags = new Set(questions.map((q) => q.topicTag));
    for (const tag of mission.topicTags || []) {
      assert.ok(
        testedTags.has(tag),
        `Mission "${mission.slug}" is missing a question for topicTag "${tag}"`
      );
    }
  }
});

test('foundations-boss mixes questions from all 6 World 1 quests', () => {
  const w1Quests = curriculum.missions.filter(
    (m) => m.world === 'world-1-foundations' && !m.isBoss
  );
  const bossQuestions = quizzes['foundations-boss'] || [];
  const bossTags = new Set(bossQuestions.map((q) => q.topicTag));

  for (const quest of w1Quests) {
    const hasMatch = (quest.topicTags || []).some((tag) => bossTags.has(tag));
    assert.ok(
      hasMatch,
      `foundations-boss should include at least one question from "${quest.slug}"`
    );
  }
});

test('every question has valid difficulty, valid mission topicTag, and expected difficulty counts', () => {
  const validDifficulties = new Set(['easy', 'medium', 'hard']);
  const missionBySlug = new Map(curriculum.missions.map((m) => [m.slug, m]));

  for (const [slug, questions] of Object.entries(quizzes)) {
    const mission = missionBySlug.get(slug);
    assert.ok(mission, `Missing curriculum mission for ${slug}`);
    const allowedTags = new Set((mission.topicTags || []).map((t) => t.toLowerCase()));
    const counts = { easy: 0, medium: 0, hard: 0 };

    for (const q of questions) {
      assert.ok(
        validDifficulties.has(q.difficulty),
        `${slug}/${q.key}: invalid difficulty "${q.difficulty}"`
      );
      assert.ok(
        allowedTags.has(String(q.topicTag || '').toLowerCase()),
        `${slug}/${q.key}: topicTag "${q.topicTag}" not in ${slug} topicTags`
      );
      counts[q.difficulty] += 1;
    }

    if (mission.isBoss) {
      assert.deepEqual(counts, { easy: 3, medium: 4, hard: 3 }, `${slug} difficulty counts`);
    } else {
      assert.deepEqual(counts, { easy: 2, medium: 2, hard: 1 }, `${slug} difficulty counts`);
    }
  }
});

test('predict-output questions match actual VM console.log output', () => {
  let predictCount = 0;

  for (const [slug, questions] of Object.entries(quizzes)) {
    for (const q of questions) {
      if (q.kind !== 'predict-output') continue;
      predictCount += 1;
      const code = extractJsFence(q.prompt);
      assert.ok(code, `${slug}/${q.key}: missing fenced js block`);

      const actualOutput = runSnippetInVm(code);
      const expectedOption = q.options[q.correctIndex];
      assert.equal(
        actualOutput,
        expectedOption,
        `${slug}/${q.key}: VM output "${actualOutput}" != correct option "${expectedOption}"`
      );
    }
  }

  assert.ok(predictCount > 0, 'Expected at least one predict-output question');
});
