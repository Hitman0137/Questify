import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeUnlockState } from './unlock.js';

const worlds = [
  { _id: 'w1', slug: 'world-1', order: 1, isPublished: true },
  { _id: 'w2', slug: 'world-2', order: 2, isPublished: true },
];

const missions = [
  { _id: 'm1', slug: 'q1', world: 'w1', order: 1, isBoss: false, isPublished: true },
  { _id: 'm2', slug: 'q2', world: 'w1', order: 2, isBoss: false, isPublished: true },
  { _id: 'm3', slug: 'b1', world: 'w1', order: 3, isBoss: true, isPublished: true },
  { _id: 'm4', slug: 'q3', world: 'w2', order: 4, isBoss: false, isPublished: true },
];

describe('computeUnlockState', () => {
  it('fresh user: only first mission and world 1 are unlocked', () => {
    const state = computeUnlockState({ worlds, missions, completedMissionIds: [] });

    assert.equal(state.sequence.length, 4);
    assert.equal(state.isMissionUnlocked('m1'), true);
    assert.equal(state.isMissionUnlocked('m2'), false);
    assert.equal(state.isMissionUnlocked('m3'), false);
    assert.equal(state.isMissionUnlocked('m4'), false);
    assert.equal(state.isWorldUnlocked('w1'), true);
    assert.equal(state.isWorldUnlocked('w2'), false);
    assert.equal(state.finalProjectUnlocked, false);
    assert.equal(state.nextMissionId, 'm1');
  });

  it('skipping ahead: completing m1 does not unlock m3, and unknown progress stays locked', () => {
    const state = computeUnlockState({
      worlds,
      missions,
      completedMissionIds: ['m1', 'unknown-id'],
    });

    assert.equal(state.isMissionUnlocked('m1'), true);
    assert.equal(state.isMissionUnlocked('m2'), true);
    assert.equal(state.isMissionUnlocked('m3'), false);
    assert.equal(state.isMissionUnlocked('unknown-id'), false);
  });

  it('completing 1 unlocks 2 and compares IDs using String()', () => {
    const fakeObjectId = { toString: () => 'm1' };
    const state = computeUnlockState({
      worlds,
      missions,
      completedMissionIds: new Set([fakeObjectId]),
    });

    assert.equal(state.isMissionUnlocked('m2'), true);
    assert.equal(state.completedMissionIds.has('m1'), true);
    assert.equal(state.nextMissionId, 'm2');
  });

  it('world boundary: boss completed unlocks next world first quest', () => {
    const beforeBoss = computeUnlockState({
      worlds,
      missions,
      completedMissionIds: ['m1', 'm2'],
    });
    assert.equal(beforeBoss.isMissionUnlocked('m3'), true);
    assert.equal(beforeBoss.isMissionUnlocked('m4'), false);
    assert.equal(beforeBoss.isWorldUnlocked('w2'), false);

    const afterBoss = computeUnlockState({
      worlds,
      missions,
      completedMissionIds: ['m1', 'm2', 'm3'],
    });
    assert.equal(afterBoss.isMissionUnlocked('m4'), true);
    assert.equal(afterBoss.isWorldUnlocked('w2'), true);
    assert.equal(afterBoss.finalProjectUnlocked, false);
  });

  it('skips unpublished missions and unpublished worlds', () => {
    const mixedWorlds = [
      ...worlds,
      { _id: 'w3', slug: 'world-3', order: 3, isPublished: false },
    ];
    const mixedMissions = [
      missions[0],
      { _id: 'm_unpub', slug: 'hidden', world: 'w1', order: 2, isBoss: false, isPublished: false },
      { _id: 'm2', slug: 'q2', world: 'w1', order: 3, isBoss: false, isPublished: true },
      { _id: 'm_w3', slug: 'q_w3', world: 'w3', order: 4, isBoss: false, isPublished: true },
    ];

    const state = computeUnlockState({
      worlds: mixedWorlds,
      missions: mixedMissions,
      completedMissionIds: ['m1'],
    });

    assert.deepEqual(state.sequence.map((m) => m._id), ['m1', 'm2']);
    assert.equal(state.isMissionUnlocked('m_unpub'), false);
    assert.equal(state.isMissionUnlocked('m2'), true);
    assert.equal(state.isWorldUnlocked('w3'), false);
  });

  it('final project unlocks only when ALL published missions in sequence are completed (derived count)', () => {
    const threeMissions = missions.slice(0, 3);
    const partial = computeUnlockState({
      worlds,
      missions: threeMissions,
      completedMissionIds: ['m1', 'm2'],
    });
    assert.equal(partial.finalProjectUnlocked, false);

    const allDone = computeUnlockState({
      worlds,
      missions: threeMissions,
      completedMissionIds: ['m1', 'm2', 'm3'],
    });
    assert.equal(allDone.finalProjectUnlocked, true);
    assert.equal(allDone.nextMissionId, null);
  });

  it('handles garbage input safely without throwing', () => {
    for (const badInput of [undefined, null, 'bad', 123, { worlds: null, missions: 'x', completedMissionIds: 42 }]) {
      const state = computeUnlockState(badInput);
      assert.deepEqual(state.sequence, []);
      assert.equal(state.finalProjectUnlocked, false);
      assert.equal(state.isMissionUnlocked('anything'), false);
      assert.equal(state.isWorldUnlocked('anything'), false);
      assert.equal(state.nextMissionId, null);
    }
  });
});
