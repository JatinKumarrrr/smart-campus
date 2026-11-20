import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { SLA_HOURS } from '../../src/config/rules.js';
import { prisma } from '../../src/lib/prisma.js';
import { publicReadStore } from '../../src/middleware/rateLimits.js';
import { createAsset, createReport, createUser } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';
import { createTicketWorld, createTicketWithReport } from '../helpers/tickets.js';

const HOUR = 60 * 60 * 1000;
let w;

const post = (cookie, id, action, body) =>
  request(app).post(`/api/tickets/${id}/${action}`).set('Cookie', cookie).send(body);
const events = (ticketId) =>
  prisma.ticketEvent.findMany({ where: { ticketId }, orderBy: { id: 'asc' } });
const fields = (res) => res.body.error.details.map((d) => d.field);

// Warm the connection pool before two simultaneous requests (see Known issues in progress.md).
const warmPool = () =>
  Promise.all(Array.from({ length: 4 }, () => prisma.$queryRaw`select pg_sleep(0.2)::text`));

beforeEach(async () => {
  await resetDb();
  publicReadStore.resetAll();
  w = await createTicketWorld();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/tickets/:id/assign', () => {
  test('SUBMITTED → ASSIGNED: assignee, assignedAt, public ASSIGNED event; dueAt kept', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });
    const before = Date.now();

    const res = await post(w.adminCookie, ticket.id, 'assign', { technicianId: w.technician.id });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: ticket.id,
      status: 'ASSIGNED',
      assignedTo: { id: w.technician.id },
      priority: 'HIGH',
    });
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.assignedToId).toBe(w.technician.id);
    expect(row.assignedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(row.dueAt).toEqual(ticket.dueAt);
    const evs = await events(ticket.id);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({
      type: 'ASSIGNED',
      actorType: 'STAFF',
      actorUserId: w.admin.id,
      fromStatus: 'SUBMITTED',
      toStatus: 'ASSIGNED',
      message: 'Assigned to a technician.',
      isPublic: true,
    });
    expect(evs[0].message).not.toContain('Ravi');
  });

  test('a technician from another department is allowed', async () => {
    const dept = await prisma.department.create({ data: { code: 'ELEC', name: 'Electrical' } });
    const elec = await createUser({
      email: 'elec@campus.test',
      role: 'TECHNICIAN',
      departmentId: dept.id,
    });
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });

    const res = await post(w.adminCookie, ticket.id, 'assign', { technicianId: elec.id });

    expect(res.status).toBe(200);
    expect(res.body.data.assignedTo.id).toBe(elec.id);
  });

  test('priority override: priority changed, dueAt = createdAt + new SLA, PRIORITY_CHANGED staff-only', async () => {
    const createdAt = new Date(Date.now() - 2 * HOUR);
    const { ticket } = await createTicketWithReport({
      assetId: w.asset.id,
      priority: 'HIGH',
      createdAt,
    });

    const res = await post(w.adminCookie, ticket.id, 'assign', {
      technicianId: w.technician.id,
      priority: 'URGENT',
    });

    expect(res.status).toBe(200);
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.priority).toBe('URGENT');
    expect(row.dueAt.getTime()).toBe(createdAt.getTime() + SLA_HOURS.URGENT * HOUR);
    const evs = await events(ticket.id);
    expect(evs.map((e) => e.type)).toEqual(['ASSIGNED', 'PRIORITY_CHANGED']);
    expect(evs[1]).toMatchObject({ message: 'Priority HIGH → URGENT.', isPublic: false });
  });

  test('same priority sent: no PRIORITY_CHANGED event, dueAt unchanged', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id, priority: 'HIGH' });

    await post(w.adminCookie, ticket.id, 'assign', {
      technicianId: w.technician.id,
      priority: 'HIGH',
    });

    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.dueAt).toEqual(ticket.dueAt);
    expect((await events(ticket.id)).map((e) => e.type)).toEqual(['ASSIGNED']);
  });

  test('ASSIGNED → reassign: new technician, event "Reassigned…", still ASSIGNED', async () => {
    const { ticket } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
      assignedAt: new Date(Date.now() - 5 * HOUR),
    });

    const res = await post(w.adminCookie, ticket.id, 'assign', {
      technicianId: w.otherTechnician.id,
    });

    expect(res.status).toBe(200);
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.status).toBe('ASSIGNED');
    expect(row.assignedToId).toBe(w.otherTechnician.id);
    expect(row.assignedAt.getTime()).toBeGreaterThan(Date.now() - HOUR);
    const evs = await events(ticket.id);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({
      type: 'ASSIGNED',
      fromStatus: 'ASSIGNED',
      toStatus: 'ASSIGNED',
      message: 'Reassigned to another technician.',
    });
  });

  test('reassign to the same technician → 400', async () => {
    const { ticket } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
    });

    const res = await post(w.adminCookie, ticket.id, 'assign', { technicianId: w.technician.id });

    expect(res.status).toBe(400);
    expect(fields(res)).toEqual(['technicianId']);
  });

  test('reassign with a priority → 400 on priority, nothing changed', async () => {
    const { ticket } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
    });

    const res = await post(w.adminCookie, ticket.id, 'assign', {
      technicianId: w.otherTechnician.id,
      priority: 'URGENT',
    });

    expect(res.status).toBe(400);
    expect(fields(res)).toEqual(['priority']);
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.assignedToId).toBe(w.technician.id);
    expect(row.priority).toBe('HIGH');
  });

  test.each(['IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'])(
    'assign on a %s ticket → 409',
    async (status) => {
      const { ticket } = await createTicketWithReport({
        assetId: w.asset.id,
        status,
        assignedToId: status === 'REJECTED' ? null : w.technician.id,
      });

      const res = await post(w.adminCookie, ticket.id, 'assign', {
        technicianId: w.otherTechnician.id,
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_TRANSITION');
      expect(await events(ticket.id)).toHaveLength(0);
    },
  );

  test.each([
    ['unknown user', () => 999999],
    ['an admin', () => w.admin.id],
    [
      'an inactive technician',
      async () =>
        (
          await createUser({
            email: 'gone@campus.test',
            role: 'TECHNICIAN',
            departmentId: w.assetType.departmentId,
            isActive: false,
          })
        ).id,
    ],
  ])('technicianId of %s → 400, ticket unchanged', async (_label, makeId) => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });

    const res = await post(w.adminCookie, ticket.id, 'assign', { technicianId: await makeId() });

    expect(res.status).toBe(400);
    expect(fields(res)).toEqual(['technicianId']);
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.status).toBe('SUBMITTED');
    expect(await events(ticket.id)).toHaveLength(0);
  });

  test.each([
    [{}, 'technicianId'],
    [{ technicianId: 'abc' }, 'technicianId'],
    [{ technicianId: 1, priority: 'HUGE' }, 'priority'],
    [{ technicianId: 1, assignedToId: 2 }, ''],
  ])('bad body %j → 400', async (body, field) => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });

    const res = await post(w.adminCookie, ticket.id, 'assign', body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    if (field) expect(fields(res)).toContain(field);
  });

  test('unknown ticket → 404', async () => {
    const res = await post(w.adminCookie, 999999, 'assign', { technicianId: w.technician.id });

    expect(res.status).toBe(404);
  });

  test('two assigns at the same moment: one 200, one 409, one event', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });
    await warmPool();

    const results = await Promise.all([
      post(w.adminCookie, ticket.id, 'assign', { technicianId: w.technician.id }),
      post(w.adminCookie, ticket.id, 'assign', { technicianId: w.otherTechnician.id }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await events(ticket.id)).toHaveLength(1);
  });
});

