import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { createStaff } from '../helpers/auth.js';
import { resetDb } from '../helpers/resetDb.js';

let cookie;

const api = {
  list: (query = '') => request(app).get(`/api/departments${query}`).set('Cookie', cookie),
  create: (body) => request(app).post('/api/departments').set('Cookie', cookie).send(body),
  update: (id, body) =>
    request(app).patch(`/api/departments/${id}`).set('Cookie', cookie).send(body),
};

beforeEach(async () => {
  await resetDb();
  ({ adminCookie: cookie } = await createStaff()); // creates department STAFF
});

afterAll(() => prisma.$disconnect());

describe('/api/departments', () => {
  test('create, list, update and deactivate', async () => {
    const created = await api.create({ code: ' hvac ', name: 'HVAC' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ code: 'HVAC', name: 'HVAC', isActive: true });

    const list = await api.list();
    expect(list.status).toBe(200);
    expect(list.body.data.map((d) => d.code)).toEqual(['HVAC', 'STAFF']);
    expect(list.body.meta).toEqual({ page: 1, pageSize: 20, total: 2 });

    const id = created.body.data.id;
    const renamed = await api.update(id, { name: 'Heating and cooling' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data.name).toBe('Heating and cooling');

    const deactivated = await api.update(id, { isActive: false });
    expect(deactivated.body.data.isActive).toBe(false);
    // Deactivated rows still appear in the list, so they can be turned back on.
    expect((await api.list()).body.meta.total).toBe(2);
  });

  test('pagination follows page and pageSize', async () => {
    await api.create({ code: 'ELEC', name: 'Electrical' });
    const res = await api.list('?page=2&pageSize=1');
    expect(res.body.data.map((d) => d.code)).toEqual(['STAFF']);
    expect(res.body.meta).toEqual({ page: 2, pageSize: 1, total: 2 });
  });

  test('pageSize above 100 → 400', async () => {
    const res = await api.list('?pageSize=101');
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('pageSize');
  });

  test('duplicate code → 409 CONFLICT', async () => {
    const res = await api.create({ code: 'STAFF', name: 'Another' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      details: [{ field: 'code', message: 'Already in use.' }],
    });
  });

  test('missing name and unknown fields → 400 with field details', async () => {
    const res = await api.create({ code: 'NEW', isAdmin: true });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => d.field);
    expect(fields).toContain('name');
  });

  test('empty PATCH → 400', async () => {
    const res = await api.update(1, {});
    expect(res.status).toBe(400);
  });

  test('unknown id → 404, non-numeric id → 400', async () => {
    expect((await api.update(9999, { name: 'X' })).status).toBe(404);
    expect((await api.update('abc', { name: 'X' })).status).toBe(400);
  });
});
