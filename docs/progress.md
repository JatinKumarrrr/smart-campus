# Progress log

## Current status
Phase: P0 · Next card: P0-T2

## Completed cards
- **P0-T1 · Monorepo scaffold (2026-11-05).** npm workspaces (`client`, `server`), root scripts from Playbook §2, Docker Compose with postgres:16 (`smartcampus_dev`, `smartcampus_test`), `.env.example`, `.gitignore`, ESLint + Prettier, README skeleton. Verified: `npm install`, `npm run db:up` (container healthy, both databases exist) and `npm run lint` all succeed.

## Decisions and assumptions
None of these change a LOCKED decision.
- **ESLint 9, not 10.** `eslint-plugin-react` does not support ESLint 10 yet and is needed in P0-T3. Revisit when it does.
- **React lint plugins wait for P0-T3.** `eslint-plugin-react` and `eslint-plugin-react-hooks` are added when React exists.
- **Root `npm run lint` is `eslint .`.** It covers both workspaces and the root files using the root `eslint.config.js`.
- **Prettier `endOfLine: auto`.** Needed because Git uses `autocrlf=true` on the Windows machine.
- **`docs/` and `CLAUDE.md` are in `.prettierignore`.** Prettier does not reformat them.
- **Local database login is `postgres` / `postgres`.** Local-only Docker default, approved for this card. `JWT_SECRET` and `SEED_PASSWORD` stay `CHANGE_ME` in `.env.example`.
- **Port 5432 stays as locked.** The Windows service `postgresql-x64-18` also uses 5432, so it was stopped and set to Manual startup on the dev machine.

## Known issues
- **Scripts that do not work yet:** `dev`, `migrate`, `seed`, `test`, `build`, `start` and `smoke` call code or tools that later cards add. `scripts/smoke.js` does not exist yet.
- **Port conflict:** if `postgresql-x64-18` is started again, `npm run db:up` cannot bind port 5432. Stop that service first.
- **Init script runs once:** `docker/initdb/01-create-test-db.sql` runs only when the `pgdata` volume is new.
- **`npm audit`:** 2 moderate warnings from `minimatch` inside `nodemon` (development only). The suggested `--force` fix downgrades `nodemon` and is marked breaking, so it was not applied.
- **ESLint 9.39.5 is marked as no longer supported by npm.** See the decision above.
- **P0-T3 lint:** until the React plugin is added, ESLint would wrongly report components used only in JSX as unused.
