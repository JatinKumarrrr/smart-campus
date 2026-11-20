import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { cookieFor, createStaff } from '../helpers/auth.js';
import { createBlock, createUser } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

// SDLC §7 / §15: the dashboard routes are Admin only. No login → 401, technician → 403,
// deactivated user → 401. Login and role are checked before the input.
let staff;
let block;
let inactiveCookie;

function get(path, cookie) {
  const req = request(app).get(path);
  return cookie ? req.set('Cookie', cookie) : req;
}

beforeAll(async () => {
  await resetDb();
  staff = await createStaff();
  block = await createBlock();
  const inactive = await createUser({ email: 'gone@campus.test', isActive: false });
  inactiveCookie = cookieFor(inactive);
});

afterAll(() => prisma.$disconnect());

const routes = () => [
  '/api/analytics/overview',
  '/api/analytics/overview?from=2026-11-01&to=2026-11-15',
  '/api/analytics/trend',
  '/api/analytics/trend?weeks=4',
  `/api/analytics/heatmap?blockId=${block.id}`,
];

describe.each([0, 1, 2, 3, 4])('dashboard route %#', (index) => {
  test('no login → 401', async () => {
    const res = await get(routes()[index]);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('deactivated user → 401', async () => {
    const res = await get(routes()[index], inactiveCookie);
    expect(res.status).toBe(401);
  });

  test('technician → 403', async () => {
    const res = await get(routes()[index], staff.technicianCookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('admin → 200', async () => {
    const res = await get(routes()[index], staff.adminCookie);
    expect(res.status).toBe(200);
  });
});

describe('login and role come before input checks', () => {
  test.each([
    '/api/analytics/overview?from=bad',
    '/api/analytics/trend?weeks=0',
    '/api/analytics/heatmap?blockId=abc',
  ])('%s: no login → 401, technician → 403', async (path) => {
    expect((await get(path)).status).toBe(401);
    expect((await get(path, staff.technicianCookie)).status).toBe(403);
    expect((await get(path, staff.adminCookie)).status).toBe(400);
  });
});
