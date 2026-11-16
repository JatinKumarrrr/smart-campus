import { describe, expect, test } from '@jest/globals';
import { AppError } from '../../src/lib/errors.js';
import { assertTransition, transitions } from '../../src/services/ticketStateMachine.js';

const ADMIN = { id: 1, role: 'ADMIN', departmentId: null };
const TECH = { id: 7, role: 'TECHNICIAN', departmentId: 2 }; // assigned in the tickets below
const OTHER_TECH = { id: 8, role: 'TECHNICIAN', departmentId: 2 };
const PUBLIC = { type: 'PUBLIC' };

const STATUSES = ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'REJECTED'];

function ticket(status, extra = {}) {
  return { id: 10, status, assignedToId: status === 'SUBMITTED' ? null : TECH.id, ...extra };
}

const log = (outcome, resolve = true) => ({ log: { outcome, resolve } });

// Valid input for each action, used where only the state or actor is under test.
const VALID_INPUT = {
  assign: { technicianId: 7 },
  reject: { reason: 'Not a fault' },
  merge: { targetTicketId: 11 },
  reassign: { technicianId: 8 },
  start: {},
  resolve: log('REPAIRED'),
  close: {},
  reopen: { comment: 'Still broken' },
};

function caught(args) {
  try {
    assertTransition(args);
  } catch (error) {
    return error;
  }
  throw new Error('expected assertTransition to throw');
}

function expectRejected(args, status, code) {
  const error = caught(args);
  expect(error).toBeInstanceOf(AppError);
  expect(error.status).toBe(status);
  expect(error.code).toBe(code);
  return error;
}

describe('transition table data (SDLC §9)', () => {
  test('has exactly the 8 rows of the §9 table', () => {
    const rows = Object.values(transitions).map(({ action, from, to, who }) => [
      action,
      from,
      to,
      [...who].sort(),
    ]);
    expect(rows).toEqual([
      ['assign', 'SUBMITTED', 'ASSIGNED', ['ADMIN']],
      ['reject', 'SUBMITTED', 'REJECTED', ['ADMIN']],
      ['merge', 'SUBMITTED', 'REJECTED', ['ADMIN']],
      ['reassign', 'ASSIGNED', 'ASSIGNED', ['ADMIN']],
      ['start', 'ASSIGNED', 'IN_PROGRESS', ['ADMIN', 'ASSIGNED_TECHNICIAN']],
      ['resolve', 'IN_PROGRESS', 'RESOLVED', ['ADMIN', 'ASSIGNED_TECHNICIAN']],
      ['close', 'RESOLVED', 'CLOSED', ['ADMIN', 'REPORTER']],
      ['reopen', 'RESOLVED', 'ASSIGNED', ['ADMIN', 'REPORTER']],
    ]);
  });

  test('CLOSED and REJECTED are final: no row starts from them', () => {
    const froms = Object.values(transitions).map((t) => t.from);
    expect(froms).not.toContain('CLOSED');
    expect(froms).not.toContain('REJECTED');
  });

  test('the table cannot be changed at run time', () => {
    expect(Object.isFrozen(transitions)).toBe(true);
    expect(Object.isFrozen(transitions.assign)).toBe(true);
  });
});

