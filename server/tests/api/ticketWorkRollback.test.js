import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

// Make every event write fail, to prove each P2-T5b action is one transaction: the ticket,
// the asset and the maintenance log all stay as they were.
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

const snapshot = async () => ({
  tickets: await prisma.ticket.findMany({ orderBy: { id: 'asc' } }),
  assets: await prisma.asset.findMany({ orderBy: { id: 'asc' } }),
  logs: await prisma.maintenanceLog.count(),
  events: await prisma.ticketEvent.count(),
});

beforeEach(async () => {
  await resetDb();
  w = await createTicketWorld();
});

afterAll(() => prisma.$disconnect());

describe('P2-T5b actions — transaction rollback', () => {
  test.each([
    ['start', 'ASSIGNED', 'start', undefined],
    [
      'resolve (ASSET_REPLACED)',
      'IN_PROGRESS',
      'logs',
      { diagnosis: 'Dead.', workPerformed: 'Replaced.', outcome: 'ASSET_REPLACED', resolve: true },
    ],
    [
      'log without resolve',
      'IN_PROGRESS',
      'logs',
      { diagnosis: 'Dead.', workPerformed: 'Tried.', outcome: 'NOT_FIXED' },
    ],
    ['close', 'RESOLVED', 'close', undefined],
    ['reopen', 'RESOLVED', 'reopen', { comment: 'Still broken.' }],
    ['comment', 'ASSIGNED', 'comments', { message: 'Note.' }],
  ])(
    '%s: if the event write fails, ticket, asset and logs are unchanged',
    async (_l, status, action, body) => {
      const { ticket } = await createTicketWithReport({
        assetId: w.asset.id,
        status,
        assignedToId: w.technician.id,
      });
      const before = await snapshot();

      const res = await request(app)
        .post(`/api/tickets/${ticket.id}/${action}`)
        .set('Cookie', w.adminCookie)
        .send(body);

      expect(res.status).toBe(500);
      expect(await snapshot()).toEqual(before);
    },
  );
});
