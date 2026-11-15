import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { QR_TOKEN_PATTERN } from '../../src/lib/qrToken.js';
import { createStaff } from '../helpers/auth.js';
import { createBlock } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

let cookie;
let block32;
let block33;

const api = {
  list: (query = '') => request(app).get(`/api/rooms${query}`).set('Cookie', cookie),
  create: (body) => request(app).post('/api/rooms').set('Cookie', cookie).send(body),
  update: (id, body) => request(app).patch(`/api/rooms/${id}`).set('Cookie', cookie).send(body),
};

beforeEach(async () => {
  await resetDb();
  ({ adminCookie: cookie } = await createStaff());
  block32 = await createBlock({ code: '32', name: 'Block 32' });
  block33 = await createBlock({ code: '33', name: 'Block 33' });
});

afterAll(() => prisma.$disconnect());

describe('/api/rooms', () => {
  test('create gives a random qrToken; list, filter, update and deactivate', async () => {
    const created = await api.create({
      blockId: block32.id,
      floor: 2,
      number: '204',
      label: 'Staff room',
    });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      floor: 2,
      number: '204',
      label: 'Staff room',
      isActive: true,
      block: { id: block32.id, code: '32', name: 'Block 32' },
    });
    expect(created.body.data.qrToken).toMatch(QR_TOKEN_PATTERN);

    const other = await api.create({ blockId: block33.id, floor: 1, number: '101', label: 'Lab' });
    expect(other.body.data.qrToken).not.toBe(created.body.data.qrToken);

    expect((await api.list()).body.meta.total).toBe(2);
    const filtered = await api.list(`?blockId=${block33.id}`);
    expect(filtered.body.data.map((r) => r.number)).toEqual(['101']);

    const res = await api.update(created.body.data.id, { label: 'Faculty room', isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ label: 'Faculty room', isActive: false });
    // The token does not change on update.
    expect(res.body.data.qrToken).toBe(created.body.data.qrToken);
  });

  test('the same number in the same block → 409; in another block is fine', async () => {
    await api.create({ blockId: block32.id, floor: 2, number: '204', label: 'A' });
    const dup = await api.create({ blockId: block32.id, floor: 2, number: '204', label: 'B' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.details.map((d) => d.field)).toEqual(['blockId', 'number']);

    const elsewhere = await api.create({
      blockId: block33.id,
      floor: 2,
      number: '204',
      label: 'C',
    });
    expect(elsewhere.status).toBe(201);
  });

  test('a qrToken in the body is rejected → 400', async () => {
    const res = await api.create({
      blockId: block32.id,
      floor: 1,
      number: '101',
      label: 'Lab',
      qrToken: 'aaaaaaaaaa',
    });
    expect(res.status).toBe(400);
  });

  test('unknown blockId → 400 on that field', async () => {
    const res = await api.create({ blockId: 9999, floor: 1, number: '101', label: 'Lab' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: 'blockId', message: 'Block not found.' }]);
  });
});