describe('POST /api/tickets/:id/reject', () => {
  test('SUBMITTED → REJECTED with reason; public STATUS_CHANGED event shows the reason', async () => {
    const { ticket, report } = await createTicketWithReport({ assetId: w.asset.id });

    const res = await post(w.adminCookie, ticket.id, 'reject', {
      reason: '  Not a campus asset.  ',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Not a campus asset.',
    });
    const evs = await events(ticket.id);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({
      type: 'STATUS_CHANGED',
      fromStatus: 'SUBMITTED',
      toStatus: 'REJECTED',
      message: 'Rejected: Not a campus asset.',
      isPublic: true,
    });
    // The reporter sees it on the tracking page.
    const track = await request(app).get(`/api/public/track/${report.trackingCode}`);
    expect(track.body.data.events.map((e) => e.message)).toContain('Rejected: Not a campus asset.');
  });

  test.each([[{}], [{ reason: 'abcd' }], [{ reason: '      ' }], [{ reason: 'x'.repeat(501) }]])(
    'bad reason %j → 400 on reason',
    async (body) => {
      const { ticket } = await createTicketWithReport({ assetId: w.asset.id });

      const res = await post(w.adminCookie, ticket.id, 'reject', body);

      expect(res.status).toBe(400);
      expect(fields(res)).toEqual(['reason']);
    },
  );

  test('reject an ASSIGNED ticket → 409', async () => {
    const { ticket } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
    });

    const res = await post(w.adminCookie, ticket.id, 'reject', { reason: 'Duplicate report' });

    expect(res.status).toBe(409);
  });
});

