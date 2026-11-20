import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { publicReadStore } from '../../src/middleware/rateLimits.js';
import {
  createAsset,
  createAssetType,
  createBlock,
  createReport,
  createRoom,
  createTicket,
} from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

let block;
let room;
let assetType;
let asset;

const get = (path) => request(app).get(path);

function expectNoReporterData(res) {
  const text = JSON.stringify(res.body);
  expect(text).not.toContain('reporterName');
  expect(text).not.toContain('reporterEmail');
  expect(text).not.toContain('Secret Reporter');
  expect(text).not.toContain('secret.reporter@example.com');
}

// Minutes ago, so "newest" is not left to insert order.
const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000);

beforeEach(async () => {
  await resetDb();
  publicReadStore.resetAll();
  block = await createBlock();
  room = await createRoom({ blockId: block.id });
  assetType = await createAssetType();
  asset = await createAsset({ roomId: room.id, assetTypeId: assetType.id });
});

afterAll(() => prisma.$disconnect());

describe('GET /api/public/rooms/:qrToken', () => {
  test('returns the room, block and assets with open-issue counts', async () => {
    const fan = await createAsset({
      roomId: room.id,
      assetTypeId: assetType.id,
      assetCode: 'AC-32-204-02',
      name: 'Second AC',
    });
    await createAsset({
      roomId: room.id,
      assetTypeId: assetType.id,
      assetCode: 'AC-32-204-03',
      status: 'RETIRED',
    });
    await createTicket({ assetId: asset.id, status: 'SUBMITTED' });
    await createTicket({ assetId: asset.id, status: 'IN_PROGRESS', issueType: 'WATER_LEAK' });
    await createTicket({ assetId: asset.id, status: 'CLOSED' });
    await createTicket({ assetId: fan.id, status: 'REJECTED' });

    const res = await get(`/api/public/rooms/${room.qrToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.room).toEqual({
      id: room.id,
      floor: 2,
      number: '204',
      label: 'Staff room',
    });
    expect(res.body.data.block).toEqual({ id: block.id, code: '32', name: 'Block 32' });
    expect(res.body.data.assets.map((a) => [a.assetCode, a.openIssueCount])).toEqual([
      ['AC-32-204-01', 2],
      ['AC-32-204-02', 0],
    ]);
    expect(res.body.data.assets[0]).toEqual({
      id: asset.id,
      assetCode: 'AC-32-204-01',
      name: 'Split air conditioner',
      status: 'OPERATIONAL',
      qrToken: asset.qrToken,
      assetType: { id: assetType.id, name: 'Air conditioner' },
      openIssueCount: 2,
    });
  });

  test("sends each asset's qrToken but not its criticality", async () => {
    const res = await get(`/api/public/rooms/${room.qrToken}`);
    expect(res.body.data.assets[0].qrToken).toBe(asset.qrToken);
    expect(res.body.data.assets[0]).not.toHaveProperty('criticality');
    expect(res.body.data.room).not.toHaveProperty('qrToken');
  });

  test('unknown token → 404', async () => {
    const res = await get('/api/public/rooms/abcdefghjk');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('inactive room → 404', async () => {
    await prisma.room.update({ where: { id: room.id }, data: { isActive: false } });
    const res = await get(`/api/public/rooms/${room.qrToken}`);
    expect(res.status).toBe(404);
  });

  test('room in an inactive block → 404', async () => {
    await prisma.block.update({ where: { id: block.id }, data: { isActive: false } });
    const res = await get(`/api/public/rooms/${room.qrToken}`);
    expect(res.status).toBe(404);
  });

  test.each(['short', 'ABCDEFGHJK', 'abcdefghi1', 'abcdefghjkm'])(
    'bad token %s → 400',
    async (t) => {
      const res = await get(`/api/public/rooms/${t}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    },
  );
});

describe('GET /api/public/assets/:qrToken', () => {
  test('returns the asset, its place and only its open tickets, newest first', async () => {
    const older = await createTicket({
      assetId: asset.id,
      reference: 'SC-2026-0001',
      status: 'ASSIGNED',
      createdAt: minutesAgo(60),
    });
    const newer = await createTicket({
      assetId: asset.id,
      reference: 'SC-2026-0002',
      issueType: 'WATER_LEAK',
      status: 'SUBMITTED',
      createdAt: minutesAgo(5),
    });
    await createReport(newer);
    for (const status of ['RESOLVED', 'CLOSED', 'REJECTED']) {
      await createTicket({ assetId: asset.id, status });
    }

    const res = await get(`/api/public/assets/${asset.qrToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.asset).toEqual({
      id: asset.id,
      assetCode: 'AC-32-204-01',
      name: 'Split air conditioner',
      status: 'OPERATIONAL',
      assetType: { id: assetType.id, name: 'Air conditioner' },
    });
    expect(res.body.data.room).toEqual({
      id: room.id,
      floor: 2,
      number: '204',
      label: 'Staff room',
    });
    expect(res.body.data.block).toEqual({ id: block.id, code: '32', name: 'Block 32' });
    expect(res.body.data.openTickets).toEqual([
      {
        reference: 'SC-2026-0002',
        issueType: 'WATER_LEAK',
        status: 'SUBMITTED',
        createdAt: newer.createdAt.toISOString(),
      },
      {
        reference: 'SC-2026-0001',
        issueType: 'NOT_WORKING',
        status: 'ASSIGNED',
        createdAt: older.createdAt.toISOString(),
      },
    ]);
    expectNoReporterData(res);
  });

  test('UNDER_MAINTENANCE and OUT_OF_SERVICE assets are shown', async () => {
    for (const status of ['UNDER_MAINTENANCE', 'OUT_OF_SERVICE']) {
      await prisma.asset.update({ where: { id: asset.id }, data: { status } });
      const res = await get(`/api/public/assets/${asset.qrToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.asset.status).toBe(status);
    }
  });

  test('RETIRED asset → 404', async () => {
    await prisma.asset.update({ where: { id: asset.id }, data: { status: 'RETIRED' } });
    const res = await get(`/api/public/assets/${asset.qrToken}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('asset in an inactive room or block → 404', async () => {
    await prisma.room.update({ where: { id: room.id }, data: { isActive: false } });
    expect((await get(`/api/public/assets/${asset.qrToken}`)).status).toBe(404);
    await prisma.room.update({ where: { id: room.id }, data: { isActive: true } });
    await prisma.block.update({ where: { id: block.id }, data: { isActive: false } });
    expect((await get(`/api/public/assets/${asset.qrToken}`)).status).toBe(404);
  });

  test('unknown token → 404', async () => {
    const res = await get('/api/public/assets/abcdefghjk');
    expect(res.status).toBe(404);
  });

  test('a room token is not an asset token → 404', async () => {
    const res = await get(`/api/public/assets/${room.qrToken}`);
    expect(res.status).toBe(404);
  });

  test('bad token → 400', async () => {
    const res = await get('/api/public/assets/not-a-token');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/public/search', () => {
  test('returns at most 20 results, ordered by asset code', async () => {
    for (let i = 2; i <= 26; i += 1) {
      await createAsset({
        roomId: room.id,
        assetTypeId: assetType.id,
        assetCode: `AC-32-204-${String(i).padStart(2, '0')}`,
      });
    }
    const res = await get('/api/public/search?q=AC-32');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(20);
    expect(res.body.data[0].assetCode).toBe('AC-32-204-01');
    expect(res.body.data[19].assetCode).toBe('AC-32-204-20');
    expect(res.body).not.toHaveProperty('meta');
  });

  test('result shape', async () => {
    const res = await get('/api/public/search?q=ac-32-204-01');
    expect(res.body.data).toEqual([
      {
        id: asset.id,
        assetCode: 'AC-32-204-01',
        name: 'Split air conditioner',
        qrToken: asset.qrToken,
        assetType: { id: assetType.id, name: 'Air conditioner' },
        room: { floor: 2, number: '204' },
        block: { code: '32', name: 'Block 32' },
      },
    ]);
  });

  describe('matches by', () => {
    let other;
    beforeEach(async () => {
      const otherBlock = await createBlock({ code: '33', name: 'Library' });
      const otherRoom = await createRoom({ blockId: otherBlock.id, number: '110' });
      other = await createAsset({
        roomId: otherRoom.id,
        assetTypeId: assetType.id,
        assetCode: 'AC-33-110-01',
      });
    });

    test.each([
      ['asset code (any case)', 'ac-33'],
      ['room number', '110'],
      ['block code', '33'],
      ['block name', 'libr'],
    ])('%s', async (_label, q) => {
      const res = await get(`/api/public/search?q=${encodeURIComponent(q)}`);
      expect(res.status).toBe(200);
      expect(res.body.data.map((a) => a.id)).toEqual([other.id]);
    });
  });

  test('no match → empty list', async () => {
    const res = await get('/api/public/search?q=zzz');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  test('leaves out RETIRED assets and assets in inactive rooms or blocks', async () => {
    await createAsset({
      roomId: room.id,
      assetTypeId: assetType.id,
      assetCode: 'AC-32-204-09',
      status: 'RETIRED',
    });
    const hiddenRoom = await createRoom({ blockId: block.id, number: '205', isActive: false });
    await createAsset({
      roomId: hiddenRoom.id,
      assetTypeId: assetType.id,
      assetCode: 'AC-32-205-01',
    });
    const hiddenBlock = await createBlock({ code: '34', name: 'Block 34', isActive: false });
    const roomInHiddenBlock = await createRoom({ blockId: hiddenBlock.id, number: '101' });
    await createAsset({
      roomId: roomInHiddenBlock.id,
      assetTypeId: assetType.id,
      assetCode: 'AC-34-101-01',
    });

    const res = await get('/api/public/search?q=AC');
    expect(res.body.data.map((a) => a.assetCode)).toEqual(['AC-32-204-01']);
  });

  test('never returns reporter data', async () => {
    await createReport(await createTicket({ assetId: asset.id }));
    expectNoReporterData(await get('/api/public/search?q=AC'));
  });

  test.each([
    ['missing q', ''],
    ['empty q', '?q='],
    ['blank q', '?q=%20%20'],
    ['q over 50 characters', `?q=${'a'.repeat(51)}`],
    ['q given twice', '?q=a&q=b'],
  ])('%s → 400', async (_label, query) => {
    const res = await get(`/api/public/search${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/public/duplicate-check', () => {
  const check = (assetId, issueType) =>
    get(`/api/public/duplicate-check?assetId=${assetId}&issueType=${issueType}`);

  test('suggests the most recent open same-type ticket and lists other open issues', async () => {
    await createTicket({
      assetId: asset.id,
      reference: 'SC-2026-0001',
      status: 'IN_PROGRESS',
      createdAt: minutesAgo(120),
    });
    const newest = await createTicket({
      assetId: asset.id,
      reference: 'SC-2026-0002',
      status: 'ASSIGNED',
      createdAt: minutesAgo(10),
    });
    await createReport(newest);
    // Newer, same type, but not open: never suggested.
    await createTicket({ assetId: asset.id, status: 'RESOLVED', createdAt: minutesAgo(1) });
    const leak = await createTicket({
      assetId: asset.id,
      reference: 'SC-2026-0003',
      issueType: 'WATER_LEAK',
      status: 'SUBMITTED',
      createdAt: minutesAgo(30),
    });
    await createTicket({ assetId: asset.id, issueType: 'OTHER', status: 'CLOSED' });

    const res = await check(asset.id, 'NOT_WORKING');
    expect(res.status).toBe(200);
    expect(res.body.data.suggestedTicket).toEqual({
      id: newest.id,
      reference: 'SC-2026-0002',
      issueType: 'NOT_WORKING',
      status: 'ASSIGNED',
      createdAt: newest.createdAt.toISOString(),
    });
    expect(res.body.data.otherOpenIssues).toEqual([
      {
        id: leak.id,
        reference: 'SC-2026-0003',
        issueType: 'WATER_LEAK',
        status: 'SUBMITTED',
        createdAt: leak.createdAt.toISOString(),
      },
    ]);
    expectNoReporterData(res);
  });

  test('no open same-type ticket → suggestedTicket null', async () => {
    await createTicket({ assetId: asset.id, status: 'CLOSED' });
    await createTicket({ assetId: asset.id, status: 'REJECTED' });
    await createTicket({ assetId: asset.id, issueType: 'WATER_LEAK' });
    const res = await check(asset.id, 'NOT_WORKING');
    expect(res.status).toBe(200);
    expect(res.body.data.suggestedTicket).toBeNull();
    expect(res.body.data.otherOpenIssues.map((t) => t.issueType)).toEqual(['WATER_LEAK']);
  });

  test('tickets on another asset are ignored', async () => {
    const other = await createAsset({
      roomId: room.id,
      assetTypeId: assetType.id,
      assetCode: 'AC-32-204-02',
    });
    await createTicket({ assetId: other.id });
    await createTicket({ assetId: other.id, issueType: 'WATER_LEAK' });
    const res = await check(asset.id, 'NOT_WORKING');
    expect(res.body.data).toEqual({ suggestedTicket: null, otherOpenIssues: [] });
  });

  test('RETIRED asset → 404', async () => {
    await prisma.asset.update({ where: { id: asset.id }, data: { status: 'RETIRED' } });
    const res = await check(asset.id, 'NOT_WORKING');
    expect(res.status).toBe(404);
  });

  test('asset in an inactive room → 404', async () => {
    await prisma.room.update({ where: { id: room.id }, data: { isActive: false } });
    expect((await check(asset.id, 'NOT_WORKING')).status).toBe(404);
  });

  test('unknown asset → 404', async () => {
    const res = await check(999999, 'NOT_WORKING');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test.each([
    ['missing assetId', '?issueType=NOT_WORKING'],
    ['assetId not a number', '?assetId=abc&issueType=NOT_WORKING'],
    ['assetId zero', '?assetId=0&issueType=NOT_WORKING'],
    ['missing issueType', '?assetId=1'],
    ['unknown issueType', '?assetId=1&issueType=BROKEN'],
    ['lower-case issueType', '?assetId=1&issueType=not_working'],
  ])('%s → 400', async (_label, query) => {
    const res = await get(`/api/public/duplicate-check${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('public endpoints need no login', () => {
  test('room, asset, search and duplicate-check answer without a cookie', async () => {
    const paths = [
      `/api/public/rooms/${room.qrToken}`,
      `/api/public/assets/${asset.qrToken}`,
      '/api/public/search?q=AC',
      `/api/public/duplicate-check?assetId=${asset.id}&issueType=OTHER`,
    ];
    for (const path of paths) {
      expect((await get(path)).status).toBe(200);
    }
  });
});
