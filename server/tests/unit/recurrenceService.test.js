import { describe, expect, test } from '@jest/globals';
import { evaluate, formatShortDate } from '../../src/services/recurrenceService.js';

// Expected values written by hand from SDLC §14.4 (3 tickets in 90 days; return within 30 days).
const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-11-20T06:30:00.000Z'); // 12:00 IST
const ago = (days) => new Date(NOW.getTime() - days * DAY);

let nextId = 1;
function ticket({ issueType = 'NOT_WORKING', created, resolved = null, status }) {
  return {
    id: nextId++,
    issueType,
    status: status ?? (resolved === null ? 'ASSIGNED' : 'CLOSED'),
    createdAt: created instanceof Date ? created : ago(created),
    resolvedAt: resolved === null ? null : resolved instanceof Date ? resolved : ago(resolved),
  };
}

describe('recurrenceService.evaluate: frequency rule (SDLC §14.4)', () => {
  test('3 tickets in the last 90 days fires, with reason "3 tickets in the last 90 days"', () => {
    const result = evaluate(
      [
        ticket({ created: 60, resolved: 59 }),
        ticket({ issueType: 'WATER_LEAK', created: 40, resolved: 39 }),
        ticket({ issueType: 'OTHER', created: 5 }),
      ],
      NOW,
    );
    expect(result.flagged).toBe(true);
    expect(result.frequency).toEqual({ fired: true, count: 3, threshold: 3, windowDays: 90 });
    expect(result.reasons).toEqual(['3 tickets in the last 90 days']);
  });

  test('2 tickets in the last 90 days does not fire', () => {
    const result = evaluate(
      [ticket({ created: 60, resolved: 59 }), ticket({ issueType: 'OTHER', created: 5 })],
      NOW,
    );
    expect(result.flagged).toBe(false);
    expect(result.frequency.fired).toBe(false);
    expect(result.frequency.count).toBe(2);
    expect(result.reasons).toEqual([]);
  });

  test('a rejected ticket is not counted: 3 tickets with 1 rejected does not fire', () => {
    const result = evaluate(
      [
        ticket({ created: 60, resolved: 59 }),
        ticket({ issueType: 'OTHER', created: 30, resolved: 29 }),
        ticket({ issueType: 'WATER_LEAK', created: 5, status: 'REJECTED' }),
      ],
      NOW,
    );
    expect(result.frequency.count).toBe(2);
    expect(result.flagged).toBe(false);
  });

  test('a ticket created exactly 90 days ago counts; 1 ms earlier does not', () => {
    const two = [
      ticket({ issueType: 'OTHER', created: 30 }),
      ticket({ issueType: 'OTHER', created: 10 }),
    ];
    const onBoundary = ticket({ issueType: 'WATER_LEAK', created: ago(90) });
    const justOutside = ticket({
      issueType: 'WATER_LEAK',
      created: new Date(ago(90).getTime() - 1),
    });
    expect(evaluate([...two, onBoundary], NOW).frequency).toMatchObject({ fired: true, count: 3 });
    expect(evaluate([...two, justOutside], NOW).frequency).toMatchObject({
      fired: false,
      count: 2,
    });
  });

  test('tickets dated after now are ignored', () => {
    const future = [1, 2, 3].map(() => ticket({ issueType: 'OTHER', created: -1 }));
    expect(evaluate(future, NOW).frequency.count).toBe(0);
  });

  test('no history: not flagged, no reasons', () => {
    expect(evaluate([], NOW)).toEqual({
      flagged: false,
      frequency: { fired: false, count: 0, threshold: 3, windowDays: 90 },
      quickRecurrence: { fired: false, returns: [] },
      reasons: [],
    });
  });
});

