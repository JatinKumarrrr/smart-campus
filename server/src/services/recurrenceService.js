// Repeat-failure flag (SDLC §14.4). Pure functions: no database, thresholds from rules.js.
// The input is one asset's tickets: { id, issueType, status, createdAt, resolvedAt }.
import { RECURRENCE } from '../config/rules.js';

export const MS_PER_DAY = 24 * 60 * 60 * 1000; // unit conversion, not a rule

// Day and month number in IST from Intl; month names from a fixed list, because ICU versions
// differ (newer en-GB data writes September as "Sept").
const IST_DAY_MONTH = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'numeric',
  timeZone: 'Asia/Kolkata',
});
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "3 Oct", in IST, for reason strings.
export function formatShortDate(date) {
  const parts = Object.fromEntries(
    IST_DAY_MONTH.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return `${Number(parts.day)} ${MONTHS[Number(parts.month) - 1]}`;
}

const time = (value) => (value instanceof Date ? value.getTime() : new Date(value).getTime());

// Rejected tickets (including merged ones) never count.
export function countableTickets(tickets) {
  return tickets.filter((ticket) => ticket.status !== 'REJECTED');
}

// Created in the window: now − windowDays ≤ createdAt ≤ now. The boundary itself counts;
// tickets dated after `now` are ignored.
export function inWindow(ticket, now, windowDays) {
  const created = time(ticket.createdAt);
  const end = time(now);
  return created <= end && created >= end - windowDays * MS_PER_DAY;
}

// Quick recurrence: ticket B was created 0–quickReturnDays after an earlier ticket A of the same
// issue type was resolved. B must be in the window; A may be older. A ticket without resolvedAt
// has no repair date, so it is never A. Rejected tickets are neither A nor B.
// Returns one entry per B (its most recent repair), newest B first.
export function findQuickReturns(tickets, now, windowDays) {
  const countable = countableTickets(tickets);
  const limit = RECURRENCE.quickReturnDays * MS_PER_DAY;
  const returns = [];

  for (const later of countable) {
    if (!inWindow(later, now, windowDays)) continue;
    const created = time(later.createdAt);
    let best = null;
    for (const earlier of countable) {
      if (earlier.id === later.id || earlier.issueType !== later.issueType) continue;
      if (earlier.resolvedAt == null) continue;
      const repaired = time(earlier.resolvedAt);
      const gap = created - repaired;
      if (gap < 0 || gap > limit) continue;
      if (!best || repaired > best.repaired) best = { earlier, repaired, gap };
    }
    if (best) {
      returns.push({
        created,
        entry: {
          ticketId: later.id,
          earlierTicketId: best.earlier.id,
          issueType: later.issueType,
          days: Math.floor(best.gap / MS_PER_DAY),
          repairedAt: new Date(best.repaired),
        },
      });
    }
  }

  returns.sort((a, b) => b.created - a.created || b.entry.ticketId - a.entry.ticketId);
  return returns.map(({ entry }) => entry);
}

// "NOT_WORKING returned 12 days after repair on 3 Oct"
export function quickReturnReason({ issueType, days, repairedAt }) {
  const unit = days === 1 ? 'day' : 'days';
  return `${issueType} returned ${days} ${unit} after repair on ${formatShortDate(repairedAt)}`;
}

// "4 tickets in the last 90 days"
export function ticketCountReason(count, windowDays) {
  const unit = count === 1 ? 'ticket' : 'tickets';
  return `${count} ${unit} in the last ${windowDays} days`;
}

// Ids of the tickets counted by the frequency rule (non-rejected, created in the window),
// oldest first as given. A separate export so evaluate()'s shape stays as P3-T1 made it
// (P3-T4, decision 0021).
export function frequencyTicketIds(tickets, now) {
  if (Number.isNaN(time(now))) {
    throw new Error('recurrenceService.frequencyTicketIds: "now" must be a valid date.');
  }
  return countableTickets(tickets)
    .filter((t) => inWindow(t, now, RECURRENCE.windowDays))
    .map((t) => t.id);
}

// The asset is flagged when either rule fires. Each rule that fires adds a reason.
export function evaluate(tickets, now) {
  if (Number.isNaN(time(now))) {
    throw new Error('recurrenceService.evaluate: "now" must be a valid date.');
  }
  const { windowDays, minTicketsInWindow } = RECURRENCE;
  const count = countableTickets(tickets).filter((t) => inWindow(t, now, windowDays)).length;
  const frequencyFired = count >= minTicketsInWindow;
  const returns = findQuickReturns(tickets, now, windowDays);

  const reasons = [];
  if (frequencyFired) reasons.push(ticketCountReason(count, windowDays));
  for (const entry of returns) reasons.push(quickReturnReason(entry));

  return {
    flagged: frequencyFired || returns.length > 0,
    frequency: { fired: frequencyFired, count, threshold: minTicketsInWindow, windowDays },
    quickRecurrence: { fired: returns.length > 0, returns },
    reasons,
  };
}
