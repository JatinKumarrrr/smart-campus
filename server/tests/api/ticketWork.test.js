import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { SLA_HOURS } from '../../src/config/rules.js';
import { prisma } from '../../src/lib/prisma.js';
import { createAsset } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';
import { createTicketWorld, createTicketWithReport } from '../helpers/tickets.js';

// P2-T5b: start, logs (and resolve), close, reopen, comments. Decision 0014 section 6.
const HOUR = 60 * 60 * 1000;
let w;

const post = (cookie, id, action, body) =>
  request(app).post(`/api/tickets/${id}/${action}`).set('Cookie', cookie).send(body);
const events = (ticketId) =>
  prisma.ticketEvent.findMany({ where: { ticketId }, orderBy: { id: 'asc' } });
const ticketRow = (id) => prisma.ticket.findUnique({ where: { id } });
const assetRow = (id) => prisma.asset.findUnique({ where: { id } });
const fields = (res) => res.body.error.details.map((d) => d.field);

// Warm the connection pool before two simultaneous requests (see Known issues in progress.md).
const warmPool = () =>
  Promise.all(Array.from({ length: 4 }, () => prisma.$queryRaw`select pg_sleep(0.2)::text`));

// A ticket assigned to w.technician, in the given status, on w.asset unless given.
const ticketIn = async (status, overrides = {}) =>
  (
    await createTicketWithReport({
      assetId: w.asset.id,
      status,
      assignedToId: w.technician.id,
      ...overrides,
    })
  ).ticket;

const log = (overrides = {}) => ({
  diagnosis: 'Gas level low.',
  workPerformed: 'Refilled the gas.',
  outcome: 'REPAIRED',
  ...overrides,
});

beforeEach(async () => {
  await resetDb();
  w = await createTicketWorld();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/tickets/:id/start', () => {
  test('technician on own ticket: ASSIGNED → IN_PROGRESS, startedAt, asset UNDER_MAINTENANCE, public event', async () => {
    const ticket = await ticketIn('ASSIGNED');
    const before = Date.now();

    const res = await post(w.technicianCookie, ticket.id, 'start');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: ticket.id, status: 'IN_PROGRESS' });
    const row = await ticketRow(ticket.id);
    expect(row.startedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect((await assetRow(w.asset.id)).status).toBe('UNDER_MAINTENANCE');
    const evs = await events(ticket.id);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({
      type: 'STATUS_CHANGED',
      actorType: 'STAFF',
      actorUserId: w.technician.id,
      fromStatus: 'ASSIGNED',
      toStatus: 'IN_PROGRESS',
      message: 'Work started.',
      isPublic: true,
    });
  });

  test('admin may start any assigned ticket', async () => {
    const ticket = await ticketIn('ASSIGNED');
    const res = await post(w.adminCookie, ticket.id, 'start');
    expect(res.status).toBe(200);
    expect((await events(ticket.id))[0].actorUserId).toBe(w.admin.id);
  });

  test('a RETIRED asset stays RETIRED', async () => {
    await prisma.asset.update({ where: { id: w.asset.id }, data: { status: 'RETIRED' } });
    const ticket = await ticketIn('ASSIGNED');

    expect((await post(w.adminCookie, ticket.id, 'start')).status).toBe(200);
    expect((await assetRow(w.asset.id)).status).toBe('RETIRED');
  });

  test.each(['SUBMITTED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'])(
    'from %s → 409, nothing changed',
    async (status) => {
      const ticket = await ticketIn(status);
      const res = await post(w.adminCookie, ticket.id, 'start');
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_TRANSITION');
      expect((await ticketRow(ticket.id)).status).toBe(status);
      expect((await assetRow(w.asset.id)).status).toBe('OPERATIONAL');
      expect(await events(ticket.id)).toHaveLength(0);
    },
  );

  test('unknown ticket → 404; bad id → 400; a body → 400', async () => {
    const ticket = await ticketIn('ASSIGNED');
    expect((await post(w.adminCookie, 999999, 'start')).status).toBe(404);
    expect((await post(w.adminCookie, 'abc', 'start')).status).toBe(400);
    expect((await post(w.adminCookie, ticket.id, 'start', { status: 'RESOLVED' })).status).toBe(
      400,
    );
  });

  test('two simultaneous starts: one 200, one 409, one event', async () => {
    const ticket = await ticketIn('ASSIGNED');
    await warmPool();

    const results = await Promise.all([
      post(w.technicianCookie, ticket.id, 'start'),
      post(w.adminCookie, ticket.id, 'start'),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await events(ticket.id)).toHaveLength(1);
  });
});

