// Asset analytics (SDLC §15 "Analytics", §14.4–14.6). Loads data and hands it to the pure P3-T1
// services; no scoring rules live here. Everything is computed on request and never stored.
import { RECURRENCE, RISK } from '../config/rules.js';
import { prisma } from '../lib/prisma.js';
import { getAssetHistory } from './assetHistoryService.js';
import { repairVsReplace } from './costService.js';
import { evaluate, MS_PER_DAY } from './recurrenceService.js';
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

// One asset: score, factors, reasons, recurrence flags and repair-vs-replace.
// Uses the asset's whole history (P3-T1 loader), so lifetime cost covers every log.
// Unknown asset → 404 from the loader. A RETIRED asset still answers (decision 0019).
export async function getAssetRisk(assetId, now = new Date(), db = prisma) {
  const [history, summary] = await Promise.all([
    getAssetHistory(assetId, now, db),
    db.asset.findUnique({ where: { id: assetId }, select: ASSET_SUMMARY }),
  ]);
  const { asset, tickets, logs } = history;

  return {
    asset: summary,
    risk: score({ criticality: asset.criticality, tickets, now }),
    recurrence: evaluate(tickets, now),
    repairVsReplace: repairVsReplace({ logs, replacementCost: asset.replacementCost }),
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