describe('allowed transitions', () => {
  test.each([
    ['assign by Admin', 'SUBMITTED', 'assign', 'ASSIGNED', ADMIN, { technicianId: 7 }],
    [
      'assign by Admin with a priority override',
      'SUBMITTED',
      'assign',
      'ASSIGNED',
      ADMIN,
      { technicianId: 7, priority: 'URGENT' },
    ],
    ['reject by Admin', 'SUBMITTED', 'reject', 'REJECTED', ADMIN, { reason: 'Works fine' }],
    [
      'reject with exactly 5 characters',
      'SUBMITTED',
      'reject',
      'REJECTED',
      ADMIN,
      { reason: 'abcde' },
    ],
    ['merge by Admin', 'SUBMITTED', 'merge', 'REJECTED', ADMIN, { targetTicketId: 11 }],
    ['reassign by Admin', 'ASSIGNED', 'reassign', 'ASSIGNED', ADMIN, { technicianId: 8 }],
    ['start by the assigned technician', 'ASSIGNED', 'start', 'IN_PROGRESS', TECH, {}],
    ['start by Admin', 'ASSIGNED', 'start', 'IN_PROGRESS', ADMIN, {}],
    [
      'resolve REPAIRED by the assigned technician',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      log('REPAIRED'),
    ],
    [
      'resolve PART_REPLACED by the assigned technician',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      log('PART_REPLACED'),
    ],
    [
      'resolve ASSET_REPLACED by the assigned technician',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      log('ASSET_REPLACED'),
    ],
    ['resolve REPAIRED by Admin', 'IN_PROGRESS', 'resolve', 'RESOLVED', ADMIN, log('REPAIRED')],
    [
      'resolve NO_FAULT_FOUND by Admin',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      ADMIN,
      log('NO_FAULT_FOUND'),
    ],
    ['close by the reporter ("fixed")', 'RESOLVED', 'close', 'CLOSED', PUBLIC, {}],
    ['close by Admin', 'RESOLVED', 'close', 'CLOSED', ADMIN, {}],
    [
      'reopen by the reporter ("still broken")',
      'RESOLVED',
      'reopen',
      'ASSIGNED',
      PUBLIC,
      { comment: 'Still broken' },
    ],
    ['reopen by Admin', 'RESOLVED', 'reopen', 'ASSIGNED', ADMIN, { comment: 'Fan still noisy' }],
  ])('%s', (_name, status, action, to, actor, input) => {
    const result = assertTransition({ ticket: ticket(status), action, to, actor, input });
    expect(result.action).toBe(action);
    expect(result.to).toBe(to);
  });

  test('returns the row, with the event type to write', () => {
    const result = assertTransition({
      ticket: ticket('SUBMITTED'),
      action: 'merge',
      to: 'REJECTED',
      actor: ADMIN,
      input: { targetTicketId: 11 },
    });
    expect(result).toBe(transitions.merge);
    expect(result.event).toBe('MERGED');
    expect(result.targetEvent).toBe('REPORT_LINKED');
  });

  test('start and close work with no input object at all', () => {
    expect(() =>
      assertTransition({
        ticket: ticket('ASSIGNED'),
        action: 'start',
        to: 'IN_PROGRESS',
        actor: TECH,
      }),
    ).not.toThrow();
    expect(() =>
      assertTransition({
        ticket: ticket('RESOLVED'),
        action: 'close',
        to: 'CLOSED',
        actor: ADMIN,
        input: null,
      }),
    ).not.toThrow();
  });
});