describe('recurrenceService.evaluate: quick-recurrence rule (SDLC §14.4)', () => {
  test('same issue type returning 12 days after repair fires, with the §14.4 reason', () => {
    const repaired = ticket({ created: 80, resolved: 78 }); // resolved 3 Sep, 12:00 IST
    const returned = ticket({ created: 66 });
    const result = evaluate([repaired, returned], NOW);
    expect(result.flagged).toBe(true);
    expect(result.frequency.fired).toBe(false);
    expect(result.quickRecurrence.fired).toBe(true);
    expect(result.quickRecurrence.returns).toEqual([
      {
        ticketId: returned.id,
        earlierTicketId: repaired.id,
        issueType: 'NOT_WORKING',
        days: 12,
        repairedAt: ago(78),
      },
    ]);
    expect(result.reasons).toEqual(['NOT_WORKING returned 12 days after repair on 3 Sep']);
  });

  test('exactly 30 days after repair fires; 30 days + 1 ms does not', () => {
    const repaired = ticket({ created: 70, resolved: 60 });
    const atLimit = ticket({ created: ago(30) });
    const pastLimit = ticket({ created: new Date(ago(30).getTime() + 1) });
    expect(evaluate([repaired, atLimit], NOW).quickRecurrence.fired).toBe(true);
    expect(evaluate([repaired, pastLimit], NOW).quickRecurrence.fired).toBe(false);
  });

  test('a different issue type does not count', () => {
    const result = evaluate(
      [ticket({ created: 30, resolved: 28 }), ticket({ issueType: 'WATER_LEAK', created: 20 })],
      NOW,
    );
    expect(result.quickRecurrence.fired).toBe(false);
    expect(result.flagged).toBe(false);
  });

  test('an earlier ticket with no resolvedAt is never the repaired ticket', () => {
    const neverResolved = ticket({ created: 30, status: 'CLOSED' }); // bad data: CLOSED, no resolvedAt
    const later = ticket({ created: 20 });
    expect(evaluate([neverResolved, later], NOW).quickRecurrence.fired).toBe(false);
  });

  test('a ticket created before the earlier one was resolved is a duplicate, not a recurrence', () => {
    const repaired = ticket({ created: 30, resolved: 20 });
    const whileOpen = ticket({ created: 25 });
    expect(evaluate([repaired, whileOpen], NOW).quickRecurrence.fired).toBe(false);
  });

  test('the returning ticket must be in the 90-day window; the repaired one may be older', () => {
    const old = ticket({ created: 110, resolved: 100 });
    const returnedOutside = ticket({ created: 91 });
    expect(evaluate([old, returnedOutside], NOW).quickRecurrence.fired).toBe(false);

    const returnedInside = ticket({ created: 85 }); // 15 days after the repair 100 days ago
    const result = evaluate([old, returnedInside], NOW);
    expect(result.quickRecurrence.returns).toEqual([
      expect.objectContaining({ ticketId: returnedInside.id, earlierTicketId: old.id, days: 15 }),
    ]);
  });

  test('a rejected ticket is neither the repaired one nor the returning one', () => {
    const rejectedReturn = evaluate(
      [ticket({ created: 30, resolved: 28 }), ticket({ created: 20, status: 'REJECTED' })],
      NOW,
    );
    expect(rejectedReturn.quickRecurrence.fired).toBe(false);

    const rejectedEarlier = ticket({ created: 30, status: 'REJECTED' });
    rejectedEarlier.resolvedAt = ago(28); // impossible in practice; still ignored
    expect(evaluate([rejectedEarlier, ticket({ created: 20 })], NOW).quickRecurrence.fired).toBe(
      false,
    );
  });

  test('the gap is measured from the most recent repair before the returning ticket', () => {
    const first = ticket({ created: 60, resolved: 55 });
    const second = ticket({ created: 45, resolved: 40 }); // itself returns 10 days after first
    const third = ticket({ created: 36 }); // 4 days after second's repair
    const { returns } = evaluate([first, second, third], NOW).quickRecurrence;
    expect(returns.map((r) => [r.ticketId, r.earlierTicketId, r.days])).toEqual([
      [third.id, second.id, 4],
      [second.id, first.id, 10],
    ]);
  });

  test('"1 day" is singular in the reason', () => {
    const result = evaluate([ticket({ created: 30, resolved: 28 }), ticket({ created: 27 })], NOW);
    expect(result.reasons).toEqual([
      `NOT_WORKING returned 1 day after repair on ${formatShortDate(ago(28))}`,
    ]);
  });
});

describe('recurrenceService.evaluate: both rules', () => {
  test('both rules fire together; frequency reason first, then each return', () => {
    const result = evaluate(
      [
        ticket({ created: 80, resolved: 78 }),
        ticket({ created: 66, resolved: 64 }),
        ticket({ issueType: 'POOR_PERFORMANCE', created: 40, resolved: 37 }),
        ticket({ issueType: 'PHYSICAL_DAMAGE', created: 20, resolved: 18 }),
      ],
      NOW,
    );
    expect(result.flagged).toBe(true);
    expect(result.reasons).toEqual([
      '4 tickets in the last 90 days',
      'NOT_WORKING returned 12 days after repair on 3 Sep',
    ]);
  });

  test('dates in reasons are shown in IST', () => {
    // 2026-10-02T20:00Z is 3 Oct 01:30 in IST.
    expect(formatShortDate(new Date('2026-10-02T20:00:00.000Z'))).toBe('3 Oct');
  });
});
