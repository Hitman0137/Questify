/**
 * Seed World 1 quiz questions into MongoDB.
 * Idempotent upsert by { mission, key }, no deletes, prints only counts.
 * Usage: node scripts/seedQuizzes.js [--dry-run]
 */
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { sanitizeDbError } from '../config/db.js';
import Mission from '../models/Mission.js';
import Question from '../models/Question.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const QUIZZES_PATH = path.join(__dirname, '../data/quizzes.json');
const CURRICULUM_PATH = path.join(__dirname, '../data/curriculum.json');
const HTML_TAG_PATTERN = /<[a-z!/][^>]*>/i;

const EXPECTED_COUNTS = {
  'variables-data-types': 5,
  operators: 5,
  conditionals: 5,
  loops: 5,
  strings: 5,
  'type-conversion-math': 5,
  'foundations-boss': 10,
};

const EXPECTED_DIFFICULTIES = {
  'variables-data-types': { easy: 2, medium: 2, hard: 1 },
  operators: { easy: 2, medium: 2, hard: 1 },
  conditionals: { easy: 2, medium: 2, hard: 1 },
  loops: { easy: 2, medium: 2, hard: 1 },
  strings: { easy: 2, medium: 2, hard: 1 },
  'type-conversion-math': { easy: 2, medium: 2, hard: 1 },
  'foundations-boss': { easy: 3, medium: 4, hard: 3 },
};

const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

async function loadJson(filePath, label) {
  try {
    const raw = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`Failed to load ${label}:`, err.message);
    process.exit(1);
  }
}

export function validateQuizzes(quizzes, curriculum) {
  const errors = [];

  if (!quizzes || typeof quizzes !== 'object' || Array.isArray(quizzes)) {
    errors.push('quizzes.json must be an object keyed by mission slug');
    return errors;
  }

  const curriculumMissions = Array.isArray(curriculum?.missions) ? curriculum.missions : [];
  const missionBySlug = new Map(curriculumMissions.map((m) => [m.slug, m]));

  for (const [slug, expectedCount] of Object.entries(EXPECTED_COUNTS)) {
    if (!Object.prototype.hasOwnProperty.call(quizzes, slug)) {
      errors.push(`Missing quiz entry for mission slug "${slug}"`);
      continue;
    }

    const list = quizzes[slug];
    if (!Array.isArray(list) || list.length !== expectedCount) {
      errors.push(
        `Mission "${slug}" must have ${expectedCount} questions, got ${Array.isArray(list) ? list.length : 'non-array'}`
      );
    }
  }

  for (const [slug, questions] of Object.entries(quizzes)) {
    if (!missionBySlug.has(slug)) {
      errors.push(`Mission slug "${slug}" does not exist in curriculum.json`);
      continue;
    }

    if (!Array.isArray(questions)) continue;

    const seenKeys = new Set();
    const seenOrders = new Set();
    const diffCounts = { easy: 0, medium: 0, hard: 0 };
    const missionTopicTags = new Set(
      (missionBySlug.get(slug)?.topicTags || []).map((t) => String(t).trim().toLowerCase())
    );

    questions.forEach((q, idx) => {
      const label = `${slug}[${idx}]`;
      if (!q || typeof q !== 'object') {
        errors.push(`${label}: question must be an object`);
        return;
      }

      const topicTag = typeof q.topicTag === 'string' ? q.topicTag.trim().toLowerCase() : '';
      if (!topicTag) {
        errors.push(`${label}: topicTag must be a non-empty string`);
      } else if (!missionTopicTags.has(topicTag)) {
        errors.push(`${label}: topicTag "${topicTag}" is not in mission "${slug}" topicTags`);
      }

      if (typeof q.difficulty !== 'string' || !VALID_DIFFICULTIES.has(q.difficulty)) {
        errors.push(`${label}: difficulty must be one of easy, medium, hard`);
      } else {
        diffCounts[q.difficulty] += 1;
      }

      const key = typeof q.key === 'string' ? q.key.trim() : '';
      if (!key) {
        errors.push(`${label}: key must be a non-empty string`);
      } else if (seenKeys.has(key)) {
        errors.push(`${label}: duplicate key "${key}"`);
      } else {
        seenKeys.add(key);
      }

      if (!Number.isInteger(q.order) || q.order < 1) {
        errors.push(`${label}: order must be a positive integer`);
      } else if (seenOrders.has(q.order)) {
        errors.push(`${label}: duplicate order ${q.order}`);
      } else {
        seenOrders.add(q.order);
      }

      const prompt = typeof q.prompt === 'string' ? q.prompt.trim() : '';
      if (!prompt) {
        errors.push(`${label}: prompt must be non-empty`);
      } else if (HTML_TAG_PATTERN.test(prompt)) {
        errors.push(`${label}: prompt must not contain HTML tags`);
      }

      const explanation = typeof q.explanation === 'string' ? q.explanation.trim() : '';
      if (!explanation) {
        errors.push(`${label}: explanation must be non-empty`);
      } else if (HTML_TAG_PATTERN.test(explanation)) {
        errors.push(`${label}: explanation must not contain HTML tags`);
      }

      if (!Array.isArray(q.options) || q.options.length !== 4) {
        errors.push(`${label}: options must be an array of exactly 4 strings`);
      } else {
        const optionSet = new Set();
        q.options.forEach((opt, optIdx) => {
          const text = typeof opt === 'string' ? opt.trim() : '';
          if (!text) {
            errors.push(`${label}: option ${optIdx} must be non-empty`);
          } else {
            if (HTML_TAG_PATTERN.test(text)) {
              errors.push(`${label}: option ${optIdx} must not contain HTML tags`);
            }
            if (optionSet.has(text)) {
              errors.push(`${label}: duplicate option "${text}"`);
            }
            optionSet.add(text);
          }
        });
      }

      if (!Number.isInteger(q.correctIndex) || q.correctIndex < 0 || q.correctIndex > 3) {
        errors.push(`${label}: correctIndex must be an integer between 0 and 3`);
      }
    });

    const expectedDiff = EXPECTED_DIFFICULTIES[slug];
    if (expectedDiff) {
      for (const level of ['easy', 'medium', 'hard']) {
        if (diffCounts[level] !== expectedDiff[level]) {
          errors.push(
            `Mission "${slug}" expected ${expectedDiff[level]} ${level} questions, got ${diffCounts[level]}`
          );
        }
      }
    }
  }

  return errors;
}

