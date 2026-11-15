import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { prisma } from '../../src/lib/prisma.js';
import { createStaff } from '../helpers/auth.js';
import { createAsset, createBlock, createRoom } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

let staff;
let block;
let room;
let asset;

function get(path, cookie) {
  const req = request(app).get(path);
  return cookie ? req.set('Cookie', cookie) : req;
}

beforeEach(async () => {
  await resetDb();
  staff = await createStaff();
  block = await createBlock();
  room = await createRoom({ blockId: block.id });
  asset = await createAsset({ roomId: room.id });
});

afterAll(() => prisma.$disconnect());

describe('GET /api/rooms/:id/qr', () => {
  test('returns the room URL and a PNG data URL', async () => {
    const res = await get(`/api/rooms/${room.id}/qr`, staff.adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.url).toBe(`${env.PUBLIC_APP_URL}/r/${room.qrToken}`);
    expect(res.body.data.url).toContain(room.qrToken);
    expect(res.body.data.pngDataUrl.startsWith('data:image/png')).toBe(true);
  });

  test('unknown id → 404', async () => {
    const res = await get('/api/rooms/999999/qr', staff.adminCookie);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('a bad id → 400', async () => {
    const res = await get('/api/rooms/abc/qr', staff.adminCookie);
    expect(res.status).toBe(400);
  });
});

describe('GET /api/assets/:id/qr', () => {
  test('returns the asset URL and a PNG data URL', async () => {
    const res = await get(`/api/assets/${asset.id}/qr`, staff.adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.url).toBe(`${env.PUBLIC_APP_URL}/a/${asset.qrToken}`);
    expect(res.body.data.url).toContain(asset.qrToken);
    expect(res.body.data.pngDataUrl.startsWith('data:image/png')).toBe(true);
  });

  test('a retired asset still has a QR (only the sheet leaves it out)', async () => {
    await prisma.asset.update({ where: { id: asset.id }, data: { status: 'RETIRED' } });
    const res = await get(`/api/assets/${asset.id}/qr`, staff.adminCookie);
    expect(res.status).toBe(200);
  });

  test('unknown id → 404', async () => {
    const res = await get('/api/assets/999999/qr', staff.adminCookie);
    expect(res.status).toBe(404);
  });
});

describe('GET /api/blocks/:id/qr-sheet', () => {
  test('lists the block, its rooms and their assets, each with url and pngDataUrl', async () => {
    const res = await get(`/api/blocks/${block.id}/qr-sheet`, staff.adminCookie);
    expect(res.status).toBe(200);

    const { data } = res.body;
    expect(data.block).toEqual({ id: block.id, code: '32', name: 'Block 32' });
    expect(data.rooms).toHaveLength(1);

    const [sheetRoom] = data.rooms;
    expect(sheetRoom).toMatchObject({
      id: room.id,
      floor: 2,
      number: '204',
      label: 'Staff room',
      url: `${env.PUBLIC_APP_URL}/r/${room.qrToken}`,
    });
    expect(sheetRoom.pngDataUrl.startsWith('data:image/png')).toBe(true);
    expect(sheetRoom).not.toHaveProperty('qrToken');

    expect(sheetRoom.assets).toHaveLength(1);
    expect(sheetRoom.assets[0]).toMatchObject({
      id: asset.id,
      assetCode: 'AC-32-204-01',
      name: 'Split air conditioner',
      url: `${env.PUBLIC_APP_URL}/a/${asset.qrToken}`,
    });
    expect(sheetRoom.assets[0].pngDataUrl.startsWith('data:image/png')).toBe(true);
  });

  test('leaves out retired assets and inactive rooms', async () => {
    await createAsset({
      assetCode: 'AC-32-204-02',
      name: 'Retired air conditioner',
      status: 'RETIRED',
      roomId: room.id,
      assetTypeId: asset.assetTypeId,
    });
    const inactiveRoom = await createRoom({ blockId: block.id, number: '205', isActive: false });
    await createAsset({
      assetCode: 'AC-32-205-01',
      roomId: inactiveRoom.id,
      assetTypeId: asset.assetTypeId,
    });

    const res = await get(`/api/blocks/${block.id}/qr-sheet`, staff.adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.rooms.map((r) => r.number)).toEqual(['204']);
    expect(res.body.data.rooms[0].assets.map((a) => a.assetCode)).toEqual(['AC-32-204-01']);
  });

  test('keeps only this block, ordered by floor then room number', async () => {
    const otherBlock = await createBlock({ code: '33', name: 'Block 33' });
    await createRoom({ blockId: otherBlock.id, number: '101', floor: 1 });
    await createRoom({ blockId: block.id, number: '101', floor: 1 });

    const res = await get(`/api/blocks/${block.id}/qr-sheet`, staff.adminCookie);
    expect(res.body.data.rooms.map((r) => r.number)).toEqual(['101', '204']);
  });

  test('a block with no rooms → empty rooms list', async () => {
    const empty = await createBlock({ code: '40', name: 'Block 40' });
    const res = await get(`/api/blocks/${empty.id}/qr-sheet`, staff.adminCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.rooms).toEqual([]);
  });

  test('unknown id → 404', async () => {
    const res = await get('/api/blocks/999999/qr-sheet', staff.adminCookie);
    expect(res.status).toBe(404);
  });
});

describe('access (Admin only)', () => {
  const paths = () => [
    `/api/rooms/${room.id}/qr`,
    `/api/assets/${asset.id}/qr`,
    `/api/blocks/${block.id}/qr-sheet`,
  ];

  test('no login → 401 on all three', async () => {
    for (const path of paths()) {
      const res = await get(path);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });

  test('technician → 403 on all three', async () => {
    for (const path of paths()) {
      const res = await get(path, staff.technicianCookie);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });
});
