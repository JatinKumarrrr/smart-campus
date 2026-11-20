import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { createStaff } from '../helpers/auth.js';
import {
  createAsset,
  createAssetType,
  createReport,
  createRoom,
  createTicket,
} from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

// The additive fields of GET /api/analytics/assets/:id/risk for the asset page (P3-T4,
// decision 0021): `tickets`, risk.details.ticketIds, recurrence.frequency.ticketIds and the
// per-ticket costs. The P3-T2 behaviour is covered by analytics.test.js.
const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY);

let staff;
let asset;

function get(path, cookie = staff.adminCookie) {
  return request(app).get(path).set('Cookie', cookie);
}

async function addTicket({ created, resolved = null, issueType = 'NOT_WORKING', ...rest }) {
  return createTicket({
    assetId: asset.id,
    issueType,
    status: rest.status ?? (resolved === null ? 'IN_PROGRESS' : 'CLOSED'),
    createdAt: ago(created),
    resolvedAt: resolved === null ? null : ago(resolved),
    ...rest,
  });
}

async function addLog(ticket, { partsCost = null, labourCost = null }) {
  return prisma.maintenanceLog.create({
    data: {
      ticketId: ticket.id,
      technicianId: staff.technician.id,
      diagnosis: 'Fault',
      workPerformed: 'Fixed',
      outcome: 'REPAIRED',
      partsCost,
      labourCost,
    },
  });
}

beforeEach(async () => {
  await resetDb();
  staff = await createStaff();
  const assetType = await createAssetType();
  const room = await createRoom();
  asset = await createAsset({
    assetCode: 'AC-32-204-01',
    assetTypeId: assetType.id,
    roomId: room.id,
    criticality: 'HIGH',
    replacementCost: '10000.00',
  });
});

afterAll(() => prisma.$disconnect());

describe('GET /api/analytics/assets/:id/risk: asset page fields', () => {
  test('tickets: whole history newest first, with per-ticket cost and safe fields only', async () => {
    const old = await addTicket({ created: 150, resolved: 149 });
    const rejected = await addTicket({ created: 60, resolved: null, status: 'REJECTED' });
    const recent = await addTicket({ created: 20, resolved: 18 });
    const open = await addTicket({ created: 2, assignedToId: staff.technician.id });
    await addLog(recent, { partsCost: '1200.50', labourCost: '300.00' });
    await addLog(recent, {});
    await addLog(old, { labourCost: '99.50' });

    const res = await get(`/api/analytics/assets/${asset.id}/risk`);
    expect(res.status).toBe(200);
    const { tickets } = res.body.data;

    expect(tickets.map((t) => t.id)).toEqual([open.id, recent.id, rejected.id, old.id]);
    expect(Object.keys(tickets[0]).sort()).toEqual(
      [
        'assignedToId',
        'closedAt',
        'cost',
        'createdAt',
        'id',
        'issueType',
        'logCount',
        'logsMissingCost',
        'priority',
        'reference',
        'resolvedAt',
        'status',
      ].sort(),
    );
    expect(tickets[0]).toMatchObject({ assignedToId: staff.technician.id, cost: 0, logCount: 0 });
    expect(tickets[1]).toMatchObject({ cost: 1500.5, logCount: 2, logsMissingCost: 1 });
    expect(tickets[3]).toMatchObject({ cost: 99.5, logCount: 1, logsMissingCost: 0 });

    const { repairVsReplace } = res.body.data;
    expect(repairVsReplace.lifetimeCost).toBe(1600);
    expect(repairVsReplace.missingCostTicketIds).toEqual([recent.id]);
    expect(repairVsReplace.byTicket.map((t) => t.ticketId).sort()).toEqual(
      [old.id, recent.id].sort(),
    );
  });

  test('never includes reporter name, email or tracking code anywhere', async () => {
    const ticket = await addTicket({ created: 5 });
    const report = await createReport(ticket, {
      reporterName: 'Priya Reporter',
      reporterEmail: 'priya.reporter@example.test',
    });

    for (const cookie of [staff.adminCookie, staff.technicianCookie]) {
      const res = await get(`/api/analytics/assets/${asset.id}/risk`, cookie);
      expect(res.status).toBe(200);
      const body = JSON.stringify(res.body);
      expect(body).not.toContain('Priya Reporter');
      expect(body).not.toContain('priya.reporter@example.test');
      expect(body).not.toContain(report.trackingCode);
      expect(body).not.toMatch(/reporterName|reporterEmail|trackingCode|reports/);
      for (const row of res.body.data.tickets) {
        expect(row).not.toHaveProperty('reporterName');
        expect(row).not.toHaveProperty('reporterEmail');
        expect(row).not.toHaveProperty('trackingCode');
      }
    }
  });

  test('ticket ids behind F, D and the frequency flag', async () => {
    await addTicket({ created: 150, resolved: 149 }); // outside the window
    const a = await addTicket({ created: 60, resolved: 58 });
    const b = await addTicket({ created: 40, resolved: 38, issueType: 'OTHER' });
    await addTicket({ created: 30, resolved: null, status: 'REJECTED' });
    const c = await addTicket({ created: 20, resolved: 19, issueType: 'NOISE_OR_SMELL' });

    const res = await get(`/api/analytics/assets/${asset.id}/risk`);
    const { risk, recurrence } = res.body.data;

    expect(risk.details.ticketIds).toEqual([a.id, b.id, c.id]);
    expect(risk.details.openDaysByTicket).toEqual([
      { ticketId: a.id, openDays: 2 },
      { ticketId: b.id, openDays: 2 },
      { ticketId: c.id, openDays: 1 },
    ]);
    expect(risk.weights).toEqual({ F: 0.35, S: 0.25, P: 0.2, D: 0.2 });
    expect(recurrence.frequency).toMatchObject({ fired: true, count: 3 });
    expect(recurrence.frequency.ticketIds).toEqual([a.id, b.id, c.id]);
  });

  test('a technician reads the same history (read-only endpoint)', async () => {
    const t = await addTicket({ created: 3 });
    const res = await get(`/api/analytics/assets/${asset.id}/risk`, staff.technicianCookie);
    expect(res.status).toBe(200);
    expect(res.body.data.tickets.map((row) => row.id)).toEqual([t.id]);
  });

  test('no history: empty tickets list', async () => {
    const res = await get(`/api/analytics/assets/${asset.id}/risk`);
    expect(res.status).toBe(200);
    expect(res.body.data.tickets).toEqual([]);
    expect(res.body.data.repairVsReplace.byTicket).toEqual([]);
  });
});
