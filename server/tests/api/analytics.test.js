import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { getAtRisk } from '../../src/services/analyticsService.js';
import { CAVEAT } from '../../src/services/costService.js';
import { score } from '../../src/services/riskService.js';
import { createStaff } from '../helpers/auth.js';
import { createAsset, createAssetType, createRoom, createTicket } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

// Planted cases built with factories (seed v2 with planted cases is P3-T3). Dates are relative
// to the real clock, because the endpoints use "now" at request time. Planted tickets are
// resolved, so their scores do not drift while the test runs.
const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY);

let staff;
let assetType;
let room;

function get(path, cookie = staff.adminCookie) {
  return request(app).get(path).set('Cookie', cookie);
}

async function addAsset(assetCode, overrides = {}) {
  return createAsset({ assetCode, assetTypeId: assetType.id, roomId: room.id, ...overrides });
}

async function addTicket(asset, { created, resolved = null, issueType = 'NOT_WORKING', status }) {
  return createTicket({
    assetId: asset.id,
    issueType,
    status: status ?? (resolved === null ? 'IN_PROGRESS' : 'CLOSED'),
    createdAt: ago(created),
    resolvedAt: resolved === null ? null : ago(resolved),
  });
}

// HIGH, 4 tickets, quick returns, 7 open days: F 100, S 100, P 100, D 50 → 90, High.
async function plantHot() {
  const asset = await addAsset('AC-32-204-01', { criticality: 'HIGH' });
  for (const [created, resolved] of [
    [60, 58],
    [40, 38],
    [20, 18],
    [10, 9],
  ]) {
    await addTicket(asset, { created, resolved });
  }
  return asset;
}

// MEDIUM, 3 tickets of different issue types: frequency flag only.
async function plantFrequencyOnly() {
  const asset = await addAsset('FAN-32-204-01', { criticality: 'MEDIUM' });
  await addTicket(asset, { created: 70, resolved: 69, issueType: 'NOT_WORKING' });
  await addTicket(asset, { created: 50, resolved: 49, issueType: 'NOISE_OR_SMELL' });
  await addTicket(asset, { created: 30, resolved: 29, issueType: 'OTHER' });
  return asset;
}

// LOW, 2 tickets of one issue type, the second 19 days after the first was repaired.
async function plantQuickReturnOnly() {
  const asset = await addAsset('LT-32-204-01', { criticality: 'LOW' });
  await addTicket(asset, { created: 50, resolved: 49 });
  await addTicket(asset, { created: 30, resolved: 29 });
  return asset;
}

beforeEach(async () => {
  await resetDb();
  staff = await createStaff();
  assetType = await createAssetType();
  room = await createRoom();
});

afterAll(() => prisma.$disconnect());

