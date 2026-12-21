import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import { createAiBridgeController } from '../controllers/aiBridgeController.js';
import { createUserRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { createAiRoutes } from '../routes/aiRoutes.js';
import { createAiBridgeService } from '../services/aiBridgeService.js';
import { createAiClient } from '../services/aiClient.js';

const SENTINEL_TOKEN = 'sentinel-super-secret-internal-token-32chars';

function startTestApp({ service, maxRequests = 30 }) {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Missing token' } });
    }
    req.user = { id: auth.slice(7), role: 'user' };
    return next();
  });
  const controller = createAiBridgeController(service);
  app.use('/api/ai', createUserRateLimiter({ windowMs: 60_000, maxRequests }), createAiRoutes(controller));

  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('aiClient validates response, drops unknown fields, handles timeout/non-2xx/malformed, and never leaks token', async () => {
  const seenHeaders = [];
  const okClient = createAiClient({
    baseUrl: 'http://127.0.0.1:8000',
    token: SENTINEL_TOKEN,
    fetchImpl: async (_url, opts) => {
      seenHeaders.push(opts.headers);
      return {
        ok: true,
        async text() {
          return JSON.stringify({
            success: true,
            data: {
              recommendedDifficulty: 'medium',
              confidence: 0.85,
              topicWeights: { loops: 0.7 },
              reason: 'Good accuracy',
              secretExtraField: 'must-be-dropped',
            },
          });
        },
      };
    },
  });

  const okRes = await okClient.getNextDifficulty({ userId: 'u1', missionId: 'm1', recentAttempts: [] });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.data.recommendedDifficulty, 'medium');
  assert.equal(okRes.data.secretExtraField, undefined);
  assert.equal(seenHeaders[0]['X-Internal-Token'], SENTINEL_TOKEN);

  const errClient = createAiClient({
    baseUrl: 'http://127.0.0.1:8000',
    token: SENTINEL_TOKEN,
    fetchImpl: async () => ({
      ok: false,
      status: 502,
      async text() {
        return `upstream body with ${SENTINEL_TOKEN}`;
      },
    }),
  });
  const errRes = await errClient.getNextDifficulty({ userId: 'u1', missionId: 'm1', recentAttempts: [] });
  assert.equal(errRes.ok, false);
  assert.equal(JSON.stringify(errRes).includes(SENTINEL_TOKEN), false);

  const badJsonClient = createAiClient({
    baseUrl: 'http://127.0.0.1:8000',
    token: SENTINEL_TOKEN,
    fetchImpl: async () => ({
      ok: true,
      async text() {
        return 'not-json{';
      },
    }),
  });
  const badRes = await badJsonClient.getHint({ missionTitle: 't', missionDescription: 'd', learnerCode: 'x', hintLevel: 1 });
  assert.deepEqual(badRes, { ok: false, reason: 'invalid_response' });

  const timeoutClient = createAiClient({
    baseUrl: 'http://127.0.0.1:8000',
    token: SENTINEL_TOKEN,
    timeoutMs: 100,
    fetchImpl: async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    },
  });
  const toRes = await timeoutClient.getRecommendations({ userId: 'u1' });
  assert.deepEqual(toRes, { ok: false, reason: 'timeout' });
});

