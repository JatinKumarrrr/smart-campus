import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { SLA_HOURS } from '../../src/config/rules.js';
import { prisma } from '../../src/lib/prisma.js';
import {
  feedbackStore,
  FEEDBACK_RATE_LIMIT,
  publicReadStore,
} from '../../src/middleware/rateLimits.js';
import {
  createAsset,
  createAssetType,
  createBlock,
  createReport,
  createRoom,
  createTicket,
  createUser,
} from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

const HOUR = 60 * 60 * 1000;
const SECRET_COMMENT = 'Call me on 9876543210, the fan is still dead';

let asset;
let technician;

const get = (code) => request(app).get(`/api/public/track/${code}`);
const feedback = (code, body) => request(app).post(`/api/public/track/${code}/feedback`).send(body);

// A ticket with one report. Returns { ticket, report }.
async function makeTicket(overrides = {}) {
  const ticket = await createTicket({
    assetId: asset.id,
    reference: 'SC-2026-0007',
    status: 'RESOLVED',
    assignedToId: technician.id,
    assignedAt: new Date(Date.now() - 5 * HOUR),
    startedAt: new Date(Date.now() - 4 * HOUR),
    resolvedAt: new Date(Date.now() - HOUR),
    ...overrides,
  });
  const report = await createReport(ticket);
  return { ticket, report };
}

function addEvent(ticketId, overrides = {}) {
  return prisma.ticketEvent.create({
    data: { ticketId, actorType: 'PUBLIC', type: 'CREATED', isPublic: true, ...overrides },
  });
}

function expectNoReporterData(value) {
  const text = JSON.stringify(value);
  expect(text).not.toContain('reporterName');
  expect(text).not.toContain('reporterEmail');
  expect(text).not.toContain('description');
  expect(text).not.toMatch(/secret reporter|secret\.reporter/i);
}

beforeEach(async () => {
  await resetDb();
  feedbackStore.resetAll();
  publicReadStore.resetAll();
  const block = await createBlock();
  const room = await createRoom({ blockId: block.id });
  const assetType = await createAssetType();
  asset = await createAsset({ roomId: room.id, assetTypeId: assetType.id });
  technician = await createUser({
    role: 'TECHNICIAN',
    email: 'tech@campus.test',
    departmentId: assetType.departmentId,
  });
});

afterAll(() => prisma.$disconnect());

describe('GET /api/public/track/:trackingCode', () => {
  test('returns the ticket summary, location and feedbackAllowed', async () => {
    const { ticket, report } = await makeTicket();

    const res = await get(report.trackingCode);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      reference: 'SC-2026-0007',
      status: 'RESOLVED',
      priority: 'HIGH',
      dueAt: ticket.dueAt.toISOString(),
      feedbackAllowed: true,
      asset: { assetCode: 'AC-32-204-01', name: 'Split air conditioner' },
      room: { floor: 2, number: '204', label: 'Staff room' },
      block: { code: '32', name: 'Block 32' },
      events: [],
    });
  });

  test.each(['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'CLOSED', 'REJECTED'])(
    'feedbackAllowed is false when the ticket is %s',
    async (status) => {
      const { report } = await makeTicket({ status });
      const res = await get(report.trackingCode);
      expect(res.status).toBe(200);
      expect(res.body.data.feedbackAllowed).toBe(false);
    },
  );

  test('returns only public events, oldest first', async () => {
    const { ticket, report } = await makeTicket();
    await addEvent(ticket.id, { type: 'CREATED', message: 'Report received.' });
    await addEvent(ticket.id, {
      type: 'COMMENT',
      message: 'INTERNAL staff note',
      isPublic: false,
      actorType: 'STAFF',
      actorUserId: technician.id,
    });
    await addEvent(ticket.id, { type: 'ASSIGNED', message: 'Assigned to a technician.' });
    await addEvent(ticket.id, {
      type: 'LOG_ADDED',
      message: 'INTERNAL diagnosis',
      isPublic: false,
      actorType: 'STAFF',
      actorUserId: technician.id,
    });

    const res = await get(report.trackingCode);

    expect(res.status).toBe(200);
    expect(res.body.data.events.map((e) => e.type)).toEqual(['CREATED', 'ASSIGNED']);
    expect(JSON.stringify(res.body)).not.toContain('INTERNAL');
    expect(Object.keys(res.body.data.events[0]).sort()).toEqual(
      ['createdAt', 'fromStatus', 'message', 'toStatus', 'type'].sort(),
    );
  });

  test('never returns reporter data or internal fields', async () => {
    const { ticket, report } = await makeTicket();
    await addEvent(ticket.id, { message: 'Report received.' });

    const res = await get(report.trackingCode);

    expect(res.status).toBe(200);
    expectNoReporterData(res.body);
    const text = JSON.stringify(res.body);
    expect(text).not.toContain('assignedToId');
    expect(text).not.toContain('actorUserId');
    expect(text).not.toContain('tech@campus.test');
  });

  test('a lower-case code with spaces still works', async () => {
    const { report } = await makeTicket();
    const res = await get(encodeURIComponent(` ${report.trackingCode.toLowerCase()} `));
    expect(res.status).toBe(200);
    expect(res.body.data.reference).toBe('SC-2026-0007');
  });

  test('a second report linked to the ticket shows the same ticket', async () => {
    const { ticket } = await makeTicket();
    const second = await createReport(ticket, { linkType: 'LINKED_BY_REPORTER' });
    const res = await get(second.trackingCode);
    expect(res.status).toBe(200);
    expect(res.body.data.reference).toBe('SC-2026-0007');
  });

  test('a retired asset does not hide the reporter’s own ticket', async () => {
    const { report } = await makeTicket();
    await prisma.asset.update({ where: { id: asset.id }, data: { status: 'RETIRED' } });
    const res = await get(report.trackingCode);
    expect(res.status).toBe(200);
  });

  test('an unknown code is 404', async () => {
    await makeTicket();
    const res = await get('TRK-ZZZZZZ');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test.each(['abc', 'TRK-12345', 'TRK-ABCDE0', 'TRK-ABCDEFG', 'XYZ-ABCDEF'])(
    'a malformed code (%s) is 400',
    async (code) => {
      const res = await get(code);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.map((d) => d.field)).toContain('trackingCode');
    },
  );
});

