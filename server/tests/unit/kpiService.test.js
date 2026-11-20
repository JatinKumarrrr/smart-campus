import { describe, expect, test } from '@jest/globals';
import {
  computeOverview,
  defaultRange,
  heatmapCounts,
  istDate,
  istDayStart,
  istWeekStart,
  periodFor,
  rangeDays,
  trendStart,
  weeklyTrend,
} from '../../src/services/kpiService.js';
import { EXPECTED, NOW, pureInput, RANGE } from '../helpers/kpiFixture.js';

const ist = (text) => new Date(`${text.replace(' ', 'T')}:00+05:30`);
const PERIOD = periodFor(RANGE, NOW);

describe('IST dates and periods', () => {
  test('a date starts at 00:00 IST (18:30 UTC the day before)', () => {
    expect(new Date(istDayStart('2026-11-01')).toISOString()).toBe('2026-10-31T18:30:00.000Z');
  });

  test.each(['2026-02-30', '2026-13-01', '2026-11-1', '20261101', 'abc', '', '2026-00-10'])(
    '%p is not a real date',
    (text) => {
      expect(istDayStart(text)).toBeNull();
    },
  );

  test('29 Feb in a leap year is a real date', () => {
    expect(istDayStart('2028-02-29')).not.toBeNull();
  });

  test('istDate uses the IST calendar day', () => {
    expect(istDate(new Date('2026-11-20T18:29:59Z'))).toBe('2026-11-20');
    expect(istDate(new Date('2026-11-20T18:30:00Z'))).toBe('2026-11-21');
  });

  test('period: start of `from` to 00:00 IST the day after `to` (exclusive)', () => {
    expect(PERIOD.start.toISOString()).toBe('2026-10-31T18:30:00.000Z');
    expect(PERIOD.end.toISOString()).toBe('2026-11-15T18:30:00.000Z');
    expect(PERIOD.from).toBe('2026-11-01');
    expect(PERIOD.to).toBe('2026-11-15');
  });

  test('a one-day range is 24 hours', () => {
    const one = periodFor({ from: '2026-11-05', to: '2026-11-05' }, NOW);
    expect(one.end - one.start).toBe(24 * 60 * 60 * 1000);
    expect(rangeDays('2026-11-05', '2026-11-05')).toBe(1);
  });

  test('default range: today in IST and the 29 days before it', () => {
    // 20 Nov 20:00 UTC is already 21 Nov in IST.
    expect(defaultRange(new Date('2026-11-20T20:00:00Z'))).toEqual({
      from: '2026-10-23',
      to: '2026-11-21',
    });
    expect(rangeDays('2026-10-23', '2026-11-21')).toBe(30);
    expect(periodFor({}, NOW)).toMatchObject({ from: '2026-10-22', to: '2026-11-20' });
  });

  test('periodFor refuses a reversed range', () => {
    expect(() => periodFor({ from: '2026-11-15', to: '2026-11-01' }, NOW)).toThrow();
  });
});

describe('computeOverview: hand-built fixture', () => {
  test('every KPI matches the hand calculation', () => {
    expect(computeOverview({ now: NOW, period: PERIOD, ...pureInput() })).toEqual(EXPECTED);
  });

  test('a REJECTED ticket is never open or overdue, even past its due time', () => {
    const { tickets } = pureInput();
    const rejectedOnly = tickets.filter((t) => t.key === 'T4');
    const kpis = computeOverview({ now: NOW, period: PERIOD, tickets: rejectedOnly });
    expect(kpis.openTickets).toBe(0);
    expect(kpis.overdueTickets).toBe(0);
  });

  test('a ticket due exactly now is open but not overdue', () => {
    const t3 = pureInput().tickets.filter((t) => t.key === 'T3');
    const kpis = computeOverview({ now: NOW, period: PERIOD, tickets: t3 });
    expect(kpis).toMatchObject({ openTickets: 1, overdueTickets: 0 });
    const later = computeOverview({
      now: new Date(NOW.getTime() + 1),
      period: PERIOD,
      tickets: t3,
    });
    expect(later.overdueTickets).toBe(1);
  });

  test('open, overdue and repeat-failure counts ignore the period', () => {
    const input = pureInput();
    const other = periodFor({ from: '2025-01-01', to: '2025-01-31' }, NOW);
    expect(computeOverview({ now: NOW, period: other, ...input })).toMatchObject({
      openTickets: 4,
      overdueTickets: 1,
      repeatFailureAssets: 1,
    });
  });
});

