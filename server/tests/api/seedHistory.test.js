// Seed v2 (P3-T3): planted cases through the real analytics endpoints, state-machine
// consistency of every seeded ticket, repeatability, timing and the production guard.
import { afterAll, beforeAll, describe, expect, test } from '@jest/globals';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { assertSafeToSeed, seedV1Part1, seedV1Part2 } from '../../prisma/seed.js';
import { buildHistory, loadMasterData, PLANTED, seedHistory } from '../../prisma/seedHistory.js';
import app from '../../src/app.js';
import { OPEN_STATUSES } from '../../src/config/rules.js';
import { prisma } from '../../src/lib/prisma.js';
import { assertTransition } from '../../src/services/ticketStateMachine.js';
import { cookieFor } from '../helpers/auth.js';
import { resetDb } from '../helpers/resetDb.js';

const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = 'seed-test-password';
const quiet = () => {};

async function seedAll(now = new Date()) {
  await seedV1Part1(prisma, { password: PASSWORD });
  await seedV1Part2(prisma);
  return seedHistory(prisma, { now, log: quiet });
}

async function adminCookie() {
  const admin = await prisma.user.findUnique({ where: { email: 'admin@campus.test' } });
  return cookieFor(admin);
}

async function assetId(assetCode) {
  return (await prisma.asset.findUnique({ where: { assetCode } })).id;
}

afterAll(() => prisma.$disconnect());