describe('POST /api/public/track/:trackingCode/feedback — FIXED', () => {
  test('RESOLVED → CLOSED, closedAt set, response shows the new state', async () => {
    const { ticket, report } = await makeTicket();
    const before = Date.now();

    const res = await feedback(report.trackingCode, { outcome: 'FIXED' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'CLOSED', feedbackAllowed: false });
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.status).toBe('CLOSED');
    expect(row.closedAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(row.reopenCount).toBe(0);
    expect(row.resolvedAt).not.toBeNull();
  });

  test('writes a public STATUS_CHANGED event and a public FEEDBACK event, no COMMENT', async () => {
    const { ticket, report } = await makeTicket();

    const res = await feedback(report.trackingCode, { outcome: 'FIXED' });

    const events = await prisma.ticketEvent.findMany({
      where: { ticketId: ticket.id },
      orderBy: { id: 'asc' },
    });
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      type: 'STATUS_CHANGED',
      fromStatus: 'RESOLVED',
      toStatus: 'CLOSED',
      actorType: 'PUBLIC',
      actorUserId: null,
      isPublic: true,
    });
    expect(events[1]).toMatchObject({
      type: 'FEEDBACK',
      message: 'Reporter confirmed it is fixed',
      actorType: 'PUBLIC',
      isPublic: true,
    });
    expect(res.body.data.events.map((e) => e.type)).toEqual(['STATUS_CHANGED', 'FEEDBACK']);
  });

  test('closing twice: the second call is 409 and changes nothing', async () => {
    const { ticket, report } = await makeTicket();
    const first = await feedback(report.trackingCode, { outcome: 'FIXED' });
    expect(first.status).toBe(200);
    const closedAt = (await prisma.ticket.findUnique({ where: { id: ticket.id } })).closedAt;
    const eventsBefore = await prisma.ticketEvent.count();

    const second = await feedback(report.trackingCode, { outcome: 'FIXED' });

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('INVALID_TRANSITION');
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.closedAt).toEqual(closedAt);
    expect(await prisma.ticketEvent.count()).toBe(eventsBefore);
  });

  test('two simultaneous calls: one wins (200), one gets 409, only one set of events', async () => {
    const { ticket, report } = await makeTicket();
    // Open several database connections first. On the dev machine a new connection can take about
    // 2 s, longer than Prisma waits for a transaction to start, which would fail the test for
    // a reason that has nothing to do with the feedback rule.
    await Promise.all(
      Array.from({ length: 4 }, () => prisma.$queryRaw`select pg_sleep(0.2)::text`),
    );

    const results = await Promise.all([
      feedback(report.trackingCode, { outcome: 'FIXED' }),
      feedback(report.trackingCode, { outcome: 'FIXED' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.ticketEvent.count({ where: { ticketId: ticket.id } })).toBe(2);
  });
});

describe('POST /api/public/track/:trackingCode/feedback — STILL_BROKEN', () => {
  test('reopens: ASSIGNED, reopenCount + 1, resolvedAt cleared, same technician, dueAt reset', async () => {
    const { ticket, report } = await makeTicket({ priority: 'HIGH', reopenCount: 1 });
    const before = Date.now();

    const res = await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });
    const after = Date.now();

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'ASSIGNED', feedbackAllowed: false });
    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.status).toBe('ASSIGNED');
    expect(row.reopenCount).toBe(2);
    expect(row.resolvedAt).toBeNull();
    expect(row.closedAt).toBeNull();
    expect(row.assignedToId).toBe(technician.id);
    const sla = SLA_HOURS.HIGH * HOUR;
    expect(row.dueAt.getTime()).toBeGreaterThanOrEqual(before + sla - 1000);
    expect(row.dueAt.getTime()).toBeLessThanOrEqual(after + sla + 1000);
    expect(row.dueAt.getTime()).not.toBe(ticket.dueAt.getTime());
  });

  test('dueAt follows the ticket’s own priority', async () => {
    const { ticket, report } = await makeTicket({ priority: 'LOW' });
    const before = Date.now();

    await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });

    const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
    expect(row.dueAt.getTime()).toBeGreaterThanOrEqual(before + SLA_HOURS.LOW * HOUR - 1000);
  });

  test('writes public REOPENED and FEEDBACK events with fixed messages', async () => {
    const { ticket, report } = await makeTicket();

    const res = await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });

    const events = await prisma.ticketEvent.findMany({
      where: { ticketId: ticket.id },
      orderBy: { id: 'asc' },
    });
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      type: 'REOPENED',
      fromStatus: 'RESOLVED',
      toStatus: 'ASSIGNED',
      isPublic: true,
      actorType: 'PUBLIC',
    });
    expect(events[1]).toMatchObject({
      type: 'FEEDBACK',
      message: 'Reporter says it is still broken',
      isPublic: true,
    });
    expect(res.body.data.events.map((e) => e.type)).toEqual(['REOPENED', 'FEEDBACK']);
  });

  test('works without a comment, and stores no COMMENT event', async () => {
    const { ticket, report } = await makeTicket();
    const res = await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });
    expect(res.status).toBe(200);
    expect(
      await prisma.ticketEvent.count({ where: { ticketId: ticket.id, type: 'COMMENT' } }),
    ).toBe(0);
  });

  test('a blank comment counts as no comment', async () => {
    const { ticket, report } = await makeTicket();
    const res = await feedback(report.trackingCode, { outcome: 'STILL_BROKEN', comment: '   ' });
    expect(res.status).toBe(200);
    expect(
      await prisma.ticketEvent.count({ where: { ticketId: ticket.id, type: 'COMMENT' } }),
    ).toBe(0);
  });

  test('a reopened ticket can be resolved and reported again (second reopen counts up)', async () => {
    const { ticket, report } = await makeTicket();
    await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
    });

    const res = await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });

    expect(res.status).toBe(200);
    expect((await prisma.ticket.findUnique({ where: { id: ticket.id } })).reopenCount).toBe(2);
  });
});