describe('GET /api/analytics/assets/:id/risk', () => {
  test('returns asset, risk, recurrence and repair-vs-replace', async () => {
    const asset = await plantHot();
    const res = await get(`/api/analytics/assets/${asset.id}/risk`);

    expect(res.status).toBe(200);
    const { data } = res.body;
    expect(Object.keys(data).sort()).toEqual([
      'asset',
      'recurrence',
      'repairVsReplace',
      'risk',
      'tickets',
    ]);
    expect(data.asset).toEqual({
      id: asset.id,
      assetCode: 'AC-32-204-01',
      name: asset.name,
      criticality: 'HIGH',
      status: 'OPERATIONAL',
      room: { id: room.id, number: '204', block: { id: room.blockId, code: '32' } },
    });
    expect(data.risk.score).toBe(90);
    expect(data.risk.band).toBe('High');
    expect(data.risk.factors).toEqual({ F: 100, S: 100, P: 100, D: 50 });
    expect(data.risk.reasons.map((r) => r.factor)).toEqual(['F', 'S', 'P', 'D']);
    expect(data.risk.reasons[0].text).toBe('4 tickets in the last 90 days');
    expect(data.recurrence.flagged).toBe(true);
    expect(data.recurrence.frequency).toMatchObject({ fired: true, count: 4 });
    expect(data.recurrence.quickRecurrence.fired).toBe(true);
    expect(data.recurrence.reasons[1]).toMatch(/^NOT_WORKING returned \d+ days? after repair on /);
    expect(data.repairVsReplace).toMatchObject({
      flag: 'NO_ESTIMATE',
      replacementCost: null,
      caveat: CAVEAT,
    });
    expect(res.body.meta).toBeUndefined();
  });

  test('matches riskService.score for the same data', async () => {
    const asset = await plantHot();
    await addTicket(asset, { created: 5, resolved: 4, issueType: 'OTHER', status: 'REJECTED' });

    const res = await get(`/api/analytics/assets/${asset.id}/risk`);
    const tickets = await prisma.ticket.findMany({ where: { assetId: asset.id } });
    const expected = score({ criticality: 'HIGH', tickets, now: new Date() });

    expect(res.status).toBe(200);
    expect(res.body.data.risk).toEqual(JSON.parse(JSON.stringify(expected)));
  });

  test('repair-vs-replace uses every log and the replacement cost', async () => {
    const asset = await addAsset('AC-32-204-02', { replacementCost: '10000.00' });
    const old = await addTicket(asset, { created: 400, resolved: 399 });
    const recent = await addTicket(asset, { created: 10, resolved: 9 });
    const log = (ticket, partsCost, labourCost) =>
      prisma.maintenanceLog.create({
        data: {
          ticketId: ticket.id,
          technicianId: staff.technician.id,
          diagnosis: 'Compressor fault',
          workPerformed: 'Replaced capacitor',
          outcome: 'REPAIRED',
          partsCost,
          labourCost,
        },
      });
    await log(old, '4000.00', '1000.00');
    await log(recent, null, null);

    const res = await get(`/api/analytics/assets/${asset.id}/risk`);

    expect(res.body.data.repairVsReplace).toMatchObject({
      lifetimeCost: 5000,
      replacementCost: 10000,
      flag: 'REVIEW',
      logCount: 2,
      logsMissingCost: 1,
    });
  });

  test('a RETIRED asset still answers', async () => {
    const asset = await addAsset('AC-32-204-03', { status: 'RETIRED' });
    const res = await get(`/api/analytics/assets/${asset.id}/risk`);
    expect(res.status).toBe(200);
    expect(res.body.data.asset.status).toBe('RETIRED');
  });

  test('unknown asset → 404', async () => {
    const res = await get('/api/analytics/assets/999999/risk');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test.each(['abc', '0', '-1', '2.5'])('bad id %s → 400', async (id) => {
    const res = await get(`/api/analytics/assets/${id}/risk`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/analytics/at-risk', () => {
  test('ranks by score, highest first, with factors and reasons', async () => {
    const hot = await plantHot();
    const freq = await plantFrequencyOnly();
    const quick = await plantQuickReturnOnly();
    const quiet = await addAsset('PRJ-32-204-01', { criticality: 'LOW' });

    const res = await get('/api/analytics/at-risk');

    expect(res.status).toBe(200);
    expect(res.body.meta).toBeUndefined();
    const rows = res.body.data;
    expect(rows.map((r) => r.asset.id)).toEqual([hot.id, quick.id, freq.id, quiet.id]);
    expect(rows.map((r) => r.score)).toEqual([90, 48, 46, 8]);
    expect(rows[0]).toEqual({
      asset: expect.objectContaining({ assetCode: 'AC-32-204-01', criticality: 'HIGH' }),
      score: 90,
      band: 'High',
      factors: { F: 100, S: 100, P: 100, D: 50 },
      reasons: expect.arrayContaining([{ factor: 'F', text: '4 tickets in the last 90 days' }]),
    });
    expect(rows[0].asset.room).toEqual({
      id: room.id,
      number: '204',
      block: { id: room.blockId, code: '32' },
    });
    expect(rows[3]).toMatchObject({ band: 'Low', factors: { F: 0, S: 30, P: 0, D: 0 } });
    expect(rows[3].reasons).toEqual([{ factor: 'S', text: 'Criticality LOW' }]);
  });

  test('ties are broken by assetCode', async () => {
    // Created in reverse code order, so creation order cannot give the right answer.
    await addAsset('FAN-32-204-03', { criticality: 'MEDIUM' });
    await addAsset('FAN-32-204-02', { criticality: 'MEDIUM' });
    await addAsset('FAN-32-204-01', { criticality: 'MEDIUM' });

    const res = await get('/api/analytics/at-risk');

    expect(res.body.data.map((r) => r.score)).toEqual([15, 15, 15]);
    expect(res.body.data.map((r) => r.asset.assetCode)).toEqual([
      'FAN-32-204-01',
      'FAN-32-204-02',
      'FAN-32-204-03',
    ]);
  });

  test('lists only active assets; rejected tickets never count', async () => {
    const retired = await addAsset('AC-32-204-09', { criticality: 'HIGH', status: 'RETIRED' });
    for (const created of [40, 30, 20, 10])
      await addTicket(retired, { created, resolved: created - 1 });
    const rejectedOnly = await addAsset('AC-32-204-08', { criticality: 'HIGH' });
    for (const created of [40, 30, 20, 10]) {
      await addTicket(rejectedOnly, { created, status: 'REJECTED' });
    }
    const repairing = await addAsset('AC-32-204-07', {
      criticality: 'LOW',
      status: 'UNDER_MAINTENANCE',
    });

    const res = await get('/api/analytics/at-risk');

    const codes = res.body.data.map((r) => r.asset.assetCode);
    expect(codes).toEqual(['AC-32-204-08', 'AC-32-204-07']);
    expect(res.body.data[0]).toMatchObject({ score: 25, factors: { F: 0, P: 0, D: 0 } });
    expect(res.body.data[1].asset.id).toBe(repairing.id);
  });

  test('an earlier ticket created before the window still makes a quick return', async () => {
    // A: created 110 days ago, repaired 100 days ago. B: 85 days ago, 15 days after the repair.
    const asset = await addAsset('AC-32-204-05', { criticality: 'HIGH' });
    await addTicket(asset, { created: 110, resolved: 100 });
    await addTicket(asset, { created: 85, resolved: 84 });

    const [list, single] = await Promise.all([
      get('/api/analytics/at-risk'),
      get(`/api/analytics/assets/${asset.id}/risk`),
    ]);

    expect(list.body.data[0].factors.P).toBe(100);
    expect(list.body.data[0].score).toBe(single.body.data.risk.score);
    expect(list.body.data[0].factors).toEqual(single.body.data.risk.factors);
    expect(list.body.data[0].reasons).toEqual(single.body.data.risk.reasons);
  });

  test('every listed score matches the single-asset endpoint', async () => {
    await plantHot();
    await plantFrequencyOnly();
    await plantQuickReturnOnly();

    const list = await get('/api/analytics/at-risk');
    for (const row of list.body.data) {
      const single = await get(`/api/analytics/assets/${row.asset.id}/risk`);
      expect(row.score).toBe(single.body.data.risk.score);
      expect(row.factors).toEqual(single.body.data.risk.factors);
    }
  });

  describe('limit', () => {
    beforeEach(async () => {
      for (let n = 1; n <= 12; n += 1) await addAsset(`FAN-32-204-${String(n).padStart(2, '0')}`);
    });

    test('defaults to 10', async () => {
      const res = await get('/api/analytics/at-risk');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(10);
    });

    test('limit=3 returns 3, the top 3', async () => {
      const res = await get('/api/analytics/at-risk?limit=3');
      expect(res.body.data.map((r) => r.asset.assetCode)).toEqual([
        'FAN-32-204-01',
        'FAN-32-204-02',
        'FAN-32-204-03',
      ]);
    });

    test('limit=50 is allowed and returns every asset there is', async () => {
      const res = await get('/api/analytics/at-risk?limit=50');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(12);
    });

    test.each(['0', '51', '-1', 'abc', '2.5', ''])('limit=%s → 400', async (limit) => {
      const res = await get(`/api/analytics/at-risk?limit=${limit}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details[0].field).toBe('limit');
    });
  });

  test('loads all tickets in one query, whatever the number of assets', async () => {
    await plantHot();
    await plantFrequencyOnly();
    await plantQuickReturnOnly();
    for (let n = 1; n <= 5; n += 1) {
      const asset = await addAsset(`PRJ-32-204-0${n}`);
      await addTicket(asset, { created: 10 + n, resolved: 9 });
    }

    const calls = { asset: 0, ticket: 0 };
    const countingDb = {
      asset: {
        findMany: (args) => {
          calls.asset += 1;
          return prisma.asset.findMany(args);
        },
      },
      ticket: {
        findMany: (args) => {
          calls.ticket += 1;
          return prisma.ticket.findMany(args);
        },
      },
    };

    const rows = await getAtRisk(50, new Date(), countingDb);

    expect(rows).toHaveLength(8);
    expect(calls).toEqual({ asset: 1, ticket: 1 });
  });
});

describe('GET /api/analytics/repeat-failures', () => {
  test('lists flagged assets with reasons, most tickets first', async () => {
    const hot = await plantHot();
    const freq = await plantFrequencyOnly();
    const quick = await plantQuickReturnOnly();
    await addAsset('PRJ-32-204-01');

    const res = await get('/api/analytics/repeat-failures');

    expect(res.status).toBe(200);
    expect(res.body.meta).toBeUndefined();
    const rows = res.body.data;
    expect(rows.map((r) => r.asset.id)).toEqual([hot.id, freq.id, quick.id]);
    expect(Object.keys(rows[0]).sort()).toEqual([
      'asset',
      'flagged',
      'frequency',
      'quickRecurrence',
      'reasons',
    ]);
    expect(rows.every((r) => r.flagged)).toBe(true);

    expect(rows[1]).toMatchObject({
      asset: { assetCode: 'FAN-32-204-01' },
      frequency: { fired: true, count: 3, threshold: 3, windowDays: 90 },
      quickRecurrence: { fired: false, returns: [] },
      reasons: ['3 tickets in the last 90 days'],
    });
    expect(rows[2]).toMatchObject({
      asset: { assetCode: 'LT-32-204-01' },
      frequency: { fired: false, count: 2 },
      quickRecurrence: { fired: true },
    });
    expect(rows[2].reasons).toHaveLength(1);
    expect(rows[2].reasons[0]).toMatch(/^NOT_WORKING returned 19 days after repair on \d+ \w{3}$/);
  });

  test('ties are broken by assetCode', async () => {
    for (const code of ['FAN-32-204-02', 'FAN-32-204-01']) {
      const asset = await addAsset(code);
      for (const [created, type] of [
        [30, 'NOT_WORKING'],
        [20, 'NOISE_OR_SMELL'],
        [10, 'OTHER'],
      ]) {
        await addTicket(asset, { created, resolved: created - 1, issueType: type });
      }
    }
    const res = await get('/api/analytics/repeat-failures');
    expect(res.body.data.map((r) => r.asset.assetCode)).toEqual(['FAN-32-204-01', 'FAN-32-204-02']);
  });

  test('leaves out retired assets and rejected tickets', async () => {
    const retired = await addAsset('AC-32-204-09', { status: 'RETIRED' });
    const rejected = await addAsset('AC-32-204-08');
    for (const created of [30, 20, 10]) {
      await addTicket(retired, { created, resolved: created - 1 });
      await addTicket(rejected, { created, status: 'REJECTED' });
    }
    const res = await get('/api/analytics/repeat-failures');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  test('tickets older than the window do not flag', async () => {
    const asset = await addAsset('AC-32-204-06');
    for (const created of [150, 130, 95]) {
      await addTicket(asset, { created, resolved: created - 1, issueType: 'NOISE_OR_SMELL' });
    }
    const res = await get('/api/analytics/repeat-failures');
    expect(res.body.data).toEqual([]);
  });
});
