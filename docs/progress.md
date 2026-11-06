# Progress log

## Current status
Phase: P0 · Next card: P0-T3 (client skeleton). P0-T1 and P0-T2 are both awaiting review and merge.

**Temporary dependency:** `feat/P0-T2-server-skeleton` was branched from the unmerged `feat/P0-T1-monorepo-scaffold` at `a7cac43`, and PR #2 targets that branch, so that P0-T2 can continue before PR #1 is reviewed. P0-T2 cannot reach `main` until PR #1 is merged. Merge PR #1 with "Create a merge commit", not squash, so the P0-T2 history does not need rewriting. Then point PR #2 at `main` and remove this note.

## Awaiting review
These cards meet their acceptance checks but are not done under Playbook §11 until reviewed by the other developer and merged.
- **P0-T1 · Monorepo scaffold (2026-11-05).** [PR #1](https://github.com/JatinKumarrrr/smart-campus/pull/1) is open, with no review yet. npm workspaces (`client`, `server`), root scripts from Playbook §2, Docker Compose with postgres:16 (`smartcampus_dev`, `smartcampus_test`), `.env.example`, `.gitignore`, ESLint + Prettier, README skeleton. Verified: `npm install`, `npm run db:up` (container healthy, both databases exist) and `npm run lint` all succeed.
- **P0-T2 · Server skeleton and database (2026-11-05).** [PR #2](https://github.com/JatinKumarrrr/smart-campus/pull/2) is open, with no review yet, and targets the P0-T1 branch. Express app and server, Zod-validated env, Prisma schema copied unchanged from Playbook §4, migration `20261105004252_init`, `lib/` helpers, error handler with the SDLC §15 shape, `GET /api/health`, Jest + Supertest on `smartcampus_test`, `resetDb` helper. Verified: `init` applied to empty `smartcampus_dev` and `smartcampus_test` (10 locked tables each, neither database needed a reset), server test suite passes (21 tests in 4 suites), health and 404 checked against a running server, `npm run lint` and `prettier --check .` are clean. Root `npm test` does not fully pass yet; see Known issues.

## Decisions and assumptions
None of these change a LOCKED decision.
- **ESLint 9, not 10.** `eslint-plugin-react` does not support ESLint 10 yet and is needed in P0-T3. Revisit when it does.
- **React lint plugins wait for P0-T3.** `eslint-plugin-react` and `eslint-plugin-react-hooks` are added when React exists.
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
- **Root `npm test` exits with an error:** the server suite passes, then the client step fails with `'vitest' is not recognized`, because Vitest is not installed yet. Until the client has its test tooling, use `npm test -w server`.
- **Scripts that do not work yet:** root `dev` (needs the client from P0-T3), `seed`, `build` and `smoke` call code or tools that later cards add. `scripts/smoke.js` does not exist yet. `npm run dev -w server` and `npm start` run the API only.
- **`npm run seed` will need the same `.env` fix as `migrate`** when the seed card adds it. See decision 0001.
- **Port conflict:** if `postgresql-x64-18` is started again, `npm run db:up` cannot bind port 5432. Stop that service first.
- **Init script runs once:** `docker/initdb/01-create-test-db.sql` runs only when the `pgdata` volume is new.
- **`npm audit` reports 23 warnings (3 low, 17 moderate, 3 high). None were force-fixed.**
  - The 3 high all trace to `deepmerge-ts`, inside the `prisma` CLI. The only fix offered is Prisma 7, a breaking change. See decision 0001.
  - The low and moderate warnings are in `jest` and `nodemon` packages, which are development only. The suggested fixes are breaking (for example `jest@25`, far older than the installed version).
- **HawkScan has not been run.** The `hawk` CLI is not installed and `HAWK_API_KEY` is not set. No DAST scan result exists for this code.
- **ESLint 9.39.5 is marked as no longer supported by npm.** See the decision above.
- **P0-T3 lint:** until the React plugin is added, ESLint would wrongly report components used only in JSX as unused.
- **Jest prints an `ExperimentalWarning` about VM Modules on each run.** This is expected. See decision 0001.
