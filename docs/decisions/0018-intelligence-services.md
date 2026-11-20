# 0018: Intelligence services (recurrence, risk, repair-vs-replace)

**Card:** P3-T1 · **Date:** 2026-11-20 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. SDLC §14.4, §14.5 and §14.6 are implemented as written. No package, schema, route or rules.js change. Server code only. Nothing calls these modules yet (P3-T2 adds the endpoints, P3-T4 the asset page).

## 1. Modules

- `services/recurrenceService.js` `evaluate(tickets, now)` (§14.4). Also exports the helpers the risk service shares: `countableTickets`, `inWindow`, `findQuickReturns`, and the reason builders.
- `services/riskService.js` `score({ criticality, tickets, now })` and `bandFor(score)` (§14.5).
- `services/costService.js` `repairVsReplace({ logs, replacementCost })` (§14.6).
- `services/assetHistoryService.js` `getAssetHistory(assetId, now, db = prisma)`: the only Prisma code. Unknown asset → 404 NOT_FOUND.
- The three rule functions are pure. Every threshold and weight comes from `RECURRENCE`, `RISK` and `REPAIR_VS_REPLACE`.

## 2. Return shapes

- `evaluate` → `{ flagged, frequency: { fired, count, threshold, windowDays }, quickRecurrence: { fired, returns: [{ ticketId, earlierTicketId, issueType, days, repairedAt }] }, reasons }`.
- `score` → `{ score, band, factors: { F, S, P, D }, details: { ticketCount, openDays, quickReturns }, reasons: [{ factor, text }] }`. One reason per non-zero factor. Never stored.
- `repairVsReplace` → `{ lifetimeCost, replacementCost, ratio, flag, message, logCount, logsMissingCost, reasons, caveat }`. `flag` is `REVIEW`, `WATCH`, `NONE` or `NO_ESTIMATE`. The caveat is always returned.
- `getAssetHistory` → `{ asset: { id, assetCode, name, criticality, status, replacementCost }, tickets, logs }`, with only the fields the rules need.

## 3. Rules and edge cases (approved)

| Topic | Decision |
|---|---|
| Rejected tickets | Left out first, from every count and from both sides of the recurrence rule. Merged tickets are REJECTED too. |
| Window | `now − windowDays ≤ createdAt ≤ now`. The boundary counts; tickets dated after `now` are ignored. |
| Window keys | The frequency flag uses `RECURRENCE.windowDays`; F, P and D use `RISK.windowDays` (both 90). |
| Open days | `(resolvedAt or now) − createdAt` per ticket in the window, capped at `now`, never below 0. A reopened ticket (resolvedAt cleared) counts up to now. |
| Quick recurrence | Ticket B counts when an earlier ticket A of the same issue type has `resolvedAt` and `0 ≤ B.createdAt − A.resolvedAt ≤ quickReturnDays`. B must be in the window; A may be older. The gap is measured from A's most recent repair. A ticket created while A was still open is a duplicate, not a recurrence. |
| `resolvedAt` missing | Such a ticket is never A (no repair date). |
| Rounding | Factors returned to 1 decimal. R is computed from the exact factors, rounded with `Math.round` (7.5 → 8), and the band comes from the rounded score. |
| Cost totals | NULL `partsCost` / `labourCost` skipped; money added in whole paise so sums are exact. Prisma `Decimal`, numbers and strings are accepted. |
| Missing cost | A log "lacks cost data" only when **both** costs are NULL. |
| Replacement cost | NULL, missing or 0 → `NO_ESTIMATE` ("Add a replacement estimate to enable this check"); 0 cannot be divided by. |
| Thresholds | ratio ≥ `reviewRatio` → "Review for replacement"; ≥ `watchRatio` → "Watch"; else no flag. |
| Dates in reasons | IST, "3 Sep" style. Day and month come from `Intl` in Asia/Kolkata; month names from a fixed list, because newer ICU data writes "Sept" in en-GB. |
| Loader scope | The whole history up to `now` (all tickets, rejected included, and all logs): lifetime cost needs every log, and P3-T4 lists every ticket. `now` makes "as of" evaluation possible. P3-T2's ranking lists may load in bulk instead. |

## Addendum (P3-T4, decision 0021)

Additive fields for the asset page, with every existing field unchanged: `score` also returns `weights`, `details.ticketIds` and `details.openDaysByTicket`; `repairVsReplace` also returns `byTicket` and `missingCostTicketIds`. `recurrenceService` gains a separate export `frequencyTicketIds(tickets, now)` (`evaluate()` is unchanged), and `assetHistoryService` gains `getAssetTicketHistory(assetId, now)` (`getAssetHistory` is unchanged).
