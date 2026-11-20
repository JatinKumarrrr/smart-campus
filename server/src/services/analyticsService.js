// Asset analytics (SDLC §15 "Analytics", §14.4–14.6). Loads data and hands it to the pure P3-T1
// services; no scoring rules live here. Everything is computed on request and never stored.
import { OPEN_STATUSES, RECURRENCE, RISK } from '../config/rules.js';
import { AppError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { getAssetHistory, getAssetTicketHistory } from './assetHistoryService.js';
import { repairVsReplace } from './costService.js';
import {
  computeOverview,
  heatmapCounts,
  periodFor,
  trendStart,
  weeklyTrend,
} from './kpiService.js';
import { evaluate, frequencyTicketIds, MS_PER_DAY } from './recurrenceService.js';
import { score } from './riskService.js';

// The asset fields every analytics response shows.
const ASSET_SUMMARY = {
  id: true,
  assetCode: true,
  name: true,
  criticality: true,
  status: true,
  room: { select: { id: true, number: true, block: { select: { id: true, code: true } } } },
};

const TICKET_FIELDS = {
  id: true,
  assetId: true,
  issueType: true,
  status: true,
  createdAt: true,
  resolvedAt: true,
};

const ACTIVE_ASSET = { status: { not: 'RETIRED' } };
const OLDEST_FIRST = [{ createdAt: 'asc' }, { id: 'asc' }];

// Plain string comparison, so the order does not depend on the machine's locale.
const byCode = (a, b) => (a.assetCode < b.assetCode ? -1 : a.assetCode > b.assetCode ? 1 : 0);

// One asset: score, factors, reasons, recurrence flags, repair-vs-replace and the ticket history.
// Uses the asset's whole history (P3-T1 loader), so lifetime cost covers every log.
// Unknown asset → 404 from the loader. A RETIRED asset still answers (decision 0019).
// Additive fields for the asset page (decision 0021): recurrence.frequency.ticketIds and
// `tickets`, each row with the cost of its logs from costService. No reporter data.
export async function getAssetRisk(assetId, now = new Date(), db = prisma) {
  const history = await getAssetHistory(assetId, now, db);
  const [summary, ticketRows] = await Promise.all([
    db.asset.findUnique({ where: { id: assetId }, select: ASSET_SUMMARY }),
    getAssetTicketHistory(assetId, now, db),
  ]);
  const { asset, tickets, logs } = history;

  const recurrence = evaluate(tickets, now);
  const costs = repairVsReplace({ logs, replacementCost: asset.replacementCost });
  const costByTicket = new Map(costs.byTicket.map((entry) => [entry.ticketId, entry]));

  return {
    asset: summary,
    risk: score({ criticality: asset.criticality, tickets, now }),
    recurrence: {
      ...recurrence,
      frequency: { ...recurrence.frequency, ticketIds: frequencyTicketIds(tickets, now) },
    },
    repairVsReplace: costs,
    tickets: ticketRows.map((ticket) => {
      const cost = costByTicket.get(ticket.id);
      return {
        ...ticket,
        cost: cost ? cost.cost : 0,
        logCount: cost ? cost.logCount : 0,
        logsMissingCost: cost ? cost.logsMissingCost : 0,
      };
    }),
  };
}

// Every non-retired asset with the tickets the rules can see, from ONE ticket query.
// A ticket is loaded when it was created in the window, or resolved recently enough to be the
// earlier ticket of a quick return whose later ticket is in the window (decision 0019):
//   createdAt ≤ now AND (createdAt ≥ now − window OR resolvedAt ≥ now − (window + quickReturnDays))
// This gives the same results as loading each asset's whole history.
export async function loadActiveAssetHistories(now, db = prisma) {
  const nowMs = now.getTime();
  const windowDays = Math.max(RISK.windowDays, RECURRENCE.windowDays);
  const createdSince = new Date(nowMs - windowDays * MS_PER_DAY);
  const resolvedSince = new Date(nowMs - (windowDays + RECURRENCE.quickReturnDays) * MS_PER_DAY);

  const [assets, tickets] = await Promise.all([
    db.asset.findMany({
      where: ACTIVE_ASSET,
      select: ASSET_SUMMARY,
      orderBy: { assetCode: 'asc' },
    }),
    db.ticket.findMany({
      where: {
        asset: ACTIVE_ASSET,
        createdAt: { lte: now },
        OR: [{ createdAt: { gte: createdSince } }, { resolvedAt: { gte: resolvedSince } }],
      },
      select: TICKET_FIELDS,
      orderBy: OLDEST_FIRST,
    }),
  ]);

  const byAsset = new Map(assets.map((asset) => [asset.id, []]));
  for (const ticket of tickets) byAsset.get(ticket.assetId)?.push(ticket);
  return assets.map((asset) => ({ asset, tickets: byAsset.get(asset.id) }));
}

// Assets ranked by risk: highest score first, ties broken by assetCode.
export async function getAtRisk(limit, now = new Date(), db = prisma) {
  const histories = await loadActiveAssetHistories(now, db);
  return histories
    .map(({ asset, tickets }) => {
      const {
        score: value,
        band,
        factors,
        reasons,
      } = score({
        criticality: asset.criticality,
        tickets,
        now,
      });
      return { asset, score: value, band, factors, reasons };
    })
    .sort((a, b) => b.score - a.score || byCode(a.asset, b.asset))
    .slice(0, limit);
}

// Assets flagged by the repeat-failure rule (§14.4), most tickets in the window first,
// ties broken by assetCode.
export async function getRepeatFailures(now = new Date(), db = prisma) {
  const histories = await loadActiveAssetHistories(now, db);
  return histories
    .map(({ asset, tickets }) => ({ asset, ...evaluate(tickets, now) }))
    .filter((entry) => entry.flagged)
    .sort((a, b) => b.frequency.count - a.frequency.count || byCode(a.asset, b.asset));
}

// ---- Dashboard (P4-T1, SDLC §18.3, decision 0022) ----
// Thin loaders: each narrows the rows in the database, then the pure kpiService functions apply
// the exact rules. No per-ticket queries.

const KPI_TICKET_FIELDS = {
  id: true,
  status: true,
  dueAt: true,
  createdAt: true,
  resolvedAt: true,
  reopenCount: true,
};

// KPI cards for an IST date range (both days included; default the last 30 days).
// Queries: tickets (open, or resolved in the period), linked reports, logs, and the
// repeat-failure loader (one asset query and one ticket query).
export async function getOverview({ from, to } = {}, now = new Date(), db = prisma) {
  const period = periodFor({ from, to }, now);
  const range = { gte: period.start, lt: period.end };

  const [tickets, reports, logs, assetHistories] = await Promise.all([
    db.ticket.findMany({
      where: { OR: [{ status: { in: OPEN_STATUSES } }, { resolvedAt: range }] },
      select: KPI_TICKET_FIELDS,
    }),
    db.report.findMany({
      where: { linkType: { not: 'NEW_TICKET' }, createdAt: range },
      select: { id: true, linkType: true, createdAt: true },
    }),
    db.maintenanceLog.findMany({
      where: { createdAt: range },
      select: { id: true, ticketId: true, partsCost: true, labourCost: true, createdAt: true },
    }),
    loadActiveAssetHistories(now, db),
  ]);

  return {
    period,
    asOf: now,
    kpis: computeOverview({ now, period, tickets, reports, logs, assetHistories }),
  };
}

// Tickets created and resolved per IST week (Monday–Sunday) for the last `weeks` weeks,
// the current week included. One ticket query.
export async function getTrend(weeks, now = new Date(), db = prisma) {
  const since = trendStart(now, weeks);
  const tickets = await db.ticket.findMany({
    where: {
      status: { not: 'REJECTED' },
      OR: [{ createdAt: { gte: since } }, { resolvedAt: { gte: since } }],
    },
    select: { status: true, createdAt: true, resolvedAt: true },
  });
  return { weeks: weeklyTrend({ tickets, now, weeks }) };
}

// Tickets created in the period per room of one block (every room listed). Unknown block → 404.
// One block query (with its rooms) and one ticket query.
export async function getHeatmap({ blockId, from, to }, now = new Date(), db = prisma) {
  const period = periodFor({ from, to }, now);
  const block = await db.block.findUnique({
    where: { id: blockId },
    select: {
      id: true,
      code: true,
      name: true,
      rooms: { select: { id: true, number: true, floor: true, label: true, isActive: true } },
    },
  });
  if (!block) {
    throw new AppError(404, 'NOT_FOUND', 'Block not found.');
  }

  const tickets = await db.ticket.findMany({
    where: {
      status: { not: 'REJECTED' },
      createdAt: { gte: period.start, lt: period.end },
      asset: { room: { blockId } },
    },
    select: { status: true, createdAt: true, asset: { select: { roomId: true } } },
  });

  const { rooms, ...summary } = block;
  return {
    block: summary,
    period,
    rooms: heatmapCounts({
      rooms,
      tickets: tickets.map(({ asset, ...ticket }) => ({ ...ticket, roomId: asset.roomId })),
      period,
    }),
  };
}
