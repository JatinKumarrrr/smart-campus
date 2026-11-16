import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { RATE_LIMITS, SLA_HOURS, TEXT_LIMITS } from '../../src/config/rules.js';
import { prisma } from '../../src/lib/prisma.js';
import { TRACKING_CODE_PATTERN } from '../../src/lib/trackingCode.js';
import { reportsStore } from '../../src/middleware/rateLimits.js';
import {
  createAsset,
  createAssetType,
  createBlock,
  createRoom,
  createTicket,
} from '../helpers/factories.js';
import { resetDb } from '../helpers/resetDb.js';

let block;
let room;
let assetType;
let asset;

const HOUR = 60 * 60 * 1000;
const REPORTER = { reporterName: 'Priya Sharma', reporterEmail: 'Priya.Sharma@Example.com' };
const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000);

const post = (body) => request(app).post('/api/public/reports').send(body);
const validBody = (overrides = {}) => ({
  assetId: asset.id,
  issueType: 'NOT_WORKING',
  description: 'The AC is not cooling at all.',
  ...overrides,
});

async function counts() {
  const [tickets, reports, events] = await Promise.all([
    prisma.ticket.count(),
    prisma.report.count(),
    prisma.ticketEvent.count(),
  ]);
  return { tickets, reports, events };
}

function expectNoReporterData(value) {
  const text = JSON.stringify(value);
  expect(text).not.toContain('reporterName');
  expect(text).not.toContain('reporterEmail');
  expect(text).not.toMatch(/priya/i);
}

function expectFieldError(res, field) {
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('VALIDATION_ERROR');
  expect(res.body.error.details.map((d) => d.field)).toContain(field);
}

beforeEach(async () => {
  await resetDb();
  reportsStore.resetAll();
  block = await createBlock();
  room = await createRoom({ blockId: block.id });
  assetType = await createAssetType();
  asset = await createAsset({ roomId: room.id, assetTypeId: assetType.id, criticality: 'MEDIUM' });
});

afterAll(() => prisma.$disconnect());

