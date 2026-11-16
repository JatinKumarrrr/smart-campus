# 0014: Staff ticket endpoints

**Card:** P2-T5 (split into P2-T5a and P2-T5b, approved) · **Date:** 2026-11-16 · **Status:** Approved by the project owner; T5a awaiting PR review

No LOCKED decision changes here. Routes are exactly the "Tickets" rows of SDLC §15. No package, schema, route-name or rules.js change.

## 1. Split

- **P2-T5a (this PR):** `GET /api/tickets`, `GET /api/tickets/:id`, `POST …/assign` (also reassign), `…/reject`, `…/merge`.
- **P2-T5b (next):** `…/start`, `…/logs`, `…/close`, `…/reopen`, `…/comments`, the full-flow test and the remaining permission tests.

## 2. How every action runs (one transaction)

Route: `requireAuth` → `requireRole` → Zod (params, then strict body) → service. Service, inside `prisma.$transaction`:

1. Load the ticket (404).
2. `assertTransition` with the actor from `req.user` (JWT), never from the body.
3. Database checks (technician, merge target).
4. **Compare-and-set:** `updateMany where { id, status: <from>, … }`; 0 rows → 409 `INVALID_TRANSITION`. Two simultaneous requests cannot both win (tested).
5. Side effects, then event rows through `eventService.record`.
6. Return the ticket detail as that user sees it.

Any failure rolls everything back (tested by making `eventService.record` throw).

## 3. What each action changes

| Action | Ticket | Asset | Events |
|---|---|---|---|
| assign (SUBMITTED) | ASSIGNED, `assignedToId`, `assignedAt = now`; with a different `priority`: `priority`, `dueAt = createdAt + SLA_HOURS[new]` (§14.2) | — | ASSIGNED public "Assigned to a technician."; PRIORITY_CHANGED staff-only "Priority A → B." |
| reassign (same route, ASSIGNED) | `assignedToId`, `assignedAt = now`; compare-and-set also on the old `assignedToId` | — | ASSIGNED public "Reassigned to another technician." |
| reject | REJECTED, `rejectionReason` | — | STATUS_CHANGED public "Rejected: <reason>" |
| merge | source REJECTED, `rejectionReason = "Duplicate of SC-…"`; **every** report moves to the target with `linkType = MERGED_BY_ADMIN`; none deleted | — | source MERGED public "Merged into SC-…"; target REPORT_LINKED public "N reports merged from SC-…" |

T5b adds start, logs, close, reopen and comments (section 6).

## 4. Rules and assumptions (approved)

1. **Reassign uses `POST /assign`.** ASSIGNED → reassign row; sending `priority` with a reassign → 400 on `priority`; IN_PROGRESS and later → 409.
2. **Priority override** is allowed only at the first assignment. `dueAt = ticket.createdAt + SLA hours of the new priority` (§14.2 formula), not "from now". The same priority sent again changes nothing and writes no event. Reopen (T5b) still restarts from the reopen time.
3. **Technician check:** must exist, be active and have role TECHNICIAN, else 400 on `technicianId`. Any department is allowed; the P2-T7 assign dialog lists the routed department first.
4. **Merge target:** must exist, be on the same asset and have a status in `OPEN_STATUSES`, else 400 on `targetTicketId`. Merge into itself → 400 (state machine). Both rows are locked with conditional updates in id order, so "A into B" and "B into A" at the same moment cannot both succeed or deadlock (tested: one 200, the other 400/409, no report lost). A reporter whose report was merged sees the target ticket on their tracking page.
5. **The reject reason is public.** It appears on the tracking page as "Rejected: <reason>". **The P2-T7 admin reject dialog must label the reason field "visible to the reporter".**
6. **Technician names never appear in public events.**
7. **Technicians never see `trackingCode`**, reporter name or reporter email. With a tracking code anyone can close the ticket through the public feedback route.

## 5. Reads

- **`GET /api/tickets`:** filters `status`, `priority`, `departmentId`, `assignedToId`, `blockId` (asset → room → block), `overdue` (`true`/`false`; overdue = open status and `dueAt < now`), `q` (reference, title or asset code, case-insensitive). Order: status in lifecycle order (SUBMITTED first), then `dueAt`, then `id`. Rows carry `overdue`, `reportCount`, asset with room and block, department, assignee `{ id, name }`, `possibleDuplicateOf`. No reporter data for anyone. A technician always gets `assignedToId = self`, whatever they send.
- **`GET /api/tickets/:id`:** ticket, asset (room, block, type, `lastServicedAt`), department, assignee, `possibleDuplicateOf`, reports, logs (with technician name), all events (with actor name), `overdue`. Admin: reports include `trackingCode`, `reporterName`, `reporterEmail`. Technician: only a ticket assigned to them, else 403; reports without those three fields.

## 6. Decided now for P2-T5b

- **start:** IN_PROGRESS, `startedAt = now`; asset UNDER_MAINTENANCE unless RETIRED; STATUS_CHANGED public.
- **logs:** append-only; ticket must be IN_PROGRESS; technician only on own assigned ticket; log `technicianId` = actor. `resolve: true` with NOT_FIXED → 400; NO_FAULT_FOUND by a technician → 403. Resolve: RESOLVED, `resolvedAt = now`; asset `lastServicedAt = now`; ASSET_REPLACED also sets `installedOn` = today (UTC). **Asset status becomes OPERATIONAL only if no other ticket on that asset is still IN_PROGRESS; otherwise it stays UNDER_MAINTENANCE** (project owner's change). NO_FAULT_FOUND resolved by an admin has the same asset effects.
- **close:** CLOSED, `closedAt = now`. **reopen:** ASSIGNED, `reopenCount + 1`, `resolvedAt = null`, `dueAt` from the reopen time, same technician; REOPENED public, the admin's comment as a staff-only COMMENT event (as decision 0013). Asset unchanged on reopen.
- **comments:** `{ message (1–500, trimmed), isPublic (default false) }`; allowed in any status; COMMENT event.
- Log field limits in `validators/tickets.js`: `diagnosis` and `workPerformed` 1–1000 trimmed; costs 0–99,999,999.99; `downtimeHours` 0–9999.99.
