import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import { prisma } from '../../src/lib/prisma.js';
import { getAssetHistory } from '../../src/services/assetHistoryService.js';
import { repairVsReplace } from '../../src/services/costService.js';
import { evaluate } from '../../src/services/recurrenceService.js';
import { score } from '../../src/services/riskService.js';
import { createAsset, createTicket, createUser } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

// Runs against smartcampus_test. The loader is the only part of P3-T1 that touches Prisma.
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-20T06:30:00.000Z');
const ago = (days) => new Date(NOW.getTime() - days * DAY);

let asset;
let technician;

async function addTicket({ issueType = 'NOT_WORKING', created, resolved = null, status }) {
  return createTicket({
    assetId: asset.id,
    issueType,
    status: status ?? (resolved === null ? 'IN_PROGRESS' : 'CLOSED'),
    createdAt: ago(created),
    resolvedAt: resolved === null ? null : ago(resolved),
    dueAt: ago(created - 1),
  });
}

async function addLog(ticket, { partsCost = null, labourCost = null, created }) {
  return prisma.maintenanceLog.create({
    data: {
      ticketId: ticket.id,
      technicianId: technician.id,
      diagnosis: 'Compressor fault',
      workPerformed: 'Replaced capacitor',
      outcome: 'REPAIRED',
      partsCost,
      labourCost,
      createdAt: ago(created),
    },
  });
}

beforeEach(async () => {
  await resetDb();
  asset = await createAsset({ criticality: 'HIGH', replacementCost: '40000.00' });
  technician = await createUser({ email: 'tech@campus.test', role: 'TECHNICIAN' });
});

afterAll(() => prisma.$disconnect());

describe('assetHistoryService.getAssetHistory', () => {
  test('returns the asset, its tickets (rejected included) and logs, oldest first', async () => {
    const first = await addTicket({ created: 80, resolved: 78 });
    const rejected = await addTicket({ issueType: 'OTHER', created: 50, status: 'REJECTED' });
    await addLog(first, { partsCost: '1200.50', labourCost: '300.00', created: 79 });

    const history = await getAssetHistory(asset.id, NOW);

    expect(history.asset).toEqual({
      id: asset.id,
      assetCode: 'AC-32-204-01',
      name: 'Split air conditioner',
      criticality: 'HIGH',
      status: 'OPERATIONAL',
      replacementCost: expect.anything(),
    });
    expect(history.asset.replacementCost.toString()).toBe('40000');
    expect(history.tickets.map((t) => t.id)).toEqual([first.id, rejected.id]);
    expect(Object.keys(history.tickets[0]).sort()).toEqual(
      ['createdAt', 'id', 'issueType', 'reference', 'resolvedAt', 'status'].sort(),
    );
    expect(history.logs).toHaveLength(1);
    expect(history.logs[0]).toMatchObject({ ticketId: first.id });
    expect(history.logs[0].partsCost.toString()).toBe('1200.5');
  });

  test('leaves out tickets and logs created after now, and other assets', async () => {
    const past = await addTicket({ created: 10, resolved: 9 });
    const future = await addTicket({ created: -2 });
    await addLog(past, { labourCost: '100', created: 9.5 });
    await addLog(past, { labourCost: '100', created: -1 });
    const other = await createAsset({
      assetCode: 'AC-32-204-02',
      roomId: asset.roomId,
      assetTypeId: asset.assetTypeId,
    });
    await createTicket({ assetId: other.id, createdAt: ago(5) });

    const history = await getAssetHistory(asset.id, NOW);
    expect(history.tickets.map((t) => t.id)).toEqual([past.id]);
    expect(history.tickets.map((t) => t.id)).not.toContain(future.id);
    expect(history.logs).toHaveLength(1);
  });

  test('unknown asset → 404 NOT_FOUND', async () => {
    await expect(getAssetHistory(asset.id + 999, NOW)).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
  });

  test('its output feeds the three services: §14.5 worked example scores 93, High', async () => {
    const t1 = await addTicket({ created: 80, resolved: 78 });
    await addTicket({ created: 66, resolved: 64 });
    await addTicket({ issueType: 'POOR_PERFORMANCE', created: 40, resolved: 37 });
    await addTicket({ issueType: 'PHYSICAL_DAMAGE', created: 20, resolved: 18 });
    await addTicket({ issueType: 'OTHER', created: 30, status: 'REJECTED' });
    await addLog(t1, { partsCost: '15000.00', labourCost: '6000.00', created: 79 });
    await addLog(t1, { created: 78.5 });

    const { asset: a, tickets, logs } = await getAssetHistory(asset.id, NOW);

    const risk = score({ criticality: a.criticality, tickets, now: NOW });
    expect(risk.score).toBe(93);
    expect(risk.band).toBe('High');

    expect(evaluate(tickets, NOW)).toMatchObject({
      flagged: true,
      reasons: [
        '4 tickets in the last 90 days',
        'NOT_WORKING returned 12 days after repair on 3 Sep',
      ],
    });

    const cost = repairVsReplace({ logs, replacementCost: a.replacementCost });
    expect(cost).toMatchObject({
      lifetimeCost: 21000,
      flag: 'REVIEW',
      logCount: 2,
      logsMissingCost: 1,
    });
  });
});
