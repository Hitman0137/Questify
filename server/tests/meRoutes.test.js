import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { authenticate } from '../middleware/authenticate.js';
import { createMeProgressHandler } from '../routes/meRoutes.js';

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

describe('Day 28 GET /api/me/progress (with curriculum progress)', () => {
  it('returns 401 without authentication token', async () => {
    const req = { headers: {} };
    const res = makeMockRes();
    let nextCalled = false;
    await authenticate(req, res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  });

  it('returns only the logged-in user progress, nextQuest, and worldsProgress', async () => {
    let queriedUserId = null;
    let unlockUserId = null;

    const handler = createMeProgressHandler({
      UserModel: {
        findById(uid) {
          queriedUserId = uid;
          return {
            select() {
              return {
                async lean() {
                  return { _id: uid, xp: 90, level: 2, trophies: ['first_clear'] };
                },
              };
            },
          };
        },
      },
      UserProgressModel: {
        async countDocuments(filter) {
          assert.equal(filter.user, 'user-abc');
          assert.equal(filter.status, 'completed');
          return 1;
        },
      },
      loadUnlockState: async (uid) => {
        unlockUserId = uid;
        return {
          worlds: [
            { _id: 'w1', name: 'World 1: Foundations', order: 1 },
            { _id: 'w2', name: 'World 2: Functions & Data', order: 2 },
          ],
          unlockState: {
            sequence: [
              { _id: 'm1', title: 'Variables', gameName: 'Memory Vaults', order: 1, world: 'w1' },
              { _id: 'm2', title: 'Operators', gameName: 'Logic Gates', order: 2, world: 'w1' },
              { _id: 'm3', title: 'Functions', gameName: 'Spellcraft', order: 8, world: 'w2' },
            ],
            completedMissionIds: new Set(['m1']),
            nextMissionId: 'm2',
            isWorldUnlocked: (wid) => wid === 'w1',
          },
        };
      },
    });

    const res = makeMockRes();
    await handler({ user: { id: 'user-abc' } }, res, (err) => {
      throw err;
    });

    assert.equal(queriedUserId, 'user-abc');
    assert.equal(unlockUserId, 'user-abc');
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, {
      totalXp: 90,
      level: 2,
      xpIntoLevel: 50,
      xpForNextLevel: 120,
      trophies: ['first_clear'],
      clears: 1,
      totalMissions: 3,
      nextQuest: {
        _id: 'm2',
        title: 'Operators',
        gameName: 'Logic Gates',
        order: 2,
        worldName: 'World 1: Foundations',
      },
      worldsProgress: [
        { _id: 'w1', name: 'World 1: Foundations', order: 1, completed: 1, total: 2, unlocked: true },
        { _id: 'w2', name: 'World 2: Functions & Data', order: 2, completed: 0, total: 1, unlocked: false },
      ],
    });
  });
});
