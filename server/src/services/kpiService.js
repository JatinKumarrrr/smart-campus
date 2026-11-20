// Dashboard KPIs, weekly trend and room heatmap (SDLC §15 "Analytics", §18.3).
// Pure functions: no database. The loaders in analyticsService.js fetch rows and call these.
// Dates are IST calendar days and weeks run Monday to Sunday in IST (decision 0022).
import { OPEN_STATUSES } from '../config/rules.js';
import { repairVsReplace } from './costService.js';
import { evaluate } from './recurrenceService.js';

// Unit conversions and the dashboard's display zone, not rules.
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;
const MS_PER_WEEK = 7 * MS_PER_DAY;
// Asia/Kolkata is UTC+5:30 all year (no daylight saving), so fixed arithmetic is exact.
export const IST_OFFSET_MS = 330 * 60 * 1000;

export const DEFAULT_RANGE_DAYS = 30;
export const MAX_RANGE_DAYS = 366;
export const TREND_WEEKS = { default: 12, max: 52 };

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const time = (value) => (value instanceof Date ? value.getTime() : new Date(value).getTime());
const oneDecimal = (value) => Math.round(value * 10) / 10;
const threeDecimals = (value) => Math.round(value * 1000) / 1000;

// 'YYYY-MM-DD' → the instant (ms) of 00:00 IST that day, or null when it is not a real date
// (2026-02-30, 2026-13-01, …).
export function istDayStart(dateString) {
  const match = DATE_PATTERN.exec(String(dateString));
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const utcMidnight = Date.UTC(year, month - 1, day);
  const check = new Date(utcMidnight);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utcMidnight - IST_OFFSET_MS;
}

// An instant → its IST calendar date, 'YYYY-MM-DD'.
export function istDate(instant) {
  return new Date(time(instant) + IST_OFFSET_MS).toISOString().slice(0, 10);
}

// Number of calendar days from `from` to `to`, both included. Inputs must be valid dates.
export function rangeDays(from, to) {
  return Math.round((istDayStart(to) - istDayStart(from)) / MS_PER_DAY) + 1;
}

// Default range: today in IST and the 29 days before it.
export function defaultRange(now) {
  const todayStart = istDayStart(istDate(now));
  return {
    from: istDate(todayStart - (DEFAULT_RANGE_DAYS - 1) * MS_PER_DAY),
    to: istDate(todayStart),
  };
}

// The period for an inclusive IST date range: start = 00:00 IST on `from`,
// end = 00:00 IST on the day after `to` (exclusive). An instant t is in the period when
// start ≤ t < end. With no dates, the default range is used.
export function periodFor({ from, to } = {}, now) {
  const range = from === undefined && to === undefined ? defaultRange(now) : { from, to };
  const start = istDayStart(range.from);
  const end = istDayStart(range.to) + MS_PER_DAY;
  if (start === null || Number.isNaN(end) || start >= end) {
    throw new Error('kpiService.periodFor: invalid date range.');
  }
  return { from: range.from, to: range.to, start: new Date(start), end: new Date(end) };
}

function inPeriod(value, period) {
  if (value === null || value === undefined) return false;
  const t = time(value);
  return t >= period.start.getTime() && t < period.end.getTime();
}

// numerator ÷ denominator, rounded to 3 decimals; null when there is nothing to divide by.
function rate(numerator, denominator) {
  return denominator === 0 ? null : threeDecimals(numerator / denominator);
}

