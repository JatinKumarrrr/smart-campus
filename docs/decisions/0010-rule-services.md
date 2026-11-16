# 0010: Rule services (priority, SLA, ticket state machine)

**Card:** P2-T1 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The §9 transition table, §14.1 priority table and §14.2 SLA targets are implemented as written. No package, schema, route or rules.js change. Server code only, and nothing calls these modules yet (P2-T3, P2-T4 and P2-T5 will).

## 1. Pure functions, values from rules.js

- `services/priorityService.js` `computePriority(issueType, criticality)`: base from `BASE_PRIORITY`, one step up for HIGH (max is the last of `PRIORITY_ORDER`), one step down for LOW (min is the first), no step down for types in `NEVER_LOWERED`.
- `services/slaService.js` `dueAt(priority, from)`: a new Date, `from` + `SLA_HOURS[priority]` hours. `from` is not changed. The caller chooses `from` (createdAt, reopen time or priority-change time, §14.2).
- `services/ticketStateMachine.js`: the `transitions` map plus `assertTransition`.
- None of them import Prisma. Unknown input to the priority and SLA functions throws a plain `Error` (a bug: Zod checks requests first).

## 2. `assertTransition({ ticket, action, to, actor, input })`

The card's signature had no `action`. It was added (approved) because `to` alone cannot tell **reject** from **merge**: both go SUBMITTED → REJECTED. `action` picks the row; `to` is still required and must match the row, as a safety check. On success the function returns the row.

- `ticket` needs `id`, `status`, `assignedToId`.
- `actor` is `{ id, role }` for staff or `{ type: 'PUBLIC' }` for the reporter (Playbook §3). Close and reopen by the reporter come through the tracking code (P2-T4).

## 3. The table as data

`transitions` is a frozen map keyed by action: `assign`, `reject`, `merge`, `reassign`, `start`, `resolve`, `close`, `reopen`, one per §9 row. Each row has `from`, `to`, `who` (`ADMIN`, `ASSIGNED_TECHNICIAN`, `REPORTER`), `requires`, `optional` and `event`; `merge` also has `targetEvent: 'REPORT_LINKED'` (written on the target ticket, §9).

Event types: assign and reassign → ASSIGNED; reject, start, resolve, close → STATUS_CHANGED; merge → MERGED on the merged ticket; reopen → REOPENED. §9 names only some of these; the rest follow "one event per state change" (§9 Concepts). P2-T5 writes them.

## 4. Checks, in order, and the error for each

| # | Check | Error |
|---|---|---|
| 1 | Unknown action, or `to` does not match the row | 409 INVALID_TRANSITION |
| 2 | Actor's kind is not in the row's `who` (also: no actor, unknown role) | 403 FORBIDDEN |
| 3 | Technician, but `ticket.assignedToId !== actor.id` | 403 FORBIDDEN |
| 4 | `ticket.status !== row.from` (includes everything from CLOSED and REJECTED) | 409 INVALID_TRANSITION |
| 5 | Required or optional input invalid; all problems listed together | 400 VALIDATION_ERROR, `details: [{ field, message }]` |
| 6 | Resolve with outcome NOT_FIXED | 400 VALIDATION_ERROR (field `log`) |
| 7 | Resolve with outcome NO_FAULT_FOUND by anyone but an Admin | 403 FORBIDDEN |

"Who are you" (403) is checked before "what state is the ticket in" (409), so a technician who asks to reject always gets 403.

Input rules: `technicianId` and `targetTicketId` are positive integers; reassign needs a different technician; merge cannot target the ticket itself; `reason` trimmed length ≥ `TEXT_LIMITS.rejectReasonMin`; `comment` not blank; `priority`, when sent, is in `PRIORITY_ORDER`; `log` is an object with `resolve === true` and a known outcome.

## 5. Left for P2-T5 (needs the database)

That the technician exists, is active and has role TECHNICIAN; that the merge target is open and on the same asset; all side effects (timestamps, asset status, `reopenCount`, moving reports) and the event rows, in one transaction. A log with `resolve: false` is not a transition and does not call `assertTransition`.
