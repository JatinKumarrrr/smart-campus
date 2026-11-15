import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { createStaff } from '../helpers/auth.js';
import { resetDb } from '../helpers/resetDb.js';

let cookie;

const api = {
  list: () => request(app).get('/api/blocks').set('Cookie', cookie),
  create: (body) => request(app).post('/api/blocks').set('Cookie', cookie).send(body),
  update: (id, body) => request(app).patch(`/api/blocks/${id}`).set('Cookie', cookie).send(body),
};

beforeEach(async () => {
  await resetDb();
  ({ adminCookie: cookie } = await createStaff());
});

afterAll(() => prisma.$disconnect());

describe('/api/blocks', () => {
  test('create, list, update and deactivate', async () => {
    const created = await api.create({ code: '32', name: 'Block 32' });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ code: '32', name: 'Block 32', isActive: true });

    await api.create({ code: '33', name: 'Block 33' });
    const list = await api.list();
    expect(list.body.data.map((b) => b.code)).toEqual(['32', '33']);
    expect(list.body.meta.total).toBe(2);

    const res = await api.update(created.body.data.id, {
      name: 'Engineering block',
      isActive: false,
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Engineering block', isActive: false });
  });

  test('duplicate code → 409', async () => {
    await api.create({ code: '32', name: 'Block 32' });
    const res = await api.create({ code: '32', name: 'Again' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  test('a code with a dash is rejected (it would break asset codes) → 400', async () => {
    const res = await api.create({ code: '32-A', name: 'Bad' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('code');
  });
});
