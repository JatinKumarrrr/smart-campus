# Smart Campus Infrastructure & Maintenance Intelligence Platform — Final SDLC Report v2.0

Oct 22, 2026 · @Lakshya Sood

A QR-based campus maintenance web app (PERN stack) for a two-person capstone team, scoped so every MVP feature can be built, tested and demonstrated in about 10 weeks.

## 0. Document control

This is the final implementation baseline; it replaces v1.0 (22 Oct 2026) and every decision marked **LOCKED** is binding for the build.

| Field | Value |
| --- | --- |
| Project | Smart Campus Infrastructure & Maintenance Intelligence Platform (short name: Smart Campus) |
| Course | Final-year capstone, 16-credit subject, Lovely Professional University (LPU) |
| Team | 2 developers: Developer A (backend and intelligence lead), Developer B (frontend and UX lead) |
| Stack | PERN: PostgreSQL, Express.js, React, Node.js |
| Version | 2.0, final baseline |
| Supersedes | v1.0 working baseline, 22 Oct 2026 |

**Changes from v1.0**

- Incident and work order merged into one `ticket``s` table; reports stay separate.
- Status model cut from 8 states to 6.
- Students report without logging in and track by tracking code; only staff log in.
- Dispatcher role folded into Admin; 2 staff roles plus the public reporter.
- One `ticket_events` table serves as audit log and timeline.
- Risk-score normalisation, duplicate rule, recurrence rule and SLA targets now fully defined.
- Secondary scope limited to photo upload, heatmap and repair-vs-replace review.
- Added: existing-systems survey, feasibility study, named SDLC model, week-based plan, diagrams list.

**How to use this report**

- Humans: read sections 1–9 for the product, 20 for the plan, 22 for the demo.
- AI coding agents: read the whole report, then the **AI Build Playbook** tab. Treat LOCKED decisions as constraints. Implement one phase task at a time. If code and this report disagree, stop and ask.
- Faculty submission: export this tab only. The AI Build Playbook tab is an internal team document.

## 1. Executive summary

Smart Campus lets anyone on campus report a broken asset by scanning a QR code, routes the job to the right technician, and builds a service history that flags assets that keep failing.

A student scans a QR code in a classroom or on a device, picks the asset, chooses the issue type and submits. No login is needed; they get a tracking code. If the same asset already has an open complaint of the same type, the form offers to add the report to it instead of creating a new ticket.

The admin assigns the ticket to a technician. The technician logs in, starts the job, records diagnosis, work done, parts and labour cost, and resolves it. The reporter confirms the fix or reports it is still broken, which reopens the ticket.

Every step is recorded. That history drives four explainable, rule-based features:

- **Duplicate detection:** reports about the same problem are linked to one ticket, never deleted.
- **Repeat-failure flags:** assets with 3+ tickets in 90 days, or a fault returning within 30 days of a repair.
- **Asset risk score (0–100):** a weighted formula that always shows its reasons.
- **Repair-vs-replace review:** flags assets whose repair costs reach half their replacement estimate.

**Delivery stance:** one modular Express backend, one PostgreSQL database, one React frontend, deployed as a single service. No microservices, no paid AI APIs, no ML models. Intelligence is rules and arithmetic that can be unit-tested and explained to the panel.

## 2. Problem statement and objectives

Campus faults are reported verbally or through scattered channels, so jobs lack exact locations, get reported many times, and leave no per-asset history that would reveal repeated failures.

A student who notices a broken AC, fan, light or projector usually does not know which department handles it. Complaints arrive as phone calls, messages or registers. The same fault is reported several times. Nobody can tell whether it was fixed, and when an asset fails every month, nothing links those events or totals their cost.

**Objectives**

| ID | Objective | Measured by |
| --- | --- | --- |
| O1 | Identify every asset by a unique code and room | 100% of seeded assets have a code, room and QR |
| O2 | Make reporting take under a minute on a phone | Median submit time in a 5-person usability test |
| O3 | Track every job from report to closure | Every ticket has a full event timeline |
| O4 | Link duplicate reports instead of creating noise | Precision and recall on 40 labelled report pairs |
| O5 | Keep a service history and cost per asset | Asset page shows all tickets, logs and cost totals |
| O6 | Flag repeat failures and rank assets by risk, with reasons | Seeded high-risk assets appear in the top 5 with correct reasons |
| O7 | Give admins a live view of backlog and overdue work | Dashboard KPIs match hand-calculated values from seed data |

All benefits are claimed for the software's behaviour on synthetic data. No claim is made about real LPU response times or savings without an authorised pilot.

## 3. Existing systems and gap analysis

Commercial CMMS (Computerized Maintenance Management System) products already prove the QR request-portal model; the gap is a free, campus-specific tool with explainable failure intelligence.