// The eight KPIs of SDLC §18.3.
// - tickets: { status, dueAt, createdAt, resolvedAt, reopenCount }. Must include every open
//   ticket and every ticket resolved in the period (others are ignored).
// - reports: { linkType, createdAt }; logs: { partsCost, labourCost, createdAt }.
// - assetHistories: [{ asset, tickets }] for every active asset, as recurrenceService expects.
// "Right now" KPIs (open, overdue, repeat-failure assets) ignore the period.
export function computeOverview({
  now,
  period,
  tickets = [],
  reports = [],
  logs = [],
  assetHistories = [],
}) {
  const nowMs = time(now);
  if (Number.isNaN(nowMs)) throw new Error('kpiService.computeOverview: "now" must be a date.');

  // Right now.
  const open = tickets.filter((t) => OPEN_STATUSES.includes(t.status));
  const overdue = open.filter((t) => nowMs > time(t.dueAt));
  const repeatFailureAssets = assetHistories.filter(
    ({ tickets: history }) => evaluate(history, now).flagged,
  ).length;

  // Resolved in the period: start ≤ resolvedAt < end. A reopen clears resolvedAt, so a
  // reopened ticket counts only once it is resolved again, at its latest resolvedAt.
  const resolved = tickets.filter((t) => inPeriod(t.resolvedAt, period));
  const hours = resolved.map((t) => (time(t.resolvedAt) - time(t.createdAt)) / MS_PER_HOUR);
  const totalHours = hours.reduce((sum, h) => sum + h, 0);
  const met = resolved.filter((t) => time(t.resolvedAt) <= time(t.dueAt)).length;
  const reopened = resolved.filter((t) => t.reopenCount > 0).length;

  const duplicateReportsLinked = reports.filter(
    (r) => r.linkType !== 'NEW_TICKET' && inPeriod(r.createdAt, period),
  ).length;

  // Same money rules as the asset page (decision 0018): paise, NULLs skipped, a log lacks cost
  // data only when both costs are NULL.
  const spend = repairVsReplace({
    logs: logs.filter((log) => inPeriod(log.createdAt, period)),
    replacementCost: null,
  });

  return {
    openTickets: open.length,
    overdueTickets: overdue.length,
    meanTimeToResolveHours: resolved.length === 0 ? null : oneDecimal(totalHours / resolved.length),
    slaMetRate: { met, resolved: resolved.length, rate: rate(met, resolved.length) },
    reopenRate: { reopened, resolved: resolved.length, rate: rate(reopened, resolved.length) },
    duplicateReportsLinked,
    repeatFailureAssets,
    maintenanceSpend: {
      total: spend.lifetimeCost,
      logCount: spend.logCount,
      logsMissingCost: spend.logsMissingCost,
    },
  };
}

// The instant (ms) of Monday 00:00 IST of the week holding `instant`.
export function istWeekStart(instant) {
  const shifted = time(instant) + IST_OFFSET_MS;
  const dayStart = Math.floor(shifted / MS_PER_DAY) * MS_PER_DAY;
  const daysSinceMonday = (new Date(dayStart).getUTCDay() + 6) % 7; // Sunday 0 → 6
  return dayStart - daysSinceMonday * MS_PER_DAY - IST_OFFSET_MS;
}

// Start of the oldest week shown by a trend of `weeks` weeks ending with the current week.
export function trendStart(now, weeks) {
  return new Date(istWeekStart(now) - (weeks - 1) * MS_PER_WEEK);
}

// Tickets created and resolved per IST week (Monday–Sunday), oldest week first. The last
// week is the current, partial one. REJECTED tickets are left out (decision 0022).
// tickets: { status, createdAt, resolvedAt }.
export function weeklyTrend({ tickets = [], now, weeks }) {
  const first = trendStart(now, weeks).getTime();
  const buckets = Array.from({ length: weeks }, (_, i) => ({
    weekStart: istDate(first + i * MS_PER_WEEK),
    created: 0,
    resolved: 0,
  }));
  const index = (value) => {
    if (value === null || value === undefined) return -1;
    const i = Math.floor((time(value) - first) / MS_PER_WEEK);
    return i >= 0 && i < weeks ? i : -1;
  };
  for (const ticket of tickets) {
    if (ticket.status === 'REJECTED') continue;
    const created = index(ticket.createdAt);
    if (created >= 0) buckets[created].created += 1;
    const resolved = index(ticket.resolvedAt);
    if (resolved >= 0) buckets[resolved].resolved += 1;
  }
  return buckets;
}

// Plain string comparison, so the order does not depend on the machine's locale.
const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// Tickets created in the period per room, every room listed (0 included), by floor then number.
// REJECTED tickets are left out (decision 0022). tickets: { roomId, status, createdAt }.
export function heatmapCounts({ rooms = [], tickets = [], period }) {
  const counts = new Map();
  for (const ticket of tickets) {
    if (ticket.status === 'REJECTED' || !inPeriod(ticket.createdAt, period)) continue;
    counts.set(ticket.roomId, (counts.get(ticket.roomId) ?? 0) + 1);
  }
  return [...rooms]
    .sort((a, b) => a.floor - b.floor || byText(a.number, b.number))
    .map((room) => ({
      id: room.id,
      number: room.number,
      floor: room.floor,
      label: room.label,
      isActive: room.isActive,
      count: counts.get(room.id) ?? 0,
    }));
}
