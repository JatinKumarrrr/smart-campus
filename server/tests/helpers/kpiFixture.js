// Hand-built KPI fixture (P4-T1). Used as plain rows by tests/unit/kpiService.test.js and
// written to the test database by tests/api/analyticsDashboard.test.js, so both must give the
// same EXPECTED answers. Every time is written in IST.
//
// now    = Fri 20 Nov 2026 12:00 IST
// period = 1–15 Nov 2026 → 31 Oct 18:30 UTC ≤ t < 15 Nov 18:30 UTC
//
// Tickets (each on its own asset, except the A* and B* groups):
// | key | status      | created        | resolved       | dueAt          | reopen | counts as
// | T1  | SUBMITTED   | 19 Nov 09:00   | –              | 2099           | 0      | open
// | T2  | ASSIGNED    | 18 Nov 10:00   | –              | 19 Nov 10:00   | 0      | open, overdue
// | T3  | IN_PROGRESS | 19 Nov 12:00   | –              | = now          | 0      | open (due = now is not overdue)
// | T4  | REJECTED    | 9 Nov 10:00    | –              | 10 Nov 10:00   | 0      | nothing (never open)
// | T5  | CLOSED      | 2 Nov 00:00    | 3 Nov 00:00    | 3 Nov 00:00    | 0      | resolved 24 h, SLA met (=)
// | T6  | RESOLVED    | 4 Nov 00:00    | 6 Nov 00:00    | 5 Nov 00:00    | 1      | resolved 48 h, missed, reopened
// | T7  | CLOSED      | 31 Oct 18:00   | 1 Nov 00:00    | 1 Nov 18:00    | 0      | resolved 6 h on the start boundary, met
// | T8  | CLOSED      | 15 Nov 10:00   | 16 Nov 00:00   | 2099           | 0      | resolved on the end instant → out
// | T9  | ASSIGNED    | 10 Nov 10:00   | – (reopened)   | 2099           | 1      | open; reopened, not resolved again
// | T10 | CLOSED      | 30 Oct 00:00   | 31 Oct 23:59   | 2099           | 0      | resolved just before start → out
// | A1–A3 | CLOSED    | 1 Sep, 15 Sep, 1 Oct (resolved a day later) | 3 tickets in 90 days → flagged
// | B1–B2 | CLOSED    | 5 Sep, 5 Oct (resolved a day later); B3 REJECTED 10 Oct | 2 countable → not flagged
//
// open = T1 T2 T3 T9 = 4 · overdue = T2 = 1
// resolved in period = T5 T6 T7 → MTTR (24 + 48 + 6) ÷ 3 = 26.0 h
// SLA met = T5 (resolved exactly at dueAt) + T7 = 2 of 3 → 0.667
// reopen = T6 = 1 of 3 → 0.333
// duplicate reports linked: R2 (LINKED_BY_REPORTER 5 Nov) + R3 (MERGED_BY_ADMIN on the start
//   instant) = 2; R1 is NEW_TICKET, R4 is on the end instant
// spend: L1 100 + 50, L2 NULL + 200, L3 NULL + NULL (missing), L4 0 + NULL → ₹350.00, 4 logs,
//   1 missing; L5 (₹1,000, on the end instant) is out
// repeat-failure assets = A = 1 (every other asset has at most 2 countable tickets)

const ist = (text) => new Date(`${text.replace(' ', 'T')}:00+05:30`);
const FAR = ist('2099-01-01 00:00');

export const NOW = ist('2026-11-20 12:00');
export const RANGE = { from: '2026-11-01', to: '2026-11-15' };

