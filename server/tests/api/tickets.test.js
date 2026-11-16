import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { createAsset, createBlock, createRoom } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';
import { createTicketWorld, createTicketWithReport } from '../helpers/tickets.js';

const HOUR = 60 * 60 * 1000;
let w;

const list = (cookie, query = '') => request(app).get(`/api/tickets${query}`).set('Cookie', cookie);
const detail = (cookie, id) => request(app).get(`/api/tickets/${id}`).set('Cookie', cookie);
const refs = (res) => res.body.data.map((t) => t.reference);

beforeEach(async () => {
  await resetDb();
  w = await createTicketWorld();
});

afterAll(() => prisma.$disconnect());

describe('GET /api/tickets — admin', () => {
  test('lists all tickets with meta, SUBMITTED first, then by dueAt', async () => {
    const now = Date.now();
    const { ticket: assignedLate } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
      dueAt: new Date(now + 10 * HOUR),
    });
    const { ticket: assignedSoon } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.otherTechnician.id,
      dueAt: new Date(now + HOUR),
    });
    const { ticket: submitted } = await createTicketWithReport({
      assetId: w.asset.id,
      dueAt: new Date(now + 50 * HOUR),
    });

    const res = await list(w.adminCookie);

    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 1, pageSize: 20, total: 3 });
    expect(refs(res)).toEqual([
      submitted.reference,
      assignedSoon.reference,
      assignedLate.reference,
    ]);
  });

  test('each row has asset, location, department, assignee, overdue and reportCount', async () => {
    const { ticket } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
      dueAt: new Date(Date.now() - HOUR),
    });

    const res = await list(w.adminCookie);
    const row = res.body.data[0];

    expect(row).toMatchObject({
      id: ticket.id,
      reference: ticket.reference,
      status: 'ASSIGNED',
      overdue: true,
      reportCount: 1,
      asset: {
        assetCode: 'AC-32-204-01',
        room: { number: '204', block: { code: '32' } },
      },
      department: { id: w.assetType.departmentId },
      assignedTo: { id: w.technician.id, name: 'Ravi Tech' },
      possibleDuplicateOf: null,
    });
    expect(row._count).toBeUndefined();
  });

  test('no reporter data in the list', async () => {
    await createTicketWithReport({ assetId: w.asset.id });

    const res = await list(w.adminCookie);

    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/reporter|secret|trackingCode|TRK-/i);
  });

  test('filters: status, priority, departmentId, assignedToId', async () => {
    const { ticket: a } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      priority: 'URGENT',
      assignedToId: w.technician.id,
    });
    await createTicketWithReport({ assetId: w.asset.id, priority: 'LOW' });

    expect(refs(await list(w.adminCookie, '?status=ASSIGNED'))).toEqual([a.reference]);
    expect(refs(await list(w.adminCookie, '?priority=URGENT'))).toEqual([a.reference]);
    expect(refs(await list(w.adminCookie, `?assignedToId=${w.technician.id}`))).toEqual([
      a.reference,
    ]);
    expect(
      (await list(w.adminCookie, `?departmentId=${w.assetType.departmentId}`)).body.meta.total,
    ).toBe(2);
    expect((await list(w.adminCookie, '?departmentId=999999')).body.meta.total).toBe(0);
  });

  test('filter blockId goes through asset → room → block', async () => {
    const block33 = await createBlock({ code: '33', name: 'Block 33' });
    const room = await createRoom({ blockId: block33.id });
    const asset33 = await createAsset({
      roomId: room.id,
      assetTypeId: w.assetType.id,
      assetCode: 'AC-33-204-01',
    });
    const { ticket: t33 } = await createTicketWithReport({ assetId: asset33.id });
    await createTicketWithReport({ assetId: w.asset.id });

    expect(refs(await list(w.adminCookie, `?blockId=${block33.id}`))).toEqual([t33.reference]);
  });

  test('filter overdue=true and overdue=false (closed tickets are never overdue)', async () => {
    const past = new Date(Date.now() - HOUR);
    const { ticket: late } = await createTicketWithReport({ assetId: w.asset.id, dueAt: past });
    const { ticket: closedLate } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'CLOSED',
      dueAt: past,
    });
    const { ticket: onTime } = await createTicketWithReport({ assetId: w.asset.id });

    expect(refs(await list(w.adminCookie, '?overdue=true'))).toEqual([late.reference]);
    expect(refs(await list(w.adminCookie, '?overdue=false')).sort()).toEqual(
      [closedLate.reference, onTime.reference].sort(),
    );
  });

  test('q searches reference, title and asset code, ignoring case', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id, title: 'Fan – Noise' });

    expect(refs(await list(w.adminCookie, `?q=${ticket.reference.toLowerCase()}`))).toEqual([
      ticket.reference,
    ]);
    expect(refs(await list(w.adminCookie, '?q=noise'))).toEqual([ticket.reference]);
    expect(refs(await list(w.adminCookie, '?q=ac-32-204'))).toEqual([ticket.reference]);
    expect(refs(await list(w.adminCookie, '?q=nothing-like-this'))).toEqual([]);
  });

  test('pagination: page and pageSize', async () => {
    for (let i = 0; i < 3; i += 1) await createTicketWithReport({ assetId: w.asset.id });

    const res = await list(w.adminCookie, '?page=2&pageSize=2');

    expect(res.body.meta).toEqual({ page: 2, pageSize: 2, total: 3 });
    expect(res.body.data).toHaveLength(1);
  });

  test.each([
    ['?status=OPEN', 'status'],
    ['?priority=HUGE', 'priority'],
    ['?overdue=yes', 'overdue'],
    ['?pageSize=101', 'pageSize'],
    ['?blockId=abc', 'blockId'],
  ])('bad query %s → 400', async (query, field) => {
    const res = await list(w.adminCookie, query);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });
});