describe('computeOverview: range boundaries', () => {
  const resolvedAt = (iso) => [
    {
      id: 1,
      status: 'CLOSED',
      createdAt: ist('2026-10-20 00:00'),
      resolvedAt: iso,
      dueAt: ist('2099-01-01 00:00'),
      reopenCount: 0,
    },
  ];
  const count = (tickets) =>
    computeOverview({ now: NOW, period: PERIOD, tickets }).slaMetRate.resolved;

  test('resolved exactly at 00:00 IST on the start day counts', () => {
    expect(count(resolvedAt(ist('2026-11-01 00:00')))).toBe(1);
  });

  test('resolved one millisecond before the start does not count', () => {
    expect(count(resolvedAt(new Date(ist('2026-11-01 00:00').getTime() - 1)))).toBe(0);
  });

  test('resolved at 23:59:59.999 IST on the last day counts', () => {
    expect(count(resolvedAt(new Date(ist('2026-11-16 00:00').getTime() - 1)))).toBe(1);
  });

  test('resolved exactly at 00:00 IST the day after `to` does not count', () => {
    expect(count(resolvedAt(ist('2026-11-16 00:00')))).toBe(0);
  });

  test('reports and logs use the same boundaries', () => {
    const at = (text) => ({ linkType: 'LINKED_BY_REPORTER', createdAt: ist(text) });
    const log = (text) => ({ partsCost: '10.00', labourCost: null, createdAt: ist(text) });
    const kpis = computeOverview({
      now: NOW,
      period: PERIOD,
      reports: [at('2026-11-01 00:00'), at('2026-11-16 00:00'), at('2026-10-31 23:59')],
      logs: [log('2026-11-01 00:00'), log('2026-11-16 00:00')],
    });
    expect(kpis.duplicateReportsLinked).toBe(1);
    expect(kpis.maintenanceSpend).toEqual({ total: 10, logCount: 1, logsMissingCost: 0 });
  });
});

describe('computeOverview: empty ranges and no division by zero', () => {
  test('no rows at all → zero counts and null averages and rates', () => {
    expect(computeOverview({ now: NOW, period: PERIOD })).toEqual({
      openTickets: 0,
      overdueTickets: 0,
      meanTimeToResolveHours: null,
      slaMetRate: { met: 0, resolved: 0, rate: null },
      reopenRate: { reopened: 0, resolved: 0, rate: null },
      duplicateReportsLinked: 0,
      repeatFailureAssets: 0,
      maintenanceSpend: { total: 0, logCount: 0, logsMissingCost: 0 },
    });
  });

  test('open tickets but nothing resolved in the period → null MTTR and rates', () => {
    const empty = periodFor({ from: '2025-01-01', to: '2025-01-31' }, NOW);
    const kpis = computeOverview({ now: NOW, period: empty, ...pureInput() });
    expect(kpis.meanTimeToResolveHours).toBeNull();
    expect(kpis.slaMetRate).toEqual({ met: 0, resolved: 0, rate: null });
    expect(kpis.reopenRate).toEqual({ reopened: 0, resolved: 0, rate: null });
    expect(kpis.duplicateReportsLinked).toBe(0);
    expect(kpis.maintenanceSpend).toEqual({ total: 0, logCount: 0, logsMissingCost: 0 });
  });
});

describe('computeOverview: reopened tickets', () => {
  const base = {
    status: 'CLOSED',
    createdAt: ist('2026-11-02 00:00'),
    dueAt: ist('2026-11-10 00:00'),
  };

  test('reopened and resolved again counts once, at its latest resolvedAt, as reopened', () => {
    const tickets = [
      { ...base, id: 1, resolvedAt: ist('2026-11-04 00:00'), reopenCount: 2 },
      { ...base, id: 2, resolvedAt: ist('2026-11-03 00:00'), reopenCount: 0 },
    ];
    const kpis = computeOverview({ now: NOW, period: PERIOD, tickets });
    expect(kpis.reopenRate).toEqual({ reopened: 1, resolved: 2, rate: 0.5 });
    // MTTR runs from createdAt: (48 + 24) ÷ 2.
    expect(kpis.meanTimeToResolveHours).toBe(36);
  });

  test('reopened and still open counts as open, not as resolved', () => {
    const tickets = [{ ...base, id: 1, status: 'ASSIGNED', resolvedAt: null, reopenCount: 1 }];
    const kpis = computeOverview({ now: NOW, period: PERIOD, tickets });
    expect(kpis.openTickets).toBe(1);
    expect(kpis.reopenRate).toEqual({ reopened: 0, resolved: 0, rate: null });
  });
});

describe('computeOverview: maintenance spend with NULL costs', () => {
  const at = ist('2026-11-05 10:00');
  const spend = (logs) =>
    computeOverview({
      now: NOW,
      period: PERIOD,
      logs: logs.map(([partsCost, labourCost]) => ({ partsCost, labourCost, createdAt: at })),
    }).maintenanceSpend;

  test('one NULL cost is skipped, the other still counts, the log is not "missing"', () => {
    expect(spend([[null, '75.50']])).toEqual({ total: 75.5, logCount: 1, logsMissingCost: 0 });
  });

  test('both costs NULL → counted as missing, adds nothing', () => {
    expect(spend([[null, null]])).toEqual({ total: 0, logCount: 1, logsMissingCost: 1 });
  });

  test('sums exactly in paise', () => {
    expect(
      spend([
        ['0.10', '0.20'],
        ['0.30', null],
      ]).total,
    ).toBe(0.6);
  });
});

