import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import { createMeRoutes } from './meRoutes.js';
import { errorHandler } from '../middleware/errorMiddleware.js';

const TEST_SECRET = 'questify-test-secret-key-at-least-32-chars-long';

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

function makeFakeStores() {
  const users = new Map();
  const progresses = [];
  const quizAttempts = [];

  const attachMethods = (doc) => ({
    ...doc,
    toSafeObject() {
      return {
        id: this._id,
        username: this.username,
        displayName: this.displayName || '',
        email: this.email,
        role: this.role,
        xp: this.xp,
        level: this.level,
        streak: this.streak,
        lastActiveDate: this.lastActiveDate,
        trophies: this.trophies,
        createdAt: this.createdAt,
      };
    },
    async save() {
      users.set(String(this._id), {
        _id: this._id,
        username: this.username,
        displayName: this.displayName,
        email: this.email,
        passwordHash: this.passwordHash,
        role: this.role,
        xp: this.xp,
        level: this.level,
        streak: this.streak,
        lastActiveDate: this.lastActiveDate,
        trophies: this.trophies,
        isActive: this.isActive,
        createdAt: this.createdAt,
      });
      return this;
    },
  });

  const UserModel = {
    findById(id) {
      const found = users.get(String(id));
      return createQueryChain(found ? attachMethods(found) : null);
    },
    findOne(query) {
      for (const u of users.values()) {
        if (query.email && u.email !== query.email) continue;
        if (query._id?.$ne && String(u._id) === String(query._id.$ne)) continue;
        return createQueryChain(attachMethods(u));
      }
      return createQueryChain(null);
    },
    async deleteOne(query) {
      const key = String(query._id);
      const existed = users.delete(key);
      return { deletedCount: existed ? 1 : 0 };
    },
  };

  const UserProgressModel = {
    async countDocuments(query) {
      return progresses.filter(
        (p) => String(p.user) === String(query.user) && (!query.status || p.status === query.status)
      ).length;
    },
    async deleteMany(query) {
      let count = 0;
      for (let i = progresses.length - 1; i >= 0; i -= 1) {
        if (String(progresses[i].user) === String(query.user)) {
          progresses.splice(i, 1);
          count += 1;
        }
      }
      return { deletedCount: count };
    },
  };

  const QuizAttemptModel = {
    async deleteMany(query) {
      let count = 0;
      for (let i = quizAttempts.length - 1; i >= 0; i -= 1) {
        if (String(quizAttempts[i].user) === String(query.user)) {
          quizAttempts.splice(i, 1);
          count += 1;
        }
      }
      return { deletedCount: count };
    },
  };

  return { users, progresses, quizAttempts, UserModel, UserProgressModel, QuizAttemptModel };
}

function createTestAuthMiddleware(UserModel) {
  return async function authenticateTest(req, res, next) {
    const authHeader = req.headers.authorization;
    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired authentication token' },
      });
    }
    try {
      const payload = jwt.verify(authHeader.slice(7).trim(), TEST_SECRET, { algorithms: ['HS256'] });
      const user = await UserModel.findById(payload.sub);
      if (!user) {
        return res.status(401).json({
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Invalid or expired authentication token' },
        });
      }
      req.user = user.toSafeObject();
      return next();
    } catch {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid or expired authentication token' },
      });
    }
  };
}

