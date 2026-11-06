# AI Build Playbook

Internal team document: give this tab plus the SDLC Report tab to an AI coding agent, then ask for one task card at a time. Do not include this tab in the faculty submission.

## 1. Agent operating rules

An AI agent works on exactly one task card at a time, follows the SDLC Report as the source of truth, and proves each change with tests before calling it done.

1. **Read first.** Before any code, read the SDLC Report sections the task cites and inspect the existing repo (`git status`, folder tree, related files). Never assume the repo is empty.
2. **One task card per session.** Implement only the card named (e.g. `P2-T3`). Do not start the next card or "improve" unrelated code.
3. **Plan, then build.** Start by listing: files you will create or change, endpoints, schema changes, tests. Then implement.
4. **LOCKED means locked.** Do not change the stack, table design, state machine, API routes, response shape or rules config keys. If a card seems to need a change, stop and explain why instead.
5. **No new dependencies** beyond section 12 of the report without asking.
6. **Business rules live in `server/src/services/`**, never in routes, controllers or React components.
7. **Every status change goes through `ticketStateMachine.js`** and writes a `ticket_events` row in the same transaction.
8. **Server-side permission checks on every staff route**, even if the UI hides the button.
9. **Tests are part of the task.** Add or update tests for every rule, endpoint and permission touched. Run them. Report the output.
10. **Never claim it works without running it.** Run lint, tests and, for UI, the dev server.
11. **Secrets:** never write real secrets; use `.env.example` names only.
12. **Schema changes** only through `npx prisma migrate dev --name <name>`, and only when the card says so.
13. **Ambiguity:** pick the simplest option consistent with the report, state the assumption in the summary, and add it to `docs/decisions/` if it affects other tasks.
14. **Finish with a summary:** what was done, files changed, commands to run, test results, known limitations, and the next card ID.

## 2. Repository structure and commands

One Git repo with npm workspaces: `client/`, `server/`, and shared root scripts.

```text
smart-campus/
├── package.json            # workspaces: ["client", "server"]; root scripts below
├── docker-compose.yml      # postgres:16 only, port 5432, volume pgdata
├── .env.example
├── README.md
├── docs/
│   ├── SDLC-Report.md      # export of the SDLC Report tab
│   ├── AI-Build-Playbook.md
│   └── decisions/          # 0001-<title>.md, one per changed decision
├── server/
│   ├── package.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.js
│   ├── src/
│   │   ├── app.js          # express app (no listen) - imported by tests
│   │   ├── server.js       # listen()
│   │   ├── config/         # env.js (zod-validated env), rules.js
│   │   ├── lib/            # prisma.js, errors.js (AppError), tokens.js, qr.js, asyncHandler.js
│   │   ├── middleware/     # requireAuth.js, requireRole.js, validate.js, errorHandler.js, rateLimits.js
│   │   ├── routes/         # public.js, auth.js, admin/*.js, tickets.js, analytics.js, index.js
│   │   ├── controllers/    # one file per route file
│   │   ├── services/       # ticketStateMachine, ticketService, reportService, duplicateService,
│   │   │                   # priorityService, recurrenceService, riskService, costService,
│   │   │                   # analyticsService, eventService
│   │   └── validators/     # zod schemas per resource
│   └── tests/
│       ├── unit/           # services
│       ├── api/            # supertest flows
│       ├── permissions/    # 401/403 matrix
│       ├── fixtures/       # duplicate-pairs.json
│       └── helpers/        # resetDb.js, factories.js, login.js
└── client/
    ├── package.json
    ├── vite.config.js      # proxy /api -> http://localhost:4000
    └── src/
        ├── main.jsx, App.jsx, theme.js
        ├── api/            # axios instance + one module per resource
        ├── auth/           # AuthContext, ProtectedRoute
        ├── components/     # StatusChip, PriorityChip, Timeline, RiskGauge, KpiCard, EmptyState
        ├── features/       # public/, tickets/, technician/, assets/, admin/, dashboard/
        └── pages/          # route-level pages per section 17 of the report
```

**Root scripts**

| Script | Does |
| --- | --- |
| `npm run db:up` | `docker compose up -d` |
| `npm run dev` | Server (nodemon, port 4000) and client (Vite, port 5173) together |
| `npm run migrate` | `prisma migrate dev` in server |
| `npm run seed` | `prisma db seed` |
| `npm test` | Server Jest suite, then client Vitest |
| `npm run lint` | ESLint both workspaces |
| `npm run build` | Build client into `client/dist` |
| `npm start` | Production: Express serves API and `client/dist` |
| `npm run smoke` | Hits health, login and a public room page on `SMOKE_URL` |

**Fresh setup (target ≤ 10 commands)**