describe('weekly trend (Monday–Sunday, IST)', () => {
  // Wed 18 Nov 2026 12:00 IST; its week starts Mon 16 Nov 00:00 IST (15 Nov 18:30 UTC).
  const now = ist('2026-11-18 12:00');

  test('week start is Monday 00:00 IST', () => {
    expect(new Date(istWeekStart(now)).toISOString()).toBe('2026-11-15T18:30:00.000Z');
    // Monday 00:00 IST is its own week start.
    expect(istWeekStart(ist('2026-11-16 00:00'))).toBe(ist('2026-11-16 00:00').getTime());
    // Sunday 23:59 IST belongs to the week before.
    expect(istWeekStart(ist('2026-11-15 23:59'))).toBe(ist('2026-11-09 00:00').getTime());
    // Monday 03:00 IST is still Sunday in UTC, but the IST week has already started.
    expect(istWeekStart(ist('2026-11-16 03:00'))).toBe(ist('2026-11-16 00:00').getTime());
  });

  test('Sunday 23:59:59 IST and Monday 00:00 IST land in different weeks', () => {
    const tickets = [
      // Sunday 18:29:59 UTC: last second of the week of 9 Nov.
      {
        status: 'CLOSED',
        createdAt: new Date('2026-11-15T18:29:59Z'),
        resolvedAt: new Date('2026-11-15T18:29:59Z'),
      },
      // Sunday 18:30 UTC = Monday 00:00 IST: first instant of the week of 16 Nov.
      { status: 'SUBMITTED', createdAt: new Date('2026-11-15T18:30:00Z'), resolvedAt: null },
    ];
    expect(weeklyTrend({ tickets, now, weeks: 2 })).toEqual([
      { weekStart: '2026-11-09', created: 1, resolved: 1 },
      { weekStart: '2026-11-16', created: 1, resolved: 0 },
    ]);
  });

  test('REJECTED tickets and tickets before the first week are left out', () => {
    const tickets = [
      { status: 'REJECTED', createdAt: ist('2026-11-17 10:00'), resolvedAt: null },
      { status: 'CLOSED', createdAt: ist('2026-11-08 23:59'), resolvedAt: ist('2026-11-17 09:00') },
    ];
    expect(weeklyTrend({ tickets, now, weeks: 2 })).toEqual([
      { weekStart: '2026-11-09', created: 0, resolved: 0 },
      { weekStart: '2026-11-16', created: 0, resolved: 1 },
    ]);
  });

  test('12 weeks: consecutive Mondays, oldest first, ending with the current week', () => {
    const buckets = weeklyTrend({ tickets: [], now, weeks: 12 });
    expect(buckets).toHaveLength(12);
    expect(buckets[0].weekStart).toBe('2026-08-31');
    expect(buckets[11].weekStart).toBe('2026-11-16');
    expect(trendStart(now, 12).toISOString()).toBe('2026-08-30T18:30:00.000Z');
    for (const { weekStart } of buckets) {
      expect(new Date(`${weekStart}T00:00:00Z`).getUTCDay()).toBe(1);
    }
  });

  test('weeks = 1 is only the current, partial week', () => {
    const tickets = [{ status: 'SUBMITTED', createdAt: ist('2026-11-16 00:00'), resolvedAt: null }];
    expect(weeklyTrend({ tickets, now, weeks: 1 })).toEqual([
      { weekStart: '2026-11-16', created: 1, resolved: 0 },
    ]);
  });
});

describe('heatmap counts', () => {
  const rooms = [
    { id: 3, number: '201', floor: 2, label: 'Lab', isActive: true },
    { id: 2, number: '102', floor: 1, label: 'Office', isActive: false },
    { id: 1, number: '101', floor: 1, label: 'Class', isActive: true },
  ];
  const t = (roomId, status, text) => ({ roomId, status, createdAt: ist(text) });

  test('counts tickets created in the period per room, lists every room, skips REJECTED', () => {
    const tickets = [
      t(1, 'CLOSED', '2026-11-01 00:00'),
      t(1, 'SUBMITTED', '2026-11-15 23:59'),
      t(1, 'REJECTED', '2026-11-05 10:00'),
      t(2, 'CLOSED', '2026-11-16 00:00'),
      t(3, 'CLOSED', '2026-10-31 23:59'),
    ];
    expect(heatmapCounts({ rooms, tickets, period: PERIOD })).toEqual([
      { id: 1, number: '101', floor: 1, label: 'Class', isActive: true, count: 2 },
      { id: 2, number: '102', floor: 1, label: 'Office', isActive: false, count: 0 },
      { id: 3, number: '201', floor: 2, label: 'Lab', isActive: true, count: 0 },
    ]);
  });
});