describe('POST /api/public/reports — new ticket', () => {
  test('creates a ticket, a NEW_TICKET report and a public CREATED event', async () => {
    const res = await post(validBody(REPORTER));

    expect(res.status).toBe(201);
    expect(Object.keys(res.body.data).sort()).toEqual(['linkType', 'reference', 'trackingCode']);
    expect(res.body.data.linkType).toBe('NEW_TICKET');
    expect(res.body.data.trackingCode).toMatch(TRACKING_CODE_PATTERN);

    const ticket = await prisma.ticket.findFirstOrThrow();
    expect(res.body.data.reference).toBe(
      `SC-${ticket.createdAt.getUTCFullYear()}-${String(ticket.id).padStart(4, '0')}`,
    );
    expect(ticket).toMatchObject({
      reference: res.body.data.reference,
      assetId: asset.id,
      departmentId: assetType.departmentId,
      issueType: 'NOT_WORKING',
      title: 'Air conditioner – Not working',
      priority: 'HIGH',
      status: 'SUBMITTED',
      possibleDuplicateOfId: null,
      assignedToId: null,
    });
    expect(ticket.dueAt.getTime() - ticket.createdAt.getTime()).toBe(SLA_HOURS.HIGH * HOUR);

    const report = await prisma.report.findFirstOrThrow();
    expect(report).toMatchObject({
      trackingCode: res.body.data.trackingCode,
      ticketId: ticket.id,
      assetId: asset.id,
      issueType: 'NOT_WORKING',
      description: 'The AC is not cooling at all.',
      reporterName: 'Priya Sharma',
      reporterEmail: 'priya.sharma@example.com',
      linkType: 'NEW_TICKET',
      suggestedTicketId: null,
    });

    const events = await prisma.ticketEvent.findMany();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      ticketId: ticket.id,
      actorType: 'PUBLIC',
      actorUserId: null,
      type: 'CREATED',
      toStatus: 'SUBMITTED',
      isPublic: true,
    });
  });

  test('reporter name and email are never returned', async () => {
    const res = await post(validBody(REPORTER));
    expect(res.status).toBe(201);
    expectNoReporterData(res.body);
  });

  test('reporter name and email are optional; blank values are stored as null', async () => {
    const res = await post(validBody({ reporterName: '  ', reporterEmail: '' }));
    expect(res.status).toBe(201);
    const report = await prisma.report.findFirstOrThrow();
    expect(report.reporterName).toBeNull();
    expect(report.reporterEmail).toBeNull();
  });

  test('description is stored trimmed', async () => {
    await post(validBody({ description: '   Water drips from the unit.   ' }));
    const report = await prisma.report.findFirstOrThrow();
    expect(report.description).toBe('Water drips from the unit.');
  });

  test.each([
    ['ELECTRICAL_HAZARD', 'HIGH', 'URGENT', 'Electrical hazard'],
    ['ELECTRICAL_HAZARD', 'LOW', 'URGENT', 'Electrical hazard'],
    ['NOISE_OR_SMELL', 'LOW', 'LOW', 'Noise or smell'],
    ['POOR_PERFORMANCE', 'HIGH', 'HIGH', 'Poor performance'],
    ['WATER_LEAK', 'MEDIUM', 'HIGH', 'Water leak'],
  ])(
    '%s on a %s-criticality asset gets priority %s and the matching dueAt',
    async (issueType, criticality, priority, label) => {
      await prisma.asset.update({ where: { id: asset.id }, data: { criticality } });
      const res = await post(validBody({ issueType }));
      expect(res.status).toBe(201);
      const ticket = await prisma.ticket.findFirstOrThrow();
      expect(ticket.priority).toBe(priority);
      expect(ticket.title).toBe(`Air conditioner – ${label}`);
      expect(ticket.dueAt.getTime() - ticket.createdAt.getTime()).toBe(SLA_HOURS[priority] * HOUR);
    },
  );

  test('department comes from the asset type', async () => {
    const elec = await prisma.department.create({ data: { code: 'ELEC', name: 'Electrical' } });
    const fanType = await createAssetType({
      name: 'Ceiling fan',
      codePrefix: 'FAN',
      departmentId: elec.id,
    });
    const fan = await createAsset({
      roomId: room.id,
      assetTypeId: fanType.id,
      assetCode: 'FAN-32-204-01',
    });
    const res = await post(validBody({ assetId: fan.id }));
    expect(res.status).toBe(201);
    const ticket = await prisma.ticket.findFirstOrThrow();
    expect(ticket.departmentId).toBe(elec.id);
    expect(ticket.title).toBe('Ceiling fan – Not working');
  });

  test('UNDER_MAINTENANCE and OUT_OF_SERVICE assets can still be reported', async () => {
    for (const status of ['UNDER_MAINTENANCE', 'OUT_OF_SERVICE']) {
      await prisma.asset.update({ where: { id: asset.id }, data: { status } });
      expect((await post(validBody())).status).toBe(201);
    }
  });

  test('each report gets its own tracking code', async () => {
    const codes = [];
    for (let i = 0; i < 5; i += 1) {
      const res = await post(validBody());
      codes.push(res.body.data.trackingCode);
    }
    expect(new Set(codes).size).toBe(5);
    codes.forEach((code) => expect(code).toMatch(TRACKING_CODE_PATTERN));
  });
});

