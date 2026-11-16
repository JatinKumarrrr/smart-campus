# Progress log

## Current status
Phase: **P2 in progress.** P2-T2 (public read endpoints) is done, PR open for review. P2-T1 (rule services) is merged ([PR #14](https://github.com/JatinKumarrrr/smart-campus/pull/14)). **Next card: P2-T3 (report submission).** P1 is complete (exit check passed 2026-11-16, details below). History: **P0 is complete:** P0-T1 to P0-T5 are done and merged to `main` (merge commits; PR #6 merged 2026-11-06). P1-T1 (staff authentication) is merged ([PR #7](https://github.com/JatinKumarrrr/smart-campus/pull/7)). P1-T2 (master data API) is merged ([PR #8](https://github.com/JatinKumarrrr/smart-campus/pull/8)). P1-T3 (QR generation) is merged ([PR #9](https://github.com/JatinKumarrrr/smart-campus/pull/9)). P1-T4 (login and protected routes) is merged ([PR #10](https://github.com/JatinKumarrrr/smart-campus/pull/10)). P1-T5 (admin master-data screens) is merged ([PR #11](https://github.com/JatinKumarrrr/smart-campus/pull/11)). P1-T6 (QR print sheet) is merged ([PR #12](https://github.com/JatinKumarrrr/smart-campus/pull/12)).

Repository location: the repo moved to `D:\smart-campus` after a storage issue on the old drive. Git's `safe.directory` was added for the new path and the npm workspace links were rebuilt (`npm install`).

## Completed cards
Each was reviewed and merged to `main`, except where an entry says otherwise.
- **P0-T1 · Monorepo scaffold (2026-11-05), done.** [PR #1](https://github.com/JatinKumarrrr/smart-campus/pull/1) was reviewed and merged. npm workspaces (`client`, `server`), root scripts from Playbook §2, Docker Compose with postgres:16 (`smartcampus_dev`, `smartcampus_test`), `.env.example`, `.gitignore`, ESLint + Prettier, README skeleton. Verified: `npm install`, `npm run db:up` (container healthy, both databases exist) and `npm run lint` all succeed.
- **P0-T2 · Server skeleton and database (2026-11-05), done.** [PR #2](https://github.com/JatinKumarrrr/smart-campus/pull/2) was reviewed and merged. Express app and server, Zod-validated env, Prisma schema copied unchanged from Playbook §4, migration `20261105004252_init`, `lib/` helpers, error handler with the SDLC §15 shape, `GET /api/health`, Jest + Supertest on `smartcampus_test`, `resetDb` helper. Verified: `init` applied to empty `smartcampus_dev` and `smartcampus_test` (10 locked tables each, neither database needed a reset), server test suite passes (21 tests in 4 suites), health and 404 checked against a running server, `npm run lint` and `prettier --check .` are clean. Root `npm test` did not fully pass until P0-T3 added the client's test tooling.
- **P0-T3 · Client skeleton (2026-11-05), done.** [PR #3](https://github.com/JatinKumarrrr/smart-campus/pull/3) was reviewed and merged. Vite + React 18, minimal MUI theme, React Router with plain public and staff layouts, placeholder pages for all 17 SDLC §17 paths plus `/`, Axios instance (`/api`, `withCredentials`), TanStack Query provider, Vite proxy to port 4000, Vitest + React Testing Library. Verified: root `npm test` passes (server 21 tests in 4 suites, client 23 tests in 1 file), `npm run lint`, `prettier --check .` and `npm run build` are clean, `/api/health` returns `{"data":{"status":"ok"}}` through the Vite proxy, all 18 routes checked in headless Edge with the home page showing "API OK", five public pages (`/`, `/r/:roomToken`, `/find`, `/track/:code`, `/login`) checked under 360 px emulation with no sideways scrolling, and only `react@18.3.1` and `react-dom@18.3.1` are installed. No authentication code, by design: `AuthContext`, `ProtectedRoute` and the 401 redirect were added in P1-T4.
- **P0-T4 · Design diagrams (2026-11-06), done.** Docs only, no app code. Light review, then merged. Eight Mermaid sources in `docs/diagrams/*.mmd`, each with a PNG, and `docs/diagrams/README.md`, which maps each diagram to its SDLC section. They start from Playbook §10, with these changes: "View landing page" added to the use case; the dashboard shown as Admin-only, per SDLC §7; the ER diagram generated from `schema.prisma` with key fields, plus the `possibleDuplicateOf` and `suggestedTicket` relationships. Rendered with a one-off `npx -y @mermaid-js/mermaid-cli`; `package.json` and the lockfile are unchanged. HawkScan was not run (docs-only change).
- **P0-T5 · Design system and UI kit (2026-11-06), done.** [PR #6](https://github.com/JatinKumarrrr/smart-campus/pull/6) was reviewed and merged on 2026-11-06.
  - **Theme:** the "Midnight" theme (near-black navy, one violet accent), in light and dark, in `client/src/theme.js`. The mode follows the system and is remembered per browser. Plus Jakarta Sans loads via a Google Fonts link. The project owner chose Midnight from 3 variants on `/styleguide`; the other two and the switcher were then removed, and DESIGN.md's brand tokens were updated.
  - **Shells:** `PublicShell` (glass sticky header) and `StaffShell` (collapsible sidebar, drawer on phones, top bar with title, search placeholder, theme toggle, user menu placeholder) replace `PublicLayout` and `StaffLayout`.
  - **Shared components:** PageHeader, StatCard (count-up), StatusChip, PriorityChip, RiskGauge, Timeline, EmptyState (4 SVG illustrations), skeleton loaders, ThemeToggle, ConfirmDialog, PageTransition, AnimatedCheck, and a footer with the "Demo data" label and a small "API OK" chip.
  - **Pages:** landing hero at `/`, a styled "Page not found" inside PublicShell, placeholder pages built on PageHeader and EmptyState, and `/styleguide` with a light/dark side-by-side view.
  - **Packages:** `@mui/icons-material` 9.5.0 and `motion` 14.8.0 (pinned exactly). See [decision 0003](decisions/0003-design-system.md).
  - **Verified:**
    - Root `npm test` passes: server 24 tests in 4 suites, client 89 tests in 3 files. The client tests include WCAG AA contrast checks in both modes.
    - `npm run lint`, `prettier --check .` and `npm run build` are clean, and there is one `react@18.3.1`.
    - Headless Edge at 360 px and 1440 px, in light and dark, for `/`, `/styleguide`, `/admin` and the 404 page: no sideways scrolling, "API OK" visible, font loaded.
  - **HawkScan was not run.** The project owner skipped it (no `HAWK_API_KEY`).
- **P1-T1 · Staff authentication (2026-11-15), done.** [PR #7](https://github.com/JatinKumarrrr/smart-campus/pull/7) was reviewed and merged.
  - **Endpoints:** `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`. Login is rate limited to 10 per 15 min per IP from `RATE_LIMITS.login`.
  - **Auth:** bcryptjs cost 10; JWT HS256, 8 h, in the `sc_token` cookie (httpOnly, SameSite=Lax, Secure in production). `requireAuth` reloads the user so a deactivated account loses access at once; `requireRole(...roles)` returns 403. Unknown email, wrong password and inactive user get the same 401 body, each after one bcrypt check.
  - **Also added:** `server/src/config/rules.js` (copied unchanged from Playbook §5), `validate` middleware (`req.validated`), `lib/passwords.js`, `lib/tokens.js`, `lib/authCookie.js`, `tests/helpers/factories.js`.
  - **Seed v1 part 1:** 5 departments, 9 asset types (mapping in decision 0004), `admin@campus.test` and 5 technicians, passwords from `SEED_PASSWORD` only. Root `npm run seed` is now `node server/prisma/seed.js`.
  - **Packages (server, exact):** `bcryptjs` 3.0.3, `jsonwebtoken` 9.0.3, `cookie-parser` 1.4.7, `express-rate-limit` 8.7.4. `npm audit` still 23 warnings, none in these packages. See [decision 0004](decisions/0004-auth-and-seed-v1.md).
  - **Verified:** root `npm test` passes (server 54 tests in 6 suites, client 89 tests in 3 files, run from `D:\smart-campus`); `npm run lint` and `prettier --check .` clean; two deliberate code breaks (skip the dummy hash, let every role through `requireRole`) each made a test fail; `npm run seed` run twice on `smartcampus_dev`; login, `/me`, wrong password, unknown email and logout checked with curl against a running server.
  - **HawkScan was not run.** Skipped by the project owner.
- **P1-T2 · Master data API (2026-11-15), done.** [PR #8](https://github.com/JatinKumarrrr/smart-campus/pull/8) was reviewed and merged.
  - **Endpoints (SDLC §15):** `GET`, `POST`, `PATCH /:id` for `/api/departments`, `/api/asset-types`, `/api/blocks`, `/api/rooms`, `/api/assets`, `/api/users`, Admin only. `GET /api/assets/:id` is also open to technicians. No DELETE: deactivate with `isActive: false`, retire assets with `status: RETIRED`. Asset types cannot be deactivated (no column).
  - **Rules:** random 10-character `qrToken` (nanoid `customAlphabet`) for rooms and assets; asset code suggested as `<prefix>-<block>-<room>-<nn>` when missing; `passwordHash` never selected; technician needs a department (checked after the change); an admin cannot deactivate themself or change their own role (409); unique values → 409 CONFLICT via the error handler; strict bodies; lists with `page`/`pageSize`/`meta` and the approved filters.
  - **Also changed:** `validate` now also fills `req.validatedQuery` and `req.validatedParams`; error handler maps Prisma P2002 → 409 and P2025 → 404; test helpers `tests/helpers/auth.js` (signed cookies, so tests do not hit the login rate limit) and new factories.
  - **Seed v1 part 2:** blocks 32 and 33, 24 rooms, 72 assets (all 9 types, AC-32-204-01 included). Seeded tokens are fixed-seed so a reseed gives the same QR codes; API tokens stay fully random.
  - **Package (server, exact):** `nanoid` 5.1.16. See [decision 0005](decisions/0005-master-data-and-seed-v1-part-2.md).
  - **Verified:** root `npm test` passes (server 154 tests in 16 suites, client 89 tests in 3 files, run from `D:\smart-campus`); `npm run lint` and `prettier --check .` clean; `npm run seed` run twice on `smartcampus_dev` (2 blocks, 24 rooms, 72 assets each time); curl against a running server: 401 without login, admin list and create (code `FAN-32-204-01` suggested), duplicate code 409, no `passwordHash` in `/api/users`, technician 403. The curl test asset was deleted afterwards.
  - **Not done this card:** the deliberate code-break step (skipped by the project owner). **HawkScan was not run** (skipped by the project owner, no `HAWK_API_KEY`).
- **P1-T3 · QR generation (2026-11-15), done.** [PR #9](https://github.com/JatinKumarrrr/smart-campus/pull/9) was reviewed and merged.
  - **Endpoints (SDLC §15), Admin only:** `GET /api/rooms/:id/qr` and `GET /api/assets/:id/qr` return `{ url, pngDataUrl }`; `GET /api/blocks/:id/qr-sheet` returns the block and its rooms and assets, each with `url` and `pngDataUrl`. Technician → 403, no login → 401, unknown id → 404.
  - **Block sheet:** only active rooms and assets that are not RETIRED. The response shape is written down in [decision 0006](decisions/0006-qr-generation.md) and is what P1-T6 reads.
  - **Code:** `lib/qr.js` (URLs from `PUBLIC_APP_URL`, trailing slash removed, PNG data URLs), plus `qrService.js`, `qrController.js` and `routes/qr.js`. QR does not use the shared master-data controller.
  - **Package (server, exact):** `qrcode` 1.5.4. `npm audit` is unchanged at 23 warnings.
  - **Verified:** root `npm test` passes (server 173 tests in 18 suites, client 89 tests in 3 files, run from `D:\smart-campus`); `npm run lint` and `prettier --check .` clean; curl against a running server with seeded data: 401 without login, 403 for a technician and 200 for the admin on all three endpoints, the room 204 and asset AC-32-204-01 URLs match `PUBLIC_APP_URL`, block 32 sheet has 12 rooms and 36 assets, unknown room → 404.
  - **Not done this card:** the deliberate code-break step and **HawkScan** (both skipped by the project owner). Scanning a printed code with a phone belongs to P1-T6.
- **P1-T4 · Login and protected routes (2026-11-15), done.** [PR #10](https://github.com/JatinKumarrrr/smart-campus/pull/10) was reviewed and merged.
  - **Client only:** the server, schema and routes are unchanged, and no package was added.
  - **Auth:** `AuthProvider` / `useAuth` read `GET /api/auth/me` through TanStack Query (401 = guest, other errors = "Can't check your session" with Try again). `ProtectedRoute` takes a list of roles. Admin → `/admin`, technician → `/tech` after login, and the user returns to the page they were sent from. A wrong role goes to the user's own home page. An admin may open `/tech`. `/styleguide` stays open.
  - **401 interceptor:** a 401 on any call except `/auth/login`, `/auth/me` and `/auth/logout` clears the cached user, so staff pages go to `/login` and public pages stay.
  - **UI:** polished `/login` page (Midnight tokens only, show/hide password, loading and error states, session-check skeleton). The staff user menu shows name, email, role and department with Log out, the sidebar hides links the role cannot open. See [decision 0007](decisions/0007-client-auth.md).
  - **Verified:**
    - Root `npm test` passes: server 173 tests in 18 suites, client 128 tests in 4 files (39 in the new `auth.test.jsx`, one for each acceptance check and the states around it). `npm run lint`, `prettier --check .` and `npm run build` are clean.
    - **Deliberate break:** letting every role through `ProtectedRoute` made 5 tests fail (a technician on `/admin`, `/admin/tickets`, `/admin/locations`, `/admin/settings`, `/admin/qr-sheet/32`). The file was restored afterwards.
    - **Real app** (seeded database, API on 4000, Vite on 5173, headless Edge through the DevTools protocol): wrong password shows "Invalid email or password."; the technician logs in to `/tech`, refreshing keeps `/tech`, `/admin` redirects to `/tech`; Log out lands on `/login`; a guest opening `/tech` goes to `/login`; the admin returns to the page they came from and `/login` redirects an admin to `/admin`. No sideways scrolling on `/login` at 360 px and 1440 px, in light and dark.
  - **Not done this card:** **HawkScan was not run** (skipped by the project owner).
- **P1-T5 · Admin master-data screens (2026-11-16), done.** [PR #11](https://github.com/JatinKumarrrr/smart-campus/pull/11) was reviewed and merged.
  - **Screens:** `/admin/locations` (blocks on the left, the chosen block's rooms on the right, room QR dialog, link to each block's QR sheet), `/assets` (filters, create/edit dialog, retire), `/admin/settings` (tabs: departments, asset types, users).
  - **Every list** has a skeleton, an empty state, an error state with Try again, and pagination. Filters, page and tab are kept in the URL.
  - **Every create/edit** shows the API's 400 messages under the right fields, and "Already exists." on the right field for a 409. Edits send only the changed fields.
  - **Deactivate and retire** ask first in `ConfirmDialog`; reactivate is one click. The admin's own Deactivate and Role are disabled, and a self-lockout 409 shows its message.
  - **Server change (approved, Option A):** technicians may call `GET /api/assets` (list only). Create and edit stay Admin only; `/api/blocks`, `/api/rooms` and `/api/asset-types` stay Admin only, so technicians filter by search and status only. See [decision 0008](decisions/0008-admin-master-data-screens.md).
  - **SDLC report follow-up for the project owner:** SDLC §7's permission matrix should read **"View asset list and detail: Technician read-only"**.
  - **No package added.** Route paths and roles unchanged; the titles of `/assets` and `/admin/settings` are now "Assets" and "Settings". `ConfirmDialog` gained an optional `error` prop.
  - **Verified:**
    - Client: 209 tests in 8 files pass. They include new `locations.test.jsx`, `assets.test.jsx`, `settings.test.jsx` and `api/masterData.test.js`, one or more for each acceptance check and the states around it. `npm run lint`, `prettier --check .` and `npm run build` are clean.
    - Server: `masterDataAccess.test.js` passes (43 tests: technician list → 200, technician create/edit → 403, no login → 401). The full server suite passes, 175 tests in 18 suites, when run with `--testTimeout=30000`. With the default 5 s timeout, 1–3 QR tests time out on this machine today (see Known issues).
    - **Real app** (seeded database, Vite on 5173, headless Edge through the DevTools protocol), 37 of 37 checks passed. As the admin: a block code with a dash shows "Use 1–10 letters or digits." under Block code; a new room is created and a duplicate number shows "Already exists." under Number; the room QR shows; an asset created without a code gets `FAN-32-<room>-01`; search finds it; Retire asks first and works; the admin's own Deactivate is disabled. As a technician: the asset list shows with no Add, Edit or Retire buttons and no Block, Room or Type filters, the status filter works, and `/admin/locations` sends them to `/tech`. No sideways scrolling on the three screens at 360 px and 1440 px, in light and dark. The test rooms and assets were deleted afterwards (24 rooms, 72 assets again).
    - curl-style check against the running API: technician `GET /api/assets` → 200 (72 assets), `GET /api/blocks` and `/api/asset-types` → 403, `POST /api/assets` → 403.
  - **Review:** a medium code review found 10 items. Fixed 8: the rooms page now resets when the blocks page changes the shown block; the search box follows outside URL changes; saving a user refreshes the header; reactivate cannot be sent twice; bad `page`/`pageSize` in a link fall back to defaults; and three guards for lists over 100 rows. Regression tests were added. Not changed: one extra small blocks request on Locations (used for lookups), and "decision 0008 missing" (written in this card).
  - **Not done this card:** the deliberate code-break step and **HawkScan** (both skipped by the project owner).

- **P1-T6 · QR print sheet (2026-11-16), done.** [PR #12](https://github.com/JatinKumarrrr/smart-campus/pull/12) was reviewed and merged.
  - **Client only:** the server, schema and routes are unchanged, and no package was added.
  - **Page `/admin/qr-sheet/:blockId`** reads `GET /api/blocks/:id/qr-sheet`: block name and counts, then one section per room with the room's QR card first and one card per asset (asset code, asset name). Each card has the QR image, the label and "Scan to report a problem". Back to locations and a Print button (`window.print()`). Skeleton, empty ("No QR codes to print"), "Block not found" (404/400) and error-with-Try-again states.
  - **PUBLIC_APP_URL warning** when the codes point to localhost, 127.x, 0.0.0.0 or ::1 (`lib/urls.js` `isLocalUrl`).
  - **Print:** StaffShell hides its sidebar, top bar and footer in print (every staff page). The sheet sets A4 with 10 mm margins, prints 4 codes per row (36 mm each), never splits a card across pages, and uses the new `theme.app.print` tokens (black on white in both modes). See [decision 0009](decisions/0009-qr-print-sheet.md).
  - **Verified:**
    - Root `npm test` passes: server 175 tests in 18 suites, client 236 tests in 9 files (26 in the new `qrSheet.test.jsx`, plus a print-token contrast test in `theme.test.js`). `npm run lint`, `prettier --check .` and `npm run build` are clean.
    - The generated CSS was checked in jsdom: `@page{size:A4;margin:10mm;}`, the shell parts and buttons are `display: none` in print, and the grid prints 4 columns.
  - **Not done this card (skipped by the project owner):** headless browser runs, code review, the deliberate code-break step and **HawkScan**.
  - **Manual checks for the project owner:** the print preview (Ctrl+P) looks clean, and a printed code scanned by a phone on the same network opens the right page (`PUBLIC_APP_URL` must be the laptop's LAN IP, SDLC §19).

- **P1 exit check (2026-11-16), passed.** Exit criteria from SDLC §20: "Admin logs in, creates a room and asset, prints its QR; permission tests pass". Checked on `main` from test results and code only, no browser run.
  - **Commands (on mains power, from `D:\smart-campus`):** root `npm test` passes (server 175 tests in 18 suites, client 236 tests in 9 files); `npm run lint`, `prettier --check .` and `npm run build` are clean.
  - **Admin logs in:** `auth.test.js` (server) and `auth.test.jsx` (client) pass.
  - **Creates a room and an asset:** the create tests in `rooms.test.js` and `assets.test.js`, and the client `locations.test.jsx` and `assets.test.jsx` pass.
  - **Prints its QR:** `qr.test.js` (API) and `qrSheet.test.jsx` (page and print CSS) pass; the route `/admin/qr-sheet/:blockId` exists. The printed look and a phone scan stay manual checks (see P1-T6).
  - **Permission tests:** `masterDataAccess.test.js`, `qr.test.js` and `auth.test.js` cover 401 without login and 403 for a technician; QR and master-data routes use `requireRole('ADMIN')`.
  - **Still not done in P1:** HawkScan (see Known issues).

- **P2-T1 · Rule services (2026-11-16), done.** [PR #14](https://github.com/JatinKumarrrr/smart-campus/pull/14) was reviewed and merged.
  - **Server only, pure functions, no Prisma:** `services/priorityService.js` `computePriority(issueType, criticality)` (§14.1), `services/slaService.js` `dueAt(priority, from)` (§14.2), `services/ticketStateMachine.js` with the §9 table as a frozen `transitions` map (assign, reject, merge, reassign, start, resolve, close, reopen) and `assertTransition({ ticket, action, to, actor, input })`. Every number comes from `rules.js`.
  - **`action` added to the card's signature (approved):** reject and merge both go SUBMITTED → REJECTED. `to` must still match the row.
  - **Errors:** unknown action or wrong `to` → 409 INVALID_TRANSITION; wrong role, technician not assigned, NO_FAULT_FOUND by a non-admin → 403 FORBIDDEN; wrong state → 409 INVALID_TRANSITION; missing or invalid input (technicianId, reason ≥ 5, targetTicketId, comment, priority, log) and NOT_FIXED resolve → 400 VALIDATION_ERROR with `details`. See [decision 0010](decisions/0010-rule-services.md).
  - **Not used by any route yet.** P2-T5 adds the database checks (technician exists, merge target open on the same asset), side effects and event rows.
  - **No package, schema, route or rules.js change.**
  - **Verified:**
    - Root server suite passes: 279 tests in 21 suites (104 new: priority 27, SLA 7, state machine 70, with 19 allowed and 48 forbidden-transition tests, one of which checks all 40 wrong-state combinations). `npm run lint` and `prettier --check .` clean. Client unchanged, not re-run.
    - **Deliberate break:** letting a technician reject made 3 tests fail ("has exactly the 8 rows of the §9 table", "technician rejects", "a technician who may never do an action gets 403 even in the wrong state"). The file was restored and all tests pass again. The first try showed "technician rejects" passing for the wrong reason (unassigned ticket), so the three admin-only role rows now use a ticket assigned to that technician.
  - **Not done this card (skipped by the project owner):** HawkScan and headless browser runs.

- **P2-T2 · Public read endpoints (2026-11-16), done.** [PR #15](https://github.com/JatinKumarrrr/smart-campus/pull/15) is open for review.
  - **First commit on the branch:** the project owner's CLAUDE.md edit (no-quiz rule), alone.
  - **Endpoints (SDLC §15), no login:** `GET /api/public/rooms/:qrToken` (room, block, assets with `openIssueCount`), `GET /api/public/assets/:qrToken` (asset, room, block, open tickets: reference, issue type, status, createdAt), `GET /api/public/search?q=` (asset code, room number, block code or name; max 20), `GET /api/public/duplicate-check?assetId=&issueType=` (`suggestedTicket` + `otherOpenIssues`).
  - **Rules:** RETIRED assets, inactive rooms and **rooms in inactive blocks** (approved assumption) are hidden: 404 by token or id, left out of search. Bad token, `q` or query → 400. No reporter data in any response. No rate limit on these GETs (approved). See [decision 0011](decisions/0011-public-read-endpoints.md).
  - **`services/duplicateService.js`** `findDuplicates(db, { assetId, issueType })` follows §14.3 with `DUPLICATE_CANDIDATE_STATUSES` and `OPEN_STATUSES` from `rules.js`. It takes the Prisma client or a transaction, so P2-T3 can reuse it.
  - **Also added:** `createTicket` and `createReport` test factories.
  - **No package, schema, route-name or rules.js change.**
  - **Verified:**
    - Server suite passes: 328 tests in 23 suites (49 new: 43 in `tests/api/public.test.js`, 6 in `tests/unit/duplicateService.test.js`). `npm run lint` and `prettier --check .` clean. Client unchanged, not re-run.
    - curl against a running server with seeded data: search `AC-32-204-01` → 1 asset; its asset page and duplicate-check → 200 with no open tickets; search `32` → 20 results (capped); unknown room token → 404; bad token → 400 with a `qrToken` field message; empty `q` → 400.
  - **Not done this card (skipped by the project owner):** the deliberate code-break step, headless browser runs and **HawkScan**.

## Decisions and assumptions
None of these change a LOCKED decision.
- **ESLint 9, not 10.** `eslint-plugin-react` does not support ESLint 10 yet. Revisit when it does.
- **Client packages and versions are recorded in [decision 0002](decisions/0002-client-tooling.md).** This covers the seven approved packages outside SDLC §12, and why `react-router-dom` stays on 7 and `jsdom` on 29.
- **`eslint-plugin-react` is installed. `eslint-plugin-react-hooks` is deferred** by the project owner's decision, so ESLint does not check how hooks are used. `react/prop-types` is off. See decision 0002.
- **Auth details and seed v1: [decision 0004](decisions/0004-auth-and-seed-v1.md).** Cookie `sc_token`, `requireAuth` reloads the user, asset type → department mapping, seed script runs with `node`.
- **Master data API and seed v1 part 2: [decision 0005](decisions/0005-master-data-and-seed-v1-part-2.md).** Fixed-seed qrTokens for seeded rows only, no deactivate for asset types, self-lockout guard, unique values → 409.
- **QR endpoints: [decision 0006](decisions/0006-qr-generation.md).** Admin only, block sheet leaves out inactive rooms and retired assets, no `qrToken` in the sheet.
- **Client auth: [decision 0007](decisions/0007-client-auth.md).** Session from `/auth/me` in the Query cache, role list per route, 401 interceptor clears the user, admin may open `/tech`, sidebar hides links by role.
- **Admin master-data screens: [decision 0008](decisions/0008-admin-master-data-screens.md).** Technicians may read the asset list (search and status filters only), API field errors shown on fields (409 → "Already exists."), PATCH sends only changed fields, filters in the URL, dropdowns load up to 100 rows.
- **QR print sheet: [decision 0009](decisions/0009-qr-print-sheet.md).** StaffShell hides its sidebar, top bar and footer when any staff page is printed; print colours come from `theme.app.print`; the localhost warning also covers 127.x, 0.0.0.0 and ::1.
- **Public read endpoints: [decision 0011](decisions/0011-public-read-endpoints.md).** Inactive blocks hide their rooms and assets; no rate limit on public GETs; `duplicateService` takes a client or transaction; search returns asset `qrToken`.
- **Rule services: [decision 0010](decisions/0010-rule-services.md).** `assertTransition` takes an `action` (reject and merge share SUBMITTED → REJECTED); 403 before 409; all input problems in one 400; database checks and side effects left for P2-T5.
- **Design system: [decision 0003](decisions/0003-design-system.md).** DESIGN.md overrides SDLC §17 "Design rules". Every colour lives in `client/src/theme.js`, and an ESLint rule blocks hex/rgb/hsl strings elsewhere in `client/src`.
- **`/styleguide` is the only added route.** It is approved, open, inside StaffShell and not in the sidebar.
- **Shells are told apart in tests by `data-testid`** (`public-shell`, `staff-shell`), not by header text.
- **Client tests fake only the API call.** They render the real routes in `MemoryRouter` and check them against a list written by hand in the test file.
- **Root `npm run lint` is `eslint .`.** It covers both workspaces and the root files using the root `eslint.config.js`.
- **Prettier `endOfLine: auto`.** Needed because Git uses `autocrlf=true` on the Windows machine.
- **`docs/` and `CLAUDE.md` are in `.prettierignore`.** Prettier does not reformat them.
- **Local database login is `postgres` / `postgres`.** Local-only Docker default, approved for this card. `JWT_SECRET` and `SEED_PASSWORD` stay `CHANGE_ME` in `.env.example`.
- **Port 5432 stays as locked.** The Windows service `postgresql-x64-18` also uses 5432, so it was stopped and set to Manual startup on the dev machine.
- **Prisma is pinned to 6.19.3.** An implementation decision, not a locked version. See [decision 0001](decisions/0001-prisma-6-and-env-loading.md).
- **Root `npm run migrate` runs Prisma from the root**, so Prisma finds the root `.env` without adding `dotenv`. The `migrate` script in `server/package.json` was removed. See decision 0001.
- **The server loads `.env` with Node's `process.loadEnvFile()`.** Variables already set in the environment win. See decision 0001.
- **Health returns `500 INTERNAL` when the database is down**, because 503 is not in the SDLC §15 code list. See decision 0001.
- **`details` is always present in error responses**, as `[]` when empty, so the shape never changes.
- **A local `.env` was created on the dev machine** with generated development-only values. It is git-ignored. Each developer creates their own.

## Known issues
- **For P5-T1 (security sweep):** consider a light rate limit on `GET /api/public/search` and `GET /api/public/duplicate-check` before deployment. They have no limit for now (decision 0011).
- **Deployment items for P5-T3:** set Express `trust proxy` (Render sits behind a proxy; without it the login rate limiter sees one IP for everyone); Express must serve `client/dist` with SPA fallback; the Render build runs `npm ci && npm run build && npx prisma migrate deploy`; `NODE_ENV=production` must be set. The root `postinstall` runs `prisma generate`, so it must work on the build machine.
- **Scripts that do not work yet:** `smoke` calls code that a later card adds. `scripts/smoke.js` does not exist yet. `npm start` runs the API only, and does not serve `client/dist` yet.
- **Node minimum for client tests is 22.13.** The root `engines` field still says `>=22`. See decision 0002.
- **Drive-letter case on Windows:** when the shell's path is `d:\smart-campus` (lower case), Vitest loads twice and all client tests fail with "failed to find the current suite", and `npm install -w server` crashes inside npm. Run from `D:\smart-campus` (capital D) and both work.
- **Port conflict:** if `postgresql-x64-18` is started again, `npm run db:up` cannot bind port 5432. Stop that service first.
- **Init script runs once:** `docker/initdb/01-create-test-db.sql` runs only when the `pgdata` volume is new.
- **`npm audit` reports 23 warnings (3 low, 17 moderate, 3 high). None were force-fixed.** The count did not change in P0-T3, and none of the warnings name a package P0-T3 added.
  - The 3 high all trace to `deepmerge-ts`, inside the `prisma` CLI. The only fix offered is Prisma 7, a breaking change. See decision 0001.
  - The low and moderate warnings are in `jest` and `nodemon` packages, which are development only. The suggested fixes are breaking (for example `jest@25`, far older than the installed version).
- **Client bundle is about 906 kB (285 kB gzipped) after P1-T6** (898 kB after P1-T5). Vite warns above 500 kB. Code-splitting is left for P5 (decision 0003).
- **Staff top-bar search is a placeholder** until its card.
- **QR tests time out when the laptop runs on battery.** On 2026-11-16, on battery (66%), the CPU was heavily throttled (a simple loop took about 14 times longer than normal). 1–3 tests in `tests/api/qr.test.js` and `tests/unit/qr.test.js` then exceeded Jest's 5 s timeout. All 175 server tests pass with `--testTimeout=30000`. Run the suite on mains power; if it keeps happening, consider a longer timeout for the QR tests.
- **SDLC §7 permission matrix** should be updated to "View asset list and detail: Technician read-only" (decision 0008). The project owner will edit the report.
- **HawkScan has not been run.** The `hawk` CLI is not installed and `HAWK_API_KEY` is not set. No DAST scan result exists for this code.
- **ESLint 9.39.5 is marked as no longer supported by npm.** See the decision above.
- **Jest prints an `ExperimentalWarning` about VM Modules on each run.** This is expected. See decision 0001.
