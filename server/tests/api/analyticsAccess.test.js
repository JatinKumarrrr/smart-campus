import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { cookieFor, createStaff } from '../helpers/auth.js';
import { createAsset, createUser } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

// SDLC §7 / §15: Admin may use every analytics route; a technician may read one asset's risk
// but not the ranking lists. No login → 401.
let staff;
let asset;
let inactiveCookie;

function get(path, cookie) {
  const req = request(app).get(path);
  return cookie ? req.set('Cookie', cookie) : req;
}

beforeAll(async () => {
  await resetDb();
  staff = await createStaff();
  asset = await createAsset();
  const inactive = await createUser({ email: 'gone@campus.test', isActive: false });
  inactiveCookie = cookieFor(inactive);
});

afterAll(() => prisma.$disconnect());

const routes = () => [
  { path: `/api/analytics/assets/${asset.id}/risk`, technician: 200 },
  { path: '/api/analytics/at-risk', technician: 403 },
  { path: '/api/analytics/at-risk?limit=5', technician: 403 },
  { path: '/api/analytics/repeat-failures', technician: 403 },
];

describe.each([0, 1, 2, 3])('analytics route %#', (index) => {
  test('no login → 401', async () => {
    const res = await get(routes()[index].path);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('deactivated user → 401', async () => {
    const res = await get(routes()[index].path, inactiveCookie);
    expect(res.status).toBe(401);
  });

  test('admin → 200', async () => {
    const res = await get(routes()[index].path, staff.adminCookie);
    expect(res.status).toBe(200);
  });

  test('technician → as in the permission matrix', async () => {
    const { path, technician } = routes()[index];
    const res = await get(path, staff.technicianCookie);
    expect(res.status).toBe(technician);
    if (technician === 403) expect(res.body.error.code).toBe('FORBIDDEN');
  });
});

describe('technician and bad input', () => {
  test('technician gets 403 on a list even with a bad limit (role checked before input)', async () => {
    const res = await get('/api/analytics/at-risk?limit=999', staff.technicianCookie);
    expect(res.status).toBe(403);
  });

  test('technician on an unknown asset → 404', async () => {
    const res = await get('/api/analytics/assets/999999/risk', staff.technicianCookie);
    expect(res.status).toBe(404);
  });

  test('no login on a bad id → 401 (login checked before input)', async () => {
    const res = await get('/api/analytics/assets/abc/risk');
    expect(res.status).toBe(401);
  });
});
