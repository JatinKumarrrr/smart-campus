# 0001: Prisma 6.19.3 and loading the root `.env`

**Card:** P0-T2 · **Date:** 2026-11-05 · **Status:** Approved by the project owner, awaiting PR review

These are implementation decisions. SDLC §12 locks "PostgreSQL 16 via Prisma ORM" but no Prisma version, so 6.19.3 is **not** a locked version and can be changed by a later decision. No LOCKED decision changes here.

## 1. Pin Prisma to exactly 6.19.3

`prisma` and `@prisma/client` are installed at exactly 6.19.3, with no `^`.

- **Why not the newest?** The Playbook §4 schema must be copied exactly and uses `url = env("DATABASE_URL")`. As far as we know, Prisma 7 no longer accepts that line, which was not tested here. npm's `latest` tag is also a pre-release (`8.0.0-rc.30`).
- **Cost:** `npm audit` reports a high-severity warning for `deepmerge-ts`, used by `prisma` → `@prisma/config`. Its only offered fix is Prisma 7, a breaking change. The warning is in the CLI tool chain. `@prisma/client`'s runtime files do not reference `deepmerge-ts`, and our app does not use that package itself.
- **Revisit when:** a later card needs a newer Prisma, or a 6.x release fixes the warning.

## 2. Root `npm run migrate` runs Prisma from the repository root

| | Script |
| --- | --- |
| Planned in P0-T1 | `npm run migrate -w server`, which ran `prisma migrate dev` inside `server/` |
| Now | `prisma migrate dev --schema server/prisma/schema.prisma` |

- **Why:** Prisma looks for `.env` in the folder it runs from and beside the schema. Our only `.env` is at the root, so Prisma could not find it from `server/`.
- **Why not another package?** `dotenv` and `cross-env` are not on the SDLC §12 allowed list.
- **Also changed:** the `migrate` script in `server/package.json` was removed so there is only one way to run it. A new named migration is `npm run migrate -- --name <name>`.

## 3. The server loads `.env` with Node's `process.loadEnvFile()`

`server/src/config/env.js` loads the root `.env` if the file exists, then validates with Zod. Variables already set in the environment win, so tests and production settings are not overwritten. Production has no `.env` file.

## 4. Tests run through Node's experimental VM modules flag

The server test script is `node --experimental-vm-modules ../node_modules/jest/bin/jest.js --runInBand`, because the project uses ES modules. Jest cannot run ES modules without the flag, and `cross-env` is not allowed. Node prints an `ExperimentalWarning` on each run. This is expected.

## 5. `GET /api/health` returns 500 INTERNAL when the database is down

SDLC §19.4 requires 200 only when the database answers. A 503 is not in the locked code list in SDLC §15, so the failure uses `500 INTERNAL`.

## For later cards

The seed card will hit the same `.env` problem: `npm run seed` still runs `prisma db seed` inside `server/`. That card should use the same approach as decision 2.
