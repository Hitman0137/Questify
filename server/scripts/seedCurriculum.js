/**
 * Seed curriculum data into MongoDB.
 * Idempotent upsert by slug, no deletes, prints only counts.
 * Usage: node scripts/seedCurriculum.js [--dry-run]
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import { sanitizeDbError } from '../config/db.js';
import LearningPath from '../models/LearningPath.js';
import World from '../models/World.js';
import Mission from '../models/Mission.js';
import { applyWorld1QuestData } from '../data/world1QuestExercises.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CURRICULUM_PATH = path.join(__dirname, '../data/curriculum.json');

// Parse command line args
const isDryRun = process.argv.includes('--dry-run');

async function loadCurriculum() {
  const fs = await import('fs/promises');
  try {
    const data = await fs.readFile(CURRICULUM_PATH, 'utf-8');
    return JSON.parse(data);
  } catch (err) {
    console.error('Failed to load curriculum.json:', err.message);
    process.exit(1);
  }
}

async function validateCurriculum(curriculum) {
  const errors = [];

  // Validate learning path
  if (!curriculum.learningPath || !curriculum.learningPath.slug) {
    errors.push('LearningPath must have a slug');
  }

  // Validate worlds count
  const worlds = curriculum.worlds || [];
  if (worlds.length !== 5) {
    errors.push(`Expected 5 worlds, got ${worlds.length}`);
  }

  // Validate missions
  const missions = curriculum.missions || [];
  const bossMissions = missions.filter(m => m.isBoss);

  // 32 total: 27 quests + 5 world bosses (7, 7, 7, 6, 5 per world)
  if (missions.length !== 32) {
    errors.push(`Expected 32 missions, got ${missions.length}`);
  }

  if (bossMissions.length !== 5) {
    errors.push(`Expected 5 boss missions, got ${bossMissions.length}`);
  }

  // Validate unique slugs
  const allSlugs = new Set();
  missions.forEach(m => {
    if (allSlugs.has(m.slug)) {
      errors.push(`Duplicate mission slug: ${m.slug}`);
    }
    allSlugs.add(m.slug);
  });

  // Validate each world has the expected mission count and 1 boss as its last order
  const expectedWorldCounts = {
    'world-1-foundations': 7,
    'world-2-functions-data': 7,
    'world-3-modern-js': 7,
    'world-4-async-js': 6,
    'world-5-browser-js': 5,
  };
  Object.entries(expectedWorldCounts).forEach(([worldSlug, expectedCount]) => {
    const worldMissions = missions.filter(m => m.world === worldSlug);
    if (worldMissions.length !== expectedCount) {
      errors.push(`World ${worldSlug} should have ${expectedCount} missions, got ${worldMissions.length}`);
    }
    const bosses = worldMissions.filter(m => m.isBoss);
    if (bosses.length !== 1) {
      errors.push(`World ${worldSlug} should have exactly 1 boss mission, got ${bosses.length}`);
    } else {
      const maxOrder = Math.max(...worldMissions.map(m => m.order));
      if (bosses[0].order !== maxOrder) {
        errors.push(`Boss in ${worldSlug} should be order ${maxOrder}, got ${bosses[0].order}`);
      }
    }
  });

  // Validate contiguous orders 1..32
  const sortedOrders = missions.map(m => m.order).sort((a, b) => a - b);
  sortedOrders.forEach((order, idx) => {
    if (order !== idx + 1) {
      errors.push(`Expected mission order ${idx + 1}, got ${order}`);
    }
  });

  // Validate Mission model length/range limits and World 1 lesson/exercise completeness
  const htmlTagPattern = /<[a-z!/][^>]*>/i;
  missions.forEach((m) => {
    if (typeof m.title !== 'string' || m.title.trim().length === 0 || m.title.trim().length > 100) {
      errors.push(`Mission ${m.slug}: title must be 1..100 characters`);
    }
    if (typeof m.slug !== 'string' || m.slug.trim().length < 3 || m.slug.trim().length > 100) {
      errors.push(`Mission ${m.slug}: slug must be 3..100 characters`);
    }
    if (m.world === 'world-1-foundations') {
      const sections = Array.isArray(m.lessonSections) ? m.lessonSections : [];
      if (sections.length < 4) {
        errors.push(`World 1 mission ${m.slug} must have at least 4 lessonSections`);
      }
      sections.forEach((sec, idx) => {
        const heading = typeof sec?.heading === 'string' ? sec.heading.trim() : '';
        const body = typeof sec?.body === 'string' ? sec.body.trim() : '';
        if (!heading || !body) {
          errors.push(`World 1 mission ${m.slug} section ${idx + 1} must have non-empty heading and body`);
        }
        if (body === 'OUTLINE') {
          errors.push(`World 1 mission ${m.slug} section ${idx + 1} must not be OUTLINE`);
        }
        if (htmlTagPattern.test(heading) || htmlTagPattern.test(body)) {
          errors.push(`World 1 mission ${m.slug} section ${idx + 1} must not contain HTML tags`);
        }
      });

      const ex = m.exercise || {};
      const prompt = typeof ex.prompt === 'string' ? ex.prompt.trim() : '';
      const starterCode = typeof ex.starterCode === 'string' ? ex.starterCode.trim() : '';
      const hint = typeof ex.hint === 'string' ? ex.hint.trim() : '';
      if (!prompt || !starterCode || !hint) {
        errors.push(`World 1 mission ${m.slug} exercise must have non-empty prompt, starterCode, and hint`);
      }
    }
    const validatedWorlds = [
      'world-2-functions-data',
      'world-3-modern-js',
      'world-4-async-js',
      'world-5-browser-js',
    ];
    if (validatedWorlds.includes(m.world)) {
      const sections = Array.isArray(m.lessonSections) ? m.lessonSections : [];
      if (sections.length === 0) {
        errors.push(`${m.world} mission ${m.slug} must have lessonSections`);
      }
      sections.forEach((sec, idx) => {
        const heading = typeof sec?.heading === 'string' ? sec.heading.trim() : '';
        const body = typeof sec?.body === 'string' ? sec.body.trim() : '';
        if (!heading || !body) {
          errors.push(`${m.world} mission ${m.slug} section ${idx + 1} must have non-empty heading and body`);
        }
        if (body === 'OUTLINE') {
          errors.push(`${m.world} mission ${m.slug} section ${idx + 1} must not be OUTLINE`);
        }
        if (htmlTagPattern.test(heading) || htmlTagPattern.test(body)) {
          errors.push(`${m.world} mission ${m.slug} section ${idx + 1} must not contain HTML tags`);
        }
      });
    }
  });

  if (errors.length > 0) {
    console.error('Validation errors:');
    errors.forEach(e => console.error('  -', e));
    process.exit(1);
  }

  return true;
}

async function seed() {
  const isDryRun = process.argv.includes('--dry-run');

  // Load curriculum and enrich World 1 quest flow data idempotently
  const rawCurriculum = await loadCurriculum();
  const curriculum = applyWorld1QuestData(rawCurriculum);

  // Validate
  validateCurriculum(curriculum);

  if (isDryRun) {
    // Only print counts without connecting to DB
    console.log('Dry-run validation passed');
    console.log(`Learning Paths: 1`);
    console.log(`Worlds: ${curriculum.worlds.length}`);
    console.log(`Missions: ${curriculum.missions.length}`);
    const bosses = curriculum.missions.filter(m => m.isBoss);
    console.log(`Boss missions: ${bosses.length}`);
    const regularQuests = curriculum.missions.filter(m => !m.isBoss);
    console.log(`Regular quests: ${regularQuests.length}`);
    console.log('All checks passed. No database changes made.');
    return;
  }

  // Connect to MongoDB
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

  let learningPathCount = 0;
  let worldCount = 0;
  let missionCount = 0;

  try {
    // Seed Learning Path
    const lpData = curriculum.learningPath;
    const lpResult = await LearningPath.findOneAndUpdate(
      { slug: lpData.slug },
      {
        name: lpData.name,
        slug: lpData.slug,
        description: lpData.description,
        order: lpData.order,
        gameName: lpData.gameName,
        isPublished: lpData.isPublished,
      },
      { upsert: true, new: true }
    );
    if (lpResult) learningPathCount++;
    console.log(`LearningPath: ${lpData.slug} (${learningPathCount > 0 ? 'upserted' : 'created'})`);

    // Get the learning path ID for world references
    const learningPathId = lpResult._id;

    // Seed Worlds
    for (const worldData of curriculum.worlds) {
      const wResult = await World.findOneAndUpdate(
        { slug: worldData.slug },
        {
          name: worldData.name,
          slug: worldData.slug,
          description: worldData.description,
          order: worldData.order,
          gameName: worldData.gameName,
          learningPath: learningPathId,
          isPublished: worldData.isPublished,
        },
        { upsert: true, new: true }
      );
      if (wResult) worldCount++;
    }
    console.log(`Worlds: seeded ${worldCount} worlds`);

    // Build world slug to ID map for mission references
    const worldSlugs = {};
    const worlds = await World.find({ learningPath: learningPathId }).lean();
    worlds.forEach(w => {
      worldSlugs[w.slug] = w._id;
    });

    // Seed Missions (in batches for efficiency)
    const missionOps = curriculum.missions.map(m => ({
      updateOne: {
        filter: { slug: m.slug },
        update: {
          $set: {
            title: m.title,
            slug: m.slug,
            description: m.description || '',
            order: m.order,
            gameName: m.gameName,
            world: worldSlugs[m.world] || null,
            isBoss: m.isBoss || false,
            xpReward: m.xpReward,
            requiredScore: m.requiredScore || 60,
            topicTags: m.topicTags || [],
            lessonSections: m.lessonSections || [],
            exercise: m.exercise || {},
            isPublished: true,
          },
        },
        upsert: true,
      }
    }));

    const result = await Mission.bulkWrite(missionOps);
    missionCount = (result.upsertedCount || 0) + (result.matchedCount || 0);
    console.log(`Missions: upserted ${result.upsertedCount || 0}, matched ${result.matchedCount || 0}, modified ${result.modifiedCount || 0}`);

    console.log('\nSeeding complete!');
    console.log(`Total: 1 LearningPath, ${worldCount} Worlds, ${missionCount} Missions`);
  } catch (err) {
    console.error('Seeding error:', sanitizeDbError(err));
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seed();