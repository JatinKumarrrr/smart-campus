// Staff reads of tickets (SDLC §15 "Tickets", §7 permission matrix). Every select lists its
// fields, so reporter data reaches only the admin's ticket detail (§16 Privacy).
import { OPEN_STATUSES } from '../config/rules.js';
import { AppError } from '../lib/errors.js';
import { paginate } from '../lib/pagination.js';
import { prisma } from '../lib/prisma.js';

const isOverdue = (ticket, now) => OPEN_STATUSES.includes(ticket.status) && ticket.dueAt < now;

const LOCATION_SELECT = {
  id: true,
  assetCode: true,
  name: true,
  status: true,
  room: {
    select: {
      id: true,
      floor: true,
      number: true,
      label: true,
      block: { select: { id: true, code: true, name: true } },
    },
  },
};

const LIST_SELECT = {
  id: true,
  reference: true,
  title: true,
  issueType: true,
  priority: true,
  status: true,
  dueAt: true,
  createdAt: true,
  reopenCount: true,
  asset: { select: LOCATION_SELECT },
  department: { select: { id: true, code: true, name: true } },
  assignedTo: { select: { id: true, name: true } },
  possibleDuplicateOf: { select: { id: true, reference: true } },
  _count: { select: { reports: true } },
};

function listWhere(filters, actor, now) {
  const where = {};
  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.departmentId) where.departmentId = filters.departmentId;
  if (filters.assignedToId) where.assignedToId = filters.assignedToId;
  if (filters.blockId) where.asset = { room: { blockId: filters.blockId } };
  if (filters.overdue === true) {
    where.AND = [{ status: { in: OPEN_STATUSES } }, { dueAt: { lt: now } }];
  } else if (filters.overdue === false) {
    where.NOT = { status: { in: OPEN_STATUSES }, dueAt: { lt: now } };
  }
  if (filters.q) {
    const contains = { contains: filters.q, mode: 'insensitive' };
    where.OR = [{ reference: contains }, { title: contains }, { asset: { assetCode: contains } }];
  }
  // §7: a technician lists only tickets assigned to them, whatever filter they send.
  if (actor.role === 'TECHNICIAN') where.assignedToId = actor.id;
  return where;
}

// GET /api/tickets. Order: status in lifecycle order (SUBMITTED first, §8.2), then due time
// (overdue first, §8.3), then id.
export async function listTickets(filters, actor) {
  const now = new Date();
  const { items, meta } = await paginate(
    prisma,
    prisma.ticket,
    {
      where: listWhere(filters, actor, now),
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }, { id: 'asc' }],
      select: LIST_SELECT,
    },
    filters,
  );
  return {
    items: items.map(({ _count, ...ticket }) => ({
      ...ticket,
      overdue: isOverdue(ticket, now),
      reportCount: _count.reports,
    })),
    meta,
  };
}

// Reporter name, email and tracking code are for admins only. The tracking code is hidden from
// technicians because it lets anyone close the ticket through the public feedback route.
function reportSelect(actor) {
  const adminOnly = actor.role === 'ADMIN';
  return {
    id: true,
    issueType: true,
    description: true,
    linkType: true,
    suggestedTicketId: true,
    createdAt: true,
    ...(adminOnly && { trackingCode: true, reporterName: true, reporterEmail: true }),
  };
}

function detailSelect(actor) {
  return {
    id: true,
    reference: true,
    title: true,
    issueType: true,
    priority: true,
    status: true,
    rejectionReason: true,
    dueAt: true,
    assignedAt: true,
    startedAt: true,
    resolvedAt: true,
    closedAt: true,
    reopenCount: true,
    createdAt: true,
    updatedAt: true,
    assignedToId: true,
    asset: {
      select: {
        ...LOCATION_SELECT,
        criticality: true,
        installedOn: true,
        lastServicedAt: true,
        assetType: { select: { id: true, name: true } },
      },
    },
    department: { select: { id: true, code: true, name: true } },
    assignedTo: { select: { id: true, name: true } },
    possibleDuplicateOf: { select: { id: true, reference: true, status: true } },
    reports: { orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], select: reportSelect(actor) },
    logs: {
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        diagnosis: true,
        workPerformed: true,
        outcome: true,
        partsCost: true,
        labourCost: true,
        downtimeHours: true,
        resolvesTicket: true,
        createdAt: true,
        technician: { select: { id: true, name: true } },
      },
    },
    events: {
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        type: true,
        actorType: true,
        actorUser: { select: { id: true, name: true } },
        fromStatus: true,
        toStatus: true,
        message: true,
        isPublic: true,
        createdAt: true,
      },
    },
  };
}

// GET /api/tickets/:id. Admin: any ticket. Technician: only a ticket assigned to them (403).
// `db` may be a transaction client, so actions can return the detail they just changed.
export async function getTicket(id, actor, db = prisma) {
  const ticket = await db.ticket.findUnique({ where: { id }, select: detailSelect(actor) });
  if (!ticket) {
    throw new AppError(404, 'NOT_FOUND', 'Ticket not found.');
  }
  if (actor.role !== 'ADMIN' && ticket.assignedToId !== actor.id) {
    throw new AppError(403, 'FORBIDDEN', 'This ticket is not assigned to you.');
  }
  return { ...ticket, overdue: isOverdue(ticket, new Date()) };
}
