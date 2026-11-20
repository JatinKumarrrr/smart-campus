import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

// Make every event write fail, to prove feedback is one transaction.
// ESM mocks must be registered before the modules that import them are loaded.
jest.unstable_mockModule('../../src/services/eventService.js', () => ({
  record: jest.fn(async () => {
    throw new Error('Simulated event write failure');
  }),
}));

const { default: request } = await import('supertest');
const { default: app } = await import('../../src/app.js');
const { prisma } = await import('../../src/lib/prisma.js');
const { feedbackStore, publicReadStore } = await import('../../src/middleware/rateLimits.js');
const { createAsset, createReport, createTicket, createUser } =
  await import('../helpers/factories.js');
const { resetDb } = await import('../helpers/resetDb.js');

let ticket;
let report;
let resolvedAt;

const feedback = (body) =>
  request(app).post(`/api/public/track/${report.trackingCode}/feedback`).send(body);

beforeEach(async () => {
  await resetDb();
  feedbackStore.resetAll();
  publicReadStore.resetAll();
  const asset = await createAsset();
  const technician = await createUser({ role: 'TECHNICIAN', email: 'tech@campus.test' });
  resolvedAt = new Date(Date.now() - 60 * 60 * 1000);
  ticket = await createTicket({
    assetId: asset.id,
    status: 'RESOLVED',
    assignedToId: technician.id,
    resolvedAt,
  });
  report = await createReport(ticket);
});

afterAll(() => prisma.$disconnect());

describe('POST /api/public/track/:trackingCode/feedback — transaction rollback', () => {
  test.each(['FIXED', 'STILL_BROKEN'])(
    '%s: if the event write fails, the ticket is unchanged and no event remains',
    async (outcome) => {
      const res = await feedback({ outcome, comment: 'Still not cooling.' });

      expect(res.status).toBe(500);
      const row = await prisma.ticket.findUnique({ where: { id: ticket.id } });
      expect(row.status).toBe('RESOLVED');
      expect(row.closedAt).toBeNull();
      expect(row.reopenCount).toBe(0);
      expect(row.resolvedAt).toEqual(resolvedAt);
      expect(row.dueAt).toEqual(ticket.dueAt);
      expect(await prisma.ticketEvent.count()).toBe(0);
    },
  );
});