describe('seed v2: planted cases through the analytics endpoints (seeded now)', () => {
  let cookie;
  let seedMs;
  let result;

  beforeAll(async () => {
    await resetDb();
    const start = Date.now();
    result = await seedAll();
    seedMs = Date.now() - start;
    cookie = await adminCookie();
  });

  test('the whole seed (v1 + v2) finishes in under 30 seconds', () => {
    expect(seedMs).toBeLessThan(30000);
  });

  test('about 150 tickets, in every state', () => {
    expect(result.tickets).toBe(150);
    expect(Object.keys(result.byStatus).sort()).toEqual(
      ['ASSIGNED', 'CLOSED', 'IN_PROGRESS', 'REJECTED', 'RESOLVED', 'SUBMITTED'].sort(),
    );
  });

  test('AC-32-204-01 scores 93 High with 4 reasons via GET /api/analytics/assets/:id/risk', async () => {
    const id = await assetId(PLANTED.highRiskAc);
    const res = await request(app).get(`/api/analytics/assets/${id}/risk`).set('Cookie', cookie);
    expect(res.status).toBe(200);
    const { risk, recurrence } = res.body.data;
    expect(risk.score).toBe(93);
    expect(risk.band).toBe('High');
    expect(risk.factors).toEqual({ F: 100, S: 100, P: 100, D: 64.3 });
    expect(risk.reasons.map((r) => r.factor)).toEqual(['F', 'S', 'P', 'D']);
    expect(risk.details.ticketCount).toBe(4);
    expect(risk.details.openDays).toBe(9);
    expect(recurrence.quickRecurrence.returns).toHaveLength(1);
    expect(recurrence.quickRecurrence.returns[0]).toMatchObject({
      issueType: 'NOT_WORKING',
      days: 16,
    });
  });

  test('AC-32-204-01 has 4 tickets, all resolved', async () => {
    const tickets = await prisma.ticket.findMany({
      where: { asset: { assetCode: PLANTED.highRiskAc } },
    });
    expect(tickets).toHaveLength(4);
    for (const t of tickets) {
      expect(t.resolvedAt).not.toBeNull();
      expect(['RESOLVED', 'CLOSED']).toContain(t.status);
    }
  });

  test('/at-risk: the AC is first at 93; the projector is Moderate; nothing else is High', async () => {
    const res = await request(app).get('/api/analytics/at-risk?limit=50').set('Cookie', cookie);
    expect(res.status).toBe(200);
    const rows = res.body.data;
    expect(rows[0]).toMatchObject({ score: 93, band: 'High' });
    expect(rows[0].asset.assetCode).toBe(PLANTED.highRiskAc);
    expect(rows[0].reasons).toHaveLength(4);
    expect(rows.filter((r) => r.band === 'High')).toHaveLength(1);
    const projector = rows.find((r) => r.asset.assetCode === PLANTED.moderateProjector);
    expect(projector.band).toBe('Moderate');
    expect(rows.some((r) => r.asset.assetCode === PLANTED.replaceFan)).toBe(true);
  });

  test('/repeat-failures lists exactly the AC (4 tickets + quick return) and the fan (3)', async () => {
    const res = await request(app).get('/api/analytics/repeat-failures').set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.map((r) => [r.asset.assetCode, r.frequency.count])).toEqual([
      [PLANTED.highRiskAc, 4],
      [PLANTED.replaceFan, 3],
    ]);
    expect(res.body.data[0].quickRecurrence.fired).toBe(true);
    expect(res.body.data[1].quickRecurrence.fired).toBe(false);
  });

  test('the fan passes 50% of its replacement estimate (Review for replacement)', async () => {
    const id = await assetId(PLANTED.replaceFan);
    const res = await request(app).get(`/api/analytics/assets/${id}/risk`).set('Cookie', cookie);
    const { repairVsReplace } = res.body.data;
    expect(repairVsReplace.flag).toBe('REVIEW');
    expect(repairVsReplace.lifetimeCost).toBe(1850);
    expect(repairVsReplace.ratio).toBeGreaterThanOrEqual(0.5);
    expect(repairVsReplace.logsMissingCost).toBe(1);
  });

  test('exactly 3 overdue open tickets, on the planted assets', async () => {
    const res = await request(app)
      .get('/api/tickets?overdue=true&pageSize=50')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.map((t) => t.asset.assetCode).sort()).toEqual([...PLANTED.overdue].sort());
    expect(res.body.data.map((t) => t.status).sort()).toEqual([
      'ASSIGNED',
      'IN_PROGRESS',
      'SUBMITTED',
    ]);
  });

  test('exactly 2 tickets carry a possible-duplicate badge, each pointing at an open ticket', async () => {
    const dups = await prisma.ticket.findMany({
      where: { possibleDuplicateOfId: { not: null } },
      include: { possibleDuplicateOf: true, asset: true, reports: true },
    });
    expect(dups).toHaveLength(2);
    for (const d of dups) {
      expect(PLANTED.duplicates).toContain(d.asset.assetCode);
      expect(d.status).toBe('SUBMITTED');
      expect(OPEN_STATUSES).toContain(d.possibleDuplicateOf.status);
      expect(d.possibleDuplicateOf.issueType).toBe(d.issueType);
      expect(d.reports[0].suggestedTicketId).toBe(d.possibleDuplicateOfId);
    }
  });

  test('every seeded ticket is reachable through the §9 state machine, with ordered times', async () => {
    const tickets = await prisma.ticket.findMany({
      include: {
        events: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], include: { actorUser: true } },
        logs: true,
        assignedTo: true,
        reports: true,
      },
    });
    const actionFor = (e) => {
      if (e.type === 'ASSIGNED') return 'assign';
      if (e.type === 'MERGED') return 'merge';
      if (e.type === 'REOPENED') return 'reopen';
      return {
        'SUBMITTED>REJECTED': 'reject',
        'ASSIGNED>IN_PROGRESS': 'start',
        'IN_PROGRESS>RESOLVED': 'resolve',
        'RESOLVED>CLOSED': 'close',
      }[`${e.fromStatus}>${e.toStatus}`];
    };

    for (const ticket of tickets) {
      const [created, ...rest] = ticket.events;
      expect(created).toMatchObject({ type: 'CREATED', toStatus: 'SUBMITTED' });
      expect(created.createdAt).toEqual(ticket.createdAt);

      const state = { id: ticket.id, status: 'SUBMITTED', assignedToId: null };
      let previous = created.createdAt.getTime();
      for (const e of rest) {
        expect(e.createdAt.getTime()).toBeGreaterThanOrEqual(previous);
        previous = e.createdAt.getTime();
        if (e.toStatus === null) continue;
        const action = actionFor(e);
        const actor = e.actorType === 'PUBLIC' ? { type: 'PUBLIC' } : e.actorUser;
        const input = {
          technicianId: ticket.assignedToId,
          reason: ticket.rejectionReason,
          targetTicketId: action === 'merge' ? ticket.id + 1_000_000 : undefined,
          comment: 'replayed',
          log: { resolve: true, outcome: ticket.logs.find((l) => l.resolvesTicket)?.outcome },
        };
        expect(() =>
          assertTransition({ ticket: state, action, to: e.toStatus, actor, input }),
        ).not.toThrow();
        expect(e.fromStatus ?? state.status).toBe(state.status);
        state.status = e.toStatus;
        if (action === 'assign') state.assignedToId = ticket.assignedToId;
      }
      expect(state.status).toBe(ticket.status);

      // created < assigned < started < resolved < closed, and nothing after now.
      const times = [
        ticket.createdAt,
        ticket.assignedAt,
        ticket.startedAt,
        ticket.resolvedAt,
        ticket.closedAt,
      ]
        .filter(Boolean)
        .map((d) => d.getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(new Set(times).size).toBe(times.length);
      expect(Math.max(...times)).toBeLessThan(Date.now());

      // The technician comes from the routed department.
      if (ticket.assignedTo) expect(ticket.assignedTo.departmentId).toBe(ticket.departmentId);
      // A resolved ticket has its resolving log at resolvedAt.
      if (ticket.resolvedAt) {
        const resolving = ticket.logs
          .filter((l) => l.resolvesTicket)
          .map((l) => l.createdAt.getTime());
        expect(resolving).toContain(ticket.resolvedAt.getTime());
      }
      // Only merged tickets lose their reports.
      if (ticket.rejectionReason?.startsWith('Duplicate of'))
        expect(ticket.reports).toHaveLength(0);
      else expect(ticket.reports.length).toBeGreaterThan(0);
    }
  });

  test('an IN_PROGRESS ticket leaves its asset UNDER_MAINTENANCE', async () => {
    const pc = await prisma.asset.findUnique({ where: { assetCode: PLANTED.overdue[2] } });
    expect(pc.status).toBe('UNDER_MAINTENANCE');
    const ac = await prisma.asset.findUnique({ where: { assetCode: PLANTED.highRiskAc } });
    expect(ac.status).toBe('OPERATIONAL');
  });
});

