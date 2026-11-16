// Ticket state machine (SDLC §9, LOCKED). Pure: no database. Every route that changes a
// ticket's status calls assertTransition first, then does the side effects and writes the
// event row in one transaction (P2-T5). See decision 0010.
import { PRIORITY_ORDER, TEXT_LIMITS } from '../config/rules.js';
import { AppError } from '../lib/errors.js';

// Who may run a transition.
export const WHO = Object.freeze({
  ADMIN: 'ADMIN',
  ASSIGNED_TECHNICIAN: 'ASSIGNED_TECHNICIAN',
  REPORTER: 'REPORTER', // public actor proven by the tracking code (P2-T4)
});

export const LOG_OUTCOMES = Object.freeze([
  'REPAIRED',
  'PART_REPLACED',
  'ASSET_REPLACED',
  'NOT_FIXED',
  'NO_FAULT_FOUND',
]);
// A log with one of these outcomes can never resolve a ticket.
export const NON_RESOLVING_OUTCOMES = Object.freeze(['NOT_FIXED']);
// A log with one of these outcomes may resolve a ticket only when an Admin adds it.
export const ADMIN_ONLY_RESOLVING_OUTCOMES = Object.freeze(['NO_FAULT_FOUND']);

const row = (action, fields) => Object.freeze({ action, ...fields });

// The §9 transition table as data: one entry per row, keyed by action name.
// `requires` lists input fields that must be present; `optional` lists fields checked only
// when sent. `event` is the ticket_events type the caller writes on this ticket.
export const transitions = Object.freeze({
  assign: row('assign', {
    from: 'SUBMITTED',
    to: 'ASSIGNED',
    who: [WHO.ADMIN],
    requires: ['technicianId'],
    optional: ['priority'],
    event: 'ASSIGNED',
  }),
  reject: row('reject', {
    from: 'SUBMITTED',
    to: 'REJECTED',
    who: [WHO.ADMIN],
    requires: ['reason'],
    optional: [],
    event: 'STATUS_CHANGED',
  }),
  merge: row('merge', {
    from: 'SUBMITTED',
    to: 'REJECTED',
    who: [WHO.ADMIN],
    requires: ['targetTicketId'],
    optional: [],
    event: 'MERGED',
    targetEvent: 'REPORT_LINKED', // written on the target ticket (§9)
  }),
  reassign: row('reassign', {
    from: 'ASSIGNED',
    to: 'ASSIGNED',
    who: [WHO.ADMIN],
    requires: ['technicianId'],
    optional: [],
    event: 'ASSIGNED',
  }),
  start: row('start', {
    from: 'ASSIGNED',
    to: 'IN_PROGRESS',
    who: [WHO.ASSIGNED_TECHNICIAN, WHO.ADMIN],
    requires: [],
    optional: [],
    event: 'STATUS_CHANGED',
  }),
  resolve: row('resolve', {
    from: 'IN_PROGRESS',
    to: 'RESOLVED',
    who: [WHO.ASSIGNED_TECHNICIAN, WHO.ADMIN],
    requires: ['log'],
    optional: [],
    event: 'STATUS_CHANGED',
  }),
  close: row('close', {
    from: 'RESOLVED',
    to: 'CLOSED',
    who: [WHO.REPORTER, WHO.ADMIN],
    requires: [],
    optional: [],
    event: 'STATUS_CHANGED',
  }),
  reopen: row('reopen', {
    from: 'RESOLVED',
    to: 'ASSIGNED',
    who: [WHO.REPORTER, WHO.ADMIN],
    requires: ['comment'],
    optional: [],
    event: 'REOPENED',
  }),
});

const isPositiveInt = (value) => Number.isInteger(value) && value > 0;
const isNonBlank = (value) => typeof value === 'string' && value.trim().length > 0;

// One checker per input field. Each returns an error message, or null when the value is fine.
const fieldCheckers = {
  technicianId: (value, { ticket, transition }) => {
    if (!isPositiveInt(value)) return 'Choose a technician.';
    if (transition.action === 'reassign' && value === ticket.assignedToId) {
      return 'Choose a different technician.';
    }
    return null;
  },
  priority: (value) =>
    PRIORITY_ORDER.includes(value) ? null : `Priority must be one of ${PRIORITY_ORDER.join(', ')}.`,
  reason: (value) =>
    typeof value === 'string' && value.trim().length >= TEXT_LIMITS.rejectReasonMin
      ? null
      : `Give a reason of at least ${TEXT_LIMITS.rejectReasonMin} characters.`,
  targetTicketId: (value, { ticket }) => {
    if (!isPositiveInt(value)) return 'Choose the ticket to merge into.';
    if (value === ticket.id) return 'A ticket cannot be merged into itself.';
    return null;
  },
  comment: (value) => (isNonBlank(value) ? null : 'Add a comment.'),
  log: (value) => {
    if (!value || typeof value !== 'object') return 'A maintenance log is required to resolve.';
    if (value.resolve !== true) return 'The log must have resolve set to true.';
    if (!LOG_OUTCOMES.includes(value.outcome)) {
      return `Outcome must be one of ${LOG_OUTCOMES.join(', ')}.`;
    }
    if (NON_RESOLVING_OUTCOMES.includes(value.outcome)) {
      return `A log with outcome ${value.outcome} cannot resolve the ticket.`;
    }
    return null;
  },
};

const invalidTransition = (message) => new AppError(409, 'INVALID_TRANSITION', message);
const forbidden = (message) => new AppError(403, 'FORBIDDEN', message);

// Maps an actor to the WHO value it can act as.
function actorKind(actor) {
  if (actor?.type === 'PUBLIC') return WHO.REPORTER;
  if (actor?.role === 'ADMIN') return WHO.ADMIN;
  if (actor?.role === 'TECHNICIAN') return WHO.ASSIGNED_TECHNICIAN;
  return null;
}

// Throws an AppError unless `actor` may move `ticket` to `to` with `action` and `input`.
// Order: unknown action (409) → role (403) → technician assignment (403) → state (409)
// → input (400) → admin-only outcome (403). Returns the transition row on success.
export function assertTransition({ ticket, action, to, actor, input = {} }) {
  const transition = Object.hasOwn(transitions, action) ? transitions[action] : null;
  if (!transition) {
    throw invalidTransition(`Unknown ticket action "${action}".`);
  }
  if (to !== transition.to) {
    throw invalidTransition(`Action "${action}" moves a ticket to ${transition.to}, not ${to}.`);
  }

  const kind = actorKind(actor);
  if (!kind || !transition.who.includes(kind)) {
    throw forbidden('You are not allowed to do this.');
  }
  if (kind === WHO.ASSIGNED_TECHNICIAN && ticket.assignedToId !== actor.id) {
    throw forbidden('This ticket is not assigned to you.');
  }

  if (ticket.status !== transition.from) {
    throw invalidTransition(`Cannot ${action} a ticket that is ${ticket.status}.`);
  }

  const values = input ?? {};
  const context = { ticket, transition };
  const details = [];
  for (const field of transition.requires) {
    const message = fieldCheckers[field](values[field], context);
    if (message) details.push({ field, message });
  }
  for (const field of transition.optional) {
    if (values[field] === undefined) continue;
    const message = fieldCheckers[field](values[field], context);
    if (message) details.push({ field, message });
  }
  if (details.length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', details);
  }

  if (
    action === 'resolve' &&
    ADMIN_ONLY_RESOLVING_OUTCOMES.includes(values.log.outcome) &&
    kind !== WHO.ADMIN
  ) {
    throw forbidden(`Only an admin can resolve with outcome ${values.log.outcome}.`);
  }

  return transition;
}
