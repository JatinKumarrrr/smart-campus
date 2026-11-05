# Smart Campus Infrastructure & Maintenance Intelligence Platform

A web platform for reporting, routing and tracking campus maintenance issues through QR codes, with
staff workflows and asset intelligence.

## Status

Early setup. The server skeleton, database and client skeleton are in place. The client has
placeholder pages only, and staff pages are not protected until login is added in P1-T4. Today these
work: `npm install`, `npm run db:up`, `npm run migrate`, `npm run dev`, `npm test`, `npm run lint`,
`npm run build` and `npm start` (API only). The other scripts start working as later task cards add
the code they call. See [docs/progress.md](docs/progress.md).

## Prerequisites

- Node.js 22 LTS, version 22.13 or newer
- Docker Desktop, running
- Port 5432 free for PostgreSQL

## Setup

```bash
git clone <repo> && cd smart-campus
cp .env.example .env          # fill JWT_SECRET, SEED_PASSWORD
npm install
npm run db:up
npm run migrate
npm run seed
npm run dev
```

## Scripts

Run these from the repository root.

| Script            | Does                                                     |
| ----------------- | -------------------------------------------------------- |
| `npm run db:up`   | Start PostgreSQL with Docker Compose                     |
| `npm run dev`     | Server (nodemon, port 4000) and client (Vite, port 5173) |
| `npm run migrate` | `prisma migrate dev` on the server schema                |
| `npm run seed`    | `prisma db seed`                                         |
| `npm test`        | Server Jest suite, then client Vitest                    |
| `npm run lint`    | ESLint both workspaces                                   |
| `npm run build`   | Build client into `client/dist`                          |
| `npm start`       | Production: Express serves the API and `client/dist`     |
| `npm run smoke`   | Hits health, login and a public room page on `SMOKE_URL` |

## Environment variables

`.env.example` lists every variable. Never commit `.env`.

| Variable         | Purpose                                           |
| ---------------- | ------------------------------------------------- |
| `DATABASE_URL`   | PostgreSQL connection string                      |
| `JWT_SECRET`     | At least 32 random characters                     |
| `PUBLIC_APP_URL` | Base URL encoded in QR codes, e.g. the Render URL |
| `PORT`           | Server port (default 4000)                        |
| `NODE_ENV`       | development, test or production                   |
| `SEED_PASSWORD`  | Password for all seeded demo accounts             |
| `UPLOAD_DIR`     | Photo folder (stretch)                            |

## Databases

Docker Compose creates `smartcampus_dev` and `smartcampus_test`. The test database is created by
[docker/initdb/01-create-test-db.sql](docker/initdb/01-create-test-db.sql), which runs only when the
`pgdata` volume is first created.

## Testing

Start PostgreSQL with `npm run db:up`, then run the server tests:

```bash
npm test -w server
```

Tests always use `smartcampus_test`, whatever `DATABASE_URL` says in `.env`. Pending migrations are
applied to it automatically before the run. The `resetDb` test helper empties tables and refuses to
run on any other database.

Root `npm test` also runs the client tests, which cannot run until the client test tools are added.

## Deployment

To be completed in a later card.

## Backup and restore

To be completed in a later card.
