import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { QR_TOKEN_PATTERN } from '../../src/lib/qrToken.js';
import { createStaff } from '../helpers/auth.js';
import {
  createAssetType,
  createBlock,
  createDepartment,
  createRoom,
} from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

let cookie;
let acType;
let fanType;
let room204;
let room101;

const api = {
  list: (query = '') => request(app).get(`/api/assets${query}`).set('Cookie', cookie),
  get: (id) => request(app).get(`/api/assets/${id}`).set('Cookie', cookie),
  create: (body) => request(app).post('/api/assets').set('Cookie', cookie).send(body),
  update: (id, body) => request(app).patch(`/api/assets/${id}`).set('Cookie', cookie).send(body),
};

const newAc = (extra = {}) => ({
  name: 'Split air conditioner',
  assetTypeId: acType.id,
  roomId: room204.id,
  ...extra,
});

beforeEach(async () => {
  await resetDb();
  ({ adminCookie: cookie } = await createStaff());
  const hvac = await createDepartment({ code: 'HVAC', name: 'HVAC' });
  const elec = await createDepartment({ code: 'ELEC', name: 'Electrical' });
  acType = await createAssetType({
    name: 'Air conditioner',
    codePrefix: 'AC',
    departmentId: hvac.id,
  });
  fanType = await createAssetType({
    name: 'Ceiling fan',
    codePrefix: 'FAN',
    departmentId: elec.id,
  });
  const block32 = await createBlock({ code: '32', name: 'Block 32' });
  const block33 = await createBlock({ code: '33', name: 'Block 33' });
  room204 = await createRoom({ blockId: block32.id, floor: 2, number: '204' });
  room101 = await createRoom({ blockId: block33.id, floor: 1, number: '101', label: 'Lab' });
});

afterAll(() => prisma.$disconnect());

describe('POST /api/assets', () => {
  test('suggests <prefix>-<block>-<room>-<nn> and counts up', async () => {
    const first = await api.create(newAc());
    expect(first.status).toBe(201);
    expect(first.body.data.assetCode).toBe('AC-32-204-01');
    expect(first.body.data.qrToken).toMatch(QR_TOKEN_PATTERN);

    const second = await api.create(newAc());
    expect(second.body.data.assetCode).toBe('AC-32-204-02');
    expect(second.body.data.qrToken).not.toBe(first.body.data.qrToken);

    const fan = await api.create({ name: 'Fan', assetTypeId: fanType.id, roomId: room204.id });
    expect(fan.body.data.assetCode).toBe('FAN-32-204-01');
  });

  test('stores all fields and returns them in a client-friendly shape', async () => {
    const res = await api.create(
      newAc({
        assetCode: 'ac-32-204-07',
        criticality: 'HIGH',
        installedOn: '2021-03-15',
        warrantyUntil: '2026-03-15',
        replacementCost: 45000.5,
        serviceIntervalDays: 90,
        lastServicedAt: '2026-08-01T00:00:00.000Z',
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      assetCode: 'AC-32-204-07',
      criticality: 'HIGH',
      status: 'OPERATIONAL',
      installedOn: '2021-03-15',
      warrantyUntil: '2026-03-15',
      replacementCost: 45000.5,
      serviceIntervalDays: 90,
      nextServiceDue: '2026-10-30T00:00:00.000Z',
      assetType: { id: acType.id, codePrefix: 'AC' },
      room: { id: room204.id, number: '204', block: { code: '32' } },
    });
  });

  test('duplicate assetCode → 409 CONFLICT', async () => {
    await api.create(newAc({ assetCode: 'AC-32-204-01' }));
    const res = await api.create(newAc({ assetCode: 'AC-32-204-01' }));
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'CONFLICT',
      message: 'A record with this assetCode already exists.',
      details: [{ field: 'assetCode', message: 'Already in use.' }],
    });
  });

  test('bad input → 400 with field details', async () => {
    const res = await api.create(
      newAc({ criticality: 'EXTREME', replacementCost: 10.123, installedOn: '15/03/2021' }),
    );
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    expect(fields).toEqual(['criticality', 'installedOn', 'replacementCost']);
  });

  test('unknown room or asset type → 400 on that field', async () => {
    const res = await api.create(newAc({ roomId: 9999 }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: 'roomId', message: 'Room not found.' }]);
  });
});

describe('GET and PATCH /api/assets', () => {
  test('list with filters', async () => {
    await api.create(newAc());
    await api.create({ name: 'Ceiling fan', assetTypeId: fanType.id, roomId: room204.id });
    await api.create(newAc({ roomId: room101.id }));

    const all = await api.list();
    expect(all.body.meta.total).toBe(3);
    expect(all.body.data.map((a) => a.assetCode)).toEqual([
      'AC-32-204-01',
      'AC-33-101-01',
      'FAN-32-204-01',
    ]);

    expect((await api.list(`?roomId=${room101.id}`)).body.meta.total).toBe(1);
    expect((await api.list(`?blockId=${room204.blockId}`)).body.meta.total).toBe(2);
    expect((await api.list(`?assetTypeId=${fanType.id}`)).body.meta.total).toBe(1);
    expect((await api.list('?q=fan')).body.data.map((a) => a.assetCode)).toEqual(['FAN-32-204-01']);
    expect((await api.list('?q=33-101')).body.meta.total).toBe(1);
    expect((await api.list('?status=RETIRED')).body.meta.total).toBe(0);
  });

  test('get one; unknown id → 404', async () => {
    const created = await api.create(newAc());
    const res = await api.get(created.body.data.id);
    expect(res.status).toBe(200);
    expect(res.body.data.assetCode).toBe('AC-32-204-01');
    expect((await api.get(9999)).status).toBe(404);
  });

  test('retire with status RETIRED; moving room keeps the code', async () => {
    const created = await api.create(newAc());
    const moved = await api.update(created.body.data.id, { roomId: room101.id });
    expect(moved.status).toBe(200);
    expect(moved.body.data.room.id).toBe(room101.id);
    expect(moved.body.data.assetCode).toBe('AC-32-204-01');

    const retired = await api.update(created.body.data.id, { status: 'RETIRED' });
    expect(retired.body.data.status).toBe('RETIRED');
    // Never deleted: it is still listed and can be found by status.
    expect((await api.list('?status=RETIRED')).body.meta.total).toBe(1);
  });

  test('changing to an assetCode already in use → 409', async () => {
    await api.create(newAc());
    const second = await api.create(newAc());
    const res = await api.update(second.body.data.id, { assetCode: 'AC-32-204-01' });
    expect(res.status).toBe(409);
  });

  test('clearing optional fields with null', async () => {
    const created = await api.create(newAc({ replacementCost: 1000, serviceIntervalDays: 30 }));
    const res = await api.update(created.body.data.id, {
      replacementCost: null,
      serviceIntervalDays: null,
    });
    expect(res.body.data).toMatchObject({
      replacementCost: null,
      serviceIntervalDays: null,
      nextServiceDue: null,
    });
  });
});