// Ticket rows. `asset` groups tickets for the repeat-failure rule; other tickets each get their
// own asset.
export const TICKETS = [
  { key: 'T1', status: 'SUBMITTED', createdAt: ist('2026-11-19 09:00'), dueAt: FAR },
  {
    key: 'T2',
    status: 'ASSIGNED',
    createdAt: ist('2026-11-18 10:00'),
    dueAt: ist('2026-11-19 10:00'),
  },
  { key: 'T3', status: 'IN_PROGRESS', createdAt: ist('2026-11-19 12:00'), dueAt: NOW },
  {
    key: 'T4',
    status: 'REJECTED',
    createdAt: ist('2026-11-09 10:00'),
    dueAt: ist('2026-11-10 10:00'),
  },
  {
    key: 'T5',
    status: 'CLOSED',
    createdAt: ist('2026-11-02 00:00'),
    resolvedAt: ist('2026-11-03 00:00'),
    dueAt: ist('2026-11-03 00:00'),
  },
  {
    key: 'T6',
    status: 'RESOLVED',
    createdAt: ist('2026-11-04 00:00'),
    resolvedAt: ist('2026-11-06 00:00'),
    dueAt: ist('2026-11-05 00:00'),
    reopenCount: 1,
  },
  {
    key: 'T7',
    status: 'CLOSED',
    createdAt: ist('2026-10-31 18:00'),
    resolvedAt: ist('2026-11-01 00:00'),
    dueAt: ist('2026-11-01 18:00'),
  },
  {
    key: 'T8',
    status: 'CLOSED',
    createdAt: ist('2026-11-15 10:00'),
    resolvedAt: ist('2026-11-16 00:00'),
    dueAt: FAR,
  },
  {
    key: 'T9',
    status: 'ASSIGNED',
    createdAt: ist('2026-11-10 10:00'),
    dueAt: FAR,
    reopenCount: 1,
  },
  {
    key: 'T10',
    status: 'CLOSED',
    createdAt: ist('2026-10-30 00:00'),
    resolvedAt: ist('2026-10-31 23:59'),
    dueAt: FAR,
  },
  ...[
    ['A1', '2026-09-01', '2026-09-02', 'NOT_WORKING'],
    ['A2', '2026-09-15', '2026-09-16', 'WATER_LEAK'],
    ['A3', '2026-10-01', '2026-10-02', 'NOISE_OR_SMELL'],
    ['B1', '2026-09-05', '2026-09-06', 'POOR_PERFORMANCE'],
    ['B2', '2026-10-05', '2026-10-06', 'PHYSICAL_DAMAGE'],
  ].map(([key, created, resolved, issueType]) => ({
    key,
    asset: key[0],
    issueType,
    status: 'CLOSED',
    createdAt: ist(`${created} 10:00`),
    resolvedAt: ist(`${resolved} 10:00`),
    dueAt: FAR,
  })),
  {
    key: 'B3',
    asset: 'B',
    issueType: 'OTHER',
    status: 'REJECTED',
    createdAt: ist('2026-10-10 10:00'),
    dueAt: FAR,
  },
].map((t) => ({ issueType: 'NOT_WORKING', resolvedAt: null, reopenCount: 0, ...t }));

export const REPORTS = [
  { key: 'R1', ticket: 'T5', linkType: 'NEW_TICKET', createdAt: ist('2026-11-05 10:00') },
  { key: 'R2', ticket: 'T5', linkType: 'LINKED_BY_REPORTER', createdAt: ist('2026-11-05 11:00') },
  { key: 'R3', ticket: 'T6', linkType: 'MERGED_BY_ADMIN', createdAt: ist('2026-11-01 00:00') },
  { key: 'R4', ticket: 'T6', linkType: 'LINKED_BY_REPORTER', createdAt: ist('2026-11-16 00:00') },
];

export const LOGS = [
  { key: 'L1', ticket: 'T5', partsCost: '100.00', labourCost: '50.00' },
  { key: 'L2', ticket: 'T5', partsCost: null, labourCost: '200.00' },
  { key: 'L3', ticket: 'T6', partsCost: null, labourCost: null },
  { key: 'L4', ticket: 'T6', partsCost: '0.00', labourCost: null },
  {
    key: 'L5',
    ticket: 'T8',
    partsCost: '999.00',
    labourCost: '1.00',
    createdAt: ist('2026-11-16 00:00'),
  },
].map((log) => ({ createdAt: ist('2026-11-05 12:00'), ...log }));

export const EXPECTED = {
  openTickets: 4,
  overdueTickets: 1,
  meanTimeToResolveHours: 26,
  slaMetRate: { met: 2, resolved: 3, rate: 0.667 },
  reopenRate: { reopened: 1, resolved: 3, rate: 0.333 },
  duplicateReportsLinked: 2,
  repeatFailureAssets: 1,
  maintenanceSpend: { total: 350, logCount: 4, logsMissingCost: 1 },
};

// The rows as the pure service sees them: ticket ids are the keys, and the repeat-failure input
// groups tickets by asset (each ungrouped ticket is an asset of its own).
export function pureInput() {
  const groups = new Map();
  for (const ticket of TICKETS) {
    const asset = ticket.asset ?? ticket.key;
    if (!groups.has(asset)) groups.set(asset, []);
    groups.get(asset).push({ ...ticket, id: ticket.key });
  }
  return {
    tickets: TICKETS.map((t) => ({ ...t, id: t.key })),
    reports: REPORTS,
    logs: LOGS.map((log) => ({ ...log, ticketId: log.ticket })),
    assetHistories: [...groups].map(([asset, tickets]) => ({ asset: { id: asset }, tickets })),
  };
}