describe('POST /api/tickets/:id/merge', () => {
  test('moves EVERY report to the target, none lost; events on both tickets', async () => {
    const { ticket: source, report: r1 } = await createTicketWithReport({ assetId: w.asset.id });
    const r2 = await createReport(source, { linkType: 'LINKED_BY_REPORTER' });
    const { ticket: target, report: r3 } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
    });
    const reportsBefore = await prisma.report.count();

    const res = await post(w.adminCookie, source.id, 'merge', { targetTicketId: target.id });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'REJECTED',
      rejectionReason: `Duplicate of ${target.reference}`,
      reports: [],
    });
    // No report deleted, all on the target, the moved ones marked MERGED_BY_ADMIN.
    expect(await prisma.report.count()).toBe(reportsBefore);
    const onTarget = await prisma.report.findMany({
      where: { ticketId: target.id },
      orderBy: { id: 'asc' },
    });
    expect(onTarget.map((r) => r.id)).toEqual([r1.id, r2.id, r3.id]);
    expect(onTarget.map((r) => r.linkType)).toEqual([
      'MERGED_BY_ADMIN',
      'MERGED_BY_ADMIN',
      'NEW_TICKET',
    ]);
    // Reports keep everything else (never edited except ticketId on merge).
    expect(onTarget[0]).toMatchObject({
      trackingCode: r1.trackingCode,
      description: r1.description,
      reporterEmail: r1.reporterEmail,
    });

    expect(await events(source.id)).toEqual([
      expect.objectContaining({
        type: 'MERGED',
        fromStatus: 'SUBMITTED',
        toStatus: 'REJECTED',
        message: `Merged into ${target.reference}.`,
        isPublic: true,
      }),
    ]);
    expect(await events(target.id)).toEqual([
      expect.objectContaining({
        type: 'REPORT_LINKED',
        message: `2 reports merged from ${source.reference}.`,
        isPublic: true,
      }),
    ]);
    // Target state is unchanged.
    const targetRow = await prisma.ticket.findUnique({ where: { id: target.id } });
    expect(targetRow).toMatchObject({ status: 'ASSIGNED', assignedToId: w.technician.id });
  });

  test("the merged reporter's tracking code now shows the target ticket", async () => {
    const { ticket: source, report } = await createTicketWithReport({ assetId: w.asset.id });
    const { ticket: target } = await createTicketWithReport({ assetId: w.asset.id });

    await post(w.adminCookie, source.id, 'merge', { targetTicketId: target.id });

    const track = await request(app).get(`/api/public/track/${report.trackingCode}`);
    expect(track.body.data.reference).toBe(target.reference);
  });

  test('target on another asset → 400, nothing moved', async () => {
    const other = await createAsset({
      roomId: w.room.id,
      assetTypeId: w.assetType.id,
      assetCode: 'AC-32-204-02',
    });
    const { ticket: source } = await createTicketWithReport({ assetId: w.asset.id });
    const { ticket: target } = await createTicketWithReport({ assetId: other.id });

    const res = await post(w.adminCookie, source.id, 'merge', { targetTicketId: target.id });

    expect(res.status).toBe(400);
    expect(fields(res)).toEqual(['targetTicketId']);
    expect(await prisma.report.count({ where: { ticketId: source.id } })).toBe(1);
    expect((await prisma.ticket.findUnique({ where: { id: source.id } })).status).toBe('SUBMITTED');
  });

  test.each(['RESOLVED', 'CLOSED', 'REJECTED'])('target %s (not open) → 400', async (status) => {
    const { ticket: source } = await createTicketWithReport({ assetId: w.asset.id });
    const { ticket: target } = await createTicketWithReport({ assetId: w.asset.id, status });

    const res = await post(w.adminCookie, source.id, 'merge', { targetTicketId: target.id });

    expect(res.status).toBe(400);
    expect(fields(res)).toEqual(['targetTicketId']);
  });

  test('merge into itself → 400; unknown target → 400', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });

    const self = await post(w.adminCookie, ticket.id, 'merge', { targetTicketId: ticket.id });
    const unknown = await post(w.adminCookie, ticket.id, 'merge', { targetTicketId: 999999 });

    expect(self.status).toBe(400);
    expect(fields(self)).toEqual(['targetTicketId']);
    expect(unknown.status).toBe(400);
    expect(fields(unknown)).toEqual(['targetTicketId']);
  });

  test('merge a ticket that is not SUBMITTED → 409', async () => {
    const { ticket: source } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
    });
    const { ticket: target } = await createTicketWithReport({ assetId: w.asset.id });

    const res = await post(w.adminCookie, source.id, 'merge', { targetTicketId: target.id });

    expect(res.status).toBe(409);
  });

  test('A into B and B into A at the same moment: exactly one wins, no report lost', async () => {
    const { ticket: a } = await createTicketWithReport({ assetId: w.asset.id });
    const { ticket: b } = await createTicketWithReport({ assetId: w.asset.id });
    await warmPool();

    const results = await Promise.all([
      post(w.adminCookie, a.id, 'merge', { targetTicketId: b.id }),
      post(w.adminCookie, b.id, 'merge', { targetTicketId: a.id }),
    ]);

    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 200)).toHaveLength(1);
    expect(statuses.filter((s) => s !== 200)).toHaveLength(1);
    expect([400, 409]).toContain(statuses.find((s) => s !== 200));
    const rows = await prisma.ticket.findMany({ where: { id: { in: [a.id, b.id] } } });
    expect(rows.map((r) => r.status).sort()).toEqual(['REJECTED', 'SUBMITTED']);
    const open = rows.find((r) => r.status === 'SUBMITTED');
    expect(await prisma.report.count({ where: { ticketId: open.id } })).toBe(2);
  });
});