describe('GET /api/tickets — technician', () => {
  test('sees only tickets assigned to them', async () => {
    const { ticket: mine } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.technician.id,
    });
    await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.otherTechnician.id,
    });
    await createTicketWithReport({ assetId: w.asset.id });

    const res = await list(w.technicianCookie);

    expect(res.status).toBe(200);
    expect(refs(res)).toEqual([mine.reference]);
    expect(res.body.meta.total).toBe(1);
  });

  test("asking for another technician's tickets still returns only their own", async () => {
    await createTicketWithReport({
      assetId: w.asset.id,
      status: 'ASSIGNED',
      assignedToId: w.otherTechnician.id,
    });

    const res = await list(w.technicianCookie, `?assignedToId=${w.otherTechnician.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe('GET /api/tickets/:id', () => {
  async function fullTicket() {
    const { ticket, report } = await createTicketWithReport({
      assetId: w.asset.id,
      status: 'IN_PROGRESS',
      assignedToId: w.technician.id,
    });
    await prisma.maintenanceLog.create({
      data: {
        ticketId: ticket.id,
        technicianId: w.technician.id,
        diagnosis: 'Gas low',
        workPerformed: 'Checked',
        outcome: 'NOT_FIXED',
      },
    });
    await prisma.ticketEvent.create({
      data: {
        ticketId: ticket.id,
        actorType: 'STAFF',
        actorUserId: w.admin.id,
        type: 'COMMENT',
        message: 'Staff note',
        isPublic: false,
      },
    });
    return { ticket, report };
  }

  test('admin: ticket, asset, reports with reporter contact, logs and all events', async () => {
    const { ticket, report } = await fullTicket();

    const res = await detail(w.adminCookie, ticket.id);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id: ticket.id,
      reference: ticket.reference,
      status: 'IN_PROGRESS',
      overdue: false,
      asset: { assetCode: 'AC-32-204-01', assetType: { name: 'Air conditioner' } },
      assignedTo: { id: w.technician.id, name: 'Ravi Tech' },
      reports: [
        {
          id: report.id,
          trackingCode: report.trackingCode,
          reporterName: 'Secret Reporter',
          reporterEmail: 'secret.reporter@example.com',
          linkType: 'NEW_TICKET',
        },
      ],
      logs: [{ outcome: 'NOT_FIXED', technician: { id: w.technician.id, name: 'Ravi Tech' } }],
      events: [{ type: 'COMMENT', isPublic: false, actorUser: { id: w.admin.id, name: 'Admin' } }],
    });
  });

  test('assigned technician: same ticket, but no reporter name, email or tracking code', async () => {
    const { ticket } = await fullTicket();

    const res = await detail(w.technicianCookie, ticket.id);

    expect(res.status).toBe(200);
    expect(res.body.data.reports).toHaveLength(1);
    expect(res.body.data.reports[0].description).toBe('It stopped working this morning.');
    expect(res.body.data.logs).toHaveLength(1);
    const text = JSON.stringify(res.body);
    expect(text).not.toMatch(/reporterName|reporterEmail|trackingCode|secret|TRK-/i);
  });

  test("another technician's ticket → 403", async () => {
    const { ticket } = await fullTicket();

    const res = await detail(w.otherTechnicianCookie, ticket.id);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('technician on an unassigned ticket → 403', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });

    expect((await detail(w.technicianCookie, ticket.id)).status).toBe(403);
  });

  test('unknown id → 404, bad id → 400', async () => {
    expect((await detail(w.adminCookie, 999999)).status).toBe(404);
    expect((await detail(w.adminCookie, 'abc')).status).toBe(400);
  });
});
