import test from 'node:test';
import assert from 'node:assert/strict';
import { decideCompletion } from './questCompletion.js';
import { computeUnlockState } from './unlock.js';

test('decideCompletion: failed attempt never completes or awards XP', () => {
  assert.deepEqual(
    decideCompletion({ passed: false, alreadyCompleted: false, xpReward: 100 }),
    { shouldComplete: false, xpToAward: 0 }
  );
  assert.deepEqual(
    decideCompletion({ passed: false, alreadyCompleted: true, xpReward: 100 }),
    { shouldComplete: false, xpToAward: 0 }
  );
});

test('decideCompletion: first pass completes and awards xpReward', () => {
  assert.deepEqual(
    decideCompletion({ passed: true, alreadyCompleted: false, xpReward: 120 }),
    { shouldComplete: true, xpToAward: 120 }
  );
});

test('decideCompletion: repeat pass awards 0 XP', () => {
  assert.deepEqual(
    decideCompletion({ passed: true, alreadyCompleted: true, xpReward: 120 }),
    { shouldComplete: false, xpToAward: 0 }
  );
});

test('decideCompletion: handles xpReward 0 and garbage xpReward safely', () => {
  assert.deepEqual(
    decideCompletion({ passed: true, alreadyCompleted: false, xpReward: 0 }),
    { shouldComplete: true, xpToAward: 0 }
  );

  for (const badXp of [-50, 12.5, '100', null, undefined, Number.NaN, Infinity]) {
    assert.deepEqual(
      decideCompletion({ passed: true, alreadyCompleted: false, xpReward: badXp }),
      { shouldComplete: true, xpToAward: 0 }
    );
  }
});

test('unlock chain: quest 1 -> quest 2, last quest -> boss, boss -> next world quest 1', () => {
  const worlds = [
    { _id: 'w1', order: 1, isPublished: true },
    { _id: 'w2', order: 2, isPublished: true },
  ];
  const missions = [
    { _id: 'w1-q1', world: 'w1', order: 1, isBoss: false, isPublished: true },
    { _id: 'w1-q2', world: 'w1', order: 2, isBoss: false, isPublished: true },
    { _id: 'w1-boss', world: 'w1', order: 3, isBoss: true, isPublished: true },
    { _id: 'w2-q1', world: 'w2', order: 4, isBoss: false, isPublished: true },
    { _id: 'w2-q2', world: 'w2', order: 5, isBoss: false, isPublished: true },
  ];

  // Completing quest 1 unlocks quest 2 and nothing else
  const afterQ1 = computeUnlockState({ worlds, missions, completedMissionIds: ['w1-q1'] });
  assert.equal(afterQ1.isMissionUnlocked('w1-q1'), true);
  assert.equal(afterQ1.isMissionUnlocked('w1-q2'), true);
  assert.equal(afterQ1.isMissionUnlocked('w1-boss'), false);
  assert.equal(afterQ1.isMissionUnlocked('w2-q1'), false);
  assert.equal(afterQ1.isWorldUnlocked('w2'), false);

  // Completing the last regular quest of world 1 unlocks only the boss
  const afterQ2 = computeUnlockState({
    worlds,
    missions,
    completedMissionIds: ['w1-q1', 'w1-q2'],
  });
  assert.equal(afterQ2.isMissionUnlocked('w1-boss'), true);
  assert.equal(afterQ2.isMissionUnlocked('w2-q1'), false);
  assert.equal(afterQ2.isWorldUnlocked('w2'), false);

  // Completing the boss unlocks only the next world's first quest
  const afterBoss = computeUnlockState({
    worlds,
    missions,
    completedMissionIds: ['w1-q1', 'w1-q2', 'w1-boss'],
  });
  assert.equal(afterBoss.isWorldUnlocked('w2'), true);
  assert.equal(afterBoss.isMissionUnlocked('w2-q1'), true);
  assert.equal(afterBoss.isMissionUnlocked('w2-q2'), false);
});
