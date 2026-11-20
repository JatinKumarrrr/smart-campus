# 0021: Asset detail page and the extra fields it needs

**Card:** P3-T4 · **Date:** 2026-11-20 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. No package, schema, route or rules.js change. The page `/assets/:id` (SDLC §17 #11) is for Admin, and read-only for Technician. The server gets **additive** fields only (Option A, approved).

## 1. Why the server changed

The acceptance check says "every number on the page links to or lists the tickets behind it". The existing API could not support that:

- `GET /api/tickets` has no asset filter, and a technician only sees their own tickets, so nothing returned an asset's ticket history.
- The risk and cost results gave counts (`ticketCount`, `openDays`, `logsMissingCost`) but not the tickets behind them. Working that out in the browser would put scoring logic in the client.
- The weights lived only in `rules.js`, and `RiskGauge` worked out the band in the browser.

## 2. Additive fields (approved)

All are computed in `server/src/services/`. Every existing field keeps its value and shape.

| Where | New field | Meaning |
|---|---|---|
| `riskService.score` | `weights` | Copy of `RISK.weights` |
| | `details.ticketIds` | Tickets behind F and D (not rejected, created in the window) |
| | `details.openDaysByTicket` | `[{ ticketId, openDays }]`, 1 decimal |
| `recurrenceService` | `frequencyTicketIds(tickets, now)` | **New export.** `evaluate()` is unchanged, because a P3-T1 test pins its exact shape |
| `costService.repairVsReplace` | `byTicket` | `[{ ticketId, cost, logCount, logsMissingCost }]`, summed in paise |
| | `missingCostTicketIds` | Tickets with at least one log lacking both costs |
| `assetHistoryService` | `getAssetTicketHistory(assetId, now)` | **New loader.** Every ticket up to `now`, newest first. `getAssetHistory` is unchanged, because a P3-T1 test pins its ticket keys |
| `GET /api/analytics/assets/:id/risk` | `recurrence.frequency.ticketIds` | From `frequencyTicketIds` |
| | `tickets` | `[{ id, reference, issueType, status, priority, createdAt, resolvedAt, closedAt, assignedToId, cost, logCount, logsMissingCost }]` |

- **No reporter data:** `tickets` uses an explicit select (`HISTORY_TICKET_FIELDS`). Reports are not loaded, so there is never a reporter name, email or tracking code. A test checks the whole response as both the admin and a technician.
- **Permissions unchanged:** the endpoint is still open to Admin and Technician (decision 0019). A technician can now see the asset's whole ticket history (reference, issue, status, priority, dates, cost). §17 #11 already gives technicians a read-only view of the asset.
- **One existing test line changed (approved):** `analytics.test.js` checked that `data` has exactly four keys; its expected list now includes `tickets`. Every other P3-T1 and P3-T2 assertion is unchanged.
- The ranking lists (`/at-risk`, `/repeat-failures`) are unchanged.

## 3. The page

- **Data:** `GET /api/assets/:id` (info and the server's `nextServiceDue`), `GET /api/analytics/assets/:id/risk` (everything else), and `GET /api/assets/:id/qr` for admins only.
- **QR stays Admin only (approved).** A technician sees "QR code: admin only" and the page never requests the QR.
- **Ticket links:** an admin gets links on every ticket. A technician gets links only on tickets assigned to them (approved); the others show as plain text marked "Not assigned to you", since `/tickets/:id` would refuse them.
- **Tickets behind each number:**
  - F lists `details.ticketIds`; D lists the open days for each ticket; P lists the repaired ticket and the returning one. S says it comes from the asset's criticality.
  - The banner lists the tickets behind the frequency flag and behind each quick return.
  - Lifetime cost and the ratio come from `byTicket`; "logs missing cost" comes from `missingCostTicketIds`. Replacement cost is marked "From the asset record".
  - The history shows each ticket's cost and log count.
- **Band and weights from the server:** `RiskGauge` takes a `band` prop and only uses it to pick the colour and icon (`BAND_META`). Its own `riskBand(score)` is kept only for previews with no server band (`/styleguide`). Reasons can be strings or the server's `{ factor, text }`, and each factor can show a detail under its bar.
- **The repair-vs-replace message is the server's `message`.** The page picks a tone and icon for each flag (REVIEW danger, WATCH warning, NONE success, NO_ESTIMATE neutral) and always shows the server's caveat.
- **"Service overdue" chip:** shown when the server's `nextServiceDue` is in the past. This is a display comparison, not a rule.
- **States:** skeleton while loading; "Asset not found" for 404, 400 or a malformed id (no request is sent); an error card with Try again, which reloads the failed request.
- **Phone width:** the history is a list of wrapping rows, not a table; the cards stack. Not checked in a browser (headless runs skipped by the project owner).
- **Edit (admin):** reuses `AssetDialog`. Saving refreshes the asset (`master` key) and its risk (`['analytics', 'asset', id]`).
- **`/assets` rows:** clicking anywhere on a row opens `/assets/:id`. The asset code stays a real link, and clicks on buttons and links keep their own action.