describe('POST /api/public/reports — duplicate handling', () => {
  test('links to the suggested ticket: LINKED_BY_REPORTER, no new ticket, REPORT_LINKED event', async () => {
    const existing = await createTicket({ assetId: asset.id, reference: 'SC-2026-0007' });

    const res = await post(validBody({ linkToTicketId: existing.id }));

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      trackingCode: expect.stringMatching(TRACKING_CODE_PATTERN),
      reference: 'SC-2026-0007',
      linkType: 'LINKED_BY_REPORTER',
    });
    expect(await prisma.ticket.count()).toBe(1);

    const report = await prisma.report.findFirstOrThrow();
    expect(report).toMatchObject({
      ticketId: existing.id,
      linkType: 'LINKED_BY_REPORTER',
      suggestedTicketId: existing.id,
    });

    const events = await prisma.ticketEvent.findMany();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      ticketId: existing.id,
      actorType: 'PUBLIC',
      type: 'REPORT_LINKED',
      isPublic: true,
    });
  });

  test('may link to an older candidate; suggestedTicketId still records the newest', async () => {
    const older = await createTicket({ assetId: asset.id, createdAt: minutesAgo(60) });
    const newer = await createTicket({
      assetId: asset.id,
      status: 'ASSIGNED',
      createdAt: minutesAgo(5),
    });

    const res = await post(validBody({ linkToTicketId: older.id }));

    expect(res.status).toBe(201);
    const report = await prisma.report.findFirstOrThrow();
    expect(report.ticketId).toBe(older.id);
    expect(report.suggestedTicketId).toBe(newer.id);
  });

  test('ignored suggestion: new ticket with the possible-duplicate badge', async () => {
    const existing = await createTicket({ assetId: asset.id, status: 'IN_PROGRESS' });

    const res = await post(validBody());

    expect(res.status).toBe(201);
    expect(res.body.data.linkType).toBe('NEW_TICKET');
    const created = await prisma.ticket.findFirstOrThrow({ where: { id: { not: existing.id } } });
    expect(created.possibleDuplicateOfId).toBe(existing.id);
    const report = await prisma.report.findFirstOrThrow();
    expect(report).toMatchObject({
      ticketId: created.id,
      linkType: 'NEW_TICKET',
      suggestedTicketId: existing.id,
    });
  });

  test('an open ticket of another issue type is not a suggestion', async () => {
    await createTicket({ assetId: asset.id, issueType: 'WATER_LEAK' });
    await post(validBody());
    const report = await prisma.report.findFirstOrThrow();
    expect(report.suggestedTicketId).toBeNull();
    const created = await prisma.ticket.findFirstOrThrow({ where: { issueType: 'NOT_WORKING' } });
    expect(created.possibleDuplicateOfId).toBeNull();
  });

  describe('linkToTicketId that is not a current candidate → 400, nothing written', () => {
    test.each([
      ['a RESOLVED ticket', { status: 'RESOLVED' }],
      ['a CLOSED ticket', { status: 'CLOSED' }],
      ['a REJECTED ticket', { status: 'REJECTED' }],
      ['a ticket of another issue type', { issueType: 'WATER_LEAK' }],
    ])('%s', async (_label, overrides) => {
      const ticket = await createTicket({ assetId: asset.id, ...overrides });
      const before = await counts();

      const res = await post(validBody({ linkToTicketId: ticket.id }));

      expectFieldError(res, 'linkToTicketId');
      expect(await counts()).toEqual(before);
    });

    test('an open ticket on another asset', async () => {
      const other = await createAsset({
        roomId: room.id,
        assetTypeId: assetType.id,
        assetCode: 'AC-32-204-02',
      });
      const ticket = await createTicket({ assetId: other.id });
      const before = await counts();

      const res = await post(validBody({ linkToTicketId: ticket.id }));

      expectFieldError(res, 'linkToTicketId');
      expect(await counts()).toEqual(before);
    });

    test('a ticket id that does not exist', async () => {
      const res = await post(validBody({ linkToTicketId: 999999 }));
      expectFieldError(res, 'linkToTicketId');
      expect(await counts()).toEqual({ tickets: 0, reports: 0, events: 0 });
    });
  });
});

describe('POST /api/public/reports — asset must be visible', () => {
  test.each([
    [
      'a RETIRED asset',
      () => prisma.asset.update({ where: { id: asset.id }, data: { status: 'RETIRED' } }),
    ],
    [
      'an asset in an inactive room',
      () => prisma.room.update({ where: { id: room.id }, data: { isActive: false } }),
    ],
    [
      'an asset in an inactive block',
      () => prisma.block.update({ where: { id: block.id }, data: { isActive: false } }),
    ],
  ])('%s → 404, nothing written', async (_label, hide) => {
    await hide();
    const res = await post(validBody());
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(await counts()).toEqual({ tickets: 0, reports: 0, events: 0 });
  });

  test('an unknown asset id → 404', async () => {
    const res = await post(validBody({ assetId: 999999 }));
    expect(res.status).toBe(404);
  });
});