```bash
git clone <repo> && cd smart-campus
cp .env.example .env          # fill JWT_SECRET, SEED_PASSWORD
npm install
npm run db:up
npm run migrate
npm run seed
npm run dev
```

## 3. Coding conventions

The same few patterns everywhere, so either developer or an agent can pick up any file.

**Backend**

- ES modules (`"type": "module"`), async/await, no callbacks.
- Route file: path + middleware chain + controller. Example: `router.post('/:id/assign', requireAuth, requireRole('ADMIN'), validate(assignSchema), asyncHandler(ticketsController.assign))`.
- Controller: read validated input from `req.validated`, call one service, return `res.json({ data })`.
- Service: takes plain arguments plus `actor` (`{ id, role, departmentId }` or `{ type: 'PUBLIC' }`); throws `AppError(status, code, message)`; uses `prisma.$transaction` for multi-row writes.
- Pure rule functions (priority, SLA, risk, recurrence) take data in and return results, with no Prisma calls, so they are unit-tested without a database.
- Errors: one `errorHandler` middleware maps `AppError` and Zod errors to the response shape; unknown errors → 500 INTERNAL with no stack in production.
- Dates: store UTC (`DateTime`), format in the client in Asia/Kolkata.
- Naming: camelCase in JS and Prisma fields; tables mapped to snake\_case with `@@map`; enums UPPER\_SNAKE.

**Frontend**

- Function components and hooks only.
- Data via TanStack Query hooks per feature (`useTickets(filters)`, `useAssignTicket()`); invalidate queries after mutations.
- One Axios instance with `withCredentials: true` and base URL `/api`; a response interceptor sends 401 to `/login` for staff pages.
- Forms: MUI components with controlled state; show server validation messages per field.
- Shared components: `StatusChip`, `PriorityChip`, `Timeline`, `RiskGauge`, `KpiCard`, `EmptyState`, `ErrorState`.
- The UI shows only the actions the server will allow for this user and ticket state; the server still checks.
- Mobile-first on public pages; test at 360 px width.

**Git**

- Branches: `feat/P2-T3-report-form`, `fix/...`.
- Commits: `P2-T3: add duplicate check panel`.
- One PR per task card, reviewed by the other developer.

## 4. Prisma schema

Use this file as `server/prisma/schema.prisma` in task P0-T2, exactly as written; it implements section 13 of the report.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  ADMIN
  TECHNICIAN
}

enum Criticality {
  LOW
  MEDIUM
  HIGH
}

enum AssetStatus {
  OPERATIONAL
  UNDER_MAINTENANCE
  OUT_OF_SERVICE
  RETIRED
}

enum IssueType {
  NOT_WORKING
  POOR_PERFORMANCE
  NOISE_OR_SMELL
  PHYSICAL_DAMAGE
  ELECTRICAL_HAZARD
  WATER_LEAK
  OTHER
}

enum Priority {
  LOW
  MEDIUM
  HIGH
  URGENT
}

enum TicketStatus {
  SUBMITTED
  ASSIGNED
  IN_PROGRESS
  RESOLVED
  CLOSED
  REJECTED
}

enum LinkType {
  NEW_TICKET
  LINKED_BY_REPORTER
  MERGED_BY_ADMIN
}

enum LogOutcome {
  REPAIRED
  PART_REPLACED
  ASSET_REPLACED
  NOT_FIXED
  NO_FAULT_FOUND
}

enum ActorType {
  PUBLIC
  STAFF
  SYSTEM
}

enum EventType {
  CREATED
  REPORT_LINKED
  ASSIGNED
  STATUS_CHANGED
  PRIORITY_CHANGED
  COMMENT
  LOG_ADDED
  REOPENED
  FEEDBACK
  MERGED
}

model Department {
  id         Int         @id @default(autoincrement())
  code       String      @unique
  name       String
  isActive   Boolean     @default(true)
  users      User[]
  assetTypes AssetType[]
  tickets    Ticket[]
  createdAt  DateTime    @default(now())
  updatedAt  DateTime    @updatedAt
  @@map("departments")
}

model AssetType {
  id           Int        @id @default(autoincrement())
  name         String     @unique
  codePrefix   String     @unique
  departmentId Int
  department   Department @relation(fields: [departmentId], references: [id])
  assets       Asset[]
  createdAt    DateTime   @default(now())
  updatedAt    DateTime   @updatedAt
  @@map("asset_types")
}

