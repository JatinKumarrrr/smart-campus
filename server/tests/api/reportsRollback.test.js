import { afterAll, beforeEach, describe, expect, jest, test } from '@jest/globals';

// Make every event write fail, to prove the whole submission is one transaction.
// ESM mocks must be registered before the modules that import them are loaded.
jest.unstable_mockModule('../../src/services/eventService.js', () => ({
  record: jest.fn(async () => {
    throw new Error('Simulated event write failure');
  }),
}));

const { default: request } = await import('supertest');
const { default: app } = await import('../../src/app.js');
const { prisma } = await import('../../src/lib/prisma.js');
const { reportsStore } = await import('../../src/middleware/rateLimits.js');
const { createAsset, createTicket } = await import('../helpers/factories.js');
const { resetDb } = await import('../helpers/resetDb.js');

let asset;

const post = (body) => request(app).post('/api/public/reports').send(body);
const counts = async () => ({
  tickets: await prisma.ticket.count(),
  reports: await prisma.report.count(),
  events: await prisma.ticketEvent.count(),
});

beforeEach(async () => {
  await resetDb();
  reportsStore.resetAll();
  asset = await createAsset();
});

afterAll(() => prisma.$disconnect());

describe('POST /api/public/reports — transaction rollback', () => {
  test('new ticket: if the event write fails, no ticket or report remains', async () => {
    const res = await post({
      assetId: asset.id,
      issueType: 'NOT_WORKING',
      description: 'The AC is not cooling at all.',
    });

    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect(await counts()).toEqual({ tickets: 0, reports: 0, events: 0 });
  });

  test('linked report: if the event write fails, no report is added', async () => {
    const existing = await createTicket({ assetId: asset.id });

    const res = await post({
      assetId: asset.id,
      issueType: 'NOT_WORKING',
      description: 'Same problem here, still not cooling.',
      linkToTicketId: existing.id,
    });

    expect(res.status).toBe(500);
    expect(await counts()).toEqual({ tickets: 1, reports: 0, events: 0 });
  });
});