describe('PATCH /api/me/profile and DELETE /api/me', () => {
  let server;
  let baseUrl;
  let stores;
  let user1Token;
  let user1Id;
  let user2Id;

  beforeEach(async () => {
    stores = makeFakeStores();
    user1Id = '65f000000000000000000001';
    user2Id = '65f000000000000000000002';

    const hash1 = await bcrypt.hash('Password123!', 4);
    const hash2 = await bcrypt.hash('OtherPass123!', 4);

    stores.users.set(user1Id, {
      _id: user1Id,
      username: 'hero_one',
      displayName: '',
      email: 'hero1@example.com',
      passwordHash: hash1,
      role: 'user',
      xp: 120,
      level: 2,
      streak: 3,
      lastActiveDate: null,
      trophies: ['first_clear'],
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    stores.users.set(user2Id, {
      _id: user2Id,
      username: 'hero_two',
      displayName: 'Hero Two',
      email: 'hero2@example.com',
      passwordHash: hash2,
      role: 'user',
      xp: 50,
      level: 1,
      streak: 1,
      lastActiveDate: null,
      trophies: [],
      isActive: true,
      createdAt: new Date('2026-01-02T00:00:00.000Z'),
    });

    stores.progresses.push(
      { user: user1Id, mission: 'm1', status: 'completed' },
      { user: user1Id, mission: 'm2', status: 'in_progress' },
      { user: user2Id, mission: 'm1', status: 'completed' }
    );
    stores.quizAttempts.push(
      { user: user1Id, mission: 'm1', score: 3 },
      { user: user2Id, mission: 'm1', score: 2 }
    );

    user1Token = jwt.sign({ sub: user1Id }, TEST_SECRET, { algorithm: 'HS256', expiresIn: '2h' });

    const app = express();
    app.use(express.json());
    const authMw = createTestAuthMiddleware(stores.UserModel);
    app.get('/api/auth/me', authMw, (req, res) => {
      res.status(200).json({ success: true, data: { user: req.user } });
    });
    app.post('/api/auth/login', async (req, res) => {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const user = await stores.UserModel.findOne({ email });
      if (!user || !(await bcrypt.compare(String(req.body?.password || ''), user.passwordHash))) {
        return res.status(401).json({
          success: false,
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
        });
      }
      return res.status(200).json({ success: true, data: { user: user.toSafeObject() } });
    });
    app.use(
      '/api/me',
      authMw,
      createMeRoutes({
        UserModel: stores.UserModel,
        UserProgressModel: stores.UserProgressModel,
        QuizAttemptModel: stores.QuizAttemptModel,
        loadUnlockState: null,
      })
    );
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthenticated PATCH /api/me/profile and DELETE /api/me with 401', async () => {
    const patchRes = await fetch(`${baseUrl}/api/me/profile`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'New Name' }),
    });
    assert.equal(patchRes.status, 401);

    const delRes = await fetch(`${baseUrl}/api/me`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'Password123!' }),
    });
    assert.equal(delRes.status, 401);
  });

  it('updates displayName, email, and password with valid currentPassword and never leaks passwordHash', async () => {
    const badNameRes = await fetch(`${baseUrl}/api/me/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ displayName: 'A' }),
    });
    assert.equal(badNameRes.status, 400);

    const wrongPwRes = await fetch(`${baseUrl}/api/me/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        email: 'updated1@example.com',
        currentPassword: 'WrongPassword!',
      }),
    });
    assert.equal(wrongPwRes.status, 401);

    const dupEmailRes = await fetch(`${baseUrl}/api/me/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        email: 'hero2@example.com',
        currentPassword: 'Password123!',
      }),
    });
    assert.equal(dupEmailRes.status, 409);

    const okRes = await fetch(`${baseUrl}/api/me/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({
        displayName: '  Nova Blade  ',
        email: 'updated1@example.com',
        currentPassword: 'Password123!',
        newPassword: 'NewPassword456!',
      }),
    });
    assert.equal(okRes.status, 200);
    const body = await okRes.json();
    assert.equal(body.success, true);
    assert.equal(body.data.user.displayName, 'Nova Blade');
    assert.equal(body.data.user.email, 'updated1@example.com');
    assert.equal(body.data.user.passwordHash, undefined);
  });

  it('rejects wrong password on DELETE /api/me', async () => {
    const res = await fetch(`${baseUrl}/api/me`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ currentPassword: 'WrongPassword!' }),
    });
    assert.equal(res.status, 401);
    assert.equal(stores.users.has(user1Id), true);
    assert.equal(stores.progresses.length, 3);
    assert.equal(stores.quizAttempts.length, 2);
  });

  it('deletes only the owner data across all models, leaves user2 untouched, and blocks deleted JWT and login', async () => {
    const delRes = await fetch(`${baseUrl}/api/me`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user1Token}`,
      },
      body: JSON.stringify({ currentPassword: 'Password123!', confirmation: 'DELETE' }),
    });
    assert.equal(delRes.status, 200);
    const delBody = await delRes.json();
    assert.equal(delBody.success, true);
    assert.equal(delBody.data.deleted, true);

    assert.equal(stores.users.has(user1Id), false);
    assert.equal(stores.users.has(user2Id), true);
    assert.equal(stores.progresses.length, 1);
    assert.equal(stores.progresses[0].user, user2Id);
    assert.equal(stores.quizAttempts.length, 1);
    assert.equal(stores.quizAttempts[0].user, user2Id);

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(meRes.status, 401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'hero1@example.com', password: 'Password123!' }),
    });
    assert.equal(loginRes.status, 401);
  });
});
