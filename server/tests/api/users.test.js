import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { loginStore } from '../../src/middleware/rateLimits.js';
import { createStaff } from '../helpers/auth.js';
import { resetDb } from '../helpers/resetDb.js';

let staff;

const api = {
  list: (query = '') => request(app).get(`/api/users${query}`).set('Cookie', staff.adminCookie),
  create: (body) => request(app).post('/api/users').set('Cookie', staff.adminCookie).send(body),
  update: (id, body) =>
    request(app).patch(`/api/users/${id}`).set('Cookie', staff.adminCookie).send(body),
};

const newTech = (extra = {}) => ({
  name: 'New Tech',
  email: 'New.Tech@Campus.test',
  password: 'a-long-password',
  role: 'TECHNICIAN',
  departmentId: staff.department.id,
  ...extra,
});

beforeEach(async () => {
  await resetDb();
  loginStore.resetAll();
  staff = await createStaff();
});

afterAll(() => prisma.$disconnect());

describe('/api/users', () => {
  test('create a technician who can then log in; passwordHash is never returned', async () => {
    const created = await api.create(newTech());
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: 'New Tech',
      email: 'new.tech@campus.test',
      role: 'TECHNICIAN',
      isActive: true,
      department: { id: staff.department.id },
    });

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'new.tech@campus.test', password: 'a-long-password' });
    expect(login.status).toBe(200);

    const list = await api.list();
    expect(list.body.meta.total).toBe(3);
    for (const res of [
      created,
      list,
      await api.update(created.body.data.id, { name: 'Renamed' }),
    ]) {
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password/);
    }
  });

  test('stored password is a bcrypt hash, not the plain text', async () => {
    const created = await api.create(newTech());
    const row = await prisma.user.findUnique({ where: { id: created.body.data.id } });
    expect(row.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  test('list filters by role and department', async () => {
    await api.create(newTech());
    expect((await api.list('?role=ADMIN')).body.data.map((u) => u.email)).toEqual([
      'admin@campus.test',
    ]);
    expect((await api.list(`?departmentId=${staff.department.id}`)).body.meta.total).toBe(2);
  });

  test('duplicate email (any case) → 409', async () => {
    const res = await api.create(newTech({ email: 'TECH@campus.test' }));
    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual([{ field: 'email', message: 'Already in use.' }]);
  });

  test('a technician without a department → 400', async () => {
    const res = await api.create(newTech({ departmentId: undefined }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'departmentId', message: 'A technician must have a department.' },
    ]);
  });

  test('clearing a technician department, or making an admin a technician without one → 400', async () => {
    const cleared = await api.update(staff.technician.id, { departmentId: null });
    expect(cleared.status).toBe(400);

    const otherAdmin = await api.create(
      newTech({ email: 'admin2@campus.test', role: 'ADMIN', departmentId: null }),
    );
    expect(otherAdmin.status).toBe(201);
    const promoted = await api.update(otherAdmin.body.data.id, { role: 'TECHNICIAN' });
    expect(promoted.status).toBe(400);

    const withDept = await api.update(otherAdmin.body.data.id, {
      role: 'TECHNICIAN',
      departmentId: staff.department.id,
    });
    expect(withDept.status).toBe(200);
    expect(withDept.body.data.role).toBe('TECHNICIAN');
  });

  test('short password → 400; unknown department → 400', async () => {
    expect((await api.create(newTech({ password: 'short' }))).status).toBe(400);
    const res = await api.create(newTech({ departmentId: 9999 }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0]).toEqual({
      field: 'departmentId',
      message: 'Department not found.',
    });
  });

  test('deactivate another user; they lose access at once', async () => {
    const res = await api.update(staff.technician.id, { isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
    const me = await request(app).get('/api/auth/me').set('Cookie', staff.technicianCookie);
    expect(me.status).toBe(401);
  });

  test('password reset through PATCH', async () => {
    await api.update(staff.technician.id, { password: 'brand-new-password' });
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tech@campus.test', password: 'brand-new-password' });
    expect(login.status).toBe(200);
  });

  describe('self-lockout guard', () => {
    test('an admin cannot deactivate their own account → 409', async () => {
      const res = await api.update(staff.admin.id, { isActive: false });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({
        code: 'CONFLICT',
        message: 'You cannot deactivate your own account.',
      });
    });

    test('an admin cannot change their own role → 409', async () => {
      const res = await api.update(staff.admin.id, {
        role: 'TECHNICIAN',
        departmentId: staff.department.id,
      });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toBe('You cannot change your own role.');
    });

    test('an admin can still edit their own name, and send their current role', async () => {
      const res = await api.update(staff.admin.id, { name: 'Head Admin', role: 'ADMIN' });
      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Head Admin');
    });
  });
});