describe('POST /api/tickets/:id/logs', () => {
  test('a log without resolve: 201, row by the actor, ticket stays IN_PROGRESS, staff-only event', async () => {
    const ticket = await ticketIn('IN_PROGRESS');

    const res = await post(
      w.technicianCookie,
      ticket.id,
      'logs',
      log({
        diagnosis: '  Compressor noisy.  ',
        outcome: 'NOT_FIXED',
        partsCost: 1250.5,
        labourCost: 300,
        downtimeHours: 2.25,
      }),
    );

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('IN_PROGRESS');
    expect(res.body.data.logs).toHaveLength(1);
    expect(res.body.data.logs[0]).toMatchObject({
      diagnosis: 'Compressor noisy.',
      outcome: 'NOT_FIXED',
      resolvesTicket: false,
      technician: { id: w.technician.id, name: 'Ravi Tech' },
    });
    const [row] = await prisma.maintenanceLog.findMany({ where: { ticketId: ticket.id } });
    expect(row.technicianId).toBe(w.technician.id);
    expect(row.partsCost.toString()).toBe('1250.5');
    expect(row.labourCost.toString()).toBe('300');
    expect(row.downtimeHours.toString()).toBe('2.25');
    expect((await ticketRow(ticket.id)).status).toBe('IN_PROGRESS');
    expect(await events(ticket.id)).toMatchObject([
      { type: 'LOG_ADDED', message: 'Maintenance log added (NOT_FIXED).', isPublic: false },
    ]);
  });

  test('the response for a technician has no reporter data', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(w.technicianCookie, ticket.id, 'logs', log());
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('trackingCode');
    expect(text).not.toContain('Secret Reporter');
    expect(text).not.toContain('secret.reporter@example.com');
  });

  test('a technicianId in the body is rejected (the actor comes from the login) → 400', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(
      w.technicianCookie,
      ticket.id,
      'logs',
      log({ technicianId: w.otherTechnician.id }),
    );
    expect(res.status).toBe(400);
    expect(await prisma.maintenanceLog.count()).toBe(0);
  });

  test.each(['SUBMITTED', 'ASSIGNED', 'RESOLVED', 'CLOSED', 'REJECTED'])(
    'a log on a %s ticket → 409, no log written',
    async (status) => {
      const ticket = await ticketIn(status);
      for (const resolve of [false, true]) {
        const res = await post(w.adminCookie, ticket.id, 'logs', log({ resolve }));
        expect(res.status).toBe(409);
      }
      expect(await prisma.maintenanceLog.count()).toBe(0);
      expect(await events(ticket.id)).toHaveLength(0);
    },
  );

  test('resolve REPAIRED: RESOLVED, resolvedAt, asset OPERATIONAL and lastServicedAt, two events', async () => {
    await prisma.asset.update({
      where: { id: w.asset.id },
      data: { status: 'UNDER_MAINTENANCE' },
    });
    const ticket = await ticketIn('IN_PROGRESS');
    const before = Date.now();

    const res = await post(w.technicianCookie, ticket.id, 'logs', log({ resolve: true }));

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('RESOLVED');
    const row = await ticketRow(ticket.id);
    expect(row.resolvedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    const asset = await assetRow(w.asset.id);
    expect(asset.status).toBe('OPERATIONAL');
    expect(asset.lastServicedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(asset.installedOn).toBeNull();
    expect(
      (await prisma.maintenanceLog.findFirst({ where: { ticketId: ticket.id } })).resolvesTicket,
    ).toBe(true);
    expect(await events(ticket.id)).toMatchObject([
      { type: 'LOG_ADDED', isPublic: false },
      {
        type: 'STATUS_CHANGED',
        fromStatus: 'IN_PROGRESS',
        toStatus: 'RESOLVED',
        message: 'Resolved.',
        isPublic: true,
      },
    ]);
  });

  test('resolve ASSET_REPLACED also sets installedOn to today (UTC)', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(
      w.technicianCookie,
      ticket.id,
      'logs',
      log({ outcome: 'ASSET_REPLACED', resolve: true }),
    );
    expect(res.status).toBe(201);
    const today = new Date().toISOString().slice(0, 10);
    expect((await assetRow(w.asset.id)).installedOn.toISOString().slice(0, 10)).toBe(today);
  });

  test('another ticket on the asset still IN_PROGRESS: the asset stays UNDER_MAINTENANCE', async () => {
    await prisma.asset.update({
      where: { id: w.asset.id },
      data: { status: 'UNDER_MAINTENANCE' },
    });
    const ticket = await ticketIn('IN_PROGRESS');
    await ticketIn('IN_PROGRESS', { issueType: 'NOISE_OR_SMELL' });

    const res = await post(w.technicianCookie, ticket.id, 'logs', log({ resolve: true }));

    expect(res.status).toBe(201);
    const asset = await assetRow(w.asset.id);
    expect(asset.status).toBe('UNDER_MAINTENANCE');
    expect(asset.lastServicedAt).not.toBeNull();
  });

  test('another IN_PROGRESS ticket on a different asset does not hold this asset back', async () => {
    const other = await createAsset({
      roomId: w.room.id,
      assetTypeId: w.assetType.id,
      assetCode: 'AC-32-204-02',
    });
    await ticketIn('IN_PROGRESS', { assetId: other.id });
    const ticket = await ticketIn('IN_PROGRESS');

    expect((await post(w.adminCookie, ticket.id, 'logs', log({ resolve: true }))).status).toBe(201);
    expect((await assetRow(w.asset.id)).status).toBe('OPERATIONAL');
  });

  test('a RETIRED asset is not changed by resolve', async () => {
    await prisma.asset.update({ where: { id: w.asset.id }, data: { status: 'RETIRED' } });
    const ticket = await ticketIn('IN_PROGRESS');

    expect((await post(w.adminCookie, ticket.id, 'logs', log({ resolve: true }))).status).toBe(201);
    const asset = await assetRow(w.asset.id);
    expect(asset.status).toBe('RETIRED');
    expect(asset.lastServicedAt).toBeNull();
  });

  test('resolve with NOT_FIXED → 400 on log, nothing written', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(
      w.technicianCookie,
      ticket.id,
      'logs',
      log({ outcome: 'NOT_FIXED', resolve: true }),
    );
    expect(res.status).toBe(400);
    expect(fields(res)).toEqual(['log']);
    expect((await ticketRow(ticket.id)).status).toBe('IN_PROGRESS');
    expect(await prisma.maintenanceLog.count()).toBe(0);
  });

  test('resolve with NO_FAULT_FOUND by a technician → 403, nothing written', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(
      w.technicianCookie,
      ticket.id,
      'logs',
      log({ outcome: 'NO_FAULT_FOUND', resolve: true }),
    );
    expect(res.status).toBe(403);
    expect((await ticketRow(ticket.id)).status).toBe('IN_PROGRESS');
    expect(await prisma.maintenanceLog.count()).toBe(0);
  });

  test('NO_FAULT_FOUND without resolve by a technician is a normal log → 201', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(
      w.technicianCookie,
      ticket.id,
      'logs',
      log({ outcome: 'NO_FAULT_FOUND' }),
    );
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('IN_PROGRESS');
  });

  test('resolve with NO_FAULT_FOUND by an admin: RESOLVED, same asset effects, log by the admin', async () => {
    await prisma.asset.update({
      where: { id: w.asset.id },
      data: { status: 'UNDER_MAINTENANCE' },
    });
    const ticket = await ticketIn('IN_PROGRESS');

    const res = await post(
      w.adminCookie,
      ticket.id,
      'logs',
      log({ outcome: 'NO_FAULT_FOUND', resolve: true }),
    );

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('RESOLVED');
    const asset = await assetRow(w.asset.id);
    expect(asset.status).toBe('OPERATIONAL');
    expect(asset.lastServicedAt).not.toBeNull();
    expect((await prisma.maintenanceLog.findFirst()).technicianId).toBe(w.admin.id);
  });

  test.each([
    ['blank diagnosis', { diagnosis: '   ' }, 'diagnosis'],
    ['missing workPerformed', { workPerformed: undefined }, 'workPerformed'],
    ['workPerformed over 1000', { workPerformed: 'x'.repeat(1001) }, 'workPerformed'],
    ['unknown outcome', { outcome: 'BROKEN' }, 'outcome'],
    ['3 decimal places', { partsCost: 10.555 }, 'partsCost'],
    ['negative cost', { labourCost: -1 }, 'labourCost'],
    ['cost too large', { partsCost: 100000000 }, 'partsCost'],
    ['downtime too large', { downtimeHours: 10000 }, 'downtimeHours'],
    ['cost as text', { partsCost: '100' }, 'partsCost'],
    ['resolve as text', { resolve: 'true' }, 'resolve'],
  ])('%s → 400 on %s', async (_l, override, field) => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(w.technicianCookie, ticket.id, 'logs', log(override));
    expect(res.status).toBe(400);
    expect(fields(res)).toContain(field);
    expect(await prisma.maintenanceLog.count()).toBe(0);
  });

  test('two simultaneous resolves: one 201, one 409, one log', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    await warmPool();

    const results = await Promise.all([
      post(w.technicianCookie, ticket.id, 'logs', log({ resolve: true })),
      post(w.adminCookie, ticket.id, 'logs', log({ resolve: true })),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await prisma.maintenanceLog.count()).toBe(1);
  });
});

