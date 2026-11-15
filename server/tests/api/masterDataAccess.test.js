import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { createStaff } from '../helpers/auth.js';
import { createAsset } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

// SDLC §7 and §15: every master-data route is Admin only, except that technicians may read
// the asset list and one asset (decision 0008). Login is checked first, so a valid body is
// not needed to get 401 or 403.
const RESOURCES = ['departments', 'asset-types', 'blocks', 'rooms', 'assets', 'users'];
const CALLS = RESOURCES.flatMap((resource) => [
  ['GET', `/api/${resource}`],
  ['POST', `/api/${resource}`],
  ['PATCH', `/api/${resource}/1`],
]);

// Calls a technician may make: the asset list (decision 0008).
const TECHNICIAN_ALLOWED = ['GET /api/assets'];
const TECHNICIAN_FORBIDDEN = CALLS.filter(
  ([method, path]) => !TECHNICIAN_ALLOWED.includes(`${method} ${path}`),
);

let staff;

function send(method, path, cookie) {
  const req = request(app)[method.toLowerCase()](path);
  if (cookie) req.set('Cookie', cookie);
  return method === 'GET' ? req : req.send({ name: 'x' });
}

beforeEach(async () => {
  await resetDb();
  staff = await createStaff();
});

afterAll(() => prisma.$disconnect());

describe('master data access', () => {
  test.each(CALLS)('%s %s without login → 401', async (method, path) => {
    const res = await send(method, path);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test.each(TECHNICIAN_FORBIDDEN)('%s %s as a technician → 403', async (method, path) => {
    const res = await send(method, path, staff.technicianCookie);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('a cookie with a bad signature → 401', async () => {
    const res = await send('GET', '/api/blocks', `${staff.adminCookie}x`);
    expect(res.status).toBe(401);
  });

  test('a deactivated admin loses access at once → 401', async () => {
    await prisma.user.update({ where: { id: staff.admin.id }, data: { isActive: false } });
    const res = await send('GET', '/api/blocks', staff.adminCookie);
    expect(res.status).toBe(401);
  });

  describe('GET /api/assets (list, also open to technicians, decision 0008)', () => {
    test('without login → 401', async () => {
      const res = await request(app).get('/api/assets');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    test('technician → 200 with the list, filters and paging', async () => {
      const asset = await createAsset();
      const res = await request(app)
        .get('/api/assets?status=OPERATIONAL&q=ac-32&page=1&pageSize=10')
        .set('Cookie', staff.technicianCookie);
      expect(res.status).toBe(200);
      expect(res.body.data.map((row) => row.id)).toEqual([asset.id]);
      expect(res.body.meta).toEqual({ page: 1, pageSize: 10, total: 1 });
    });

    test('technician still cannot create an asset → 403', async () => {
      const asset = await createAsset();
      const res = await request(app)
        .post('/api/assets')
        .set('Cookie', staff.technicianCookie)
        .send({ name: 'New fan', assetTypeId: asset.assetTypeId, roomId: asset.roomId });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(await prisma.asset.count()).toBe(1);
    });
  });

  describe('GET /api/assets/:id (also open to technicians)', () => {
    test('without login → 401', async () => {
      const asset = await createAsset();
      const res = await request(app).get(`/api/assets/${asset.id}`);
      expect(res.status).toBe(401);
    });

    test('technician → 200', async () => {
      const asset = await createAsset();
      const res = await request(app)
        .get(`/api/assets/${asset.id}`)
        .set('Cookie', staff.technicianCookie);
      expect(res.status).toBe(200);
      expect(res.body.data.assetCode).toBe('AC-32-204-01');
    });

    test('technician still cannot change the asset → 403', async () => {
      const asset = await createAsset();
      const res = await request(app)
        .patch(`/api/assets/${asset.id}`)
        .set('Cookie', staff.technicianCookie)
        .send({ status: 'RETIRED' });
      expect(res.status).toBe(403);
    });
  });
});
