# 0022: Dashboard analytics (KPIs, weekly trend, heatmap)

**Card:** P4-T1 · **Date:** 2026-11-20 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The three routes are the SDLC §15 "Analytics" paths. No package, schema, route-name or rules.js change. A root script `kpi:check` was added (a script, not a package).

## 1. Files

- `server/src/services/kpiService.js` (new, pure, no Prisma): `computeOverview`, `weeklyTrend`, `heatmapCounts`, and the IST helpers `istDayStart`, `istDate`, `periodFor`, `defaultRange`, `rangeDays`, `istWeekStart`, `trendStart`. Pure functions live in their own file like the P3-T1 services (project owner's choice).
- `server/src/services/analyticsService.js`: thin loaders `getOverview`, `getTrend`, `getHeatmap`. They narrow rows in the database; the pure functions apply the exact rules.
- `server/scripts/kpiCheck.js` and root `npm run kpi:check`.

## 2. Endpoints (Admin only)

| Route | Input | `data` |
|---|---|---|
| `GET /api/analytics/overview?from=&to=` | IST dates `YYYY-MM-DD` | `{ period: { from, to, start, end }, asOf, kpis }` |
| `GET /api/analytics/trend?weeks=12` | whole number 1–52, default 12 | `{ weeks: [{ weekStart, created, resolved }] }`, oldest first |
| `GET /api/analytics/heatmap?blockId=&from=&to=` | `blockId` required | `{ block: { id, code, name }, period, rooms: [{ id, number, floor, label, isActive, count }] }` |

- Checks in the usual order: login (401), role (technician 403), input (400), then unknown block (404).
- **Date range (approved):** `from` and `to` are IST calendar days, both included. Both or neither; `from ≤ to`; at most 366 days. Otherwise 400 (malformed or impossible dates such as `2026-02-30` too). The period is `start ≤ t < end` with `start` = 00:00 IST on `from` and `end` = 00:00 IST the day after `to`.
- **Default range:** today in IST and the 29 days before it (30 days).
- `period.start` and `period.end` are sent as instants so the dashboard can show exactly what was counted.

## 3. KPIs (SDLC §18.3): which ones follow the range

**For P4-T2:** label the three "right now" cards as current values (for example "Open now"), so nobody expects them to change with the date picker.

| KPI | Field | Window | Formula | Empty |
|---|---|---|---|---|
| Open tickets | `openTickets` | **Right now** | status SUBMITTED, ASSIGNED or IN_PROGRESS (`OPEN_STATUSES`); REJECTED never | 0 |
| Overdue tickets | `overdueTickets` | **Right now** | open and `now > dueAt` (due exactly now is not overdue) | 0 |
| Repeat-failure assets | `repeatFailureAssets` | **Right now** (§14.4's own 90 days) | active assets flagged by `recurrenceService.evaluate`, loaded with the P3-T2 one-query loader, so it equals the length of `/repeat-failures` | 0 |
| Mean time to resolve (hours) | `meanTimeToResolveHours` | Range, by `resolvedAt` | average of `resolvedAt − createdAt`, 1 decimal | `null` |
| SLA met rate | `slaMetRate: { met, resolved, rate }` | Range, by `resolvedAt` | `resolvedAt ≤ dueAt` ÷ resolved | `rate: null` |
| Reopen rate | `reopenRate: { reopened, resolved, rate }` | Range, by `resolvedAt` | `reopenCount > 0` ÷ resolved | `rate: null` |
| Duplicate reports linked | `duplicateReportsLinked` | Range, by report `createdAt` | `linkType ≠ NEW_TICKET` (linked by reporter or merged by admin) | 0 |
| Maintenance spend | `maintenanceSpend: { total, logCount, logsMissingCost }` | Range, by log `createdAt` | sum of parts + labour in paise, NULLs skipped; a log is "missing cost" when both are NULL (as decision 0018, via `costService`) | 0 |

- **Rates** are 0–1 rounded to 3 decimals, sent with their numerator and denominator. Nothing resolved → `rate: null` and MTTR `null`, never a division by zero and never a misleading 0. The dashboard should show "—".
- **Reopened tickets:** a reopen clears `resolvedAt`. A reopened ticket that is still open counts as open, not resolved. One resolved again counts once, at its latest `resolvedAt`, in the reopen rate; its time to resolve runs from `createdAt` (time before the reopen included) and its SLA uses the `dueAt` reset at the reopen.

## 4. Trend and heatmap

- **Weeks** run Monday 00:00 to Sunday 23:59:59 in IST. IST is UTC+5:30 all year, so fixed arithmetic is exact. Monday 00:00 IST is Sunday 18:30 UTC; a test pins this boundary. The last week is the current, partial one.
- **REJECTED tickets are left out** of the trend's `created` and of the heatmap (approved): they are spam or merged duplicates of the same fault. `resolved` counts by `resolvedAt` (rejected tickets have none).
- **Heatmap:** tickets created in the period, by the asset's **current** room (the schema does not record room moves). Every room of the block is listed, inactive ones too (`isActive`), 0 included, ordered by floor then number.

## 5. Queries (no per-ticket queries)

- Overview: one ticket query (open, or resolved in the period), one report query, one log query, plus the P3-T2 loader's one asset and one ticket query. A test counts them.
- Trend: one ticket query. Heatmap: one block query (with rooms) and one ticket query.

## 6. `npm run kpi:check`

`npm run kpi:check [-- --from YYYY-MM-DD --to YYYY-MM-DD]`. Read-only. Prints the database name (never the URL), the run time in IST, the period, every KPI with numerator and denominator (right-now and in-period groups), and the 12-week trend. It uses the same validator and service functions as the API, so the values always match `/overview` and `/trend` at the same moment. On 2026-11-20 its values for `smartcampus_dev` were also matched against plain SQL (see the PR).
