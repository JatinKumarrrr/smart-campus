# 0013: Tracking and feedback

**Card:** P2-T4 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Routes are exactly the two in SDLC §15. No package, schema, route-name or rules.js change.

## 1. Endpoints

- `GET /api/public/track/:trackingCode` → `{ reference, status, priority, dueAt, feedbackAllowed, asset: { assetCode, name }, room: { floor, number, label }, block: { code, name }, events: [{ type, message, fromStatus, toStatus, createdAt }] }`. Events are `isPublic: true` only (filtered in the query), oldest first. `feedbackAllowed` is `status === 'RESOLVED'`.
- `POST /api/public/track/:trackingCode/feedback` with `{ outcome: 'FIXED' | 'STILL_BROKEN', comment? }` → `200` with the same view as the GET.
- The tracking code belongs to a **report**; the ticket is found through it. Reports are used only to find the ticket, and every select lists its fields, so reporter name, email and description cannot reach a response.
- A reporter can always see their own ticket: the asset and room visibility rules of decision 0011 do not apply here.
- Several linked reports share one ticket, so feedback from any of their codes acts on the whole ticket (§9: "Reporter" may close or reopen).

## 2. Feedback flow (one transaction)

1. Find the report by code, then its ticket. Unknown code → **404**.
2. `assertTransition` with `{ type: 'PUBLIC' }`: `FIXED` = `close` → CLOSED, `STILL_BROKEN` = `reopen` → ASSIGNED. A ticket that is not RESOLVED → **409** `INVALID_TRANSITION`.
3. **Compare-and-set:** `updateMany where { id, status: 'RESOLVED' }`. If it changes 0 rows → 409. Two requests at the same moment, or the same one twice, cannot both win. Tested.
   - FIXED: `status = CLOSED`, `closedAt = now`.
   - STILL_BROKEN: `status = ASSIGNED`, `reopenCount + 1`, `resolvedAt = null`, `dueAt = dueAt(ticket.priority, now)` (§14.2: from the reopen time). The technician stays.
4. Events, all `actorType` PUBLIC. **Public:** `STATUS_CHANGED` "Ticket closed." (FIXED) or `REOPENED` "Ticket reopened." (STILL_BROKEN), then `FEEDBACK` "Reporter confirmed it is fixed" or "Reporter says it is still broken".
5. Any failure rolls everything back (tested by making `eventService.record` fail).

## 3. The reporter's comment is private (project owner's change)

The free-text comment **never** goes on a public event, so it never appears on the tracking page. If a comment was sent (trimmed, not blank), it is stored as a separate `COMMENT` event with `isPublic: false`, so staff can read it later. It is allowed for both outcomes. Tests check that the GET and POST responses never contain it and that it exists in the database as a non-public event.

## 4. Assumptions (approved)

1. **Default reopen comment.** §9 says reopen needs a comment, but the API's `comment` is optional. If none is sent, `"Reporter says it is still broken."` is passed to `assertTransition` so the §9 rule is met. It is **not** stored as an event.
2. **Rate limit on feedback only:** 10 per 15 minutes per IP, counted before validation, so invalid requests count too (429 `RATE_LIMITED`). The numbers are constants in `middleware/rateLimits.js` (`FEEDBACK_RATE_LIMIT`), not in `rules.js`, because `rules.js` is locked. The GET has no limit (as in decision 0011). For P5-T1: tracking codes could be guessed, though there are about 887 million of them.
3. **`startedAt` and `assignedAt` are left alone on reopen.** The spec only says to clear `resolvedAt`. The next "start" (P2-T5) sets `startedAt` again.

## 5. Validation

- The code is trimmed and upper-cased, then checked against `TRACKING_CODE_PATTERN`: a malformed code → **400** on `trackingCode`; a well-formed unknown code → **404**.
- The body is strict (unknown keys → 400). `outcome` must be exactly `FIXED` or `STILL_BROKEN`. `comment` is trimmed, a blank value counts as not sent, and the maximum is `TEXT_LIMITS.descriptionMax` (500).

## 6. Test helper change

The `createReport` factory made codes like `TRK-T00001`, which the real alphabet does not allow (no `0` or `1`), so the new format check rejected them. It now writes a counter in the real alphabet, so test codes are valid and still unique.

## Addendum (P5-T1, 2026-11-21): limit on the tracking GET

`GET /api/public/track/:trackingCode` now shares a limit of 60 requests per minute per IP with `/search` and `/duplicate-check`. This replaces "The GET has no limit" in section 2 and closes the code-guessing item. Feedback keeps its own limit of 10 per 15 minutes. See [decision 0024](0024-security-sweep.md).