test('bridge routes enforce 401, validation, IDOR/404, rate limit, data minimisation, and fallbacks', async () => {
  const userAId = new mongoose.Types.ObjectId().toString();
  const missionId = new mongoose.Types.ObjectId().toString();
  const foreignAttemptId = new mongoose.Types.ObjectId().toString();
  const sentPayloads = [];

  const mockAiClient = {
    async getNextDifficulty(p) {
      sentPayloads.push(p);
      return { ok: false, reason: 'network_error' };
    },
    async getHint(p) {
      sentPayloads.push(p);
      return { ok: false, reason: 'timeout' };
    },
    async analyzeMistake(p) {
      sentPayloads.push(p);
      return { ok: true, data: { reply: 'Check your semicolon.' } };
    },
    async getRecommendations(p) {
      sentPayloads.push(p);
      return { ok: false, reason: 'upstream_error' };
    },
    async getBossMixWeights() {
      return { ok: false, reason: 'network_error' };
    },
  };

  const fakeMission = {
    _id: missionId,
    title: 'Variables Quest',
    description: 'Declare a const variable',
    exercise: { hint: 'Use const instead of var.' },
    lessonSections: [{ body: 'Variables store values.' }],
  };

  const service = createAiBridgeService({
    aiClient: mockAiClient,
    MissionModel: {
      findOne: () => ({
        select: () => ({
          lean: async () => fakeMission,
        }),
      }),
    },
    QuizAttemptModel: {
      find: (query) => {
        assert.equal(String(query.user), userAId);
        return {
          sort: () => ({
            limit: () => ({
              select: () => ({
                lean: async () => [
                  {
                    mission: missionId,
                    percent: 50,
                    answers: [{ question: new mongoose.Types.ObjectId(), topicTag: 'loops', difficulty: 'easy', correct: false }],
                  },
                ],
              }),
            }),
          }),
        };
      },
      findOne: (query) => ({
        select: () => ({
          lean: async () => (String(query._id) === foreignAttemptId ? null : { _id: query._id }),
        }),
      }),
    },
    loadUnlockState: async () => ({
      unlockState: {
        currentQuestId: missionId,
        completedMissionIds: new Set(),
        unlockedMissionIds: new Set([missionId]),
        isMissionUnlocked: (id) => String(id) === missionId,
      },
    }),
    recordHintUsed: async () => {},
  });

  const { server, baseUrl } = await startTestApp({ service, maxRequests: 6 });

  try {
    // 1. 401 without token
    const noAuth = await fetch(`${baseUrl}/api/ai/recommendations`);
    assert.equal(noAuth.status, 401);

    // 2. Validation rejects unknown fields & oversized input
    const badFields = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAId}` },
      body: JSON.stringify({ missionId, learnerCode: 'let x = 1;', extraField: 'nope' }),
    });
    assert.equal(badFields.status, 400);

    const oversized = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAId}` },
      body: JSON.stringify({ missionId, learnerCode: 'a'.repeat(5001) }),
    });
    assert.equal(oversized.status, 400);

    // 3. IDOR: foreign attemptId returns 404
    const idor = await fetch(`${baseUrl}/api/ai/analyze-mistake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAId}` },
      body: JSON.stringify({ missionId, attemptId: foreignAttemptId, learnerCode: 'const a =;' }),
    });
    assert.equal(idor.status, 404);

    // 4. Fallback hint returns 200 with source: 'fallback'
    const hintRes = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAId}` },
      body: JSON.stringify({ missionId, learnerCode: 'var x = 1;' }),
    });
    assert.equal(hintRes.status, 200);
    const hintJson = await hintRes.json();
    assert.equal(hintJson.data.source, 'fallback');
    assert.equal(hintJson.data.hint, 'Use const instead of var.');

    // 5. Fallback recommendations use only learner's own data + data minimisation check
    const recRes = await fetch(`${baseUrl}/api/ai/recommendations`, {
      headers: { Authorization: `Bearer ${userAId}` },
    });
    assert.equal(recRes.status, 200);
    const recJson = await recRes.json();
    assert.equal(recJson.data.source, 'fallback');
    assert.equal(recJson.data.recommendations[0].missionId, missionId);
    assert.deepEqual(recJson.data.weakTopics, ['loops']);

    for (const p of sentPayloads) {
      const serialized = JSON.stringify(p);
      assert.equal(/email|password|Bearer|SENTINEL/i.test(serialized), false);
    }

    // 6. Rate limit triggers 429 after maxRequests (6)
    const sixth = await fetch(`${baseUrl}/api/ai/recommendations`, {
      headers: { Authorization: `Bearer ${userAId}` },
    });
    assert.equal(sixth.status, 200);
    const seventh = await fetch(`${baseUrl}/api/ai/recommendations`, {
      headers: { Authorization: `Bearer ${userAId}` },
    });
    assert.equal(seventh.status, 429);
  } finally {
    server.close();
  }
});

test('bridge routes audit: 401 on every route, invalid/missing missionId, logger never prints sentinel token, rate limit per-user', async () => {
  const userAId = new mongoose.Types.ObjectId().toString();
  const userBId = new mongoose.Types.ObjectId().toString();
  const validMissionId = new mongoose.Types.ObjectId().toString();
  const missingMissionId = new mongoose.Types.ObjectId().toString();

  const logCalls = [];
  const origLog = console.log;
  const origWarn = console.warn;
  const origErr = console.error;
  console.log = (...args) => logCalls.push(args.join(' '));
  console.warn = (...args) => logCalls.push(args.join(' '));
  console.error = (...args) => logCalls.push(args.join(' '));

  const aiClient = createAiClient({
    baseUrl: 'http://127.0.0.1:8000',
    token: SENTINEL_TOKEN,
    fetchImpl: async () => ({
      ok: false,
      status: 500,
      async text() {
        return `error ${SENTINEL_TOKEN}`;
      },
    }),
  });

  const service = createAiBridgeService({
    aiClient,
    MissionModel: {
      findOne: (q) => ({
        select: () => ({
          lean: async () => (String(q._id) === validMissionId ? { _id: validMissionId, title: 'T', description: 'D' } : null),
        }),
      }),
    },
    QuizAttemptModel: {
      find: () => ({
        sort: () => ({
          limit: () => ({
            select: () => ({
              lean: async () => [],
            }),
          }),
        }),
      }),
      findOne: () => ({ select: () => ({ lean: async () => null }) }),
    },
    loadUnlockState: async () => ({
      unlockState: {
        currentQuestId: validMissionId,
        completedMissionIds: new Set(),
        unlockedMissionIds: new Set([validMissionId]),
        isMissionUnlocked: (id) => String(id) === validMissionId,
      },
    }),
    recordHintUsed: async () => {},
  });

  const { server, baseUrl } = await startTestApp({ service, maxRequests: 2 });

  try {
    // (a) 401 without token on EVERY bridge route
    for (const [method, p] of [
      ['POST', '/api/ai/adaptive-difficulty'],
      ['POST', '/api/ai/hint'],
      ['POST', '/api/ai/analyze-mistake'],
      ['GET', '/api/ai/recommendations'],
    ]) {
      const r = await fetch(`${baseUrl}${p}`, { method });
      assert.equal(r.status, 401, `Expected 401 for ${method} ${p}`);
    }

    // (b) invalid & missing missionId
    const invalidMission = await fetch(`${baseUrl}/api/ai/adaptive-difficulty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAId}` },
      body: JSON.stringify({ missionId: 'not-an-objectid' }),
    });
    assert.equal(invalidMission.status, 400);

    const missingMission = await fetch(`${baseUrl}/api/ai/adaptive-difficulty`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAId}` },
      body: JSON.stringify({ missionId: missingMissionId }),
    });
    assert.equal(missingMission.status, 404);

    // (f) userA hits rate limit (maxRequests=2), userB is unaffected
    const a3 = await fetch(`${baseUrl}/api/ai/recommendations`, { headers: { Authorization: `Bearer ${userAId}` } });
    assert.equal(a3.status, 429);
    const b1 = await fetch(`${baseUrl}/api/ai/recommendations`, { headers: { Authorization: `Bearer ${userBId}` } });
    assert.equal(b1.status, 200);

    // (e) sentinel token never appears in any logger call or response body
    assert.equal(logCalls.join('\n').includes(SENTINEL_TOKEN), false);
    const bodyText = await b1.text();
    assert.equal(bodyText.includes(SENTINEL_TOKEN), false);
  } finally {
    console.log = origLog;
    console.warn = origWarn;
    console.error = origErr;
    server.close();
  }
});

