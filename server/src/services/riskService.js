// Asset risk score (SDLC §14.5). Pure function: no database, weights and limits from rules.js.
// Computed on request and never stored.
import { RISK } from '../config/rules.js';
import {
  countableTickets,
  findQuickReturns,
  inWindow,
  MS_PER_DAY,
  quickReturnReason,
  ticketCountReason,
} from './recurrenceService.js';

const oneDecimal = (value) => Math.round(value * 10) / 10;
const time = (value) => (value instanceof Date ? value.getTime() : new Date(value).getTime());

// Band for a rounded score: the first band (highest min first) whose min it reaches.
export function bandFor(score) {
  const band = RISK.bands.find((b) => score >= b.min);
  return band ? band.label : RISK.bands[RISK.bands.length - 1].label;
}

// Open days of one ticket: (resolvedAt or now) − createdAt, capped at now, never below 0.
function openDays(ticket, now) {
  const end = Math.min(ticket.resolvedAt == null ? now : time(ticket.resolvedAt), now);
  return Math.max(end - time(ticket.createdAt), 0) / MS_PER_DAY;
}

// R = wF·F + wS·S + wP·P + wD·D, each factor 0–100. R is computed from the exact factors,
// rounded to an integer, and banded. Factors are returned to 1 decimal place.
export function score({ criticality, tickets = [], now }) {
  const S = RISK.criticalityScore[criticality];
  if (S === undefined) {
    throw new Error(`riskService.score: unknown criticality "${criticality}".`);
  }
  const nowMs = time(now);
  if (Number.isNaN(nowMs)) {
    throw new Error('riskService.score: "now" must be a valid date.');
  }

  const { windowDays, weights, ticketsForMaxF, openDaysForMaxD } = RISK;
  const recent = countableTickets(tickets).filter((t) => inWindow(t, nowMs, windowDays));
  const ticketCount = recent.length;
  const totalOpenDays = recent.reduce((sum, t) => sum + openDays(t, nowMs), 0);
  const quickReturns = findQuickReturns(tickets, nowMs, windowDays);

  const F = Math.min(ticketCount / ticketsForMaxF, 1) * 100;
  const P = quickReturns.length > 0 ? 100 : 0;
  const D = Math.min(totalOpenDays / openDaysForMaxD, 1) * 100;

  const raw = weights.F * F + weights.S * S + weights.P * P + weights.D * D;
  const rounded = Math.round(raw);

  const reasons = [];
  if (F > 0) reasons.push({ factor: 'F', text: ticketCountReason(ticketCount, windowDays) });
  if (S > 0) reasons.push({ factor: 'S', text: `Criticality ${criticality}` });
  if (P > 0) reasons.push({ factor: 'P', text: quickReturnReason(quickReturns[0]) });
  if (D > 0) {
    reasons.push({
      factor: 'D',
      text: `${oneDecimal(totalOpenDays).toFixed(1)} open days across tickets in the last ${windowDays} days`,
    });
  }

  // Additive (P3-T4, decision 0021): the tickets behind F and D, so every number on the asset
  // page can list them, and the weights, so the page does not keep its own copy of rules.js.
  return {
    score: rounded,
    band: bandFor(rounded),
    factors: { F: oneDecimal(F), S, P, D: oneDecimal(D) },
    weights: { ...weights },
    details: {
      ticketCount,
      openDays: oneDecimal(totalOpenDays),
      quickReturns,
      ticketIds: recent.map((t) => t.id),
      openDaysByTicket: recent.map((t) => ({
        ticketId: t.id,
        openDays: oneDecimal(openDays(t, nowMs)),
      })),
    },
    reasons,
  };
}
