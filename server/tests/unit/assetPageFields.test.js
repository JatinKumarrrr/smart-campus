import { describe, expect, test } from '@jest/globals';
import { RISK } from '../../src/config/rules.js';
import { repairVsReplace } from '../../src/services/costService.js';
import { evaluate, frequencyTicketIds } from '../../src/services/recurrenceService.js';
import { score } from '../../src/services/riskService.js';

// The additive fields the asset page (P3-T4) needs so every number can list the tickets behind
// it (decision 0021). The P3-T1 fields are covered, unchanged, by the existing unit tests.
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const NOW = new Date('2026-11-20T06:30:00.000Z');
const ago = (ms) => new Date(NOW.getTime() - ms);

function ticket(id, { issueType = 'NOT_WORKING', created, resolved = null, status }) {
  return {
    id,
    issueType,
    status: status ?? (resolved === null ? 'IN_PROGRESS' : 'CLOSED'),
    createdAt: ago(created),
    resolvedAt: resolved === null ? null : ago(resolved),
  };
}

// §14.5 worked example (ids 1–4), plus an old ticket (5), a rejected one (6) and a future one (7).
const TICKETS = [
  ticket(5, { created: 120 * DAY, resolved: 119 * DAY, issueType: 'OTHER' }),
  ticket(1, { created: 80 * DAY, resolved: 78 * DAY }),
  ticket(6, { created: 70 * DAY, resolved: 69 * DAY, status: 'REJECTED' }),
  ticket(2, { created: 66 * DAY, resolved: 64 * DAY }),
  ticket(3, { created: 40 * DAY, resolved: 37 * DAY, issueType: 'NOISE_OR_SMELL' }),
  ticket(4, { created: 10 * DAY, resolved: 8 * DAY, issueType: 'OTHER' }),
  ticket(7, { created: -1 * DAY }),
];

describe('riskService.score: additive fields', () => {
  const result = score({ criticality: 'HIGH', tickets: TICKETS, now: NOW });

  test('the worked example still scores 93 High', () => {
    expect(result.score).toBe(93);
    expect(result.band).toBe('High');
  });

  test('weights come from rules.js and are a copy', () => {
    expect(result.weights).toEqual(RISK.weights);
    expect(result.weights).not.toBe(RISK.weights);
  });

  test('ticketIds are the tickets behind F and D: in the window, not rejected, not future', () => {
    expect(result.details.ticketIds).toEqual([1, 2, 3, 4]);
    expect(result.details.ticketIds).toHaveLength(result.details.ticketCount);
  });

  test('openDaysByTicket adds up to the D total', () => {
    expect(result.details.openDaysByTicket).toEqual([
      { ticketId: 1, openDays: 2 },
      { ticketId: 2, openDays: 2 },
      { ticketId: 3, openDays: 3 },
      { ticketId: 4, openDays: 2 },
    ]);
    const sum = result.details.openDaysByTicket.reduce((s, t) => s + t.openDays, 0);
    expect(sum).toBe(result.details.openDays);
  });

  test('no history: empty lists', () => {
    const empty = score({ criticality: 'LOW', tickets: [], now: NOW });
    expect(empty.details.ticketIds).toEqual([]);
    expect(empty.details.openDaysByTicket).toEqual([]);
  });
});

describe('recurrenceService.frequencyTicketIds', () => {
  test('lists the tickets counted by the frequency rule', () => {
    expect(frequencyTicketIds(TICKETS, NOW)).toEqual([1, 2, 3, 4]);
    expect(frequencyTicketIds(TICKETS, NOW)).toHaveLength(evaluate(TICKETS, NOW).frequency.count);
  });

  test('empty history → []', () => {
    expect(frequencyTicketIds([], NOW)).toEqual([]);
  });

  test('rejects an invalid now', () => {
    expect(() => frequencyTicketIds([], 'not a date')).toThrow(/valid date/);
  });

  test('evaluate() keeps its P3-T1 shape', () => {
    expect(Object.keys(evaluate(TICKETS, NOW).frequency).sort()).toEqual([
      'count',
      'fired',
      'threshold',
      'windowDays',
    ]);
  });
});

describe('costService.repairVsReplace: byTicket and missingCostTicketIds', () => {
  const logs = [
    { ticketId: 10, partsCost: '1200.50', labourCost: '300.00' },
    { ticketId: 11, partsCost: null, labourCost: null },
    { ticketId: 10, partsCost: null, labourCost: '0.10' },
    { ticketId: 12, partsCost: '0.20', labourCost: null },
    { ticketId: 11, partsCost: '50', labourCost: null },
  ];
  const result = repairVsReplace({ logs, replacementCost: '10000' });

  test('per-ticket costs, summed in paise, add up to the lifetime cost', () => {
    expect(result.byTicket).toEqual([
      { ticketId: 10, cost: 1500.6, logCount: 2, logsMissingCost: 0 },
      { ticketId: 11, cost: 50, logCount: 2, logsMissingCost: 1 },
      { ticketId: 12, cost: 0.2, logCount: 1, logsMissingCost: 0 },
    ]);
    const paise = result.byTicket.reduce((s, t) => s + Math.round(t.cost * 100), 0);
    expect(paise / 100).toBe(result.lifetimeCost);
  });

  test('missingCostTicketIds lists the tickets behind logsMissingCost', () => {
    expect(result.logsMissingCost).toBe(1);
    expect(result.missingCostTicketIds).toEqual([11]);
  });

  test('no logs → empty lists', () => {
    const empty = repairVsReplace({ logs: [], replacementCost: null });
    expect(empty.byTicket).toEqual([]);
    expect(empty.missingCostTicketIds).toEqual([]);
  });

  test('logs without ticketId still count toward totals but not byTicket', () => {
    const r = repairVsReplace({
      logs: [{ partsCost: '10', labourCost: null }],
      replacementCost: 0,
    });
    expect(r.lifetimeCost).toBe(10);
    expect(r.byTicket).toEqual([]);
  });
});