describe('seed v2: the AC score does not depend on the day', () => {
  test('still 93 High 30 days after seeding', async () => {
    await resetDb();
    // Seeding "30 days ago" and asking now is the same as asking 30 days after seeding.
    await seedAll(new Date(Date.now() - 30 * DAY));
    const id = await assetId(PLANTED.highRiskAc);
    const res = await request(app)
      .get(`/api/analytics/assets/${id}/risk`)
      .set('Cookie', await adminCookie());
    expect(res.body.data.risk).toMatchObject({ score: 93, band: 'High' });
    expect(res.body.data.risk.reasons).toHaveLength(4);
  });
});

describe('seed v2: repeatable', () => {
  const snapshot = async () => ({
    tickets: await prisma.ticket.findMany({ orderBy: { id: 'asc' } }),
    reports: await prisma.report.findMany({ orderBy: { id: 'asc' } }),
    logs: await prisma.maintenanceLog.findMany({ orderBy: { id: 'asc' } }),
    events: await prisma.ticketEvent.findMany({ orderBy: { id: 'asc' } }),
    assets: await prisma.asset.findMany({
      orderBy: { id: 'asc' },
      select: { id: true, status: true, lastServicedAt: true },
    }),
  });
  const counts = async () => ({
    departments: await prisma.department.count(),
    assetTypes: await prisma.assetType.count(),
    users: await prisma.user.count(),
    blocks: await prisma.block.count(),
    rooms: await prisma.room.count(),
    assets: await prisma.asset.count(),
    tickets: await prisma.ticket.count(),
    reports: await prisma.report.count(),
    logs: await prisma.maintenanceLog.count(),
    events: await prisma.ticketEvent.count(),
  });

  test('seeding twice with the same now gives identical rows and the same counts', async () => {
    await resetDb();
    const now = new Date();
    await seedAll(now);
    const first = await snapshot();
    const firstCounts = await counts();
    await seedAll(now);
    expect(await counts()).toEqual(firstCounts);
    expect(await snapshot()).toEqual(first);
    expect(firstCounts).toMatchObject({ assets: 72, users: 6, tickets: 150 });
  });

  test('seeding again later gives the same counts, and new app tickets get fresh ids', async () => {
    const before = await counts();
    await seedHistory(prisma, { now: new Date(Date.now() + 1000), log: quiet });
    expect(await counts()).toEqual(before);
    const seq = await prisma.$queryRaw`SELECT last_value FROM tickets_id_seq`;
    expect(Number(seq[0].last_value)).toBe(150);
  });

  test('buildHistory is pure: same input, same output', async () => {
    const master = await loadMasterData(prisma);
    const now = new Date('2026-11-20T06:00:00.000Z');
    expect(buildHistory(now, master)).toEqual(buildHistory(now, master));
  });

  test('prints a warning that names the database, never the URL', async () => {
    const lines = [];
    await seedHistory(prisma, { log: (line) => lines.push(line) });
    expect(lines.join('\n')).toMatch(/WARNING: .*ALL ticket history.*"smartcampus_test"/);
    expect(lines.join('\n')).not.toMatch(/postgres(ql)?:\/\//);
  });
});

describe('seed: production guard', () => {
  test('assertSafeToSeed refuses production and allows the others', () => {
    expect(() => assertSafeToSeed('production')).toThrow(/Refusing to seed/);
    expect(() => assertSafeToSeed('development')).not.toThrow();
    expect(() => assertSafeToSeed('test')).not.toThrow();
  });

  test('npm run seed with NODE_ENV=production exits with an error and changes nothing', async () => {
    const before = await prisma.ticket.findMany({ select: { id: true, updatedAt: true } });
    const script = fileURLToPath(new URL('../../prisma/seed.js', import.meta.url));
    const run = spawnSync(process.execPath, [script], {
      env: { ...process.env, NODE_ENV: 'production', SEED_PASSWORD: PASSWORD },
      encoding: 'utf8',
    });
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/Refusing to seed: NODE_ENV is "production"/);
    expect(await prisma.ticket.findMany({ select: { id: true, updatedAt: true } })).toEqual(before);
  });
});
