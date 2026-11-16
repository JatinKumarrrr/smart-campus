# 0016: Admin ticket queue and ticket detail

**Card:** P2-T7 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Client only: no server, schema, route, response-shape or `rules.js` change, and no package added. The screens read the P2-T5 endpoints (decision 0014).

## 1. `/admin/tickets` (SDLC §17 #8)

- **Filters in the URL** through `useSearchState` (decision 0008): `q`, `status`, `priority`, `dept` (→ `departmentId`), `tech` (→ `assignedToId`), `block` (→ `blockId`), `overdue` (`true` / `false`), `page`, `pageSize`. Changing a filter goes back to page 1; search waits 300 ms after typing stops.
- **Dropdowns** load `GET /api/departments`, `/api/blocks` and `/api/users?role=TECHNICIAN` (Admin-only endpoints; the page is Admin-only). Inactive technicians stay in the filter, marked "· inactive", so old tickets can still be found.
- **Columns:** reference (link, plus a "Possible duplicate of SC-…" badge), asset, room, issue (plus "N reports"), priority chip, status chip, technician ("Unassigned"), due. Order is the server's (Submitted first, then due time).
- **Overdue** (`DueCell`): a warning icon and the words "Overdue by 3 h", plus a tinted row with a left bar; open tickets otherwise show "Due in 5 h"; resolved, closed and rejected tickets show "—". Colour is never the only signal.

## 2. `/tickets/:id` (SDLC §17 #9)

- **Layout (DESIGN.md):** two columns. Left: reports, maintenance logs, timeline (oldest first, each event marked "Public" or "Staff only"), comment box. Right: actions, asset card, details card. On phones the actions come first.
- **Actions per state and role** (`pages/tickets/ticketActions.js`, from SDLC §9 and §7):

| Status | Admin | Assigned technician |
|---|---|---|
| SUBMITTED | Assign, Reject, Merge | — |
| ASSIGNED | Reassign, Start job | Start job |
| IN_PROGRESS | Add log (P2-T8) | Add log (P2-T8) |
| RESOLVED | Close, Reopen | — |
| CLOSED / REJECTED | — ("Nothing more can be done") | — |

- **"Add log / resolve" belongs to P2-T8 (project owner's decision).** P2-T8 builds the Add log dialog for `/tech` and adds an Add log button to `/tickets/:id` for both roles (admin, and the assigned technician) on IN_PROGRESS tickets. **Done in P2-T8, see [decision 0017](0017-technician-jobs.md).**
- **After every action** all `['tickets', …]` queries reload from the server (also after a failure, since a 409 means the ticket changed). The success message shows only once the fresh ticket has arrived.
- **Reporter name, email and tracking code** are shown only when the signed-in user is an Admin. The server already leaves them out for technicians (decision 0014 §4.7); the page checks the role as well.
- **States:** skeleton; "Ticket not found" for 404, 400 or a non-numeric id (no request sent); "This ticket isn't assigned to you" for a technician's 403; error with Try again otherwise. A 4xx is not retried; a 5xx is retried once after 300 ms.

## 3. Dialogs

All use `FormDialog` or `ConfirmDialog` and `formErrors()` (decision 0008): server 400 messages appear under their field; anything without a field (409 "changed meanwhile", 500) appears at the top of the dialog.

- **Assign / Reassign:** active technicians only; the ticket's routed department is listed first under "<Department> (routed department)", then "Other departments". The priority override is shown only at the first assignment and sent only when changed (decision 0014 §4.2). On reassign the current technician is shown as "(current)" and cannot be chosen.
- **Reject:** the field is labelled **"Reason (visible to the reporter)"** (decision 0014 §4.5); 5–500 characters checked in the browser too.
- **Merge:** candidates come from `GET /api/tickets?q=<asset code>&pageSize=100`, then the browser keeps only rows with the same `asset.id`, an open status and a different id. List rows already carry `asset.id`, so **no server change was needed**. The "possible duplicate" ticket is chosen first. With no candidate the dialog says so and Merge is disabled. Limit: more than 100 tickets matching one asset code would hide some candidates; far beyond the demo data.
- **Close** and **Start job:** `ConfirmDialog`; a 409 shows inside it.
- **Reopen:** comment required (stored staff-only by the server).
- **Comments:** admins get a "Visible to the reporter" switch (off by default). **Technicians get no switch and always send `isPublic: false`** (decision 0014 §7.2).

## 4. Other choices

- Staff pages show dates in the viewer's time zone (`formatDateTime`); public pages keep IST (decision 0015).
- Costs show ₹ with Indian digit grouping.
- Test helper `LocationProbe` also shows `location.search`, so tests can check filters in the URL.
- `routes.test.jsx`: the queue and detail routes now render real pages; the detail page's `h1` is the ticket title while the top bar keeps "Ticket detail".

## 5. Not done here

- Add log / resolve (P2-T8, see above). Headless browser runs, the deliberate-break check, `/code-review` and HawkScan were skipped by the project owner.
