# 0011: Public read endpoints

**Card:** P2-T2 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The four routes are exactly those in SDLC §15 "Public (no login)". No package, schema or rules.js change.

## 1. What the public can see

- **Visible room:** `isActive: true` **and its block is active**. Approved assumption: an inactive block hides its rooms and their assets, the same as an inactive room.
- **Visible asset:** status is not `RETIRED` and its room is visible. `UNDER_MAINTENANCE` and `OUT_OF_SERVICE` assets are shown.
- Anything not visible answers **404 NOT_FOUND** by token or id, and is left out of search. A token that doesn't match the format (10 characters from the QR alphabet, `QR_TOKEN_PATTERN`) answers **400**.
- **No reporter data, ever.** No public query selects from `reports`, and tests check that no response contains `reporterName`, `reporterEmail` or their values.
- **No login and no rate limit** on these GETs (approved). §15 only rate-limits `POST /reports`. P5-T1 should consider a light limit on `/search` and `/duplicate-check` before deployment.

## 2. Response shapes (`{ data }`)

| Endpoint | `data` |
| --- | --- |
| `GET /api/public/rooms/:qrToken` | `{ room: {id, floor, number, label}, block: {id, code, name}, assets: [{id, assetCode, name, status, assetType: {id, name}, openIssueCount}] }`, assets ordered by `assetCode`. `openIssueCount` counts tickets in `OPEN_STATUSES`. |
| `GET /api/public/assets/:qrToken` | `{ asset: {id, assetCode, name, status, assetType}, room, block, openTickets: [{reference, issueType, status, createdAt}] }`, newest first. "Age" is `createdAt`; the page computes how long ago. |
| `GET /api/public/search?q=` | `[{id, assetCode, name, qrToken, assetType, room: {floor, number}, block: {code, name}}]`. `q` is 1–50 characters after trimming; case-insensitive "contains" on asset code, room number, block code or block name; ordered by `assetCode`; at most 20 (`SEARCH_LIMIT`); no `meta`. `qrToken` lets the Find page open `/a/:assetToken`. |
| `GET /api/public/duplicate-check?assetId=&issueType=` | `{ suggestedTicket: {id, reference, issueType, status, createdAt} \| null, otherOpenIssues: [same fields] }` |

Criticality and room/asset `qrToken`s are not sent on the room and asset pages (search is the only place an asset token is returned).

## 3. Duplicate check (`services/duplicateService.js`, SDLC §14.3)

- `findDuplicates(db, { assetId, issueType })`. `db` is the Prisma client or a transaction client, so P2-T3 can run the same check inside its create transaction.
- `suggestedTicket`: the most recently created ticket on the asset with the same issue type and a status in `DUPLICATE_CANDIDATE_STATUSES` (ties broken by higher id).
- `otherOpenIssues`: tickets on the asset with a **different** issue type and a status in `OPEN_STATUSES`, newest first. They are never suggested (§14.3 step 5). Older same-type candidates aren't listed.
- `id` is sent with each ticket because P2-T3's `linkToTicketId` needs it.
- The public endpoint first checks the asset is visible (404 otherwise), then calls the service.

## 4. Structure

`routes/public.js` (mounted at `/api/public`) → `controllers/publicController.js` → `services/publicService.js` (visibility rules, room, asset, search) and `services/duplicateService.js`. Validation is in `validators/public.js`; `issueType` uses the Prisma `IssueType` enum.

## Addendum (P2-T6, 2026-11-16): `qrToken` on room-page assets

`GET /api/public/rooms/:qrToken` now also sends `qrToken` for each asset (additive field, no new route), so the room page can link to `/a/:assetToken`, which survives a refresh and a pasted link. This replaces the sentence above that said asset tokens are only returned by search. The room's own token, the asset page's token and criticality are still not sent. An asset token only opens the same public asset page that its printed QR code opens. See [decision 0015](0015-public-pages.md).

## Addendum (P5-T1, 2026-11-21): light rate limit

`/search` and `/duplicate-check` now share a limit of 60 requests per minute per IP with `GET /api/public/track/:trackingCode`. This replaces "no rate limit on these GETs" above. The room and asset pages stay unlimited. See [decision 0024](0024-security-sweep.md).
