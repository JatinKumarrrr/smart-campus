import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { createStaff } from '../helpers/auth.js';
import { createDepartment } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

let cookie;
let hvac;

const api = {
  list: () => request(app).get('/api/asset-types').set('Cookie', cookie),
  create: (body) => request(app).post('/api/asset-types').set('Cookie', cookie).send(body),
  update: (id, body) =>
    request(app).patch(`/api/asset-types/${id}`).set('Cookie', cookie).send(body),
};

beforeEach(async () => {
  await resetDb();
  ({ adminCookie: cookie } = await createStaff());
  hvac = await createDepartment({ code: 'HVAC', name: 'HVAC' });
});

afterAll(() => prisma.$disconnect());

describe('/api/asset-types', () => {
  test('create, list and update', async () => {
    const created = await api.create({
      name: 'Air conditioner',
      codePrefix: 'ac',
      departmentId: hvac.id,
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'Air conditioner',
      codePrefix: 'AC',
      department: { id: hvac.id, code: 'HVAC', name: 'HVAC' },
    });

    const list = await api.list();
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta.total).toBe(1);

    const elec = await createDepartment({ code: 'ELEC', name: 'Electrical' });
    const moved = await api.update(created.body.data.id, { departmentId: elec.id });
    expect(moved.status).toBe(200);
    expect(moved.body.data.department.code).toBe('ELEC');
  });

  test('duplicate codePrefix → 409', async () => {
    await api.create({ name: 'Air conditioner', codePrefix: 'AC', departmentId: hvac.id });
    const res = await api.create({ name: 'Another AC', codePrefix: 'AC', departmentId: hvac.id });
    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual([{ field: 'codePrefix', message: 'Already in use.' }]);
  });

  test('unknown departmentId → 400 on that field', async () => {
    const res = await api.create({ name: 'Fan', codePrefix: 'FAN', departmentId: 9999 });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'departmentId', message: 'Department not found.' },
    ]);
  });

  test('there is no deactivate: isActive is rejected → 400', async () => {
    const created = await api.create({ name: 'Fan', codePrefix: 'FAN', departmentId: hvac.id });
    const res = await api.update(created.body.data.id, { isActive: false });
    expect(res.status).toBe(400);
  });
});
