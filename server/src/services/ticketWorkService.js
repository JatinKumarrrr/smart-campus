// Staff ticket work (SDLC §9, §15 "Tickets"): start, maintenance logs (and resolve), close,
// reopen, comments. Same pattern as ticketActionService: one transaction, assertTransition with
// the actor from the JWT, compare-and-set update, side effects, then event rows.
// See decision 0014 section 6.
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import * as eventService from './eventService.js';
import { dueAt } from './slaService.js';
import { compareAndSet, fieldError, loadTicket, requireAssignedOrAdmin } from './ticketHelpers.js';
import { getTicket } from './ticketQueryService.js';
import { assertTransition } from './ticketStateMachine.js';

const todayUtc = (now) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

// POST /api/tickets/:id/start. ASSIGNED → IN_PROGRESS; the asset goes UNDER_MAINTENANCE
// unless it is RETIRED. The compare-and-set also checks the assignee, so a technician who was
// just reassigned away cannot start the job.
export async function start(id, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    assertTransition({ ticket, action: 'start', to: 'IN_PROGRESS', actor });

    await compareAndSet(
      tx,
      { id, status: 'ASSIGNED', assignedToId: ticket.assignedToId },
      { status: 'IN_PROGRESS', startedAt: new Date() },
    );
    await tx.asset.updateMany({
      where: { id: ticket.assetId, status: { not: 'RETIRED' } },
      data: { status: 'UNDER_MAINTENANCE' },
    });
    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'STATUS_CHANGED',
      fromStatus: 'ASSIGNED',
      toStatus: 'IN_PROGRESS',
      message: 'Work started.',
      isPublic: true,
    });
    return getTicket(id, actor, tx);
  });
}

// Resolve's asset effects. The asset row is updated (and so locked) first, then the other
// IN_PROGRESS tickets on it are counted: two tickets on one asset resolved at the same moment
// then run one after the other, and the second sees the first as RESOLVED. A RETIRED asset is
// never changed.
async function applyResolveToAsset(tx, ticket, outcome, now) {
  const notRetired = { id: ticket.assetId, status: { not: 'RETIRED' } };
  const serviced = { lastServicedAt: now };
  if (outcome === 'ASSET_REPLACED') serviced.installedOn = todayUtc(now);
  const { count } = await tx.asset.updateMany({ where: notRetired, data: serviced });
  if (count === 0) return;

  const stillInProgress = await tx.ticket.count({
    where: { assetId: ticket.assetId, status: 'IN_PROGRESS', id: { not: ticket.id } },
  });
  if (stillInProgress === 0) {
    await tx.asset.updateMany({ where: notRetired, data: { status: 'OPERATIONAL' } });
  }
}

// POST /api/tickets/:id/logs. Append-only. The ticket must be IN_PROGRESS. With resolve: true
// the log resolves the ticket (assertTransition: NOT_FIXED → 400, NO_FAULT_FOUND by a
// technician → 403). The log's technician is always the actor.
export async function addLog(id, body, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    const { resolve, outcome } = body;
    if (resolve) {
      assertTransition({
        ticket,
        action: 'resolve',
        to: 'RESOLVED',
        actor,
        input: { log: { resolve: true, outcome } },
      });
    } else {
      requireAssignedOrAdmin(ticket, actor);
      if (ticket.status !== 'IN_PROGRESS') {
        throw new AppError(
          409,
          'INVALID_TRANSITION',
          `Cannot add a log to a ticket that is ${ticket.status}.`,
        );
      }
    }

    const now = new Date();
    // Resolving moves the ticket; a plain log only locks the row, so it cannot land on a
    // ticket that another request resolved a moment earlier.
    await compareAndSet(
      tx,
      { id, status: 'IN_PROGRESS', assignedToId: ticket.assignedToId },
      resolve ? { status: 'RESOLVED', resolvedAt: now } : { updatedAt: now },
    );
    await tx.maintenanceLog.create({
      data: {
        ticketId: id,
        technicianId: actor.id,
        diagnosis: body.diagnosis,
        workPerformed: body.workPerformed,
        outcome,
        partsCost: body.partsCost,
        labourCost: body.labourCost,
        downtimeHours: body.downtimeHours,
        resolvesTicket: resolve,
      },
    });
    if (resolve) {
      await applyResolveToAsset(tx, ticket, outcome, now);
    }

    // Logs hold diagnosis and costs, so their event is staff-only (decision 0014).
    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'LOG_ADDED',
      message: `Maintenance log added (${outcome}).`,
      isPublic: false,
    });
    if (resolve) {
      await eventService.record(tx, {
        ticketId: id,
        actor,
        type: 'STATUS_CHANGED',
        fromStatus: 'IN_PROGRESS',
        toStatus: 'RESOLVED',
        message: 'Resolved.',
        isPublic: true,
      });
    }
    return getTicket(id, actor, tx);
  });
}

// POST /api/tickets/:id/close (Admin). RESOLVED → CLOSED.
export async function close(id, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    assertTransition({ ticket, action: 'close', to: 'CLOSED', actor });

    await compareAndSet(tx, { id, status: 'RESOLVED' }, { status: 'CLOSED', closedAt: new Date() });
    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'STATUS_CHANGED',
      fromStatus: 'RESOLVED',
      toStatus: 'CLOSED',
      message: 'Ticket closed.',
      isPublic: true,
    });
    return getTicket(id, actor, tx);
  });
}

// POST /api/tickets/:id/reopen { comment } (Admin). RESOLVED → ASSIGNED, same technician,
// dueAt from the reopen time (§14.2). The comment is a staff-only COMMENT event (as 0013).
// The asset is not changed.
export async function reopen(id, { comment }, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    assertTransition({ ticket, action: 'reopen', to: 'ASSIGNED', actor, input: { comment } });

    const now = new Date();
    await compareAndSet(
      tx,
      { id, status: 'RESOLVED' },
      {
        status: 'ASSIGNED',
        reopenCount: { increment: 1 },
        resolvedAt: null,
        dueAt: dueAt(ticket.priority, now),
      },
    );
    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'REOPENED',
      fromStatus: 'RESOLVED',
      toStatus: 'ASSIGNED',
      message: 'Ticket reopened.',
      isPublic: true,
    });
    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'COMMENT',
      message: comment,
      isPublic: false,
    });
    return getTicket(id, actor, tx);
  });
}

// POST /api/tickets/:id/comments { message, isPublic } (Admin; assigned technician). Any
// status. A technician's comment is always staff-only: isPublic: true from a technician → 400.
export async function addComment(id, { message, isPublic }, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    requireAssignedOrAdmin(ticket, actor);
    if (isPublic && actor.role !== 'ADMIN') {
      throw fieldError('isPublic', 'Only an admin can post a public comment.');
    }
    await eventService.record(tx, { ticketId: id, actor, type: 'COMMENT', message, isPublic });
    return getTicket(id, actor, tx);
  });
}