model Block {
  id        Int      @id @default(autoincrement())
  code      String   @unique
  name      String
  isActive  Boolean  @default(true)
  rooms     Room[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@map("blocks")
}

model Room {
  id        Int      @id @default(autoincrement())
  blockId   Int
  block     Block    @relation(fields: [blockId], references: [id])
  floor     Int
  number    String
  label     String
  qrToken   String   @unique
  isActive  Boolean  @default(true)
  assets    Asset[]
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@unique([blockId, number])
  @@map("rooms")
}

model User {
  id              Int              @id @default(autoincrement())
  name            String
  email           String           @unique
  passwordHash    String
  role            Role
  departmentId    Int?
  department      Department?      @relation(fields: [departmentId], references: [id])
  isActive        Boolean          @default(true)
  assignedTickets Ticket[]         @relation("AssignedTo")
  logs            MaintenanceLog[]
  events          TicketEvent[]
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt
  @@map("users")
}

model Asset {
  id                  Int         @id @default(autoincrement())
  assetCode           String      @unique
  name                String
  assetTypeId         Int
  assetType           AssetType   @relation(fields: [assetTypeId], references: [id])
  roomId              Int
  room                Room        @relation(fields: [roomId], references: [id])
  criticality         Criticality @default(MEDIUM)
  status              AssetStatus @default(OPERATIONAL)
  installedOn         DateTime?   @db.Date
  warrantyUntil       DateTime?   @db.Date
  replacementCost     Decimal?    @db.Decimal(10, 2)
  serviceIntervalDays Int?
  lastServicedAt      DateTime?
  qrToken             String      @unique
  tickets             Ticket[]
  reports             Report[]
  createdAt           DateTime    @default(now())
  updatedAt           DateTime    @updatedAt
  @@index([roomId])
  @@map("assets")
}

model Ticket {
  id                    Int              @id @default(autoincrement())
  reference             String?          @unique // SC-YYYY-NNNN, set in the create transaction
  assetId               Int
  asset                 Asset            @relation(fields: [assetId], references: [id])
  departmentId          Int
  department            Department       @relation(fields: [departmentId], references: [id])
  issueType             IssueType
  title                 String
  priority              Priority
  status                TicketStatus     @default(SUBMITTED)
  assignedToId          Int?
  assignedTo            User?            @relation("AssignedTo", fields: [assignedToId], references: [id])
  possibleDuplicateOfId Int?
  possibleDuplicateOf   Ticket?          @relation("PossibleDuplicate", fields: [possibleDuplicateOfId], references: [id])
  possibleDuplicates    Ticket[]         @relation("PossibleDuplicate")
  rejectionReason       String?
  dueAt                 DateTime
  assignedAt            DateTime?
  startedAt             DateTime?
  resolvedAt            DateTime?
  closedAt              DateTime?
  reopenCount           Int              @default(0)
  reports               Report[]         @relation("TicketReports")
  suggestedInReports    Report[]         @relation("SuggestedTicket")
  logs                  MaintenanceLog[]
  events                TicketEvent[]
  createdAt             DateTime         @default(now())
  updatedAt             DateTime         @updatedAt
  @@index([status])
  @@index([assetId, issueType, status])
  @@index([assignedToId, status])
  @@index([dueAt])
  @@map("tickets")
}

model Report {
  id                Int       @id @default(autoincrement())
  trackingCode      String    @unique
  ticketId          Int
  ticket            Ticket    @relation("TicketReports", fields: [ticketId], references: [id])
  assetId           Int
  asset             Asset     @relation(fields: [assetId], references: [id])
  issueType         IssueType
  description       String    @db.VarChar(500)
  reporterName      String?
  reporterEmail     String?
  photoPath         String?
  linkType          LinkType
  suggestedTicketId Int?
  suggestedTicket   Ticket?   @relation("SuggestedTicket", fields: [suggestedTicketId], references: [id])
  createdAt         DateTime  @default(now())
  @@index([ticketId])
  @@map("reports")
}

model MaintenanceLog {
  id             Int        @id @default(autoincrement())
  ticketId       Int
  ticket         Ticket     @relation(fields: [ticketId], references: [id])
  technicianId   Int
  technician     User       @relation(fields: [technicianId], references: [id])
  diagnosis      String
  workPerformed  String
  outcome        LogOutcome
  partsCost      Decimal?   @db.Decimal(10, 2)
  labourCost     Decimal?   @db.Decimal(10, 2)
  downtimeHours  Decimal?   @db.Decimal(6, 2)
  resolvesTicket Boolean    @default(false)
  createdAt      DateTime   @default(now())
  @@index([ticketId])
  @@map("maintenance_logs")
}

model TicketEvent {
  id          Int           @id @default(autoincrement())
  ticketId    Int
  ticket      Ticket        @relation(fields: [ticketId], references: [id])
  actorType   ActorType
  actorUserId Int?
  actorUser   User?         @relation(fields: [actorUserId], references: [id])
  type        EventType
  fromStatus  TicketStatus?
  toStatus    TicketStatus?
  message     String?
  isPublic    Boolean       @default(false)
  createdAt   DateTime      @default(now())
  @@index([ticketId, createdAt])
  @@map("ticket_events")
}
```

## 5. Rules config

Every threshold from section 14 of the report lives in `server/src/config/rules.js`; services import from here and never hard-code numbers.

```javascript
// server/src/config/rules.js - illustrative defaults, not official LPU policy
export const PRIORITY_ORDER = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export const BASE_PRIORITY = {
  ELECTRICAL_HAZARD: 'URGENT',
  NOT_WORKING: 'HIGH',
  WATER_LEAK: 'HIGH',
  POOR_PERFORMANCE: 'MEDIUM',
  PHYSICAL_DAMAGE: 'MEDIUM',
  NOISE_OR_SMELL: 'LOW',
  OTHER: 'LOW',
};
export const NEVER_LOWERED = ['ELECTRICAL_HAZARD'];

export const SLA_HOURS = { URGENT: 4, HIGH: 24, MEDIUM: 72, LOW: 168 };

export const OPEN_STATUSES = ['SUBMITTED', 'ASSIGNED', 'IN_PROGRESS'];
export const DUPLICATE_CANDIDATE_STATUSES = OPEN_STATUSES;

export const RECURRENCE = {
  windowDays: 90,
  minTicketsInWindow: 3,
  quickReturnDays: 30,
};

export const RISK = {
  windowDays: 90,
  weights: { F: 0.35, S: 0.25, P: 0.20, D: 0.20 },
  ticketsForMaxF: 4,
  openDaysForMaxD: 14,
  criticalityScore: { LOW: 30, MEDIUM: 60, HIGH: 100 },
  bands: [
    { min: 60, label: 'High' },
    { min: 30, label: 'Moderate' },
    { min: 0, label: 'Low' },
  ],
};

export const REPAIR_VS_REPLACE = { reviewRatio: 0.5, watchRatio: 0.3 };

export const AUTO_CLOSE_DAYS = 3; // stretch

export const RATE_LIMITS = {
  reports: { windowMs: 15 * 60 * 1000, max: 5 },
  login: { windowMs: 15 * 60 * 1000, max: 10 },
};

export const TEXT_LIMITS = { descriptionMin: 10, descriptionMax: 500, rejectReasonMin: 5 };
```

## 6. Task cards: P0 Setup and P1 Foundation

Each card is one agent session and one pull request; "Accept" lists what must be true, with tests, before the card is done. (A) = Developer A, (B) = Developer B.

### P0 · Setup and design (week 1)

**P0-T1 · Monorepo scaffold (A)**

- Do: root `package.json` with workspaces and the scripts in section 2; `docker-compose.yml` (postgres:16, db `smartcampus_dev`, plus `smartcampus_test` via init script); `.env.example` (report 19.2); `.gitignore`; ESLint + Prettier; README skeleton.
- Accept: `npm install` and `npm run db:up` succeed; `npm run lint` runs clean.

**P0-T2 · Server skeleton and database (A)**

- Do: `app.js` / `server.js`; `config/env.js` validating env with Zod; Prisma schema from section 4; migration `init`; `lib/prisma.js`, `lib/errors.js` (AppError), `lib/asyncHandler.js`; `middleware/errorHandler.js` with the response shape (report 15); `GET /api/health`; Jest + Supertest config using `smartcampus_test` and a `resetDb` helper.
- Accept: migration applies on a clean DB; health test passes; an unknown route returns 404 in the error shape.

**P0-T3 · Client skeleton (B)**

- Do: Vite + React + MUI theme + React Router with placeholder pages for every route in report section 17; public layout and staff layout; Axios instance (`/api`, `withCredentials`); TanStack Query provider; Vite proxy to port 4000.
- Accept: home page shows "API OK" from `/api/health`; all routes render placeholders.

**P0-T4 · Design diagrams (B, A reviews)**

- Do: render the Mermaid sources in section 10 of this playbook to PNG in `docs/diagrams/`.
- Accept: all eight diagrams exist and match the report.

**P0-T5 · Design system and UI kit (B, Opus recommended)**

- Do: implement docs/DESIGN.md: light and dark MUI themes in `client/src/theme.js`, fonts, `PublicShell` and `StaffShell` layouts, shared components (PageHeader, StatCard, StatusChip, PriorityChip, EmptyState, skeleton loaders, ThemeToggle), Motion page transitions, and a `/styleguide` page showing every component in both themes.
- Accept: `/styleguide` looks finished in light and dark mode at 360 px and 1440 px; every later screen uses these components instead of raw MUI styling.

### P1 · Foundation (weeks 2–3)

**P1-T1 · Staff authentication (A)**

- Do: `POST /api/auth/login`, `/logout`, `GET /me`; bcryptjs; JWT (8 h) in httpOnly SameSite=Lax cookie, Secure in production; `requireAuth`, `requireRole(...roles)`; login rate limit; seed v1 part 1: 5 departments, 9 asset types, 1 admin, 5 technicians (report 19.3).
- Accept: tests for login success, wrong password 401, inactive user 401, `/me` 401 without cookie, `requireRole` 403.

**P1-T2 · Master data API (A)**

- Do: list/create/update for departments, asset types, blocks, rooms, assets, users (report 15) with Zod validators; random `qrToken` (10 chars, nanoid customAlphabet) for rooms and assets; asset code auto-suggested as `<prefix>-<block>-<room>-<nn>` when not given; deactivate via `isActive` or asset status RETIRED; never return `passwordHash`; technician requires departmentId. Seed v1 part 2: blocks 32 and 33, 24 rooms, \~70 assets.
- Accept: happy-path tests per resource; duplicate assetCode → 409; technician calling any of these → 403; public → 401.

**P1-T3 · QR generation (A)**

- Do: `lib/qr.js` building `${PUBLIC_APP_URL}/r/:token` and `/a/:token` and PNG data URLs with the `qrcode` package; endpoints `/api/rooms/:id/qr`, `/api/assets/:id/qr`, `/api/blocks/:id/qr-sheet`.
- Accept: tests check the URL contains the token and uses `PUBLIC_APP_URL`; PNG starts with `data:image/png`.

**P1-T4 · Login and protected routes (B)**

- Do: login page; `AuthContext` using `/api/auth/me`; `ProtectedRoute` by role; redirect admin → `/admin`, technician → `/tech`; logout in the staff header.
- Accept: wrong password shows the server message; refreshing a staff page keeps the session; a technician opening `/admin` is redirected.

**P1-T5 · Admin master-data screens (B)**

- Do: `/admin/locations` (blocks and rooms), `/assets` list with filters and create/edit dialog, `/admin/settings` tabs for departments, asset types, users.
- Accept: each create/edit shows field-level validation errors from the API; lists have loading, empty and error states.

**P1-T6 · QR print sheet (B)**

- Do: `/admin/qr-sheet/:blockId`: A4 grid of room and asset QR codes with labels; `@media print` styles.
- Accept: printing gives a clean sheet; a printed code scanned by a phone (same network) opens the right page.

**P1 exit check:** admin logs in, creates a room and an asset, prints its QR; all P1 tests pass.

## 7. Task cards: P2 Reporting and workflow (weeks 4–5)

P2 is the heart of the product; backend cards T1–T5 come first, frontend cards T6–T8 can start against agreed response shapes.

**P2-T1 · Rule services (A)**

- Do: `priorityService.computePriority(issueType, criticality)`, `slaService.dueAt(priority, from)`, `ticketStateMachine` with the transition table from report section 9 as data plus `assertTransition({ ticket, to, actor, input })`. Pure functions, values from `rules.js`.
- Accept: unit tests cover every row of the priority table with each criticality, all four SLA targets, every allowed transition and at least 10 forbidden ones (wrong role, wrong state, technician not assigned, missing reason).

**P2-T2 · Public read endpoints (A)**

- Do: `GET /api/public/rooms/:qrToken`, `/assets/:qrToken`, `/search?q=`, `/duplicate-check?assetId=&issueType=` via `duplicateService` (report 14.3). Exclude RETIRED assets and inactive rooms. Never return reporter data.
- Accept: tests for valid and unknown tokens (404), search limit 20, duplicate-check returns the most recent open same-type ticket plus other open issues.

**P2-T3 · Report submission (A)**

- Do: `POST /api/public/reports` in one transaction:
  1. Validate input and that the asset is active; honeypot field must be empty.
  2. Run the duplicate check; remember the suggested ticket.
  3. If `linkToTicketId` equals a current candidate → create the report with linkType LINKED\_BY\_REPORTER, event REPORT\_LINKED (public).
  4. Otherwise create a ticket: department from asset type, priority and dueAt from rules, title `"<asset type> – <issue label>"`, `possibleDuplicateOfId` = suggestion if any; set reference `SC-<year>-<id padded to 4>`; create report NEW\_TICKET; event CREATED (public).
  5. Always store `suggestedTicketId`. Generate `trackingCode` `TRK-` + 6 chars, retry on collision.
- Accept: tests for new ticket, linked report, ignored suggestion (badge set), retired asset 404, invalid input 400, rate limit 429 on the 6th call.

**P2-T4 · Tracking and feedback (A)**

- Do: `GET /api/public/track/:code` (ticket summary + public events); `POST .../feedback`: FIXED → CLOSED; STILL\_BROKEN → ASSIGNED with reopenCount + 1, resolvedAt cleared, dueAt reset, event REOPENED; 409 unless RESOLVED.
- Accept: tests for each path, plus that non-public events are not returned.

**P2-T5 · Staff ticket endpoints (A)**

- Do: everything under "Tickets" in report section 15. `eventService.record(tx, …)` used by all. Technician scoping on list and detail; reporter email hidden from technicians. Asset side effects from report section 9. Logs: outcome NOT\_FIXED with resolve = true → 400; NO\_FAULT\_FOUND resolve only by admin.
- Accept: integration test of the full flow (report → assign → start → log NOT\_FIXED → log REPAIRED resolve → feedback FIXED) checking statuses, timestamps, asset status and lastServicedAt, and event count; merge test proving no report is lost; permission tests for every route in the report 7 matrix.

**P2-T6 · Public pages (B)**

- Do: room page, report form with issue-type chips and duplicate panel (calls duplicate-check when issue type changes), confirmation page, find page, tracking page with status stepper and Fixed / Still broken buttons. ELECTRICAL\_HAZARD shows a safety notice.
- Accept: works at 360 px; submit disabled while sending; server validation messages shown; component test for the duplicate panel choice.

**P2-T7 · Admin queue and ticket detail (B)**

- Do: `/admin/tickets` table with filters, priority and status chips, overdue highlight, duplicate badge, pagination; `/tickets/:id` with reports, logs, timeline, comments and dialogs for assign (technicians of the routed department first), reject (reason), merge (pick open ticket on same asset), close, reopen.
- Accept: only actions valid for the current state and role are shown; after each action the page refreshes from the server.

**P2-T8 · Technician jobs (B)**

- Do: `/tech` cards sorted by dueAt with overdue first; Start job; Add log dialog (diagnosis, work, outcome, costs in ₹, downtime, Resolve toggle disabled for NOT\_FIXED).
- Accept: usable on a phone; a technician never sees another technician's job.

**P2 exit check:** the full story in report 22.2 steps 2–6 works locally from a phone on the same network; all P2 tests pass.

## 8. Task cards: P3 to P6

P3–P4 turn the recorded history into intelligence and a dashboard; P5–P6 make it safe, deployed and defensible.

### P3 · Intelligence and asset history (week 6)

**P3-T1 · Recurrence, risk and cost services (A)**

- Do: pure functions `recurrenceService.evaluate(tickets, now)`, `riskService.score({ criticality, tickets, now })`, `costService.repairVsReplace({ logs, replacementCost })`, each returning values plus human-readable reasons (report 14.4–14.6). A loader `getAssetHistory(assetId, now)` fetches the inputs.
- Accept: unit tests include the report 14.5 worked example (= 93, High), band edges 29/30 and 59/60, a no-history asset (= S × 0.25 only), both recurrence rules, NULL costs skipped and counted.

**P3-T2 · Asset analytics endpoints (A)**

- Do: `/api/analytics/assets/:id/risk`, `/at-risk`, `/repeat-failures`; load 90-day tickets for all active assets in one query and compute in JS.
- Accept: API tests against seeded planted cases; technician can read asset risk, not the ranking lists.

**P3-T3 · Seed v2: realistic history (A)**

- Do: extend `prisma/seed.js` with a small seeded PRNG (no faker): \~150 tickets over 120 days in every state, with reports, logs, costs and events consistent with the state machine; planted cases from report 19.3; AC-32-204-01 with all tickets resolved and matching the 14.5 example. Seeding twice gives identical data.
- Accept: `npm run seed` runs in < 30 s; a test asserts AC-32-204-01 scores 93 right after seeding.

**P3-T4 · Asset detail page (B)**

- Do: `/assets/:id`: info card with QR, status, last/next service; `RiskGauge` with factor bars and reason list; repeat-failure banner; cost summary with missing-cost count; repair-vs-replace prompt with caveat; ticket history list linking to tickets.
- Accept: every number on the page links to or lists the tickets behind it.

### P4 · Dashboard (week 7)

**P4-T1 · Analytics service (A)**

- Do: KPIs exactly as report 18.3 for a date range (default last 30 days); weekly trend for 12 weeks; heatmap counts per room (stretch). Script `npm run kpi:check` prints KPI values for the reconciliation sheet.
- Accept: unit tests with a small hand-built fixture where each KPI has a known answer.

**P4-T2 · Dashboard UI (B)**

- Do: `/admin`: KPI cards with date-range picker, Recharts line chart (created vs resolved per week), overdue list, top 5 at-risk with reasons, heatmap grid (stretch).
- Accept: values match `kpi:check`; clicking a KPI or asset opens the filtered list or asset page.

### P5 · Hardening and deploy (week 8)

**P5-T1 · Security sweep (A):** helmet, both rate limits, Zod on every input, production error mode, complete permission matrix tests. Accept: report section 16 checklist all ticked.

**P5-T2 · Photo upload, stretch (A + B):** multer, type and size checks, random names, preview on ticket detail. Accept: a 6 MB or `.exe` upload is rejected with 400.

**P5-T3 · Deployment (A):** Express serves `client/dist` with SPA fallback; Render build `npm ci && npm run build && npx prisma migrate deploy`, start `npm start`; Neon DB; env vars; seed once; `npm run smoke`. Accept: smoke passes on the public URL; a phone on mobile data opens a printed QR.

**P5-T4 · UI polish (B):** 360 px pass on all public pages; loading, empty and error states everywhere; Lighthouse accessibility ≥ 90 on the report page; a few Vitest tests. Accept: checklist in report 17 met.

**P5-T5 · Auto-close and CSV, stretch (A):** on each ticket list request, close RESOLVED tickets older than 3 days with a SYSTEM event; `GET /api/tickets/export.csv`. Accept: tests for both.

### P6 · Evaluation, report, demo (weeks 9–10)

**P6-T1 · Duplicate evaluation (A):** `server/tests/fixtures/duplicate-pairs.json` (40 cases per report 18.2); `npm run eval:duplicates` writes a confusion matrix and precision/recall table to `docs/evaluation.md`.

**P6-T2 · Usability test and screenshots (B):** run report 18.4; save notes and screenshots of the demo story in `docs/evidence/`.

**P6-T3 · Final documentation and rehearsal (A + B):** README final; export both doc tabs into `docs/`; final report chapters and slides; rehearse report 22.2 twice; tick the 19.5 checklist.

## 9. Prompt templates for VS Code

Export both tabs as Markdown into `docs/SDLC-Report.md` and `docs/AI-Build-Playbook.md`, then paste one of these prompts into your coding agent.

**Kick-off (first session only)**

```text
You are the coding agent for the Smart Campus capstone project.
Read docs/SDLC-Report.md and docs/AI-Build-Playbook.md in full before doing anything.
Follow the Agent operating rules in section 1 of the playbook at all times.
The repo may be empty or partly built: inspect it first and tell me which task cards
(P0-T1 ... P6-T3) already look complete, partly done, or not started, with evidence.
Do not write code in this reply. End by naming the next task card to do.
```

**Run one task card**

```text
Implement task card <P?-T?> from docs/AI-Build-Playbook.md.
First: summarise the relevant report sections and the existing code you found,
then list the files you will create or change and the tests you will add.
Then implement only this card, following the LOCKED decisions.
Run lint and tests and paste the results.
Finish with: files changed, commands to run, test results, assumptions, next card.
```

**Fix a failing test or bug**

```text
This is failing: <paste error or describe behaviour>.
Find the root cause, explain it in 2-3 sentences, fix it with the smallest change,
add a regression test, and run the full test suite. Do not change LOCKED decisions.
```

**Review before merge**

```text
Review the changes on this branch against task card <P?-T?> and the SDLC report.
Check: acceptance criteria met, server-side permission checks, state machine used for
every status change, events written in the same transaction, validation, tests present.
List problems by severity with file and line. Do not edit code.
```

**Phase exit check**

```text
Verify the exit check for phase <P?> in docs/SDLC-Report.md section 20 and the playbook.
Run the tests, start the app, and walk through the check step by step.
Report pass or fail per step with evidence, and list anything left to finish.
```

## 10. Mermaid sources for diagrams

Paste each block into mermaid.live or a VS Code Mermaid preview and export PNG for the academic report.

**Use case**

```mermaid
flowchart LR
  R([Public reporter])
  T([Technician])
  A([Admin])
  subgraph System[Smart Campus]
    U1(Scan QR / find asset)
    U2(Submit fault report)
    U3(Link to existing ticket)
    U4(Track report and give feedback)
    U5(View and start assigned jobs)
    U6(Add maintenance log / resolve)
    U7(Manage blocks, rooms, assets, users)
    U8(Assign, reject, merge, close, reopen)
    U9(View dashboard and asset risk)
  end
  R --> U1 & U2 & U3 & U4
  T --> U5 & U6 & U9
  A --> U7 & U8 & U9 & U6
```

**ER diagram**

```mermaid
erDiagram
  DEPARTMENT ||--o{ ASSET_TYPE : routes
  DEPARTMENT ||--o{ USER : employs
  DEPARTMENT ||--o{ TICKET : handles
  BLOCK ||--o{ ROOM : contains
  ROOM ||--o{ ASSET : houses
  ASSET_TYPE ||--o{ ASSET : classifies
  ASSET ||--o{ TICKET : has
  ASSET ||--o{ REPORT : about
  TICKET ||--|{ REPORT : groups
  TICKET ||--o{ MAINTENANCE_LOG : records
  TICKET ||--o{ TICKET_EVENT : tracks
  USER ||--o{ TICKET : assigned
  USER ||--o{ MAINTENANCE_LOG : writes
  USER ||--o{ TICKET_EVENT : acts
```

**DFD level 0**

```mermaid
flowchart LR
  R[Public reporter] -- fault report, feedback --> S((Smart Campus System))
  S -- tracking code, status --> R
  T[Technician] -- job updates, maintenance logs --> S
  S -- assigned jobs --> T
  A[Admin] -- master data, assignments --> S
  S -- queues, KPIs, risk --> A
```

**DFD level 1**

```mermaid
flowchart LR
  R[Reporter] --> P2((2 Capture report))
  A[Admin] --> P1((1 Manage master data))
  A --> P3((3 Manage tickets))
  T[Technician] --> P4((4 Record maintenance))
  P1 --> D1[(D1 Assets and locations)]
  P1 --> D5[(D5 Users)]
  D1 --> P2
  P2 --> D2[(D2 Reports)]
  P2 --> D3[(D3 Tickets and events)]
  P3 --> D3
  P4 --> D4[(D4 Maintenance logs)]
  P4 --> D3
  D3 --> P5((5 Compute intelligence))
  D4 --> P5
  D1 --> P5
  P5 --> A
  D3 --> R
```

**Ticket state diagram**

```mermaid
stateDiagram-v2
  [*] --> SUBMITTED: report creates ticket
  SUBMITTED --> ASSIGNED: admin assigns
  SUBMITTED --> REJECTED: admin rejects or merges
  ASSIGNED --> ASSIGNED: admin reassigns
  ASSIGNED --> IN_PROGRESS: technician starts
  IN_PROGRESS --> RESOLVED: log with resolve
  RESOLVED --> CLOSED: reporter confirms or admin closes
  RESOLVED --> ASSIGNED: still broken or admin reopens
  CLOSED --> [*]
  REJECTED --> [*]
```

**Sequence: report submission**

```mermaid
sequenceDiagram
  actor R as Reporter
  participant UI as React app
  participant API as Express API
  participant DB as PostgreSQL
  R->>UI: Scan QR, choose asset and issue type
  UI->>API: GET /api/public/duplicate-check
  API->>DB: Open tickets on same asset and issue type
  DB-->>API: Candidates
  API-->>UI: Suggested ticket
  R->>UI: Link or create new, then submit
  UI->>API: POST /api/public/reports
  API->>DB: BEGIN, insert ticket (if new), report, event, COMMIT
  API-->>UI: trackingCode, ticket reference
  UI-->>R: Show tracking code
```

**Sequence: resolve and feedback**

```mermaid
sequenceDiagram
  actor T as Technician
  actor R as Reporter
  participant API as Express API
  participant DB as PostgreSQL
  T->>API: POST /api/tickets/:id/start
  API->>DB: ASSIGNED to IN_PROGRESS, event, asset UNDER_MAINTENANCE
  T->>API: POST /api/tickets/:id/logs (resolve = true)
  API->>DB: Insert log, IN_PROGRESS to RESOLVED, update asset, event
  R->>API: POST /api/public/track/:code/feedback FIXED
  API->>DB: RESOLVED to CLOSED, event
  API-->>R: Ticket closed
```

**Architecture**

```mermaid
flowchart TB
  subgraph Clients
    P[Phone browser: public QR pages]
    S[Staff browser: admin and technician]
  end
  subgraph Server[Express server, one Render service]
    ST[Static React build]
    RT[Routes + auth, role, validation middleware]
    CT[Controllers]
    SV[Services: state machine, routing, priority, duplicates, recurrence, risk, analytics]
    PR[Prisma client]
  end
  DB[(PostgreSQL)]
  P --> ST
  S --> ST
  P --> RT
  S --> RT
  RT --> CT --> SV --> PR --> DB
```

## 11. Definition of done

A task card is done only when every box below is ticked for it.

- [ ] Acceptance criteria of the card met and demonstrated.
- [ ] Business rules in services; routes and components stay thin.
- [ ] Server-side auth, role and ownership checks on every new staff route.
- [ ] Every status change goes through the state machine and writes an event in the same transaction.
- [ ] Input validated with Zod; errors use the standard response shape.
- [ ] Unit, API and permission tests added; `npm test` passes.
- [ ] `npm run lint` clean; no `console.log` left in server code.
- [ ] No secrets committed; new env vars added to `.env.example` and README.
- [ ] UI has loading, empty and error states and works at 360 px (public pages).
- [ ] README or docs updated if setup or behaviour changed.
- [ ] Pull request reviewed by the other developer and merged into a runnable `main`.
