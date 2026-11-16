import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

// Make every event write fail, to prove each staff action is one transaction.
// ESM mocks must be registered before the modules that import them are loaded.
jest.unstable_mockModule('../../src/services/eventService.js', () => ({
  record: jest.fn(async () => {
    throw new Error('Simulated event write failure');
  }),
}));

const { default: request } = await import('supertest');
const { default: app } = await import('../../src/app.js');
const { prisma } = await import('../../src/lib/prisma.js');
const { resetDb } = await import('../helpers/resetDb.js');
const { createTicketWorld, createTicketWithReport } = await import('../helpers/tickets.js');

let w;
let source;
let target;

const post = (id, action, body) =>
  request(app).post(`/api/tickets/${id}/${action}`).set('Cookie', w.adminCookie).send(body);

const snapshot = async () => ({
  tickets: await prisma.ticket.findMany({ orderBy: { id: 'asc' } }),
  reports: await prisma.report.findMany({ orderBy: { id: 'asc' } }),
  events: await prisma.ticketEvent.count(),
});

beforeEach(async () => {
  await resetDb();
  w = await createTicketWorld();
  ({ ticket: source } = await createTicketWithReport({ assetId: w.asset.id }));
  ({ ticket: target } = await createTicketWithReport({ assetId: w.asset.id }));
});

afterAll(() => prisma.$disconnect());

describe('staff ticket actions — transaction rollback', () => {
  test.each([
    [
      'assign with a priority override',
      'assign',
      () => ({ technicianId: w.technician.id, priority: 'URGENT' }),
    ],
    ['reject', 'reject', () => ({ reason: 'Not a campus asset.' })],
    ['merge', 'merge', () => ({ targetTicketId: target.id })],
  ])(
    '%s: if the event write fails, tickets and reports are unchanged',
    async (_l, action, body) => {
      const before = await snapshot();

      const res = await post(source.id, action, body());

      expect(res.status).toBe(500);
      expect(await snapshot()).toEqual(before);
      expect(before.events).toBe(0);
    },
  );
});
