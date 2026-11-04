# Smart Campus Infrastructure & Maintenance Intelligence Platform

A web platform for reporting, routing and tracking campus maintenance issues through QR codes, with
staff workflows and asset intelligence.

## Status

Early setup. The monorepo scaffold is in place, but the server and client have no code yet, so only
`npm install`, `npm run db:up` and `npm run lint` work today. The other scripts start working as
later task cards add the code they call. See [docs/progress.md](docs/progress.md).

## Prerequisites

- Node.js 22 LTS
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
| `npm run migrate` | `prisma migrate dev` in server                           |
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

To be completed in a later card.

## Deployment

To be completed in a later card.

## Backup and restore

To be completed in a later card.
