# 0017: Technician jobs and the Add log dialog

**Card:** P2-T8 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Client only: no server, schema, route, response-shape or `rules.js` change, and no package added. The screens use the P2-T5 endpoints (decision 0014).

## 1. `/tech` (SDLC §17 #10)

- **Data:** one call, `GET /api/tickets?pageSize=100` through `useTicketList`. The server forces `assignedToId = self` for technicians and never returns reporter data, so another technician's job or a reporter's name cannot reach this page. The page sends no `assignedToId` of its own (tested).
- **Which tickets:** only `ASSIGNED` and `IN_PROGRESS` (approved). `RESOLVED` work waits for the reporter or an admin and is reached from the ticket page. An admin who opens `/tech` sees only tickets assigned to themself, usually none.
- **Order** (`pages/tech/jobs.js` `sortJobs`): overdue first, then earliest `dueAt`, then lowest id; a job with no `dueAt` goes last. The server's `overdue` flag is used when present, otherwise `dueAt < now`.
- **Page size:** the server lists active statuses first (decision 0014 §5), so 100 covers every active job a technician realistically has. More than 100 active jobs would hide the later ones.
- **Card:** status and priority chips, reference, title (a link to `/tickets/:id`), asset code, room and block, `DueCell` ("Overdue by …" with a warning icon, a danger-coloured left bar), and "Due 17 Nov 2026, 3:30 pm IST". Buttons are 48 px high and full width on phones: **Start job** (ASSIGNED) or **Add log** (IN_PROGRESS), plus **View ticket**.
- **Start job** asks first in `ConfirmDialog` and posts `…/start`; a 409 shows inside the dialog. The list reloads from the server afterwards.
- **States:** skeleton cards, empty ("No jobs assigned to you"), error with Try again.

## 2. Add log dialog (`pages/tickets/AddLogDialog.jsx`)

Used on `/tech` and on `/tickets/:id`. It posts `…/logs` through `useTicketForm`.

- **Fields:** Diagnosis, Work performed (required, up to 1000 characters), Outcome (required), Parts cost (₹), Labour cost (₹), Downtime (hours), and the "Mark as resolved" switch. Blank amounts are left out of the request; filled ones are sent as numbers.
- **Browser checks** (`logRules.js` `checkAmount`): a number of 0 or more, at most 2 decimals, costs up to 99,999,999.99 and hours up to 9,999.99, the same limits as the server.
- **Server messages:** a 400 on `diagnosis`, `workPerformed`, `outcome`, `partsCost`, `labourCost`, `downtimeHours` or `resolve` appears under that field. Anything else (409, 403, 500) appears at the top of the dialog.
- **Resolve rule** (`logRules.js` `resolveRule(outcome, role)`):

| Outcome | Technician | Admin |
|---|---|---|
| none chosen yet | switch disabled | switch disabled |
| REPAIRED, PART_REPLACED, ASSET_REPLACED | may resolve | may resolve |
| NOT_FIXED | switch off and disabled | switch off and disabled |
| NO_FAULT_FOUND | switch off and disabled | may resolve |

  Choosing an outcome that cannot resolve turns the switch off. **For technicians NO_FAULT_FOUND stays selectable**, so they can still record "nothing wrong found" without resolving; only the resolve is admin-only (SDLC §9, decision 0014 §6). The submit button reads "Save and resolve" when the switch is on.
- **After saving** the dialog closes and shows "Job resolved." (the server answered with status RESOLVED) or "Log added."; every ticket query reloads.

## 3. `/tickets/:id`

`availableActions` returns `['log']` for an IN_PROGRESS ticket when the user is an Admin or the assigned technician (decision 0016 promised this). The Actions card shows an **Add log** button that opens the same dialog. The comment in the code and the table in decision 0016 were updated.

## 4. Dates

`/tech` and the Add log dialog show times in Asia/Kolkata (`formatDateTimeIst`; `DueCell` got an `ist` prop for its tooltip). This is the project owner's rule for this card. **`/tickets/:id` still shows the viewer's time zone** (decision 0016 §4); the two screens can differ for a viewer outside India.

## 5. Not done here

Headless browser runs (so 360 px was **not** checked in a browser), the deliberate-break check, `/code-review` and HawkScan were skipped by the project owner.
