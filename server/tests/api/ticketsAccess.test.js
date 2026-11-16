import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { cookieFor } from '../helpers/auth.js';
import { createUser } from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';
import { createTicketWorld, createTicketWithReport } from '../helpers/tickets.js';

// SDLC §7 permission matrix for the staff ticket routes in P2-T5a.
// 401 without login, 403 for the wrong role, 403 for another technician's ticket.
let w;
let mine; // assigned to w.technician
let submitted;
let target;

beforeEach(async () => {
  await resetDb();
  w = await createTicketWorld();
  ({ ticket: mine } = await createTicketWithReport({
    assetId: w.asset.id,
    status: 'ASSIGNED',
    assignedToId: w.technician.id,
  }));
  ({ ticket: submitted } = await createTicketWithReport({ assetId: w.asset.id }));
  ({ ticket: target } = await createTicketWithReport({ assetId: w.asset.id }));
});

afterAll(() => prisma.$disconnect());

// Admin-only actions, with a body that would succeed for an admin.
const adminActions = () => [
  ['assign', submitted, { technicianId: w.technician.id }],
  ['reject', submitted, { reason: 'Not a campus asset.' }],
  ['merge', submitted, { targetTicketId: target.id }],
];

describe('401 without login', () => {
  test('GET /api/tickets', async () => {
    const res = await request(app).get('/api/tickets');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('GET /api/tickets/:id', async () => {
    expect((await request(app).get(`/api/tickets/${mine.id}`)).status).toBe(401);
  });

  test.each(['assign', 'reject', 'merge'])('POST /api/tickets/:id/%s', async (action) => {
    const [, ticket, body] = adminActions().find(([a]) => a === action);
    const res = await request(app).post(`/api/tickets/${ticket.id}/${action}`).send(body);
    expect(res.status).toBe(401);
    expect(await prisma.ticketEvent.count()).toBe(0);
  });

  test('a deactivated admin is logged out at once', async () => {
    const gone = await createUser({ email: 'gone@campus.test', role: 'ADMIN', isActive: false });
    const res = await request(app).get('/api/tickets').set('Cookie', cookieFor(gone));
    expect(res.status).toBe(401);
  });
});

describe('403 wrong role: a technician on admin-only routes', () => {
  test.each(['assign', 'reject', 'merge'])(
    'POST /api/tickets/:id/%s on an unassigned ticket → 403, nothing changed',
    async (action) => {
      const [, ticket, body] = adminActions().find(([a]) => a === action);

      const res = await request(app)
        .post(`/api/tickets/${ticket.id}/${action}`)
        .set('Cookie', w.technicianCookie)
        .send(body);

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect((await prisma.ticket.findUnique({ where: { id: ticket.id } })).status).toBe(
        'SUBMITTED',
      );
      expect(await prisma.ticketEvent.count()).toBe(0);
    },
  );

  test('even on their own assigned ticket, a technician cannot reassign it → 403', async () => {
    const res = await request(app)
      .post(`/api/tickets/${mine.id}/assign`)
      .set('Cookie', w.technicianCookie)
      .send({ technicianId: w.otherTechnician.id });

    expect(res.status).toBe(403);
    expect((await prisma.ticket.findUnique({ where: { id: mine.id } })).assignedToId).toBe(
      w.technician.id,
    );
  });
});

describe("403 another technician's ticket", () => {
  test('GET /api/tickets/:id → 403', async () => {
    const res = await request(app)
      .get(`/api/tickets/${mine.id}`)
      .set('Cookie', w.otherTechnicianCookie);
    expect(res.status).toBe(403);
  });

  test('GET /api/tickets does not list it', async () => {
    const res = await request(app).get('/api/tickets').set('Cookie', w.otherTechnicianCookie);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});

describe('allowed', () => {
  test('technician: list and own detail → 200', async () => {
    const listRes = await request(app).get('/api/tickets').set('Cookie', w.technicianCookie);
    const detailRes = await request(app)
      .get(`/api/tickets/${mine.id}`)
      .set('Cookie', w.technicianCookie);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.map((t) => t.id)).toEqual([mine.id]);
    expect(detailRes.status).toBe(200);
  });

  test.each(['assign', 'reject', 'merge'])('admin: POST %s → 200', async (action) => {
    const [, ticket, body] = adminActions().find(([a]) => a === action);

    const res = await request(app)
      .post(`/api/tickets/${ticket.id}/${action}`)
      .set('Cookie', w.adminCookie)
      .send(body);

    expect(res.status).toBe(200);
  });
});