async function seed() {
  const isDryRun = process.argv.includes('--dry-run');

  const [quizzes, curriculum] = await Promise.all([
    loadJson(QUIZZES_PATH, 'quizzes.json'),
    loadJson(CURRICULUM_PATH, 'curriculum.json'),
  ]);

  const errors = validateQuizzes(quizzes, curriculum);
  if (errors.length > 0) {
    console.error('Validation errors:');
    errors.forEach((e) => console.error('  -', e));
    process.exit(1);
  }

  const missionSlugs = Object.keys(quizzes);
  const totalQuestions = missionSlugs.reduce((sum, slug) => sum + quizzes[slug].length, 0);

  if (isDryRun) {
    console.log('Dry-run validation passed');
    console.log(`Missions: ${missionSlugs.length}`);
    console.log(`Questions: ${totalQuestions}`);
    console.log('All checks passed. No database changes made.');
    return;
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('MONGODB_URI is required');
    process.exit(1);
  }

  try {
    await mongoose.connect(mongoUri);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection error:', sanitizeDbError(err));
    process.exit(1);
  }

  try {
    const dbMissions = await Mission.find({ slug: { $in: missionSlugs } })
      .select('_id slug')
      .lean();
    const dbMissionBySlug = new Map(dbMissions.map((m) => [m.slug, m._id]));

    const missingInDb = missionSlugs.filter((slug) => !dbMissionBySlug.has(slug));
    if (missingInDb.length > 0) {
      console.error(
        `Curriculum is not seeded for mission slug(s): ${missingInDb.join(', ')}. Run "npm run seed:curriculum" first.`
      );
      process.exitCode = 1;
      return;
    }

    const ops = [];
    for (const slug of missionSlugs) {
      const missionId = dbMissionBySlug.get(slug);
      for (const q of quizzes[slug]) {
        ops.push({
          updateOne: {
            filter: { mission: missionId, key: q.key.trim().toLowerCase() },
            update: {
              $set: {
                mission: missionId,
                key: q.key.trim().toLowerCase(),
                order: q.order,
                kind: q.kind === 'predict-output' ? 'predict-output' : 'mcq',
                topicTag: q.topicTag.trim().toLowerCase(),
                difficulty: q.difficulty,
                prompt: q.prompt.trim(),
                options: q.options.map((o) => o.trim()),
                correctIndex: q.correctIndex,
                explanation: q.explanation.trim(),
                isPublished: true,
              },
            },
            upsert: true,
          },
        });
      }
    }

    const result = await Question.bulkWrite(ops);
    console.log(
      `Questions: upserted ${result.upsertedCount || 0}, matched ${result.matchedCount || 0}, modified ${result.modifiedCount || 0}`
    );
    console.log(`Total processed: ${ops.length} questions across ${missionSlugs.length} missions`);
  } catch (err) {
    console.error('Seeding error:', sanitizeDbError(err));
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMainModule) {
  seed();
}