describe('POST /api/tickets/:id/close', () => {
  test('admin: RESOLVED → CLOSED, closedAt, public event', async () => {
    const ticket = await ticketIn('RESOLVED');
    const before = Date.now();

    const res = await post(w.adminCookie, ticket.id, 'close');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CLOSED');
    expect((await ticketRow(ticket.id)).closedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(await events(ticket.id)).toMatchObject([
      {
        type: 'STATUS_CHANGED',
        fromStatus: 'RESOLVED',
        toStatus: 'CLOSED',
        message: 'Ticket closed.',
        isPublic: true,
      },
    ]);
  });

  test.each(['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'CLOSED', 'REJECTED'])(
    'from %s → 409',
    async (status) => {
      const ticket = await ticketIn(status);
      expect((await post(w.adminCookie, ticket.id, 'close')).status).toBe(409);
      expect((await ticketRow(ticket.id)).status).toBe(status);
    },
  );

  test('two simultaneous closes: one 200, one 409, one event', async () => {
    const ticket = await ticketIn('RESOLVED');
    await warmPool();

    const results = await Promise.all([
      post(w.adminCookie, ticket.id, 'close'),
      post(w.adminCookie, ticket.id, 'close'),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await events(ticket.id)).toHaveLength(1);
  });
});

describe('POST /api/tickets/:id/reopen', () => {
  test('admin: RESOLVED → ASSIGNED, reopenCount + 1, resolvedAt cleared, dueAt from now, same technician', async () => {
    await prisma.asset.update({ where: { id: w.asset.id }, data: { status: 'OPERATIONAL' } });
    const ticket = await ticketIn('RESOLVED', { resolvedAt: new Date(), priority: 'HIGH' });
    const before = Date.now();

    const res = await post(w.adminCookie, ticket.id, 'reopen', {
      comment: '  Still leaking water.  ',
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'ASSIGNED', reopenCount: 1 });
    const row = await ticketRow(ticket.id);
    expect(row.resolvedAt).toBeNull();
    expect(row.assignedToId).toBe(w.technician.id);
    const expected = before + SLA_HOURS.HIGH * HOUR;
    expect(Math.abs(row.dueAt.getTime() - expected)).toBeLessThan(5000);
    expect((await assetRow(w.asset.id)).status).toBe('OPERATIONAL');
    expect(await events(ticket.id)).toMatchObject([
      {
        type: 'REOPENED',
        fromStatus: 'RESOLVED',
        toStatus: 'ASSIGNED',
        message: 'Ticket reopened.',
        isPublic: true,
      },
      { type: 'COMMENT', message: 'Still leaking water.', isPublic: false },
    ]);
  });

  test.each([
    ['blank comment', { comment: '   ' }],
    ['missing comment', {}],
    ['comment over 500', { comment: 'x'.repeat(501) }],
  ])('%s → 400 on comment, nothing changed', async (_l, body) => {
    const ticket = await ticketIn('RESOLVED');
    const res = await post(w.adminCookie, ticket.id, 'reopen', body);
    expect(res.status).toBe(400);
    expect(fields(res)).toContain('comment');
    expect((await ticketRow(ticket.id)).status).toBe('RESOLVED');
    expect(await events(ticket.id)).toHaveLength(0);
  });

  test.each(['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'CLOSED', 'REJECTED'])(
    'from %s → 409',
    async (status) => {
      const ticket = await ticketIn(status);
      const res = await post(w.adminCookie, ticket.id, 'reopen', { comment: 'Again broken.' });
      expect(res.status).toBe(409);
    },
  );
});

describe('POST /api/tickets/:id/comments', () => {
  test('admin public comment → 201, public COMMENT event', async () => {
    const ticket = await ticketIn('ASSIGNED');
    const res = await post(w.adminCookie, ticket.id, 'comments', {
      message: '  Parts ordered, back on Monday.  ',
      isPublic: true,
    });
    expect(res.status).toBe(201);
    expect(await events(ticket.id)).toMatchObject([
      {
        type: 'COMMENT',
        actorUserId: w.admin.id,
        message: 'Parts ordered, back on Monday.',
        isPublic: true,
      },
    ]);
    expect(res.body.data.events.at(-1)).toMatchObject({ type: 'COMMENT', isPublic: true });
  });

  test('admin comment is staff-only by default', async () => {
    const ticket = await ticketIn('ASSIGNED');
    const res = await post(w.adminCookie, ticket.id, 'comments', { message: 'Check the fuse.' });
    expect(res.status).toBe(201);
    expect((await events(ticket.id))[0].isPublic).toBe(false);
  });

  test('technician on own ticket: staff-only comment → 201', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(w.technicianCookie, ticket.id, 'comments', {
      message: 'Need a ladder.',
      isPublic: false,
    });
    expect(res.status).toBe(201);
    expect(await events(ticket.id)).toMatchObject([
      { type: 'COMMENT', actorUserId: w.technician.id, isPublic: false },
    ]);
  });

  test('technician sending isPublic: true → 400 on isPublic, nothing written', async () => {
    const ticket = await ticketIn('IN_PROGRESS');
    const res = await post(w.technicianCookie, ticket.id, 'comments', {
      message: 'Fixed soon.',
      isPublic: true,
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: 'isPublic', message: 'Only an admin can post a public comment.' },
    ]);
    expect(await events(ticket.id)).toHaveLength(0);
  });

  test.each(['SUBMITTED', 'RESOLVED', 'CLOSED', 'REJECTED'])(
    'allowed in any status (%s)',
    async (status) => {
      const ticket = await ticketIn(status);
      expect((await post(w.adminCookie, ticket.id, 'comments', { message: 'Note.' })).status).toBe(
        201,
      );
    },
  );

  test.each([
    ['blank message', { message: '   ' }],
    ['message over 500', { message: 'x'.repeat(501) }],
    ['isPublic as text', { message: 'Note.', isPublic: 'yes' }],
    ['unknown key', { message: 'Note.', type: 'FEEDBACK' }],
  ])('%s → 400', async (_l, body) => {
    const ticket = await ticketIn('ASSIGNED');
    const res = await post(w.adminCookie, ticket.id, 'comments', body);
    expect(res.status).toBe(400);
    expect(await events(ticket.id)).toHaveLength(0);
  });

  test('unknown ticket → 404', async () => {
    expect((await post(w.adminCookie, 999999, 'comments', { message: 'Note.' })).status).toBe(404);
  });
});