describe('forbidden transitions', () => {
  // [name, status, action, to, actor, input, http status, code, field with the problem, ticket extra]
  // Rows have 8 to 10 values, so the test takes `...row`: a longer parameter list would make
  // Jest treat the last parameter as a `done` callback and wait for it.
  test.each([
    // Wrong role → 403
    [
      'technician assigns',
      'SUBMITTED',
      'assign',
      'ASSIGNED',
      TECH,
      { technicianId: 7 },
      403,
      'FORBIDDEN',
      undefined,
      { assignedToId: TECH.id }, // assigned, so only the role check can stop it
    ],
    [
      'public assigns',
      'SUBMITTED',
      'assign',
      'ASSIGNED',
      PUBLIC,
      { technicianId: 7 },
      403,
      'FORBIDDEN',
    ],
    [
      'technician rejects',
      'SUBMITTED',
      'reject',
      'REJECTED',
      TECH,
      { reason: 'Not a fault' },
      403,
      'FORBIDDEN',
      undefined,
      { assignedToId: TECH.id }, // assigned, so only the role check can stop it
    ],
    [
      'technician merges',
      'SUBMITTED',
      'merge',
      'REJECTED',
      TECH,
      { targetTicketId: 11 },
      403,
      'FORBIDDEN',
      undefined,
      { assignedToId: TECH.id }, // assigned, so only the role check can stop it
    ],
    [
      'technician reassigns',
      'ASSIGNED',
      'reassign',
      'ASSIGNED',
      TECH,
      { technicianId: 8 },
      403,
      'FORBIDDEN',
    ],
    ['public starts a job', 'ASSIGNED', 'start', 'IN_PROGRESS', PUBLIC, {}, 403, 'FORBIDDEN'],
    [
      'public resolves',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      PUBLIC,
      log('REPAIRED'),
      403,
      'FORBIDDEN',
    ],
    ['technician closes', 'RESOLVED', 'close', 'CLOSED', TECH, {}, 403, 'FORBIDDEN'],
    [
      'technician reopens',
      'RESOLVED',
      'reopen',
      'ASSIGNED',
      TECH,
      { comment: 'Again' },
      403,
      'FORBIDDEN',
    ],
    ['no actor', 'RESOLVED', 'close', 'CLOSED', undefined, {}, 403, 'FORBIDDEN'],
    ['unknown role', 'RESOLVED', 'close', 'CLOSED', { id: 3, role: 'GUEST' }, {}, 403, 'FORBIDDEN'],
    // Technician not assigned → 403
    [
      'start by a technician who is not assigned',
      'ASSIGNED',
      'start',
      'IN_PROGRESS',
      OTHER_TECH,
      {},
      403,
      'FORBIDDEN',
    ],
    [
      'resolve by a technician who is not assigned',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      OTHER_TECH,
      log('REPAIRED'),
      403,
      'FORBIDDEN',
    ],
    [
      'start by a technician on an unassigned ticket',
      'ASSIGNED',
      'start',
      'IN_PROGRESS',
      TECH,
      {},
      403,
      'FORBIDDEN',
      undefined,
      { assignedToId: null },
    ],
    // NO_FAULT_FOUND resolves only by Admin → 403
    [
      'resolve NO_FAULT_FOUND by the assigned technician',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      log('NO_FAULT_FOUND'),
      403,
      'FORBIDDEN',
    ],
    // Wrong state → 409
    [
      'assign a ticket that is already ASSIGNED',
      'ASSIGNED',
      'assign',
      'ASSIGNED',
      ADMIN,
      { technicianId: 8 },
      409,
      'INVALID_TRANSITION',
    ],
    [
      'reassign a SUBMITTED ticket',
      'SUBMITTED',
      'reassign',
      'ASSIGNED',
      ADMIN,
      { technicianId: 8 },
      409,
      'INVALID_TRANSITION',
    ],
    [
      'reject an IN_PROGRESS ticket',
      'IN_PROGRESS',
      'reject',
      'REJECTED',
      ADMIN,
      { reason: 'Not a fault' },
      409,
      'INVALID_TRANSITION',
    ],
    [
      'start a SUBMITTED ticket',
      'SUBMITTED',
      'start',
      'IN_PROGRESS',
      ADMIN,
      {},
      409,
      'INVALID_TRANSITION',
    ],
    [
      'resolve an ASSIGNED ticket',
      'ASSIGNED',
      'resolve',
      'RESOLVED',
      TECH,
      log('REPAIRED'),
      409,
      'INVALID_TRANSITION',
    ],
    [
      'close an IN_PROGRESS ticket',
      'IN_PROGRESS',
      'close',
      'CLOSED',
      ADMIN,
      {},
      409,
      'INVALID_TRANSITION',
    ],
    [
      'reopen a CLOSED ticket',
      'CLOSED',
      'reopen',
      'ASSIGNED',
      PUBLIC,
      { comment: 'Again' },
      409,
      'INVALID_TRANSITION',
    ],
    // Unknown action or wrong target → 409
    ['unknown action', 'SUBMITTED', 'delete', 'CLOSED', ADMIN, {}, 409, 'INVALID_TRANSITION'],
    [
      'inherited object key as action',
      'SUBMITTED',
      'toString',
      'CLOSED',
      ADMIN,
      {},
      409,
      'INVALID_TRANSITION',
    ],
    [
      '"to" does not match the action',
      'SUBMITTED',
      'reject',
      'CLOSED',
      ADMIN,
      { reason: 'Not a fault' },
      409,
      'INVALID_TRANSITION',
    ],
    ['missing "to"', 'ASSIGNED', 'start', undefined, ADMIN, {}, 409, 'INVALID_TRANSITION'],
    // Missing or invalid input → 400
    [
      'assign without technicianId',
      'SUBMITTED',
      'assign',
      'ASSIGNED',
      ADMIN,
      {},
      400,
      'VALIDATION_ERROR',
      'technicianId',
    ],
    [
      'assign with a text technicianId',
      'SUBMITTED',
      'assign',
      'ASSIGNED',
      ADMIN,
      { technicianId: '7' },
      400,
      'VALIDATION_ERROR',
      'technicianId',
    ],
    [
      'assign with an unknown priority',
      'SUBMITTED',
      'assign',
      'ASSIGNED',
      ADMIN,
      { technicianId: 7, priority: 'CRITICAL' },
      400,
      'VALIDATION_ERROR',
      'priority',
    ],
    [
      'reject without a reason',
      'SUBMITTED',
      'reject',
      'REJECTED',
      ADMIN,
      {},
      400,
      'VALIDATION_ERROR',
      'reason',
    ],
    [
      'reject with a 4-character reason',
      'SUBMITTED',
      'reject',
      'REJECTED',
      ADMIN,
      { reason: 'abcd' },
      400,
      'VALIDATION_ERROR',
      'reason',
    ],
    [
      'reject with a reason that is only spaces',
      'SUBMITTED',
      'reject',
      'REJECTED',
      ADMIN,
      { reason: '        ' },
      400,
      'VALIDATION_ERROR',
      'reason',
    ],
    [
      'merge without targetTicketId',
      'SUBMITTED',
      'merge',
      'REJECTED',
      ADMIN,
      {},
      400,
      'VALIDATION_ERROR',
      'targetTicketId',
    ],
    [
      'merge a ticket into itself',
      'SUBMITTED',
      'merge',
      'REJECTED',
      ADMIN,
      { targetTicketId: 10 },
      400,
      'VALIDATION_ERROR',
      'targetTicketId',
    ],
    [
      'reassign without technicianId',
      'ASSIGNED',
      'reassign',
      'ASSIGNED',
      ADMIN,
      {},
      400,
      'VALIDATION_ERROR',
      'technicianId',
    ],
    [
      'reassign to the same technician',
      'ASSIGNED',
      'reassign',
      'ASSIGNED',
      ADMIN,
      { technicianId: 7 },
      400,
      'VALIDATION_ERROR',
      'technicianId',
    ],
    [
      'resolve without a log',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      {},
      400,
      'VALIDATION_ERROR',
      'log',
    ],
    [
      'resolve with a log where resolve = false',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      log('REPAIRED', false),
      400,
      'VALIDATION_ERROR',
      'log',
    ],
    [
      'resolve with an unknown outcome',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      ADMIN,
      log('FIXED'),
      400,
      'VALIDATION_ERROR',
      'log',
    ],
    [
      'resolve NOT_FIXED by the assigned technician',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      TECH,
      log('NOT_FIXED'),
      400,
      'VALIDATION_ERROR',
      'log',
    ],
    [
      'resolve NOT_FIXED by Admin',
      'IN_PROGRESS',
      'resolve',
      'RESOLVED',
      ADMIN,
      log('NOT_FIXED'),
      400,
      'VALIDATION_ERROR',
      'log',
    ],
    [
      'reopen without a comment',
      'RESOLVED',
      'reopen',
      'ASSIGNED',
      PUBLIC,
      {},
      400,
      'VALIDATION_ERROR',
      'comment',
    ],
    [
      'reopen with a blank comment',
      'RESOLVED',
      'reopen',
      'ASSIGNED',
      ADMIN,
      { comment: '   ' },
      400,
      'VALIDATION_ERROR',
      'comment',
    ],
  ])('%s', (...row) => {
    const [, status, action, to, actor, input, httpStatus, code, field, ticketExtra] = row;
    const error = expectRejected(
      { ticket: ticket(status, ticketExtra), action, to, actor, input },
      httpStatus,
      code,
    );
    if (field) {
      expect(error.details).toEqual([{ field, message: expect.any(String) }]);
    }
  });

  test('every action from every wrong state → 409 INVALID_TRANSITION (Admin, valid input)', () => {
    let checked = 0;
    for (const t of Object.values(transitions)) {
      for (const status of STATUSES.filter((s) => s !== t.from)) {
        const error = expectRejected(
          {
            ticket: ticket(status),
            action: t.action,
            to: t.to,
            actor: ADMIN,
            input: VALID_INPUT[t.action],
          },
          409,
          'INVALID_TRANSITION',
        );
        expect(error.message).toContain(status);
        checked += 1;
      }
    }
    expect(checked).toBe(8 * 5);
  });

  test('nothing leaves CLOSED or REJECTED, whoever asks', () => {
    for (const status of ['CLOSED', 'REJECTED']) {
      for (const t of Object.values(transitions)) {
        for (const actor of [ADMIN, TECH, PUBLIC]) {
          expect(() =>
            assertTransition({
              ticket: ticket(status),
              action: t.action,
              to: t.to,
              actor,
              input: VALID_INPUT[t.action],
            }),
          ).toThrow(AppError);
        }
      }
    }
  });

  test('a technician who may never do an action gets 403 even in the wrong state', () => {
    expectRejected(
      {
        ticket: ticket('CLOSED'),
        action: 'reject',
        to: 'REJECTED',
        actor: TECH,
        input: { reason: 'Not a fault' },
      },
      403,
      'FORBIDDEN',
    );
  });

  test('all input problems are reported together', () => {
    const error = expectRejected(
      {
        ticket: ticket('SUBMITTED'),
        action: 'assign',
        to: 'ASSIGNED',
        actor: ADMIN,
        input: { priority: 'NOW' },
      },
      400,
      'VALIDATION_ERROR',
    );
    expect(error.details.map((d) => d.field)).toEqual(['technicianId', 'priority']);
  });

  test('the reason message uses the minimum from rules.js', () => {
    const error = caught({
      ticket: ticket('SUBMITTED'),
      action: 'reject',
      to: 'REJECTED',
      actor: ADMIN,
      input: { reason: 'no' },
    });
    expect(error.details[0].message).toBe('Give a reason of at least 5 characters.');
  });
});
