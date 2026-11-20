import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { getOverview, getTrend } from '../../src/services/analyticsService.js';
import { defaultRange } from '../../src/services/kpiService.js';
import { createStaff } from '../helpers/auth.js';
import {
  createAsset,
  createAssetType,
  createBlock,
  createReport,
  createRoom,
  createTicket,
} from '../helpers/factories.js';
import { EXPECTED, LOGS, NOW, RANGE, REPORTS, TICKETS } from '../helpers/kpiFixture.js';
import { resetDb } from '../helpers/resetDb.js';

// The hand-built fixture from tests/helpers/kpiFixture.js, written to the test database. The
// loaders must give exactly the answers worked out by hand for the pure function.
const ist = (text) => new Date(`${text.replace(' ', 'T')}:00+05:30`);

let staff;
let assetType;
let block32;
let heatBlock;
const rooms = {};

function get(path, cookie = staff.adminCookie) {
  return request(app).get(path).set('Cookie', cookie);
}

async function writeFixture() {
  const room = await createRoom({ blockId: block32.id, number: '204' });
  const assets = new Map();
  const tickets = new Map();
  for (const { key, asset: group, ...row } of TICKETS) {
    const assetKey = group ?? key;
    if (!assets.has(assetKey)) {
      assets.set(
        assetKey,
        await createAsset({
          assetCode: `AC-32-204-${assetKey}`,
          assetTypeId: assetType.id,
          roomId: room.id,
        }),
      );
    }
    tickets.set(key, await createTicket({ ...row, assetId: assets.get(assetKey).id }));
  }
  for (const { ticket, linkType, createdAt } of REPORTS) {
    await createReport(tickets.get(ticket), { linkType, createdAt });
  }
  for (const { ticket, partsCost, labourCost, createdAt } of LOGS) {
    await prisma.maintenanceLog.create({
      data: {
        ticketId: tickets.get(ticket).id,
        technicianId: staff.technician.id,
        diagnosis: 'Checked it',
        workPerformed: 'Fixed it',
        outcome: 'REPAIRED',
        partsCost,
        labourCost,
        createdAt,
      },
    });
  }
}

// A separate block for the heatmap (period 1–15 Jan 2026): 101 (2 tickets in the period, on both
// edges, plus 1 rejected), 102 (inactive, 1 ticket at 00:00 IST the day after), 201 (none).
async function writeHeatBlock() {
  heatBlock = await createBlock({ code: 'HM', name: 'Heat block' });
  rooms.r101 = await createRoom({ blockId: heatBlock.id, floor: 1, number: '101', label: 'Class' });
  rooms.r102 = await createRoom({
    blockId: heatBlock.id,
    floor: 1,
    number: '102',
    label: 'Office',
    isActive: false,
  });
  rooms.r201 = await createRoom({ blockId: heatBlock.id, floor: 2, number: '201', label: 'Lab' });
  const a101 = await createAsset({
    assetCode: 'AC-HM-101-01',
    assetTypeId: assetType.id,
    roomId: rooms.r101.id,
  });
  const a102 = await createAsset({
    assetCode: 'AC-HM-102-01',
    assetTypeId: assetType.id,
    roomId: rooms.r102.id,
  });
  const far = ist('2099-01-01 00:00');
  // January 2026: outside the overview period, the trend weeks and the 90-day window, and all
  // closed or rejected, so the fixture's hand answers above are not disturbed.
  const t = (asset, status, created, resolved, issueType = 'NOT_WORKING') =>
    createTicket({ assetId: asset.id, issueType, status, createdAt: ist(created), resolvedAt: resolved ? ist(resolved) : null, dueAt: far }); // prettier-ignore
  await t(a101, 'CLOSED', '2026-01-01 00:00', '2026-01-02 00:00');
  await t(a101, 'CLOSED', '2026-01-15 23:59', '2026-01-16 10:00', 'OTHER');
  await t(a101, 'REJECTED', '2026-01-05 10:00', null, 'WATER_LEAK');
  await t(a102, 'CLOSED', '2026-01-16 00:00', '2026-01-17 00:00');
}

