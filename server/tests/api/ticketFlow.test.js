import { afterAll, beforeEach, describe, expect, test } from '@jest/globals';
import request from 'supertest';
import app from '../../src/app.js';
import { prisma } from '../../src/lib/prisma.js';
import { feedbackStore, publicReadStore, reportsStore } from '../../src/middleware/rateLimits.js';
import { resetDb } from '../helpers/resetDb.js';
import { createTicketWorld } from '../helpers/tickets.js';

// P2-T5 acceptance (Playbook): the full flow through the real routes —
// report → assign → start → log NOT_FIXED → log REPAIRED resolve → feedback FIXED —
// checking statuses, timestamps, asset status and lastServicedAt, and the event count.
let w;

beforeEach(async () => {
  await resetDb();
  reportsStore.resetAll();
  feedbackStore.resetAll();
  publicReadStore.resetAll();
  w = await createTicketWorld();
});

afterAll(() => prisma.$disconnect());

const staffPost = (cookie, id, action, body) =>
  request(app).post(`/api/tickets/${id}/${action}`).set('Cookie', cookie).send(body);
const ticketRow = (id) => prisma.ticket.findUnique({ where: { id } });
const assetRow = () => prisma.asset.findUnique({ where: { id: w.asset.id } });
const eventTypes = async (ticketId) =>
  (await prisma.ticketEvent.findMany({ where: { ticketId }, orderBy: { id: 'asc' } })).map(
    (e) => e.type,
  );

describe('full ticket flow', () => {
  test('report → assign → start → NOT_FIXED → REPAIRED resolve → feedback FIXED', async () => {
    // 1. Public report → new SUBMITTED ticket.
    const reportRes = await request(app).post('/api/public/reports').send({
      assetId: w.asset.id,
      issueType: 'NOT_WORKING',
      description: 'The AC does not turn on at all.',
      reporterName: 'Secret Reporter',
      reporterEmail: 'secret.reporter@example.com',
    });
    expect(reportRes.status).toBe(201);
    const { trackingCode } = reportRes.body.data;
    const { ticketId: id } = await prisma.report.findUnique({ where: { trackingCode } });
    let row = await ticketRow(id);
    expect(row.status).toBe('SUBMITTED');
    expect((await assetRow()).status).toBe('OPERATIONAL');

    // 2. Admin assigns.
    expect(
      (await staffPost(w.adminCookie, id, 'assign', { technicianId: w.technician.id })).status,
    ).toBe(200);
    row = await ticketRow(id);
    expect(row).toMatchObject({ status: 'ASSIGNED', assignedToId: w.technician.id });
    expect(row.assignedAt).not.toBeNull();
    expect(row.startedAt).toBeNull();

    // 3. Technician starts → asset UNDER_MAINTENANCE.
    expect((await staffPost(w.technicianCookie, id, 'start')).status).toBe(200);
    row = await ticketRow(id);
    expect(row.status).toBe('IN_PROGRESS');
    expect(row.startedAt.getTime()).toBeGreaterThanOrEqual(row.assignedAt.getTime());
    expect((await assetRow()).status).toBe('UNDER_MAINTENANCE');

    // 4. Log NOT_FIXED (no resolve) → still IN_PROGRESS, asset unchanged.
    const notFixed = await staffPost(w.technicianCookie, id, 'logs', {
      diagnosis: 'Compressor does not start.',
      workPerformed: 'Checked wiring; part needed.',
      outcome: 'NOT_FIXED',
      downtimeHours: 4,
    });
    expect(notFixed.status).toBe(201);
    expect((await ticketRow(id)).status).toBe('IN_PROGRESS');
    const mid = await assetRow();
    expect(mid.status).toBe('UNDER_MAINTENANCE');
    expect(mid.lastServicedAt).toBeNull();

    // 5. Log REPAIRED with resolve → RESOLVED, asset OPERATIONAL, lastServicedAt set.
    const repaired = await staffPost(w.technicianCookie, id, 'logs', {
      diagnosis: 'Faulty capacitor.',
      workPerformed: 'Replaced the capacitor.',
      outcome: 'REPAIRED',
      partsCost: 850,
      labourCost: 200,
      resolve: true,
    });
    expect(repaired.status).toBe(201);
    row = await ticketRow(id);
    expect(row.status).toBe('RESOLVED');
    expect(row.resolvedAt.getTime()).toBeGreaterThanOrEqual(row.startedAt.getTime());
    const fixed = await assetRow();
    expect(fixed.status).toBe('OPERATIONAL');
    expect(fixed.lastServicedAt.getTime()).toBe(row.resolvedAt.getTime());
    expect(await prisma.maintenanceLog.count({ where: { ticketId: id } })).toBe(2);

    // 6. Reporter confirms FIXED → CLOSED.
    const feedback = await request(app)
      .post(`/api/public/track/${trackingCode}/feedback`)
      .send({ outcome: 'FIXED' });
    expect(feedback.status).toBe(200);
    row = await ticketRow(id);
    expect(row.status).toBe('CLOSED');
    expect(row.closedAt.getTime()).toBeGreaterThanOrEqual(row.resolvedAt.getTime());
    expect(row.reopenCount).toBe(0);

    // Events: one per state change, assignment, log and feedback.
    expect(await eventTypes(id)).toEqual([
      'CREATED',
      'ASSIGNED',
      'STATUS_CHANGED', // started
      'LOG_ADDED', // NOT_FIXED
      'LOG_ADDED', // REPAIRED
      'STATUS_CHANGED', // resolved
      'STATUS_CHANGED', // closed
      'FEEDBACK',
    ]);

    // The reporter's tracking page shows only public events: no logs, no technician name.
    const track = await request(app).get(`/api/public/track/${trackingCode}`);
    expect(track.body.data.status).toBe('CLOSED');
    expect(track.body.data.events.map((e) => e.type)).toEqual([
      'CREATED',
      'ASSIGNED',
      'STATUS_CHANGED',
      'STATUS_CHANGED',
      'STATUS_CHANGED',
      'FEEDBACK',
    ]);
    const text = JSON.stringify(track.body);
    expect(text).not.toContain('Ravi');
    expect(text).not.toContain('capacitor');
  });
});