describe('feedback comment is private', () => {
  test.each(['FIXED', 'STILL_BROKEN'])(
    '%s: the comment is stored as a non-public COMMENT event and never returned',
    async (outcome) => {
      const { ticket, report } = await makeTicket();

      const res = await feedback(report.trackingCode, {
        outcome,
        comment: `  ${SECRET_COMMENT}  `,
      });
      expect(res.status).toBe(200);

      // In the database: one non-public COMMENT event holding the trimmed text.
      const comments = await prisma.ticketEvent.findMany({
        where: { ticketId: ticket.id, type: 'COMMENT' },
      });
      expect(comments).toHaveLength(1);
      expect(comments[0]).toMatchObject({
        message: SECRET_COMMENT,
        isPublic: false,
        actorType: 'PUBLIC',
        actorUserId: null,
      });

      // No public event carries it.
      const publicEvents = await prisma.ticketEvent.findMany({
        where: { ticketId: ticket.id, isPublic: true },
      });
      expect(publicEvents.length).toBeGreaterThan(0);
      for (const event of publicEvents) {
        expect(event.message ?? '').not.toContain('9876543210');
      }

      // Not in the POST response, nor in a later GET.
      expect(JSON.stringify(res.body)).not.toContain('9876543210');
      const again = await get(report.trackingCode);
      expect(again.status).toBe(200);
      expect(JSON.stringify(again.body)).not.toContain('9876543210');
      expect(JSON.stringify(again.body)).not.toContain('still dead');
    },
  );
});

