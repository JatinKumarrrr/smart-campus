// Staff ticket actions (SDLC §9, §15 "Tickets"). Each action runs in one transaction:
// load the ticket → database checks → assertTransition → compare-and-set update → side effects
// → event rows. If any step fails, nothing is saved. See decision 0014.
import { OPEN_STATUSES } from '../config/rules.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import * as eventService from './eventService.js';
import { dueAt } from './slaService.js';
import { getTicket } from './ticketQueryService.js';
import { assertTransition } from './ticketStateMachine.js';

const TICKET_SELECT = {
  id: true,
  reference: true,
  status: true,
  assignedToId: true,
  priority: true,
  assetId: true,
  createdAt: true,
};

const fieldError = (field, message) =>
  new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field, message }]);

async function loadTicket(tx, id) {
  const ticket = await tx.ticket.findUnique({ where: { id }, select: TICKET_SELECT });
  if (!ticket) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }
  return ticket;
}

// Compare-and-set: the update happens only if the ticket is still in the state we checked.
// Two requests at the same moment cannot both win; the loser gets 409.
async function compareAndSet(tx, where, data) {
  const { count } = await tx.ticket.updateMany({ where, data });
  if (count === 0) {
    throw new AppError(409, 'INVALID_TRANSITION', 'The ticket changed meanwhile. Reload it.');
  }
}

// The technician must exist, be active and have the TECHNICIAN role. Any department is allowed
// (the admin screen lists the routed department first).
async function requireActiveTechnician(tx, technicianId) {
  const user = await tx.user.findUnique({
    where: { id: technicianId },
    select: { role: true, isActive: true },
  });
  if (!user || user.role !== 'TECHNICIAN' || !user.isActive) {
    throw fieldError('technicianId', 'Choose an active technician.');
  }
}

// POST /api/tickets/:id/assign { technicianId, priority? }. A SUBMITTED ticket is assigned;
// an ASSIGNED ticket is reassigned (same route, decision 0014). A priority override is allowed
// only on the first assignment; dueAt is then createdAt + the new priority's SLA (§14.2).
export async function assign(id, { technicianId, priority }, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    const action = ticket.status === 'ASSIGNED' ? 'reassign' : 'assign';
    assertTransition({
      ticket,
      action,
      to: 'ASSIGNED',
      actor,
      input: action === 'assign' ? { technicianId, priority } : { technicianId },
    });
    if (action === 'reassign' && priority !== undefined) {
      throw fieldError(
        'priority',
        'Priority can only be changed when the ticket is first assigned.',
      );
    }
    await requireActiveTechnician(tx, technicianId);

    const priorityChanged = priority !== undefined && priority !== ticket.priority;
    const data = { status: 'ASSIGNED', assignedToId: technicianId, assignedAt: new Date() };
    if (priorityChanged) {
      data.priority = priority;
      data.dueAt = dueAt(priority, ticket.createdAt);
    }
    const where =
      action === 'assign'
        ? { id, status: 'SUBMITTED' }
        : { id, status: 'ASSIGNED', assignedToId: ticket.assignedToId };
    await compareAndSet(tx, where, data);

    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'ASSIGNED',
      fromStatus: ticket.status,
      toStatus: 'ASSIGNED',
      message:
        action === 'assign' ? 'Assigned to a technician.' : 'Reassigned to another technician.',
      isPublic: true,
    });
    if (priorityChanged) {
      await eventService.record(tx, {
        ticketId: id,
        actor,
        type: 'PRIORITY_CHANGED',
        message: `Priority ${ticket.priority} → ${priority}.`,
        isPublic: false,
      });
    }
    return getTicket(id, actor, tx);
  });
}

// POST /api/tickets/:id/reject { reason }. The reason is public: the reporter sees it on the
// tracking page (decision 0014).
export async function reject(id, { reason }, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    assertTransition({ ticket, action: 'reject', to: 'REJECTED', actor, input: { reason } });

    await compareAndSet(
      tx,
      { id, status: 'SUBMITTED' },
      { status: 'REJECTED', rejectionReason: reason },
    );
    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'STATUS_CHANGED',
      fromStatus: 'SUBMITTED',
      toStatus: 'REJECTED',
      message: `Rejected: ${reason}`,
      isPublic: true,
    });
    return getTicket(id, actor, tx);
  });
}

// POST /api/tickets/:id/merge { targetTicketId }. The target must be open and on the same asset.
// Every report moves to the target (linkType MERGED_BY_ADMIN); no report is ever deleted.
export async function merge(id, { targetTicketId }, actor) {
  return prisma.$transaction(async (tx) => {
    const ticket = await loadTicket(tx, id);
    assertTransition({ ticket, action: 'merge', to: 'REJECTED', actor, input: { targetTicketId } });

    const target = await tx.ticket.findUnique({
      where: { id: targetTicketId },
      select: TICKET_SELECT,
    });
    if (!target) {
      throw fieldError('targetTicketId', 'Ticket to merge into not found.');
    }
    if (target.assetId !== ticket.assetId) {
      throw fieldError('targetTicketId', 'The ticket to merge into must be on the same asset.');
    }
    if (!OPEN_STATUSES.includes(target.status)) {
      throw fieldError('targetTicketId', 'The ticket to merge into must be open.');
    }

    // Lock both rows with conditional updates, lower id first, so two opposite merges
    // (A into B and B into A at the same moment) cannot deadlock or both succeed.
    const lockSource = () =>
      compareAndSet(
        tx,
        { id, status: 'SUBMITTED' },
        { status: 'REJECTED', rejectionReason: `Duplicate of ${target.reference}` },
      );
    const lockTarget = async () => {
      const { count } = await tx.ticket.updateMany({
        where: { id: target.id, status: { in: OPEN_STATUSES } },
        data: { updatedAt: new Date() },
      });
      if (count === 0) {
        throw fieldError('targetTicketId', 'The ticket to merge into must be open.');
      }
    };
    if (id < target.id) {
      await lockSource();
      await lockTarget();
    } else {
      await lockTarget();
      await lockSource();
    }

    const { count: moved } = await tx.report.updateMany({
      where: { ticketId: id },
      data: { ticketId: target.id, linkType: 'MERGED_BY_ADMIN' },
    });

    await eventService.record(tx, {
      ticketId: id,
      actor,
      type: 'MERGED',
      fromStatus: 'SUBMITTED',
      toStatus: 'REJECTED',
      message: `Merged into ${target.reference}.`,
      isPublic: true,
    });
    await eventService.record(tx, {
      ticketId: target.id,
      actor,
      type: 'REPORT_LINKED',
      message: `${moved} report${moved === 1 ? '' : 's'} merged from ${ticket.reference}.`,
      isPublic: true,
    });
    return getTicket(id, actor, tx);
  });
}
