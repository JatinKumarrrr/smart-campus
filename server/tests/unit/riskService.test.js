import { describe, expect, test } from '@jest/globals';
import { bandFor, score } from '../../src/services/riskService.js';

// Expected values written by hand from SDLC §14.5:
// R = 0.35F + 0.25S + 0.20P + 0.20D; F = min(n/4, 1)·100; S = LOW 30 / MEDIUM 60 / HIGH 100;
// P = 100 or 0; D = min(open days/14, 1)·100. Bands 0–29 Low, 30–59 Moderate, 60–100 High.
// One open hour adds 0.20 · 100 / (14 · 24) = 1/16.8 points.
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-11-20T06:30:00.000Z');
const ago = (ms) => new Date(NOW.getTime() - ms);

let nextId = 1;
function ticket({ issueType = 'NOT_WORKING', created, resolved = null, status }) {
  return {
    id: nextId++,
    issueType,
    status: status ?? (resolved === null ? 'IN_PROGRESS' : 'CLOSED'),
    createdAt: ago(created),
    resolvedAt: resolved === null ? null : ago(resolved),
  };
}
// A resolved ticket created `daysAgo` days ago and open for `hours` hours.
const openFor = (hours, daysAgo = 50, issueType = 'OTHER') =>
  ticket({ issueType, created: daysAgo * DAY, resolved: daysAgo * DAY - hours * HOUR });

// AC-32-204-01: HIGH, 4 tickets in 90 days, NOT_WORKING back 12 days after repair, 9 open days.
const WORKED_EXAMPLE = [
  ticket({ created: 80 * DAY, resolved: 78 * DAY }), // 2 days, repaired 3 Sep
  ticket({ created: 66 * DAY, resolved: 64 * DAY }), // returns 12 days later; 2 days
  ticket({ issueType: 'POOR_PERFORMANCE', created: 40 * DAY, resolved: 37 * DAY }), // 3 days
  ticket({ issueType: 'PHYSICAL_DAMAGE', created: 20 * DAY, resolved: 18 * DAY }), // 2 days
];

describe('riskService.score: SDLC §14.5 worked example', () => {
  test('F 100, S 100, P 100, D 64.3 → R 92.9 → 93, High', () => {
    const result = score({ criticality: 'HIGH', tickets: WORKED_EXAMPLE, now: NOW });
    expect(result.factors).toEqual({ F: 100, S: 100, P: 100, D: 64.3 });
    expect(result.score).toBe(93);
    expect(result.band).toBe('High');
    expect(result.details).toMatchObject({ ticketCount: 4, openDays: 9 });
    expect(result.details.quickReturns).toHaveLength(1);
  });

  test('returns one reason per non-zero factor', () => {
    const result = score({ criticality: 'HIGH', tickets: WORKED_EXAMPLE, now: NOW });
    expect(result.reasons).toEqual([
      { factor: 'F', text: '4 tickets in the last 90 days' },
      { factor: 'S', text: 'Criticality HIGH' },
      { factor: 'P', text: 'NOT_WORKING returned 12 days after repair on 3 Sep' },
      { factor: 'D', text: '9.0 open days across tickets in the last 90 days' },
    ]);
  });

  test('does not change its input', () => {
    const copy = structuredClone(WORKED_EXAMPLE);
    score({ criticality: 'HIGH', tickets: WORKED_EXAMPLE, now: NOW });
    expect(WORKED_EXAMPLE).toEqual(copy);
  });
});

describe('riskService.bandFor: band edges', () => {
  test.each([
    [0, 'Low'],
    [29, 'Low'],
    [30, 'Moderate'],
    [59, 'Moderate'],
    [60, 'High'],
    [100, 'High'],
  ])('%i → %s', (value, band) => {
    expect(bandFor(value)).toBe(band);
  });
});

describe('riskService.score: band edges end to end (rounded first, then banded)', () => {
  // LOW (S 30 → 7.5) + 1 ticket (F 25 → 8.75) = 16.25, plus hours / 16.8 for D.
  test('raw 29.29 → 29, Low (LOW, 1 ticket open 219 h)', () => {
    const result = score({ criticality: 'LOW', tickets: [openFor(219)], now: NOW });
    expect(result.score).toBe(29);
    expect(result.band).toBe('Low');
  });

  test('raw 29.52 → 30, Moderate (LOW, 1 ticket open 223 h): rounding happens before banding', () => {
    const result = score({ criticality: 'LOW', tickets: [openFor(223)], now: NOW });
    expect(result.score).toBe(30);
    expect(result.band).toBe('Moderate');
  });

  test('raw 30.00 → 30, Moderate (LOW, 1 ticket open 231 h)', () => {
    const result = score({ criticality: 'LOW', tickets: [openFor(231)], now: NOW });
    expect(result.score).toBe(30);
    expect(result.band).toBe('Moderate');
  });

  // HIGH (S 100 → 25) + 2 tickets (F 50 → 17.5) = 42.5, plus total hours / 16.8.
  // Different issue types, so the quick-recurrence rule cannot fire (P stays 0).
  test('raw 59.29 → 59, Moderate (HIGH, 2 tickets open 141 h + 141 h)', () => {
    const result = score({
      criticality: 'HIGH',
      tickets: [openFor(141, 60, 'OTHER'), openFor(141, 30, 'WATER_LEAK')],
      now: NOW,
    });
    expect(result.score).toBe(59);
    expect(result.band).toBe('Moderate');
  });

  test('raw 59.52 → 60, High (HIGH, 2 tickets open 143 h + 143 h)', () => {
    const result = score({
      criticality: 'HIGH',
      tickets: [openFor(143, 60, 'OTHER'), openFor(143, 30, 'WATER_LEAK')],
      now: NOW,
    });
    expect(result.score).toBe(60);
    expect(result.band).toBe('High');
  });
});

