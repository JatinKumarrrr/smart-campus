import { afterAll, afterEach, beforeEach, describe, expect, jest, test } from '@jest/globals';
import cookieParser from 'cookie-parser';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../../src/app.js';
import { asyncHandler } from '../../src/lib/asyncHandler.js';
import { passwords } from '../../src/lib/passwords.js';
import { prisma } from '../../src/lib/prisma.js';
import { createErrorHandler, notFoundHandler } from '../../src/middleware/errorHandler.js';
import { loginStore } from '../../src/middleware/rateLimits.js';
import { requireAuth } from '../../src/middleware/requireAuth.js';
import { requireRole } from '../../src/middleware/requireRole.js';
import { createDepartment, createUser, TEST_PASSWORD } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

const INVALID_LOGIN_BODY = {
  error: { code: 'UNAUTHENTICATED', message: 'Invalid email or password.', details: [] },
};

let admin;
let technician;
let department;

function login(email, password = TEST_PASSWORD, server = app) {
  return request(server).post('/api/auth/login').send({ email, password });
}

function authCookie(res) {
  return (res.headers['set-cookie'] ?? []).find((c) => c.startsWith('sc_token='));
}

beforeEach(async () => {
  await resetDb();
  loginStore.resetAll();
  department = await createDepartment();
  admin = await createUser({ email: 'admin@campus.test', name: 'Admin', role: 'ADMIN' });
  technician = await createUser({
    email: 'hvac@campus.test',
    name: 'HVAC Tech',
    role: 'TECHNICIAN',
    departmentId: department.id,
  });
  await createUser({
    email: 'inactive@campus.test',
    name: 'Former Tech',
    role: 'TECHNICIAN',
    departmentId: department.id,
    isActive: false,
  });
});

afterEach(() => jest.restoreAllMocks());
afterAll(() => prisma.$disconnect());

describe('POST /api/auth/login', () => {
  test('success returns the user and sets an httpOnly, SameSite=Lax, 8h cookie', async () => {
    const res = await login('admin@campus.test');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: {
        id: admin.id,
        name: 'Admin',
        email: 'admin@campus.test',
        role: 'ADMIN',
        department: null,
      },
    });
    const cookie = authCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Max-Age=28800/);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).not.toMatch(/Secure/); // only in production
  });

  test('the token is HS256 and expires in 8 hours', async () => {
    const res = await login('admin@campus.test');
    const token = authCookie(res).split(';')[0].split('=')[1];
    const { header, payload } = jwt.decode(token, { complete: true });

    expect(header.alg).toBe('HS256');
    expect(payload.sub).toBe(String(admin.id));
    expect(payload.exp - payload.iat).toBe(8 * 60 * 60);
  });

  test('email is matched case-insensitively and trimmed', async () => {
    const res = await login('  ADMIN@Campus.Test ');
    expect(res.status).toBe(200);
  });

  test('a technician login includes their department', async () => {
    const res = await login('hvac@campus.test');
    expect(res.status).toBe(200);
    expect(res.body.data.department).toEqual({ id: department.id, code: 'HVAC', name: 'HVAC' });
  });

  test('wrong password returns 401 with the generic message and no cookie', async () => {
    const res = await login('admin@campus.test', 'wrong-password');

    expect(res.status).toBe(401);
    expect(res.body).toEqual(INVALID_LOGIN_BODY);
    expect(authCookie(res)).toBeUndefined();
  });

  test('inactive user returns 401 even with the right password', async () => {
    const res = await login('inactive@campus.test');

    expect(res.status).toBe(401);
    expect(res.body).toEqual(INVALID_LOGIN_BODY);
    expect(authCookie(res)).toBeUndefined();
  });

  test('unknown email and wrong password give identical error bodies', async () => {
    const unknown = await login('nobody@campus.test', 'whatever-password');
    const wrong = await login('admin@campus.test', 'whatever-password');

    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
    expect(unknown.text).toBe(wrong.text);
  });

  test('every failure path runs exactly one bcrypt check (similar timing)', async () => {
    const verify = jest.spyOn(passwords, 'verify');

    for (const [email, password] of [
      ['nobody@campus.test', 'whatever-password'],
      ['admin@campus.test', 'wrong-password'],
      ['inactive@campus.test', TEST_PASSWORD],
    ]) {
      verify.mockClear();
      const res = await login(email, password);
      expect(res.status).toBe(401);
      expect(verify).toHaveBeenCalledTimes(1);
    }
  });

  test.each([
    ['missing body', {}],
    ['bad email', { email: 'not-an-email', password: 'x' }],
    ['empty password', { email: 'admin@campus.test', password: '' }],
    ['email over 200 characters', { email: `${'a'.repeat(190)}@campus.test`, password: 'x' }],
  ])('%s returns 400 VALIDATION_ERROR', async (_label, body) => {
    const res = await request(app).post('/api/auth/login').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('the 11th attempt in 15 minutes returns 429 RATE_LIMITED', async () => {
    for (let i = 0; i < 10; i += 1) {
      const res = await login('admin@campus.test', 'wrong-password');
      expect(res.status).toBe(401);
    }

    const res = await login('admin@campus.test');

    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many login attempts. Please try again later.',
        details: [],
      },
    });
  });
});