describe('POST /api/public/track/:trackingCode/feedback — errors', () => {
  test.each(['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'CLOSED', 'REJECTED'])(
    'a %s ticket is 409 for both outcomes and is not changed',
    async (status) => {
      const { ticket, report } = await makeTicket({ status });
      for (const outcome of ['FIXED', 'STILL_BROKEN']) {
        const res = await feedback(report.trackingCode, { outcome });
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe('INVALID_TRANSITION');
      }
      const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
      expect(row.status).toBe(status);
      expect(row.reopenCount).toBe(0);
      expect(await prisma.ticketEvent.count()).toBe(0);
    },
  );

  test('an unknown code is 404', async () => {
    await makeTicket();
    const res = await feedback('TRK-ZZZZZZ', { outcome: 'FIXED' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('a malformed code is 400', async () => {
    const res = await feedback('nope', { outcome: 'FIXED' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain('trackingCode');
  });

  test.each([
    ['missing outcome', {}, 'outcome'],
    ['unknown outcome', { outcome: 'MAYBE' }, 'outcome'],
    ['lower-case outcome', { outcome: 'fixed' }, 'outcome'],
    ['outcome not a string', { outcome: 1 }, 'outcome'],
    ['comment not a string', { outcome: 'FIXED', comment: 42 }, 'comment'],
    ['comment too long', { outcome: 'FIXED', comment: 'x'.repeat(501) }, 'comment'],
  ])('%s is 400 and the ticket is unchanged', async (label, body, field) => {
    const { ticket, report } = await makeTicket();

    const res = await feedback(report.trackingCode, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
    expect((await prisma.ticket.findUnique({ where: { id: ticket.id } })).status).toBe('RESOLVED');
  });

  test('an unknown key (for example a status) is 400', async () => {
    const { ticket, report } = await makeTicket();
    const res = await feedback(report.trackingCode, { outcome: 'FIXED', status: 'CLOSED' });
    expect(res.status).toBe(400);
    expect((await prisma.ticket.findUnique({ where: { id: ticket.id } })).status).toBe('RESOLVED');
  });

  test('a 500-character comment is accepted', async () => {
    const { report } = await makeTicket();
    const res = await feedback(report.trackingCode, {
      outcome: 'STILL_BROKEN',
      comment: 'x'.repeat(500),
    });
    expect(res.status).toBe(200);
  });

  test('never returns reporter data, on success or on error', async () => {
    const { report } = await makeTicket();
    const bad = await feedback(report.trackingCode, { outcome: 'MAYBE' });
    expectNoReporterData(bad.body);
    const ok = await feedback(report.trackingCode, { outcome: 'STILL_BROKEN' });
    expectNoReporterData(ok.body);
    const closed = await feedback(report.trackingCode, { outcome: 'FIXED' });
    expect(closed.status).toBe(409);
    expectNoReporterData(closed.body);
  });
});

describe('POST /api/public/track/:trackingCode/feedback — rate limit', () => {
  test('the call after the limit is 429, even for invalid requests', async () => {
    const { report } = await makeTicket({ status: 'IN_PROGRESS' });

    for (let i = 0; i < FEEDBACK_RATE_LIMIT.max; i += 1) {
      const res = await feedback(report.trackingCode, i % 2 ? { outcome: 'FIXED' } : {});
      expect([400, 409]).toContain(res.status);
    }
    const res = await feedback(report.trackingCode, { outcome: 'FIXED' });

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });

  test('the GET is not limited', async () => {
    const { report } = await makeTicket();
    for (let i = 0; i < FEEDBACK_RATE_LIMIT.max + 5; i += 1) {
      expect((await get(report.trackingCode)).status).toBe(200);
    }
  });
});