describe('riskService.score: no history (S × 0.25 only)', () => {
  test.each([
    ['LOW', 8, 'Low'], // 7.5 rounds up to 8
    ['MEDIUM', 15, 'Low'],
    ['HIGH', 25, 'Low'],
  ])('%s → %i, %s', (criticality, expected, band) => {
    const result = score({ criticality, tickets: [], now: NOW });
    expect(result.score).toBe(expected);
    expect(result.band).toBe(band);
    expect(result.factors).toEqual({
      F: 0,
      S: { LOW: 30, MEDIUM: 60, HIGH: 100 }[criticality],
      P: 0,
      D: 0,
    });
    expect(result.reasons).toEqual([{ factor: 'S', text: `Criticality ${criticality}` }]);
  });

  test('tickets defaults to none', () => {
    expect(score({ criticality: 'MEDIUM', now: NOW }).score).toBe(15);
  });
});

describe('riskService.score: factors', () => {
  test('rejected tickets are left out of F, D and P', () => {
    const rejected = [
      ticket({ created: 30 * DAY, resolved: 28 * DAY, status: 'REJECTED' }),
      ticket({ created: 20 * DAY, status: 'REJECTED' }),
      ticket({ created: 10 * DAY, status: 'REJECTED' }),
    ];
    const result = score({ criticality: 'MEDIUM', tickets: rejected, now: NOW });
    expect(result.factors).toEqual({ F: 0, S: 60, P: 0, D: 0 });
    expect(result.score).toBe(15);
  });

  test('F is capped at 100 (6 tickets → F 100)', () => {
    const six = [10, 20, 30, 40, 50, 60].map((d) => openFor(1, d));
    expect(score({ criticality: 'LOW', tickets: six, now: NOW }).factors.F).toBe(100);
  });

  test('F counts only tickets created in the last 90 days', () => {
    const tickets = [openFor(1, 89), openFor(1, 91)];
    const result = score({ criticality: 'LOW', tickets, now: NOW });
    expect(result.details.ticketCount).toBe(1);
    expect(result.factors.F).toBe(25);
  });

  test('a still-open ticket counts open days up to now; D capped at 100', () => {
    const open5 = ticket({ issueType: 'OTHER', created: 5 * DAY }); // no resolvedAt
    expect(score({ criticality: 'LOW', tickets: [open5], now: NOW }).details.openDays).toBe(5);
    // 5 open days → D = 5/14·100 = 35.7
    expect(score({ criticality: 'LOW', tickets: [open5], now: NOW }).factors.D).toBe(35.7);

    const open20 = ticket({ issueType: 'OTHER', created: 20 * DAY });
    const result = score({ criticality: 'LOW', tickets: [open20], now: NOW });
    expect(result.details.openDays).toBe(20);
    expect(result.factors.D).toBe(100);
  });

  test('a reopened ticket (resolvedAt cleared) counts open days up to now', () => {
    const reopened = ticket({ issueType: 'OTHER', created: 7 * DAY, status: 'ASSIGNED' });
    expect(score({ criticality: 'LOW', tickets: [reopened], now: NOW }).details.openDays).toBe(7);
  });

  test('P is 100 only when the quick-recurrence rule fired in the last 90 days', () => {
    const returned = [
      ticket({ created: 30 * DAY, resolved: 28 * DAY }),
      ticket({ created: 10 * DAY, resolved: 9 * DAY }),
    ];
    expect(score({ criticality: 'LOW', tickets: returned, now: NOW }).factors.P).toBe(100);

    const differentType = [
      ticket({ created: 30 * DAY, resolved: 28 * DAY }),
      ticket({ issueType: 'OTHER', created: 10 * DAY, resolved: 9 * DAY }),
    ];
    expect(score({ criticality: 'LOW', tickets: differentType, now: NOW }).factors.P).toBe(0);
  });

  test('unknown criticality or a bad "now" throws', () => {
    expect(() => score({ criticality: 'CRITICAL', tickets: [], now: NOW })).toThrow(
      /unknown criticality/,
    );
    expect(() => score({ criticality: 'LOW', tickets: [], now: 'not a date' })).toThrow(
      /valid date/,
    );
  });
});