beforeAll(async () => {
  await resetDb();
  staff = await createStaff();
  assetType = await createAssetType({ departmentId: staff.department.id });
  block32 = await createBlock({ code: '32', name: 'Block 32' });
  await writeFixture();
  await writeHeatBlock();
});

afterAll(() => prisma.$disconnect());

describe('overview: the hand-built fixture from the database', () => {
  test('every KPI matches the hand calculation', async () => {
    const result = await getOverview(RANGE, NOW);
    expect(result.kpis).toEqual(EXPECTED);
    expect(result.period).toEqual({
      from: '2026-11-01',
      to: '2026-11-15',
      start: new Date('2026-10-31T18:30:00.000Z'),
      end: new Date('2026-11-15T18:30:00.000Z'),
    });
    expect(result.asOf).toEqual(NOW);
  });

  test('a range with no activity → zero counts, null averages and rates', async () => {
    const { kpis } = await getOverview({ from: '2025-01-01', to: '2025-01-31' }, NOW);
    expect(kpis).toEqual({
      ...EXPECTED,
      meanTimeToResolveHours: null,
      slaMetRate: { met: 0, resolved: 0, rate: null },
      reopenRate: { reopened: 0, resolved: 0, rate: null },
      duplicateReportsLinked: 0,
      maintenanceSpend: { total: 0, logCount: 0, logsMissingCost: 0 },
    });
  });

  test('no per-ticket queries: a fixed number of queries whatever the data size', async () => {
    const calls = {};
    const counting = (model) =>
      new Proxy(prisma[model], {
        get(target, method) {
          return (args) => {
            calls[`${model}.${String(method)}`] = (calls[`${model}.${String(method)}`] ?? 0) + 1;
            return target[method](args);
          };
        },
      });
    const db = {
      ticket: counting('ticket'),
      report: counting('report'),
      maintenanceLog: counting('maintenanceLog'),
      asset: counting('asset'),
    };
    await getOverview(RANGE, NOW, db);
    expect(calls).toEqual({
      'ticket.findMany': 2,
      'report.findMany': 1,
      'maintenanceLog.findMany': 1,
      'asset.findMany': 1,
    });
    for (const key of Object.keys(calls)) delete calls[key];
    await getTrend(12, NOW, db);
    expect(calls).toEqual({ 'ticket.findMany': 1 });
  });

  test('GET /overview with the range returns the period KPIs over HTTP', async () => {
    const res = await get(`/api/analytics/overview?from=${RANGE.from}&to=${RANGE.to}`);
    expect(res.status).toBe(200);
    const { kpis, period } = res.body.data;
    expect(period).toEqual({
      from: '2026-11-01',
      to: '2026-11-15',
      start: '2026-10-31T18:30:00.000Z',
      end: '2026-11-15T18:30:00.000Z',
    });
    // Period KPIs do not depend on the clock; open count only on status.
    expect(kpis).toMatchObject({
      openTickets: EXPECTED.openTickets,
      meanTimeToResolveHours: EXPECTED.meanTimeToResolveHours,
      slaMetRate: EXPECTED.slaMetRate,
      reopenRate: EXPECTED.reopenRate,
      duplicateReportsLinked: EXPECTED.duplicateReportsLinked,
      maintenanceSpend: EXPECTED.maintenanceSpend,
    });
    expect(Object.keys(kpis).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  test('no dates → the last 30 days in IST, today included', async () => {
    const res = await get('/api/analytics/overview');
    expect(res.status).toBe(200);
    const { from, to } = res.body.data.period;
    const expected = defaultRange(new Date(res.body.data.asOf));
    expect({ from, to }).toEqual(expected);
  });

  test('a 366-day range is allowed', async () => {
    const res = await get('/api/analytics/overview?from=2025-11-20&to=2026-11-20');
    expect(res.status).toBe(200);
  });

  test.each([
    ['from=2026-11-01', 'to'],
    ['to=2026-11-15', 'from'],
    ['from=2026-02-30&to=2026-03-05', 'from'],
    ['from=2026-11-01&to=2026-13-01', 'to'],
    ['from=abc&to=2026-11-15', 'from'],
    ['from=2026-11-1&to=2026-11-15', 'from'],
    ['from=&to=', 'from'],
    ['from=2026-11-15&to=2026-11-01', 'to'],
    ['from=2025-11-19&to=2026-11-20', 'to'],
  ])('?%s → 400 on %s', async (query, field) => {
    const res = await get(`/api/analytics/overview?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe(field);
  });
});

describe('trend', () => {
  test('weeks bucket the fixture by IST week, REJECTED left out', async () => {
    const { weeks } = await getTrend(12, NOW);
    expect(weeks).toHaveLength(12);
    expect(weeks[0].weekStart).toBe('2026-08-31');
    // Week of 9 Nov: T8 (15 Nov 10:00) and T9 created; T4 is REJECTED.
    expect(weeks[10]).toEqual({ weekStart: '2026-11-09', created: 2, resolved: 0 });
    // Week of 16 Nov: T1, T2, T3 created; T8 resolved at 00:00 IST on Monday 16 Nov.
    expect(weeks[11]).toEqual({ weekStart: '2026-11-16', created: 3, resolved: 1 });
    const total = (field) => weeks.reduce((sum, w) => sum + w[field], 0);
    expect(total('created')).toBe(14);
    expect(total('resolved')).toBe(10);
  });

  test('GET /trend defaults to 12 weeks', async () => {
    const res = await get('/api/analytics/trend');
    expect(res.status).toBe(200);
    expect(res.body.data.weeks).toHaveLength(12);
    expect(Object.keys(res.body.data.weeks[0]).sort()).toEqual([
      'created',
      'resolved',
      'weekStart',
    ]);
  });

  test.each(['1', '4', '52'])('weeks=%s → that many weeks', async (weeks) => {
    const res = await get(`/api/analytics/trend?weeks=${weeks}`);
    expect(res.status).toBe(200);
    expect(res.body.data.weeks).toHaveLength(Number(weeks));
  });

  test.each(['0', '53', '-1', 'abc', '2.5', ''])('weeks=%s → 400', async (weeks) => {
    const res = await get(`/api/analytics/trend?weeks=${weeks}`);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('weeks');
  });
});

describe('heatmap', () => {
  test('ticket count per room, every room listed, REJECTED and out-of-range left out', async () => {
    const res = await get(`/api/analytics/heatmap?blockId=${heatBlock.id}&from=2026-01-01&to=2026-01-15`); // prettier-ignore
    expect(res.status).toBe(200);
    expect(res.body.data.block).toEqual({ id: heatBlock.id, code: 'HM', name: 'Heat block' });
    expect(res.body.data.period.from).toBe('2026-01-01');
    expect(res.body.data.rooms).toEqual([
      { id: rooms.r101.id, number: '101', floor: 1, label: 'Class', isActive: true, count: 2 },
      { id: rooms.r102.id, number: '102', floor: 1, label: 'Office', isActive: false, count: 0 },
      { id: rooms.r201.id, number: '201', floor: 2, label: 'Lab', isActive: true, count: 0 },
    ]);
  });

  test('only the chosen block: block 32 counts its own fixture tickets', async () => {
    const res = await get(`/api/analytics/heatmap?blockId=${block32.id}&from=2026-11-01&to=2026-11-15`); // prettier-ignore
    // Created 1–15 Nov and not rejected: T5, T6, T8, T9.
    expect(res.body.data.rooms.map((r) => r.count)).toEqual([4]);
  });

  test('no dates → default range', async () => {
    const res = await get(`/api/analytics/heatmap?blockId=${heatBlock.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.rooms).toHaveLength(3);
  });

  test('unknown block → 404', async () => {
    const res = await get('/api/analytics/heatmap?blockId=999999');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test.each([
    ['', 'blockId'],
    ['blockId=abc', 'blockId'],
    ['blockId=0', 'blockId'],
    ['blockId=1&from=2026-11-01', 'to'],
    ['blockId=1&from=2026-11-15&to=2026-11-01', 'to'],
  ])('?%s → 400 on %s', async (query, field) => {
    const res = await get(`/api/analytics/heatmap?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe(field);
  });
});