| System | Type | Relevant features | Limitation for a campus like LPU |
| --- | --- | --- | --- |
| [MaintainX](https://help.getmaintainx.com/set-up-a-request-portal) | Commercial SaaS | Request portals by link or QR; no login for requesters; admins approve or decline each request | Paid per seat; general-purpose; no campus block/room model out of the box |
| [UpKeep](https://help.onupkeep.com/en/articles/12158452-configure-the-new-upkeep-request-portal) | Commercial SaaS | Separate location portals and asset portals, each with a URL and printable QR | Paid; risk logic is not transparent to the user |
| [American Baptist College on MaintainX](https://abcnash.edu/?p=395908) | Campus deployment | QR codes in every room of its main buildings | Shows demand on campuses; depends on a paid vendor |
| [Atlas CMMS](https://github.com/auliaharvy/cmms-atlas) | Open source, self-hosted | Work orders, preventive maintenance, assets, analytics | Large multi-service Docker system; heavy to adapt; no duplicate-report linking |
| Manual (calls, registers, WhatsApp) | Current practice | Zero cost | No location data, no history, duplicates, no accountability |

**What this project adds**

- A block → floor → room → asset model built for a university campus.
- Report-to-ticket duplicate linking, shown to the reporter at submission time.
- An explainable asset risk score and repeat-failure flags, with reasons on screen.
- Free and self-hostable on a single small server.

## 4. Feasibility study

The project is feasible on all four counts provided MVP scope stays frozen at the list in section 6.

| Dimension | Assessment | Evidence |
| --- | --- | --- |
| Technical | Feasible | Every component is a standard CRUD, auth or query pattern in a stack both developers know. Intelligence is SQL aggregates and arithmetic. No hardware, ML training or external APIs. |
| Economic | Feasible, about ₹0 | Free tiers or a laptop for hosting. Open-source libraries only. Printing QR stickers costs a few hundred rupees. |
| Operational | Feasible | Reporters need only a phone camera and browser. Staff screens mirror a simple job queue. Synthetic seed data removes dependence on campus data. |
| Schedule | Feasible in 10 weeks | About 8 tables, \~35 endpoints and \~14 screens split between two developers (section 20). Stretch items are optional and cut first. |
| Legal / ethical | Low risk | Synthetic data in demos; no personal data beyond optional name and email; no connection to university systems. |

## 5. SDLC model

The project follows an **Incremental model with Agile practices**: six increments, each ending in working, tested software, run in roughly 1–2 week sprints.

**Why this model**

- A capstone has a fixed deadline but evolving detail. Increments guarantee a demoable product early and let stretch features be dropped without breaking anything.
- Waterfall would leave integration and testing to the end, the riskiest point for a two-person team.
- Full Scrum ceremonies are overhead for two people; we keep only what helps.

**Practices kept**

- A GitHub Projects board with one issue per task and acceptance criteria.
- A 15-minute sync twice a week; a short review at the end of each increment.
- Feature branches, small pull requests, each reviewed by the other developer.
- `main` always runs; tests must pass before merge.
- A short decision note in `docs/decisions/` for any change to a LOCKED decision.

**SDLC phase mapping**

| SDLC phase | Where it happens | Output |
| --- | --- | --- |
| Requirements | Increment 0 | Sections 6–11 of this report, use cases |
| Design | Increment 0, refined each increment | Architecture, ER diagram, API spec, UI wireframes |
| Implementation | Increments 1–4 | Working features per phase |
| Testing | Every increment, consolidated in 5 | Unit, API, permission and end-to-end tests |
| Deployment | Increment 5 | Hosted demo, README, seed data |
| Evaluation and maintenance | Increment 6 | Duplicate evaluation, usability test, final report |

## 6. Scope

The MVP is frozen at the list below; stretch items start only after every MVP acceptance criterion in section 22 passes.

**MVP (must ship)**

- Staff login (Admin, Technician) with server-side role checks.
- Admin management of blocks, rooms, asset types, departments, assets and staff users.
- QR code generation for rooms and assets, plus a printable QR sheet.
- Public QR pages: room asset list and asset report form, with manual search fallback.
- No-login report submission with tracking code; duplicate check shown before submit.
- Public tracking page with status timeline and confirm-fixed / still-broken feedback.
- Ticket lifecycle (6 states), auto-routing by asset type, priority and SLA due time.
- Admin ticket queue: assign, reassign, reject, close, reopen, merge duplicates, comment.
- Technician queue: start job, add maintenance logs, resolve.
- Asset detail page with timeline, cost totals, repeat-failure flag and risk score with reasons.
- Admin dashboard: KPIs, overdue list, top at-risk assets, tickets-per-week trend.
- Seed script with a realistic semester of synthetic history.
- Unit, API and permission tests; README; one hosted deployment.

**Stretch (in this order, only if time allows)**

1. Photo upload on reports (max 5 MB, JPEG/PNG/WebP).
2. Room heatmap: colour grid of rooms by ticket count.
3. Repair-vs-replace review flag on asset page.
4. Auto-close of resolved tickets after 3 days without feedback.
5. CSV export of tickets.

**Out of scope**

- Native mobile apps; email, SMS or push notifications.
- Student accounts and student login.
- ML models, paid AI APIs, embeddings, image recognition.
- IoT sensors, digital twin, real-time hardware integration.
- Integration with LPU UMS, ERP or procurement.
- Inventory, purchase orders, vendor management.

## 7. Users, roles and permissions

There are three actors: the anonymous Public reporter, and two logged-in staff roles, Admin and Technician (LOCKED).

| Role | Who | Logs in? | Main jobs |
| --- | --- | --- | --- |
| Public reporter | Students, faculty, visitors | No | Report faults via QR, track by code, confirm fix or say still broken |
| Technician | Maintenance staff, one department each | Yes | Work assigned tickets, add maintenance logs, resolve |
| Admin | Facilities office (also acts as dispatcher) | Yes | Manage master data and staff, triage, assign, close, reopen, merge, view analytics |

**Permission matrix** (enforced on the server; the UI only hides buttons)

| Action | Public | Technician | Admin |
| --- | --- | --- | --- |
| View room/asset QR page, submit report | Yes | Yes | Yes |
| Track a report by tracking code, give feedback | Yes (own code) | — | — |
| List tickets | — | Only assigned to self | All |
| View ticket detail with reporter contact | — | Assigned only, no reporter email | Yes |
| Assign, reassign, reject, close, reopen, merge | — | — | Yes |
| Start job, add maintenance log, resolve | — | Only own assigned tickets | Yes |
| Comment on ticket | — | Own assigned tickets | Yes |
| Create/edit blocks, rooms, assets, types, departments, users | — | — | Yes |
| View asset detail and risk | — | Yes (read-only) | Yes |
| Dashboard and analytics | — | — | Yes |

Demo accounts are created by the seed script (section 19). Passwords are never shown in the UI.

## 8. End-to-end workflows

One report flows through three people: the reporter submits, the admin assigns, the technician fixes, and the reporter confirms.

**8.1 Reporter (no login)**

1. Scan the room QR (`/r/:roomToken`) or asset QR (`/a/:assetToken`). Without a QR, use "Find asset" search by block, room or asset code.
2. Room QR: pick the asset from the room's list. Asset QR: the asset is preselected.
3. Choose the issue type and write a short description (10–500 characters). Optionally add name, email and a photo (stretch).
4. Before submit, the app calls the duplicate check. If a matching open ticket exists, show it and offer **Add my report to this ticket** or **Report as a new problem**.
5. Submit. Show the tracking code (e.g. `TRK-7K3P9Q`) with copy and "save this link" buttons.
6. Open `/track/:code` any time to see status and public timeline.
7. When the ticket is Resolved, choose **Yes, it's fixed** (closes) or **Still broken** (reopens).

**8.2 Admin**

1. Open the queue; Submitted tickets appear first, overdue ones are highlighted.
2. Review linked reports and any "possible duplicate" badge. Merge into the other ticket, or keep separate.
3. Confirm or change the priority, then assign a technician from the routed department. Or reject with a reason.
4. Monitor overdue and in-progress work; reassign if needed.
5. Close resolved tickets (or let reporter feedback close them); reopen if the fault persists.

**8.3 Technician**

1. Log in and open **My jobs**, sorted by due time.
2. Press **Start job** (Assigned → In Progress). The asset shows as Under maintenance.
3. Add a maintenance log: diagnosis, work performed, outcome, parts cost, labour cost, downtime hours.
4. Tick **Mark as resolved** on the log if fixed. Outcome must be Repaired, Part replaced or Asset replaced to resolve. A log with outcome Not fixed keeps the job In Progress.
5. The system updates the asset's last-serviced date and recalculates its flags.

**Key rule (LOCKED):** a QR scan only identifies a room or asset. Only an authenticated technician or admin can change a ticket's state, except reporter feedback on a Resolved ticket.

## 9. Ticket lifecycle

A ticket has exactly six states, and the server rejects any transition not in the table below (LOCKED).

&#91;embedded content: ticket lifecycle · 6 states, 7 transitions\]

The happy path runs left to right; the only way back is a reopen from Resolved to Assigned. Admin can also reassign a ticket while it is Assigned.

**Concepts**

- **Report:** one person's submission. Never edited or deleted.
- **Ticket:** the underlying problem on one asset. One ticket has one or more reports.
- **Maintenance log:** one repair attempt on a ticket. A ticket can have several. Append-only.
- **Ticket event:** one row per state change, assignment, comment, log, link or feedback. This is both the audit log and the timeline.

**States:** `SUBMITTED`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`, `REJECTED`. `CLOSED` and `REJECTED` are final.

**Allowed transitions**

| From | To | Who | Required input | Side effects |
| --- | --- | --- | --- | --- |
| SUBMITTED | ASSIGNED | Admin | technicianId; optional priority override | Set assignedAt, assignedToId; event ASSIGNED |
| SUBMITTED | REJECTED | Admin | reason (min 5 chars) | Event STATUS\_CHANGED with reason |
| SUBMITTED | REJECTED (merge) | Admin | targetTicketId (open, same asset) | Move all reports to target; reason "Duplicate of SC-…"; event REPORT\_LINKED on target |
| ASSIGNED | ASSIGNED (reassign) | Admin | new technicianId | Event ASSIGNED |
| ASSIGNED | IN\_PROGRESS | Assigned technician or Admin | none | Set startedAt; asset status UNDER\_MAINTENANCE |
| IN\_PROGRESS | RESOLVED | Assigned technician or Admin | a maintenance log with resolve = true and outcome ≠ NOT\_FIXED / NO\_FAULT\_FOUND\* | Set resolvedAt; asset status OPERATIONAL (or REPLACED → new installedOn); asset lastServicedAt = now |
| RESOLVED | CLOSED | Reporter ("fixed") or Admin | none | Set closedAt |
| RESOLVED | ASSIGNED (reopen) | Reporter ("still broken") or Admin | comment | reopenCount + 1; resolvedAt cleared; same technician; event REOPENED |

\*NO\_FAULT\_FOUND may resolve the ticket only when done by an Admin.

Every transition, and its event row, runs inside one database transaction. Implement the table as a single `transitions` map in `server/src/services/ticketStateMachine.js`, used by every route that changes status.

## 10. Functional requirements

25 requirements: 21 Must (MVP), 4 Could (stretch); the phase column tells the build order (section 20).

| ID | Requirement | Acceptance check | Priority | Phase |
| --- | --- | --- | --- | --- |
| FR-01 | Staff login and logout | Valid credentials set an httpOnly cookie; wrong password returns 401; logout clears cookie | Must | 1 |
| FR-02 | Role enforcement | Every staff route checks role on the server; tests prove 403 for wrong role | Must | 1 |
| FR-03 | Manage blocks and rooms | Admin creates, edits, deactivates; room has block, floor, number, label | Must | 1 |
| FR-04 | Manage asset types and departments | Each asset type maps to one department (routing) | Must | 1 |
| FR-05 | Manage assets | Admin CRUD with unique assetCode, room, type, criticality, install date, warranty, replacement estimate, service interval | Must | 1 |
| FR-06 | Manage staff users | Admin creates technicians and admins, sets department, deactivates | Must | 1 |
| FR-07 | QR generation | PNG QR per room and asset encoding `PUBLIC_APP_URL/r/:token` or `/a/:token`; printable sheet per block | Must | 1 |
| FR-08 | Public QR pages | Room page lists active assets; asset page shows asset and open issues; invalid token shows a friendly 404 | Must | 2 |
| FR-09 | Manual asset search | Public search by block, room or asset code | Must | 2 |
| FR-10 | Submit report | Validated form; returns tracking code; rate-limited | Must | 2 |
| FR-11 | Duplicate check at submit | Matching open ticket shown; reporter can link or create new | Must | 2 |
| FR-12 | Auto-routing and priority | New ticket gets department from asset type, priority and dueAt from rules | Must | 2 |
| FR-13 | Public tracking and feedback | Tracking page shows status and public events; feedback closes or reopens a Resolved ticket | Must | 2 |
| FR-14 | Admin ticket queue | Filter by status, priority, department, technician, block, overdue; paginated | Must | 2 |
| FR-15 | Ticket actions | Assign, reassign, reject, close, reopen, merge, comment, per section 9 | Must | 2 |
| FR-16 | Technician jobs | List own jobs; start; add maintenance logs; resolve | Must | 2 |
| FR-17 | Ticket timeline | Every change produces a ticket\_events row shown in order | Must | 2 |
| FR-18 | Asset detail and history | Shows info, all tickets, logs, total cost, last/next service | Must | 3 |
| FR-19 | Repeat-failure flag | Rules in section 14.4; reason text shown | Must | 3 |
| FR-20 | Asset risk score | Formula in section 14.5; score, band and reasons shown | Must | 3 |
| FR-21 | Admin dashboard | KPIs in section 18.3, overdue list, top 5 at-risk, tickets per week (last 12 weeks) | Must | 4 |
| FR-22 | Photo upload | JPEG/PNG/WebP up to 5 MB on a report | Could | 5 |
| FR-23 | Room heatmap | Grid of rooms per block coloured by tickets in a date range | Could | 4 |
| FR-24 | Repair-vs-replace review | Flag when lifetime repair cost ≥ 50% of replacement estimate | Could | 3 |
| FR-25 | Auto-close and CSV export | Resolved tickets close after 3 days without feedback; tickets export to CSV | Could | 5 |

## 11. Non-functional requirements

Targets are for the demo dataset on the chosen deployment, measured, not assumed.

| ID | Area | Requirement | How verified |
| --- | --- | --- | --- |
| NFR-01 | Usability | Report flow ≤ 4 screens/steps; usable one-handed on a 360 px wide phone | Usability test with 5 people; median submit < 60 s |
| NFR-02 | Performance | API p95 < 500 ms and pages interactive < 2 s on seed data | Browser dev tools and a simple timing log |
| NFR-03 | Security | bcrypt password hashes (cost 10), httpOnly JWT cookie, helmet, Zod validation, rate limits | Permission tests and a manual checklist (section 16) |
| NFR-04 | Integrity | Multi-row changes in a DB transaction; logs and events append-only | Integration tests |
| NFR-05 | Reliability | `GET /api/health` checks DB; app recovers after restart; documented backup | Smoke test script |
| NFR-06 | Maintainability | Routes → controllers → services → Prisma; rules in one config file; ESLint + Prettier | Code review checklist |
| NFR-07 | Accessibility | Labels on all inputs, colour never the only signal, keyboard-usable staff screens | Manual check with Lighthouse accessibility ≥ 90 on report page |
| NFR-08 | Explainability | Every score and flag shows its inputs and reasons | UI review against section 14 |
| NFR-09 | Privacy | Reporter name/email optional, visible only to admins; synthetic data in demos | Permission tests |
| NFR-10 | Portability | Fresh clone to running app in ≤ 10 commands via README | A teammate follows the README on a clean machine |

## 12. System architecture and technology stack

One Express server serves both the API and the built React app from one origin, backed by one PostgreSQL database: a modular monolith (LOCKED).

&#91;embedded content: system architecture · modular monolith\]

Requests pass down through routes, controllers and services to Prisma; only the services layer holds business rules, so it is where unit tests concentrate.

**Layers inside the server**

- **Routes:** URL + middleware (auth, role, validation) only.
- **Controllers:** read the request, call a service, shape the response.
- **Services:** all business rules: state machine, routing, priority, duplicates, recurrence, risk, KPIs. Pure functions where possible, so they are unit-testable.
- **Prisma client:** the only code that touches the database.

**Locked stack**

| Layer | Choice | Notes |
| --- | --- | --- |
| Language | JavaScript (ES modules), Node.js 22 LTS | No TypeScript, to keep the learning curve low |
| Frontend | React 18 + Vite, React Router, Material UI (MUI), TanStack Query, Axios | MUI gives forms, tables, dialogs ready-made |
| Charts | Recharts | Dashboard trend and bar charts |
| Backend | Express, Zod (validation), cookie-parser, helmet, cors (dev only), express-rate-limit, morgan |  |
| Auth | jsonwebtoken + bcryptjs; JWT in httpOnly, SameSite=Lax cookie, 8 h expiry | Staff only |
| Database | PostgreSQL 16 via Prisma ORM | Prisma Migrate for schema changes; `prisma/seed.js` for data |
| QR | `qrcode` npm package | PNG data URLs and print sheet |
| Uploads (stretch) | multer to `server/uploads/` | Type and size checked |
| Testing | Jest + Supertest (server); Vitest + React Testing Library (a few client tests) | Separate test database |
| Local dev | Docker Compose for PostgreSQL only; `npm run dev` runs client and server with concurrently |  |
| Deployment | Render web service (one service) + Neon or Render PostgreSQL | Express serves `client/dist` in production |
| Quality | ESLint + Prettier, GitHub Actions running lint and tests | CI is nice-to-have |

Also allowed: \`nanoid\` (random tokens), and dev tools nodemon, concurrently, ESLint, Prettier. No other dependency may be added without a decision note.

## 13. Data model

Ten tables in PostgreSQL, managed by Prisma; the exact Prisma schema is in the AI Build Playbook tab and must match this section (LOCKED).

All primary keys are auto-increment integers (`id`). Every table has `createdAt`; mutable tables also have `updatedAt`. Money is `Decimal(10,2)`; an unknown cost is `NULL`, never 0.

**Reference data**

| Table | Fields | Rules |
| --- | --- | --- |
| `departments` | code (unique: HVAC, ELEC, IT, CIVIL, PLUMB), name, isActive | Seeded; admin can add |
| `asset_types` | name (unique), codePrefix (AC, FAN, LGT, PRJ, PC, SB, WC, FUR, PLB), departmentId → departments | Drives auto-routing |
| `blocks` | code (unique, e.g. "32"), name, isActive |  |
| `rooms` | blockId → blocks, floor (int), number (e.g. "204"), label, qrToken (unique, 10 random chars), isActive | Unique (blockId, number) |
| `users` | name, email (unique, lowercase), passwordHash, role (ADMIN, TECHNICIAN), departmentId → departments (required for TECHNICIAN), isActive | Staff only; never return passwordHash |

**Assets**

| Table | Fields | Rules |
| --- | --- | --- |
| `assets` | assetCode (unique, `<prefix>-<block>-<room>-<nn>`, e.g. AC-32-204-01), name, assetTypeId, roomId, criticality (LOW, MEDIUM, HIGH), status (OPERATIONAL, UNDER\_MAINTENANCE, OUT\_OF\_SERVICE, RETIRED), installedOn?, warrantyUntil?, replacementCost?, serviceIntervalDays?, lastServicedAt?, qrToken (unique) | nextServiceDue = lastServicedAt + serviceIntervalDays, computed, not stored |

**Work**

| Table | Fields | Rules |
| --- | --- | --- |
| `tickets` | reference (unique, SC-YYYY-NNNN), assetId, departmentId, issueType, title, priority (LOW, MEDIUM, HIGH, URGENT), status, assignedToId?, possibleDuplicateOfId? (→ tickets), rejectionReason?, dueAt, assignedAt?, startedAt?, resolvedAt?, closedAt?, reopenCount (default 0) | One asset per ticket; reference = SC-year-id padded to 4, set in the create transaction |
| `reports` | trackingCode (unique, `TRK-` + 6 chars from an unambiguous alphabet), ticketId, assetId, issueType, description, reporterName?, reporterEmail?, photoPath?, linkType (NEW\_TICKET, LINKED\_BY\_REPORTER, MERGED\_BY\_ADMIN), suggestedTicketId? | Never updated except ticketId on merge; suggestedTicketId records what the duplicate check proposed, for evaluation |
| `maintenance_logs` | ticketId, technicianId → users, diagnosis, workPerformed, outcome (REPAIRED, PART\_REPLACED, ASSET\_REPLACED, NOT\_FIXED, NO\_FAULT\_FOUND), partsCost?, labourCost?, downtimeHours?, resolvesTicket (bool) | Append-only; corrections are a new log |
| `ticket_events` | ticketId, actorType (PUBLIC, STAFF, SYSTEM), actorUserId?, type (CREATED, REPORT\_LINKED, ASSIGNED, STATUS\_CHANGED, PRIORITY\_CHANGED, COMMENT, LOG\_ADDED, REOPENED, FEEDBACK, MERGED), fromStatus?, toStatus?, message?, isPublic (bool) | Append-only; isPublic events appear on the tracking page |

**Issue types (enum):** NOT\_WORKING, POOR\_PERFORMANCE, NOISE\_OR\_SMELL, PHYSICAL\_DAMAGE, ELECTRICAL\_HAZARD, WATER\_LEAK, OTHER.

**Indexes:** tickets (status), tickets (assetId, issueType, status), tickets (assignedToId, status), tickets (dueAt), reports (ticketId), assets (roomId), ticket\_events (ticketId, createdAt).

**Example chain:** Asset AC-32-204-01 → reports TRK-7K3P9Q and TRK-M2X8RD → ticket SC-2026-0142 → logs #1 (NOT\_FIXED) and #2 (PART\_REPLACED, resolves) → 9 ticket\_events.

## 14. Intelligence rules

All intelligence is deterministic rules over the database, configured in one file, `server/src/config/rules.js`; numbers below are illustrative defaults, not official LPU policy, and must stay configurable.

**14.1 Priority**

| Issue type | Base priority |
| --- | --- |
| ELECTRICAL\_HAZARD | URGENT |
| NOT\_WORKING, WATER\_LEAK | HIGH |
| POOR\_PERFORMANCE, PHYSICAL\_DAMAGE | MEDIUM |
| NOISE\_OR\_SMELL, OTHER | LOW |

Asset criticality HIGH raises the base one level (max URGENT). Criticality LOW lowers it one level (min LOW), except ELECTRICAL\_HAZARD, which is never lowered. Admin may override when assigning; the change is logged as PRIORITY\_CHANGED.

**14.2 SLA and overdue**

| Priority | Resolve within |
| --- | --- |
| URGENT | 4 hours |
| HIGH | 24 hours |
| MEDIUM | 72 hours |
| LOW | 168 hours (7 days) |

dueAt = createdAt + target, recalculated on priority change and on reopen (from the reopen time). A ticket is overdue when its status is SUBMITTED, ASSIGNED or IN\_PROGRESS and now > dueAt.

**14.3 Duplicate detection**

For a new report on asset A with issue type T:

1. Candidates = tickets on A with issue type T and status SUBMITTED, ASSIGNED or IN\_PROGRESS.
2. If candidates exist, suggest the most recently created one; store its id in `reports.suggestedTicketId`.
3. The reporter decides: link (linkType LINKED\_BY\_REPORTER, event REPORT\_LINKED) or create new.
4. If they create new despite a candidate, set the new ticket's `possibleDuplicateOfId`; the admin sees a badge and can merge.
5. Open tickets on A with a different issue type are listed as "Other open issues here" but never suggested.
6. Never delete or overwrite a report. Merging only changes `reports.ticketId` and adds events.

Stretch: rank candidates by Jaccard similarity of description tokens (lowercased, stop-words removed) and compare precision/recall against the rule-only baseline.

**14.4 Repeat-failure flag**

An asset is flagged when either rule fires:

- **Frequency:** at least 3 non-rejected tickets created in the last 90 days. Reason: "4 tickets in the last 90 days".
- **Quick recurrence:** a ticket was created within 30 days after an earlier ticket on the same asset and issue type was resolved. Reason: "NOT\_WORKING returned 12 days after repair on 3 Oct".

**14.5 Asset risk score (0–100)**

```latex
R = 0.35F + 0.25S + 0.20P + 0.20D
```

| Factor | Meaning | Formula (each 0–100) |
| --- | --- | --- |
| F | Failure frequency | min(non-rejected tickets in last 90 days ÷ 4, 1) × 100 |
| S | Criticality | LOW 30, MEDIUM 60, HIGH 100 |
| P | Recurrence after repair | 100 if the quick-recurrence rule fired in the last 90 days, else 0 |
| D | Downtime | min(total open days of tickets in last 90 days ÷ 14, 1) × 100; open days = (resolvedAt or now) − createdAt |

Round R to an integer. Bands: 0–29 Low, 30–59 Moderate, 60–100 High. Always return the factor values and a reason string for each non-zero factor. Computed on request; never stored.

Worked example (also a unit test): AC-32-204-01, criticality HIGH, 4 tickets in 90 days, one recurrence after repair, 9 open days in total. F = 100, S = 100, P = 100, D = 64.3. R = 35 + 25 + 20 + 12.9 = 92.9 → **93, High**.

**14.6 Repair-vs-replace review (stretch)**

lifetimeCost = sum of partsCost + labourCost across the asset's logs (NULLs skipped). With replacementCost set:

- lifetimeCost ≥ 50% of replacementCost → "Review for replacement".
- lifetimeCost ≥ 30% → "Watch".
- Otherwise no flag. No replacementCost → "Add a replacement estimate to enable this check".

Always show how many logs lack cost data, and the caveat that energy use, downtime, warranty and remaining life also matter. This is a prompt for human review, never a decision.

## 15. API specification

All endpoints live under `/api`, return JSON, and use one response shape (LOCKED); route names below are final.

**Conventions**

- Success: `{ "data": …, "meta": { "page", "pageSize", "total" } }` (meta only on lists).
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [...] } }`.
- Codes: 400 VALIDATION\_ERROR, 401 UNAUTHENTICATED, 403 FORBIDDEN, 404 NOT\_FOUND, 409 INVALID\_TRANSITION or CONFLICT, 429 RATE\_LIMITED, 500 INTERNAL.
- Lists accept `page` (default 1) and `pageSize` (default 20, max 100).
- The actor is always taken from the JWT, never from the request body.

**Public (no login)**

| Method | Path | Purpose |
| --- | --- | --- |
| GET | /api/health | DB connectivity check |
| GET | /api/public/rooms/:qrToken | Room, block and active assets with open-issue counts |
| GET | /api/public/assets/:qrToken | Asset summary and its open tickets (reference, issue type, status, age; no reporter data) |
| GET | /api/public/search?q= | Assets matching code, room or block (max 20) |
| GET | /api/public/duplicate-check?assetId=&issueType= | Suggested ticket + other open issues on the asset |
| POST | /api/public/reports | Submit report: assetId, issueType, description, reporterName?, reporterEmail?, linkToTicketId?; returns trackingCode and ticket reference. Rate limit 5 per 15 min per IP |
| GET | /api/public/track/:trackingCode | Ticket status, priority, asset, public events, whether feedback is allowed |
| POST | /api/public/track/:trackingCode/feedback | `{ outcome: "FIXED" or "STILL_BROKEN", comment? }`; only when ticket is RESOLVED |

**Auth**

| Method | Path | Purpose |
| --- | --- | --- |
| POST | /api/auth/login | Email + password; sets cookie; rate limit 10 per 15 min |
| POST | /api/auth/logout | Clears cookie |
| GET | /api/auth/me | Current user (id, name, email, role, department) |

**Admin master data** (Admin only; list, create, update, deactivate)

| Method | Path |
| --- | --- |
| GET, POST | /api/departments · /api/asset-types · /api/blocks · /api/rooms · /api/assets · /api/users |
| PATCH | /api/departments/:id · /api/asset-types/:id · /api/blocks/:id · /api/rooms/:id · /api/assets/:id · /api/users/:id |
| GET | /api/rooms/:id/qr and /api/assets/:id/qr → `{ url, pngDataUrl }` |
| GET | /api/blocks/:id/qr-sheet → all rooms and assets in a block with QR data, for the print page |

Assets are never hard-deleted; set status RETIRED. `GET /api/assets/:id` is also open to technicians.

**Tickets** (staff)

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | /api/tickets | Admin all; Technician own | Filters: status, priority, departmentId, assignedToId, blockId, overdue, q |
| GET | /api/tickets/:id | Admin; assigned Technician | Ticket, asset, reports, logs, events |
| POST | /api/tickets/:id/assign | Admin | `{ technicianId, priority? }` |
| POST | /api/tickets/:id/reject | Admin | `{ reason }` |
| POST | /api/tickets/:id/merge | Admin | `{ targetTicketId }` |
| POST | /api/tickets/:id/start | Assigned Technician, Admin | ASSIGNED → IN\_PROGRESS |
| POST | /api/tickets/:id/logs | Assigned Technician, Admin | Log fields + `resolve` boolean |
| POST | /api/tickets/:id/close | Admin | RESOLVED → CLOSED |
| POST | /api/tickets/:id/reopen | Admin | `{ comment }` |
| POST | /api/tickets/:id/comments | Admin; assigned Technician | `{ message, isPublic }` |

**Analytics** (Admin; asset risk also Technician)

| Method | Path | Returns |
| --- | --- | --- |
| GET | /api/analytics/overview?from=&to= | KPI cards (section 18.3) |
| GET | /api/analytics/trend?weeks=12 | Tickets created and resolved per week |
| GET | /api/analytics/at-risk?limit=10 | Assets ranked by risk with factors and reasons |
| GET | /api/analytics/repeat-failures | Flagged assets with reasons |
| GET | /api/analytics/assets/:id/risk | One asset's score, factors, reasons, repair-vs-replace |
| GET | /api/analytics/heatmap?blockId=&from=&to= | Ticket count per room (stretch) |

## 16. Security, privacy and auditability

The public side can only create reports and read its own tracking page; every state change requires a logged-in staff member with the right role, and every change leaves an event row.

| Threat | Control |
| --- | --- |
| Stolen or guessed passwords | bcrypt (cost 10); login rate limit 10 per 15 min per IP; generic "invalid email or password" message |
| Token theft via XSS | JWT only in an httpOnly, SameSite=Lax cookie (Secure in production); never in localStorage; React escapes output; no `dangerouslySetInnerHTML` |
| CSRF | Same-origin deployment + SameSite=Lax; state-changing routes are POST/PATCH only |
| Privilege escalation | `requireAuth` and `requireRole` middleware on every staff route; ownership check for technicians; permission tests for each route |
| Invalid state changes | All status changes go through the state machine service; anything else returns 409 |
| Injection | Prisma parameterised queries only; no raw SQL with string concatenation |
| Bad input | Zod schema on every body, query and param; length limits on text |
| Spam reports | 5 reports per 15 min per IP; admin rejects junk; honeypot field on the form |
| Guessable public links | QR tokens and tracking codes are random, not sequential IDs |
| Malicious uploads (stretch) | MIME and extension whitelist, 5 MB limit, random file names, served as static files only |
| Leaked secrets | `.env` in `.gitignore`; `.env.example` with names only; JWT secret ≥ 32 random chars |
| Information leakage | Production errors return a generic message; stack traces only in server logs; helmet headers |

**Privacy**

- Reporter name and email are optional and visible only to admins.
- The tracking page shows only public events, never other reporters' details.
- All demo data is synthetic and labelled "Demo data" in the UI footer.

**Safety boundary:** the platform records maintenance work. It does not replace electrical safety procedures or technician judgement. ELECTRICAL\_HAZARD reports show the reporter a notice to keep away and inform staff in person.

## 17. UI screens

Fourteen screens: five public and mobile-first, nine for staff and desktop-first but responsive.

| # | Route | Screen | Who | Key content and actions |
| --- | --- | --- | --- | --- |
| 1 | `/r/:roomToken` | Room page | Public | Room label, asset cards with type icon and open-issue badge; tap → report |
| 2 | `/a/:assetToken` and `/report/:assetId` | Report form | Public | Asset header; issue-type chips; description; optional name/email; duplicate panel; submit |
| 3 | `/find` | Find asset | Public | Search by block, room or code |
| 4 | `/submitted/:code` | Confirmation | Public | Tracking code, copy button, link to tracking page |
| 5 | `/track` and `/track/:code` | Tracking | Public | Status stepper, public timeline, Fixed / Still broken buttons when Resolved |
| 6 | `/login` | Staff login | Staff | Email, password |
| 7 | `/admin` | Dashboard | Admin | KPI cards, tickets-per-week chart, overdue list, top 5 at-risk assets, heatmap (stretch) |
| 8 | `/admin/tickets` | Ticket queue | Admin | Filterable table: reference, asset, room, issue, priority chip, status, technician, due/overdue, duplicate badge |
| 9 | `/tickets/:id` | Ticket detail | Admin, Technician | Header with actions allowed for this user and state; reports list; logs; timeline; comment box |
| 10 | `/tech` | My jobs | Technician | Cards sorted by due time; Start job; Add log dialog with Resolve toggle |
| 11 | `/assets` and `/assets/:id` | Assets list and detail | Admin (Tech read-only) | Info, QR, status, last/next service, risk gauge with reasons, repeat-failure banner, cost total, ticket history |
| 12 | `/admin/locations` | Blocks and rooms | Admin | CRUD; QR per room |
| 13 | `/admin/settings` | Departments, asset types, users | Admin | CRUD in tabs |
| 14 | `/admin/qr-sheet/:blockId` | Print QR sheet | Admin | A4 grid of QR codes with labels, print stylesheet |

**Design rules**

- MUI default theme with one brand colour; light mode only.
- Status and priority shown as coloured chips **with** text.
- Every list has loading, empty and error states.
- Every score or flag links to the tickets that explain it.
- A small "Demo data" label in the footer.
- Technician actions are big touch targets for phone use in the field.

## 18. Testing and evaluation

Testing targets the rules and permissions that could silently go wrong, not line coverage; a feature is done only when its tests pass.

**18.1 Test layers**

| Layer | Tool | Must cover |
| --- | --- | --- |
| Unit | Jest | State machine (every allowed and a sample of forbidden transitions), priority, SLA due time, duplicate candidate selection, recurrence rules, risk score (incl. the 14.5 worked example and band edges 29/30, 59/60), repair-vs-replace thresholds, KPI formulas |
| API / integration | Jest + Supertest, test database reset per file | Report submit → ticket created; link to existing; assign → start → log → resolve → feedback close; reopen; merge keeps all reports |
| Permission | Jest + Supertest | Public cannot call staff routes (401); technician cannot assign, reject, close, merge or manage master data (403); technician cannot act on another technician's ticket (403) |
| Client | Vitest + React Testing Library | Report form validation; duplicate panel choice; status chip rendering |
| End-to-end | Manual script (section 22.2); Playwright optional | Full demo story on the deployed app |
| Smoke | `npm run smoke` hitting /api/health, login, a public room page | Run after every deploy |

**18.2 Duplicate detection evaluation**

- Build `server/tests/fixtures/duplicate-pairs.json`: 40 labelled cases (new report + existing ticket + `isDuplicate`).
- Mix: 12 true duplicates with same wording, 8 paraphrases, 8 same asset but different fault, 6 same wording but different asset, 6 unrelated.
- Run the rule, then report a confusion matrix, precision = TP ÷ (TP + FP) and recall = TP ÷ (TP + FN).
- If the Jaccard stretch is built, report both side by side. State that the dataset is synthetic.

**18.3 KPI definitions** (dashboard; each value must match a hand calculation on seed data)

| KPI | Definition |
| --- | --- |
| Open tickets | Count with status SUBMITTED, ASSIGNED or IN\_PROGRESS |
| Overdue tickets | Open tickets with now > dueAt |
| Mean time to resolve (hours) | Average of resolvedAt − createdAt over tickets resolved in the period |
| SLA met rate | Tickets resolved in the period with resolvedAt ≤ dueAt ÷ all tickets resolved in the period |
| Reopen rate | Tickets resolved in the period with reopenCount > 0 ÷ tickets resolved in the period |
| Duplicate reports linked | Reports with linkType ≠ NEW\_TICKET created in the period |
| Repeat-failure assets | Assets currently flagged by 14.4 |
| Maintenance spend | Sum of partsCost + labourCost of logs in the period, with a count of logs missing cost |

**18.4 Usability check:** five people who have not seen the app report a seeded fault from a printed QR with no help. Record time to submit and any confusion. Fix the top two issues.

**18.5 Evidence for the final report:** test run output, the duplicate evaluation table, the risk-score test matrix, KPI reconciliation sheet, usability notes, and screenshots of the demo story.

## 19. Deployment and demo-day operations

The app deploys as one web service plus one database, and QR codes must encode a public URL a phone can reach, never `localhost`.

**19.1 Environments**

| Environment | How it runs | Database |
| --- | --- | --- |
| Local dev | `docker compose up -d` (PostgreSQL), then `npm run dev` (Vite on 5173 proxying /api to Express on 4000) | `smartcampus_dev` |
| Test | `npm test` | `smartcampus_test`, reset per test file |
| Demo / production | Render web service: build client, Express serves `client/dist` and `/api` on one origin | Neon or Render PostgreSQL |

**19.2 Environment variables** (`.env.example` lists names only)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | ≥ 32 random characters |
| `PUBLIC_APP_URL` | Base URL encoded in QR codes, e.g. the Render URL |
| `PORT` | Server port (default 4000) |
| `NODE_ENV` | development, test or production |
| `SEED_PASSWORD` | Password for all seeded demo accounts |
| `UPLOAD_DIR` | Photo folder (stretch) |

**19.3 Seed data** (`npm run seed`, deterministic with a fixed random seed)

- 5 departments, 9 asset types, 2 blocks (32, 33) × 3 floors × 4 rooms = 24 rooms, about 70 assets.
- 1 admin and 5 technicians (one per department): `admin@campus.test`, `hvac@campus.test`, `elec@campus.test`, `it@campus.test`, `civil@campus.test`, `plumb@campus.test`.
- About 150 tickets over the last 120 days with reports, logs, costs and events, in every state.
- Planted cases: AC-32-204-01 matching the 14.5 worked example (High risk); a projector with Moderate risk; a fan whose repair costs pass 50% of replacement; 3 overdue open tickets; 2 tickets with a possible-duplicate badge.

**19.4 Operations**

- `GET /api/health` returns 200 only when the database answers.
- Backup: `pg_dump` before the demo; restore steps in README.
- Migrations run on deploy with `prisma migrate deploy`.

**19.5 Demo-day checklist**

- [ ] `PUBLIC_APP_URL` points to the deployed URL; QR stickers regenerated from it and printed.
- [ ] QR codes tested from two different phones on mobile data.
- [ ] Database reseeded the day before; `pg_dump` saved.
- [ ] Local fallback ready: laptop running the app + phone hotspot, QR sheet generated with the laptop's LAN IP.
- [ ] Demo accounts tested; browser tabs pre-opened (admin, technician on a phone).
- [ ] Screen recording of the full story saved as a last-resort backup.

## 20. Project plan

Seven phases over 10 weeks; each phase ends with an exit check, and the next phase does not start until it passes. Week numbers count from the team's start date, to be fixed once the submission date is known.

| Phase | Weeks | Developer A (backend, intelligence) | Developer B (frontend, UX) | Exit check |
| --- | --- | --- | --- | --- |
| P0 Setup and design | 1 | Repo, Docker Postgres, Prisma schema + first migration, Express skeleton, error handler, health route | Vite + MUI + Router skeleton, layout, API client, auth context; draw use case, ER, DFD diagrams | `npm run dev` shows a page that calls /api/health; schema migrates; diagrams drafted |
| P1 Foundation | 2–3 | Auth, role middleware, CRUD for departments, asset types, blocks, rooms, assets, users; QR endpoints; seed v1 (master data) | Login page, protected routes, admin CRUD screens, QR print sheet | Admin logs in, creates a room and asset, prints its QR; permission tests pass |
| P2 Reporting and workflow | 4–5 | Public endpoints, duplicate check, report submit, routing, priority, SLA, state machine, ticket actions, logs, events, feedback | Room page, report form with duplicate panel, confirmation, tracking page, admin queue, ticket detail, technician jobs | Full flow works: scan → report → assign → start → log → resolve → reporter confirms; all transition tests pass |
| P3 Intelligence and asset history | 6 | Recurrence, risk score, repair-vs-replace services + unit tests; seed v2 with history and planted cases; merge | Asset detail page: timeline, cost, risk gauge with reasons, repeat banner | Planted assets show expected score and reasons; 14.5 example test passes |
| P4 Dashboard | 7 | Analytics endpoints, KPI calculations, heatmap query | Dashboard: KPI cards, trend chart, overdue list, at-risk list, heatmap | KPIs match a hand-calculated sheet from seed data |
| P5 Hardening and deploy | 8 | Rate limits, helmet, validation review, permission test sweep, photo upload (stretch), deploy, smoke script | Responsive pass on a 360 px phone, empty/error states, accessibility check, client tests | Deployed URL passes smoke test; QR scan works from a phone on mobile data |
| P6 Evaluation, report, demo | 9–10 | Duplicate evaluation, test evidence, README | Usability test, screenshots, slides | Final report and slides done; demo rehearsed twice end to end |

**Rules**

- If a phase overruns by more than 3 days, drop the lowest stretch item rather than squeezing tests.
- Both developers review each other's pull requests, especially state machine, permissions and scoring.
- Academic writing (diagrams, chapters) happens alongside, not only in weeks 9–10.

## 21. Risks and mitigations

The biggest risk is scope creep on a two-person team; the frozen MVP list and phase exit checks are the main defence.

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Scope creep / falling behind | High | High | Frozen MVP; stretch items cut first; exit checks per phase |
| One developer unavailable for a period | Medium | High | Shared repo conventions; each reviews the other's code; AI Build Playbook lets either continue |
| QR fails on demo day (localhost, campus Wi-Fi) | Medium | High | Deployed URL in QR; mobile-data test; hotspot fallback (19.5) |
| Wrong duplicate links hide distinct faults | Medium | Medium | Reporter or admin decides; reports never deleted; merge is reversible by moving reports |
| Panel questions "intelligence" vs real AI | Medium | Medium | Call it rule-based decision support; show formulas, reasons and evaluation; ML listed as future scope |
| No real campus data | High | Low | Synthetic seed, clearly labelled; claims limited to software behaviour |
| Permission bugs | Medium | High | Middleware on every route; dedicated permission test suite |
| Deployment free tier sleeps or limits | Medium | Medium | Wake it 10 minutes before the demo; local fallback |
| AI-generated code drifts from this spec | Medium | Medium | Playbook rules: one task at a time, tests required, report wins over guesses |

## 22. Acceptance criteria and demo script

The MVP is accepted when all twelve checks below pass on the deployed app with seed data.

**22.1 MVP acceptance checklist**

- [ ] AC-01 A phone scanning a printed room QR opens the room page on mobile data.
- [ ] AC-02 A report submits without login and returns a tracking code.
- [ ] AC-03 A second report on the same asset and issue type is offered the existing ticket and, when linked, both reports show on one ticket.
- [ ] AC-04 A new ticket is routed to the department of its asset type with priority and due time per section 14.
- [ ] AC-05 Admin assigns; technician starts, logs work with cost, and resolves; asset last-serviced date updates.
- [ ] AC-06 The reporter's "Still broken" reopens the ticket; "Fixed" closes it.
- [ ] AC-07 Every step appears in the ticket timeline with actor and time.
- [ ] AC-08 AC-32-204-01 shows risk 93, High, with four reasons, and a repeat-failure banner.
- [ ] AC-09 Dashboard KPIs match the hand-calculated reconciliation sheet.
- [ ] AC-10 Direct API calls by the wrong role return 403 (shown via test output).
- [ ] AC-11 All unit, API and permission tests pass in CI or locally.
- [ ] AC-12 A fresh clone runs with the README in ≤ 10 commands.

**22.2 Demo script (about 10 minutes)**

1. **Context (1 min):** the problem, and that all data is synthetic.
2. **Report (2 min):** panel member scans the Block 32 Room 204 QR, picks the AC, chooses "Poor performance", writes "AC is not cooling", submits, gets a tracking code.
3. **Duplicate (1 min):** a second phone reports the same AC; the form shows the open ticket; tap "Add my report".
4. **Admin (1.5 min):** the queue shows the ticket with 2 reports, priority and due time; assign to the HVAC technician.
5. **Technician (1.5 min):** on a phone, start the job, log "gas top-up" with parts ₹1,800 and labour ₹500, mark resolved.
6. **Feedback (0.5 min):** the reporter's tracking page shows Resolved; tap "Yes, it's fixed".
7. **Intelligence (1.5 min):** open the asset page: timeline, cost total, repeat-failure banner, risk 93 with its reasons, repair-vs-replace prompt.
8. **Dashboard (1 min):** KPIs, trend chart, overdue list, at-risk ranking; click through to explain one.

Say explicitly that history and costs are synthetic seed data demonstrating the calculations. Seed AC-32-204-01 with all tickets resolved, so the demo report creates a fresh ticket and AC-08 is checked on the freshly seeded state; the live demo ticket will raise its score slightly.

## 23. Future scope

These extensions are deliberately excluded from the capstone and listed so the panel sees a path forward.

| Extension | What it adds | Prerequisite |
| --- | --- | --- |
| Semantic duplicate matching | Matches paraphrases like "warm air" and "not cooling" using embeddings | Labelled real data; privacy approval for any external API |
| Predictive maintenance | Estimates failure likelihood per asset | Months of real history; a validated model |
| AI categorisation | Suggests issue type and priority from text | Reviewed examples; staff can override |
| IoT condition monitoring | Temperature, vibration or energy readings from ACs | Sensors, network, an authorised pilot |
| Photo-based fault assessment | Classifies leaks or damage from photos | Labelled images; human verification |
| Notifications | Email or WhatsApp updates to reporters and technicians | A messaging provider and consent |
| Native mobile app for technicians | Offline work orders, camera, push | A stable web MVP first |
| University integration | Single sign-on with UMS, inventory sync | Institutional permission and APIs |
| Interactive campus map | Floor plans with clickable rooms | Accurate floor-plan data |

## 24. Decision log

Sixteen decisions are locked for the build; four remain open and none of them blocks Phases 0–4.

**Locked**

| ID | Decision | Rationale |
| --- | --- | --- |
| D-01 | Modular monolith, single service, single PostgreSQL DB | Fewest moving parts for two people |
| D-02 | JavaScript, React + Vite + MUI, Express, Prisma | Familiar, well documented, fast to build |
| D-03 | Reports separate from tickets; no separate work-order table | Keeps duplicate linking, removes a layer |
| D-04 | Six ticket states with the transition table in section 9 | Simple, testable lifecycle |
| D-05 | Public reporting without login; tracking code for follow-up | Matches commercial practice; removes student accounts |
| D-06 | Two staff roles: Admin (incl. dispatcher) and Technician | Smallest set that separates duties |
| D-07 | `ticket_events` is both audit log and timeline | One table, two requirements |
| D-08 | Routing by asset type → department | Deterministic, explainable |
| D-09 | Priority and SLA rules per section 14 | Configurable defaults |
| D-10 | Duplicate detection = same asset + issue type + open status; human decides | Conservative, auditable |
| D-11 | Risk score formula, normalisation and bands per 14.5 | Explainable, testable |
| D-12 | Integer IDs internally; random tokens on public URLs | Simple joins, unguessable links |
| D-13 | JWT in httpOnly cookie, same-origin deploy | Avoids token storage in JS and CORS |
| D-14 | No ML, paid AI APIs or notifications in MVP | Time and privacy |
| D-15 | Synthetic seed data, deterministic | Repeatable demo and tests |
| D-16 | Render + Neon (or Render PostgreSQL) for hosting | Free tier, one service |

**Open**

| Decision | Default until confirmed | Confirm with |
| --- | --- | --- |
| Final title and team member names/IDs | Title as in this report; names on the cover page | Team, faculty mentor |
| Submission and demo dates | 10-week relative plan | Course schedule |
| Official report template and citation style | This structure | Course guidelines |
| Whether real campus data or a small pilot is allowed | Synthetic only | Faculty mentor, facilities office |

## Appendix A. Diagrams for the academic report

The final submission should include these diagrams; Mermaid sources for each are in the AI Build Playbook tab.

- Use case diagram (Public reporter, Technician, Admin)
- ER diagram (section 13)
- DFD level 0 and level 1
- Ticket state diagram (section 9)
- Sequence diagrams: report submission with duplicate check; technician resolve and reporter feedback
- Architecture diagram (section 12)

## Appendix B. Glossary

| Term | Meaning |
| --- | --- |
| Asset | A registered physical item, e.g. AC-32-204-01 |
| Report | One person's submission about a fault |
| Ticket | The underlying problem on one asset; groups one or more reports |
| Maintenance log | One repair attempt with diagnosis, work, outcome and cost |
| Ticket event | A timestamped record of any change to a ticket |
| Tracking code | Random code a reporter uses to follow their report |
| SLA | Target time to resolve, set by priority |
| Repeat failure | An asset flagged by the rules in 14.4 |
| Risk score | A 0–100 rule-based ranking for human review, not a failure probability |
| CMMS | Computerized Maintenance Management System |

## Sources

- [MaintainX: Set up a request portal](https://help.getmaintainx.com/set-up-a-request-portal)
- [UpKeep: Configure the new request portal](https://help.onupkeep.com/en/articles/12158452-configure-the-new-upkeep-request-portal)
- [American Baptist College: Building maintenance and IT support requests](https://abcnash.edu/?p=395908)
- [Atlas CMMS on GitHub](https://github.com/auliaharvy/cmms-atlas)
- Smart Campus SDLC & Technical Handoff, working baseline v1.0, 22 Oct 2026 (team document)
