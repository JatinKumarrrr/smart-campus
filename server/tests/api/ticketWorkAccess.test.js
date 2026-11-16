import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { resetDb } from '../helpers/resetDb.js';
import { createTicketWorld, createTicketWithReport } from '../helpers/tickets.js';

// SDLC §7 permission matrix for the P2-T5b routes (T5a routes: ticketsAccess.test.js).
// start, logs, comments: Admin or the assigned technician. close, reopen: Admin only.
let w;
let tickets; // one ticket per route, assigned to w.technician, in the state the route needs

const ticketIn = async (status) =>
  (
    await createTicketWithReport({
      assetId: w.asset.id,
      status,
      assignedToId: w.technician.id,
    })
  ).ticket;

// [route, ticket key, body that succeeds for an allowed user, success status]
const ROUTES = [
  ['start', 'ASSIGNED', undefined, 200],
  [
    'logs',
    'IN_PROGRESS',
    { diagnosis: 'Loose wire.', workPerformed: 'Tightened.', outcome: 'REPAIRED', resolve: true },
    201,
  ],
  ['comments', 'ASSIGNED', { message: 'On my way.' }, 201],
  ['close', 'RESOLVED', undefined, 200],
  ['reopen', 'RESOLVED', { comment: 'Still broken.' }, 200],
];
const route = (name) => ROUTES.find(([r]) => r === name);
const send = (name, cookie) => {
  const [, status, body] = route(name);
  const req = request(app).post(`/api/tickets/${tickets[status].id}/${name}`);
  if (cookie) req.set('Cookie', cookie);
  return req.send(body);
};

// Nothing may change after a refused request.
const snapshot = async () => ({
  tickets: await prisma.ticket.findMany({ orderBy: { id: 'asc' } }),
  asset: await prisma.asset.findUnique({ where: { id: w.asset.id } }),
  logs: await prisma.maintenanceLog.count(),
  events: await prisma.ticketEvent.count(),
});

beforeEach(async () => {
  await resetDb();
  w = await createTicketWorld();
  tickets = {
    ASSIGNED: await ticketIn('ASSIGNED'),
    IN_PROGRESS: await ticketIn('IN_PROGRESS'),
    RESOLVED: await ticketIn('RESOLVED'),
  };
});

afterAll(() => prisma.$disconnect());

const ALL = ROUTES.map(([r]) => r);

describe('401 without login', () => {
  test.each(ALL)('POST /api/tickets/:id/%s → 401, nothing changed', async (name) => {
    const before = await snapshot();
    const res = await send(name);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
    expect(await snapshot()).toEqual(before);
  });
});

describe('403 wrong role: a technician on admin-only routes', () => {
  test.each(['close', 'reopen'])(
    'POST /api/tickets/:id/%s on their own RESOLVED ticket → 403, nothing changed',
    async (name) => {
      const before = await snapshot();
      const res = await send(name, w.technicianCookie);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(await snapshot()).toEqual(before);
    },
  );
});

describe("403 another technician's ticket", () => {
  test.each(['start', 'logs', 'comments'])(
    'POST /api/tickets/:id/%s → 403, nothing changed',
    async (name) => {
      const before = await snapshot();
      const res = await send(name, w.otherTechnicianCookie);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(await snapshot()).toEqual(before);
    },
  );

  test('a log without resolve on another technician’s ticket → 403', async () => {
    const res = await request(app)
      .post(`/api/tickets/${tickets.IN_PROGRESS.id}/logs`)
      .set('Cookie', w.otherTechnicianCookie)
      .send({ diagnosis: 'Looked.', workPerformed: 'Nothing.', outcome: 'NOT_FIXED' });
    expect(res.status).toBe(403);
    expect(await prisma.maintenanceLog.count()).toBe(0);
  });

  test('an unassigned (SUBMITTED) ticket: technician comment → 403', async () => {
    const { ticket } = await createTicketWithReport({ assetId: w.asset.id });
    const res = await request(app)
      .post(`/api/tickets/${ticket.id}/comments`)
      .set('Cookie', w.technicianCookie)
      .send({ message: 'Hello.' });
    expect(res.status).toBe(403);
  });
});

describe('allowed', () => {
  test.each(['start', 'logs', 'comments'])(
    'assigned technician: POST %s → success',
    async (name) => {
      const res = await send(name, w.technicianCookie);
      expect(res.status).toBe(route(name)[3]);
    },
  );

  test.each(ALL)('admin: POST %s → success', async (name) => {
    const res = await send(name, w.adminCookie);
    expect(res.status).toBe(route(name)[3]);
  });
});
