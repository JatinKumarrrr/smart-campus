import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import * as eventService from './eventService.js';
import { dueAt } from './slaService.js';
import { assertTransition } from './ticketStateMachine.js';

const PUBLIC_ACTOR = { type: 'PUBLIC' };

// §9 says reopen needs a comment, but the API's comment is optional (decision 0013).
const DEFAULT_REOPEN_COMMENT = 'Reporter says it is still broken.';

// Public timeline messages are fixed and generic (decision 0013). The reporter's own words are
// never put on a public event.
const MESSAGES = {
  FIXED: { status: 'Ticket closed.', feedback: 'Reporter confirmed it is fixed' },
  STILL_BROKEN: { status: 'Ticket reopened.', feedback: 'Reporter says it is still broken' },
};

function notFound() {
  return new AppError(404, 'NOT_FOUND', 'Tracking code not found.');
}

// Everything below selects explicit fields. Reports are only used to find the ticket, so
// reporter name, email and description can never reach a response.
const TICKET_SELECT = {
  id: true,
  reference: true,
  status: true,
  priority: true,
  dueAt: true,
  assignedToId: true,
  reopenCount: true,
};

async function findTicketByCode(db, trackingCode) {
  const report = await db.report.findUnique({
    where: { trackingCode },
    select: { ticket: { select: TICKET_SELECT } },
  });
  if (!report) {
    throw notFound();
  }
  return report.ticket;
}

// GET /api/public/track/:trackingCode (SDLC §15). A reporter can always see their own ticket,
// so the visibility rules for assets and rooms (decision 0011) do not apply here.
export async function getTracking(trackingCode) {
  const report = await prisma.report.findUnique({
    where: { trackingCode },
    select: {
      ticket: {
        select: {
          reference: true,
          status: true,
          priority: true,
          dueAt: true,
          asset: {
            select: {
              assetCode: true,
              name: true,
              room: {
                select: {
                  floor: true,
                  number: true,
                  label: true,
                  block: { select: { code: true, name: true } },
                },
              },
            },
          },
          events: {
            where: { isPublic: true },
            orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
            select: {
              type: true,
              message: true,
              fromStatus: true,
              toStatus: true,
              createdAt: true,
            },
          },
        },
      },
    },
  });
  if (!report) {
    throw notFound();
  }

  const { asset, events, ...ticket } = report.ticket;
  const { room, ...assetFields } = asset;
  const { block, ...roomFields } = room;
  return {
    ...ticket,
    feedbackAllowed: ticket.status === 'RESOLVED',
    asset: assetFields,
    room: roomFields,
    block,
    events,
  };
}

// POST /api/public/track/:trackingCode/feedback. One transaction: the state check, the ticket
// update and the events commit together or not at all. Returns the same view as the GET.
export async function submitFeedback(trackingCode, { outcome, comment }) {
  const fixed = outcome === 'FIXED';

  await prisma.$transaction(async (tx) => {
    const ticket = await findTicketByCode(tx, trackingCode);
    const action = fixed ? 'close' : 'reopen';
    const to = fixed ? 'CLOSED' : 'ASSIGNED';
    assertTransition({
      ticket,
      action,
      to,
      actor: PUBLIC_ACTOR,
      input: fixed ? {} : { comment: comment ?? DEFAULT_REOPEN_COMMENT },
    });

    // Compare-and-set: only a ticket that is still RESOLVED is changed. Two requests at the same
    // moment (or the same one twice) cannot both win; the loser gets 409.
    const now = new Date();
    const data = fixed
      ? { status: 'CLOSED', closedAt: now }
      : {
          status: 'ASSIGNED',
          reopenCount: { increment: 1 },
          resolvedAt: null,
          dueAt: dueAt(ticket.priority, now),
        };
    const { count } = await tx.ticket.updateMany({
      where: { id: ticket.id, status: 'RESOLVED' },
      data,
    });
    if (count === 0) {
      throw new AppError(409, 'INVALID_TRANSITION', 'This ticket is not waiting for feedback.');
    }

    const messages = MESSAGES[outcome];
    await eventService.record(tx, {
      ticketId: ticket.id,
      actor: PUBLIC_ACTOR,
      type: fixed ? 'STATUS_CHANGED' : 'REOPENED',
      fromStatus: 'RESOLVED',
      toStatus: to,
      message: messages.status,
      isPublic: true,
    });
    await eventService.record(tx, {
      ticketId: ticket.id,
      actor: PUBLIC_ACTOR,
      type: 'FEEDBACK',
      message: messages.feedback,
      isPublic: true,
    });
    // The reporter's own words go in a separate event that only staff can see.
    if (comment !== undefined) {
      await eventService.record(tx, {
        ticketId: ticket.id,
        actor: PUBLIC_ACTOR,
        type: 'COMMENT',
        message: comment,
        isPublic: false,
      });
    }
  });

  return getTracking(trackingCode);
}