describe('password hash is never returned', () => {
  test('not in the login or /me responses', async () => {
    const { passwordHash } = await prisma.user.findUnique({ where: { id: admin.id } });
    const loginRes = await login('admin@campus.test');
    const meRes = await request(app).get('/api/auth/me').set('Cookie', authCookie(loginRes));

    for (const res of [loginRes, meRes]) {
      expect(res.status).toBe(200);
      expect(res.text).not.toContain('passwordHash');
      expect(res.text).not.toContain(passwordHash);
      expect(res.text).not.toContain(TEST_PASSWORD);
    }
  });
});

describe('GET /api/auth/me', () => {
  test('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('returns the current user with a valid cookie', async () => {
    const loginRes = await login('hvac@campus.test');
    const res = await request(app).get('/api/auth/me').set('Cookie', authCookie(loginRes));

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: {
        id: technician.id,
        name: 'HVAC Tech',
        email: 'hvac@campus.test',
        role: 'TECHNICIAN',
        department: { id: department.id, code: 'HVAC', name: 'HVAC' },
      },
    });
  });

  test('returns 401 for a tampered token', async () => {
    const token = authCookie(await login('admin@campus.test'))
      .split(';')[0]
      .slice('sc_token='.length);
    const [header, , signature] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: String(admin.id), role: 'ADMIN' }),
    ).toString('base64url');

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `sc_token=${header}.${forgedPayload}.${signature}`);
    expect(res.status).toBe(401);
  });

  test('returns 401 for an expired token', async () => {
    const token = jwt.sign({ role: 'ADMIN' }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      subject: String(admin.id),
      expiresIn: -10,
    });

    const res = await request(app).get('/api/auth/me').set('Cookie', `sc_token=${token}`);
    expect(res.status).toBe(401);
  });

  test('returns 401 for an unsigned (alg "none") token', async () => {
    const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
    const token = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({ sub: String(admin.id) })}.`;

    const res = await request(app).get('/api/auth/me').set('Cookie', `sc_token=${token}`);
    expect(res.status).toBe(401);
  });

  test('returns 401 once the user is deactivated, even with a valid token', async () => {
    const cookie = authCookie(await login('hvac@campus.test'));
    await prisma.user.update({ where: { id: technician.id }, data: { isActive: false } });

    const res = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  test('clears the cookie', async () => {
    const res = await request(app).post('/api/auth/logout');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { loggedOut: true } });
    const cookie = authCookie(res);
    expect(cookie).toMatch(/^sc_token=;/);
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  test('after logout, /me returns 401', async () => {
    const agent = request.agent(app);
    await agent
      .post('/api/auth/login')
      .send({ email: 'admin@campus.test', password: TEST_PASSWORD });
    expect((await agent.get('/api/auth/me')).status).toBe(200);

    await agent.post('/api/auth/logout');

    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('requireRole', () => {
  const guarded = express();
  guarded.use(cookieParser());
  guarded.get('/admin-only', asyncHandler(requireAuth), requireRole('ADMIN'), (req, res) =>
    res.json({ data: { ok: true } }),
  );
  guarded.use(notFoundHandler);
  guarded.use(createErrorHandler({ exposeStack: false }));

  test('returns 403 FORBIDDEN for a technician', async () => {
    const cookie = authCookie(await login('hvac@campus.test'));

    const res = await request(guarded).get('/admin-only').set('Cookie', cookie);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({
      error: { code: 'FORBIDDEN', message: 'You do not have permission to do this.', details: [] },
    });
  });

  test('lets an admin through', async () => {
    const cookie = authCookie(await login('admin@campus.test'));

    const res = await request(guarded).get('/admin-only').set('Cookie', cookie);
    expect(res.status).toBe(200);
  });

  test('returns 401 (not 403) when not logged in', async () => {
    const res = await request(guarded).get('/admin-only');
    expect(res.status).toBe(401);
  });
});

describe('cookie in production', () => {
  test('is marked Secure', async () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    jest.resetModules();
    try {
      const { default: productionApp } = await import('../../src/app.js');

      const res = await login('admin@campus.test', TEST_PASSWORD, productionApp);

      expect(res.status).toBe(200);
      expect(authCookie(res)).toMatch(/Secure/);
    } finally {
      process.env.NODE_ENV = original;
      jest.resetModules();
    }
  });
});
