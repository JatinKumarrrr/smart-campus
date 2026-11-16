# 0012: Report submission

**Card:** P2-T3 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The route is exactly `POST /api/public/reports` from SDLC §15. No package, schema, route-name or rules.js change.

## 1. Flow (one database transaction)

`reportsLimiter` → `validate(reportBodySchema)` → `publicController.submitReport` → `reportService.submitReport`.

1. The asset must be visible (decision 0011: not RETIRED, room and block active), otherwise **404**. `VISIBLE_ASSET` is now exported from `publicService` so both use one rule.
2. `findDuplicates(tx, …)` runs the §14.3 check again inside the transaction.
3. With `linkToTicketId`: it must be a current candidate (see 2.2), otherwise **400** on `linkToTicketId`. Report `LINKED_BY_REPORTER`, event `REPORT_LINKED`.
4. Without it: new ticket. Department from the asset type, `computePriority`, `dueAt(priority, createdAt)`, title `"<asset type> – <issue label>"`, `possibleDuplicateOfId` = suggestion. Then the reference is set. Report `NEW_TICKET`, event `CREATED` (`toStatus` SUBMITTED).
5. Every report stores `suggestedTicketId` (the newest candidate at submit time, or null).
6. Events are `actorType` PUBLIC, `isPublic: true`, with fixed messages ("Report received.", "Another report of this problem was added."). **They never contain reporter name or email** (tested on the rows).

Any failure inside rolls everything back (tested by making the event write fail: no ticket or report remains).

## 2. Assumptions (approved)

1. **Honeypot field `website`.** It must be empty or left out; anything else, even a space, is a plain **400** on `website`.
2. **`linkToTicketId` may be any current candidate**: same asset, same issue type, status in `DUPLICATE_CANDIDATE_STATUSES`, not only the newest. If a newer ticket appears between the duplicate check and the submit, the ticket the reporter saw stays valid. `suggestedTicketId` still records the newest. Anything else (resolved, closed, rejected, other asset, other type, missing) → 400: the client is never trusted.
3. **Response:** `201 { data: { trackingCode, reference, linkType } }`. Reporter name and email are never returned. P2-T6 reads these names.
4. **Reference year is the UTC year** of `createdAt`: `SC-<year>-<id padded to 4>`. A report just after midnight on 1 January in India keeps the old year until 05:30 IST.
5. **Known limit (simultaneous reports):** the duplicate check and the create run at Postgres's default READ COMMITTED level. Two reports for the same problem sent at the same moment can both create new tickets, without `possibleDuplicateOfId` on either. The admin can merge them (P2-T5). Not worth table locks at campus scale.

## 3. Tracking code: check before insert

- `TRK-` + 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no 0/O, 1/I/L), with `nanoid` `customAlphabet` (crypto random). About 887 million codes.
- `lib/trackingCode.js` `uniqueTrackingCode(db, generate)` generates a code and looks it up inside the transaction, up to **5 tries**; after that it throws (500).
- Why check first: inside a Postgres transaction a unique-constraint error aborts the whole transaction, so a failed insert cannot be retried there.
- **The unique index on `reports.trackingCode` stays as a backstop.** If two requests pick the same unused code at the same instant, one insert fails, the transaction rolls back, and the reporter gets an error and can resend. Nothing half-written remains.

## 4. Other details

- **Rate limit:** `RATE_LIMITS.reports` (5 per 15 min per IP), own `MemoryStore` (`reportsStore`, reset in tests). It runs before validation, so invalid and spam requests count too. 6th call → 429 RATE_LIMITED.
- **Validation:** strict body; `description` trimmed, `TEXT_LIMITS.descriptionMin`–`descriptionMax`; `reporterName` ≤ 100; `reporterEmail` a valid email, lowercased, ≤ 254; blank name or email is stored as null.
- **`services/eventService.js` `record(tx, …)`** is added now, small, so P2-T5 can reuse it.
- **`lib/issueTypes.js` `ISSUE_LABELS`**: display labels for titles. Not rules, so not in `rules.js`.