describe('POST /api/public/reports — invalid input → 400', () => {
  const tooLong = 'x'.repeat(TEXT_LIMITS.descriptionMax + 1);
  const tooShort = 'x'.repeat(TEXT_LIMITS.descriptionMin - 1);

  test.each([
    ['missing assetId', { assetId: undefined }, 'assetId'],
    ['assetId as a string', { assetId: 'abc' }, 'assetId'],
    ['assetId 0', { assetId: 0 }, 'assetId'],
    ['unknown issue type', { issueType: 'BROKEN' }, 'issueType'],
    ['missing description', { description: undefined }, 'description'],
    ['description too short', { description: tooShort }, 'description'],
    ['description short after trimming', { description: `   ${tooShort}   ` }, 'description'],
    ['description too long', { description: tooLong }, 'description'],
    ['bad email', { reporterEmail: 'not-an-email' }, 'reporterEmail'],
    ['name over 100 characters', { reporterName: 'n'.repeat(101) }, 'reporterName'],
    ['linkToTicketId 0', { linkToTicketId: 0 }, 'linkToTicketId'],
    ['an unknown field', { priority: 'URGENT' }, ''],
  ])('%s', async (_label, overrides, field) => {
    const res = await post(validBody(overrides));
    expectFieldError(res, field);
    expect(await counts()).toEqual({ tickets: 0, reports: 0, events: 0 });
  });

  test('descriptions of exactly the min and max length are accepted', async () => {
    const min = 'x'.repeat(TEXT_LIMITS.descriptionMin);
    const max = 'x'.repeat(TEXT_LIMITS.descriptionMax);
    expect((await post(validBody({ description: min }))).status).toBe(201);
    expect((await post(validBody({ description: max }))).status).toBe(201);
  });
});

describe('POST /api/public/reports — honeypot', () => {
  test('a filled honeypot → 400 on website, nothing written', async () => {
    const res = await post(validBody({ website: 'http://spam.example' }));
    expectFieldError(res, 'website');
    expect(await counts()).toEqual({ tickets: 0, reports: 0, events: 0 });
  });

  test('a honeypot holding only spaces is still filled', async () => {
    expectFieldError(await post(validBody({ website: ' ' })), 'website');
  });

  test('an empty honeypot is fine', async () => {
    expect((await post(validBody({ website: '' }))).status).toBe(201);
  });
});

describe('POST /api/public/reports — public events hold no reporter data', () => {
  test('CREATED and REPORT_LINKED rows contain no reporter name or email', async () => {
    const first = await post(validBody(REPORTER));
    const ticket = await prisma.ticket.findFirstOrThrow();
    const linked = await post(validBody({ ...REPORTER, linkToTicketId: ticket.id }));
    expect(first.status).toBe(201);
    expect(linked.status).toBe(201);

    const events = await prisma.ticketEvent.findMany({ orderBy: { id: 'asc' } });
    expect(events.map((e) => e.type)).toEqual(['CREATED', 'REPORT_LINKED']);
    events.forEach((event) => expect(event.isPublic).toBe(true));
    expectNoReporterData(events);
  });
});

describe('POST /api/public/reports — rate limit', () => {
  test(`the ${RATE_LIMITS.reports.max + 1}th call in 15 minutes → 429 RATE_LIMITED`, async () => {
    for (let i = 0; i < RATE_LIMITS.reports.max; i += 1) {
      expect((await post(validBody())).status).toBe(201);
    }

    const res = await post(validBody());

    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many reports. Please try again later.',
        details: [],
      },
    });
    expect(await prisma.report.count()).toBe(RATE_LIMITS.reports.max);
  });

  test('invalid requests count toward the limit too', async () => {
    for (let i = 0; i < RATE_LIMITS.reports.max; i += 1) {
      expect((await post({})).status).toBe(400);
    }
    expect((await post(validBody())).status).toBe(429);
  });
});
