# 0019: Asset analytics endpoints

**Card:** P3-T2 · **Date:** 2026-11-20 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The three routes are the SDLC §15 "Analytics" paths. No package, schema, route-name or rules.js change. Server code only. Scoring stays in the P3-T1 pure services (decision 0018); the new code only loads data, calls them, and sorts.

## 1. Endpoints and permissions

| Route | Who | `data` |
|---|---|---|
| `GET /api/analytics/assets/:id/risk` | Admin, Technician | `{ asset, risk, recurrence, repairVsReplace }`: `risk` = `riskService.score`, `recurrence` = `recurrenceService.evaluate`, `repairVsReplace` = `costService.repairVsReplace`, each unchanged |
| `GET /api/analytics/at-risk?limit=10` | Admin | `[{ asset, score, band, factors, reasons }]` |
| `GET /api/analytics/repeat-failures` | Admin | `[{ asset, flagged, frequency, quickRecurrence, reasons }]`, flagged only |

- `asset` everywhere: `{ id, assetCode, name, criticality, status, room: { id, number, block: { id, code } } }`.
- Order of checks: login (401), role (403), input (400), then 404. A deactivated user gets 401 (`requireAuth`).
- `limit`: whole number 1–50, default 10. Anything else (0, 51, -1, `abc`, 2.5, empty) → 400 on `limit`; it is not silently capped.
- "Now" is `new Date()` once per request. Nothing is stored.

## 2. Loading

- **One asset:** the P3-T1 loader `getAssetHistory` (whole history, so lifetime cost covers every log; unknown id → 404), plus one lookup for the room and block.
- **Ranking lists:** `analyticsService.loadActiveAssetHistories(now)` runs one asset query and **one ticket query** for all active assets, then groups tickets by asset in JS. Assets with no tickets are kept (criticality alone gives them a score).
- **Ticket filter (approved, wider than 90 days):**
  `createdAt ≤ now AND (createdAt ≥ now − windowDays OR resolvedAt ≥ now − (windowDays + RECURRENCE.quickReturnDays))`,
  where `windowDays` = the larger of `RISK.windowDays` and `RECURRENCE.windowDays` (both 90, so 90 and 120 days).
  Reason: the earlier ticket of a quick return may have been created before the window (decision 0018, "A may be older"). Loading only tickets created in the last 90 days would miss it, and the list would score the asset lower than the single-asset endpoint. With this filter both give the same result; a test plants that case.

## 3. Assumptions (approved)

1. **Active** means `status ≠ RETIRED`. Assets in inactive rooms or blocks still count.
2. **Repeat-failures order:** frequency count (tickets in the window) highest first, then `assetCode`. No limit; flagged assets are few.
3. **No `meta`** on the two lists: they are not paged, so they send `{ data: [...] }` only.
4. **The single-asset endpoint answers for a RETIRED asset** too, so its history stays readable. Only an unknown id is 404.
5. **Planted cases come from test factories**, not the seed: seed v2 with the §19.3 planted cases is P3-T3, after this card.

## 4. Ordering

- At-risk: `score` descending, then `assetCode` ascending, compared as plain strings (not locale-dependent).
- Repeat failures: `frequency.count` descending, then `assetCode` ascending.

## Addendum (P3-T4, decision 0021)

`GET /api/analytics/assets/:id/risk` also returns `tickets` (the asset's whole history, newest first, with each ticket's cost and no reporter data) and `recurrence.frequency.ticketIds`; `risk` and `repairVsReplace` carry the new service fields. Same route and permissions. One line of `analytics.test.js` (the exact top-level key list) now includes `tickets`, with the project owner's approval. The ranking lists are unchanged.