test('hint route still returns 200 with normal body when recordHintUsed throws', async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const missionId = new mongoose.Types.ObjectId().toString();
  const warnLogs = [];
  const origWarn = console.warn;
  console.warn = (...args) => warnLogs.push(args.join(' '));

  const service = createAiBridgeService({
    aiClient: {
      async getHint() {
        return { ok: true, data: { reply: 'Check your loop bounds.' } };
      },
    },
    MissionModel: {
      findOne: () => ({
        select: () => ({
          lean: async () => ({
            _id: missionId,
            title: 'Loops',
            description: 'Loop quest',
            exercise: { hint: 'Fallback hint' },
          }),
        }),
      }),
    },
    loadUnlockState: async () => ({
      unlockState: { isMissionUnlocked: (id) => String(id) === missionId },
    }),
    recordHintUsed: async () => {
      throw new Error(`db failure for ${userId}`);
    },
  });

  const { server, baseUrl } = await startTestApp({ service, maxRequests: 10 });
  try {
    const res = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userId}` },
      body: JSON.stringify({ missionId, learnerCode: 'for (let i = 0; i < 3; i++) {}' }),
    });
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.success, true);
    assert.deepEqual(json.data, { hint: 'Check your loop bounds.', source: 'ai' });
    assert.equal(warnLogs.some((m) => m.includes('Hint counter update failed')), true);
    assert.equal(warnLogs.join('\n').includes(userId), false);
  } finally {
    console.warn = origWarn;
    server.close();
  }
});

test('recordHintUsed is called once per served hint and never on 401, invalid id, or unknown mission', async () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const validMissionId = new mongoose.Types.ObjectId().toString();
  const unknownMissionId = new mongoose.Types.ObjectId().toString();
  const calls = [];

  const service = createAiBridgeService({
    aiClient: {
      async getHint() {
        return { ok: false, reason: 'network_error' };
      },
    },
    MissionModel: {
      findOne: (q) => ({
        select: () => ({
          lean: async () =>
            String(q._id) === validMissionId
              ? { _id: validMissionId, title: 'T', description: 'D', exercise: { hint: 'Use let.' } }
              : null,
        }),
      }),
    },
    loadUnlockState: async () => ({
      unlockState: { isMissionUnlocked: (id) => String(id) === validMissionId },
    }),
    recordHintUsed: async (payload) => {
      calls.push(payload);
    },
  });

  const { server, baseUrl } = await startTestApp({ service, maxRequests: 10 });
  try {
    // 401 without token
    const unauth = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ missionId: validMissionId, learnerCode: 'x' }),
    });
    assert.equal(unauth.status, 401);

    // Invalid missionId (400)
    const invalid = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userId}` },
      body: JSON.stringify({ missionId: 'not-an-id', learnerCode: 'x' }),
    });
    assert.equal(invalid.status, 400);

    // Unknown missionId (404)
    const unknown = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userId}` },
      body: JSON.stringify({ missionId: unknownMissionId, learnerCode: 'x' }),
    });
    assert.equal(unknown.status, 404);
    assert.equal(calls.length, 0);

    // Valid served hint
    const ok = await fetch(`${baseUrl}/api/ai/hint`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userId}` },
      body: JSON.stringify({ missionId: validMissionId, learnerCode: 'x' }),
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(calls, [{ userId, missionId: validMissionId }]);
  } finally {
    server.close();
  }
});
