# 0005: Master data API and seed v1 part 2

**Card:** P1-T2 · **Date:** 2026-11-15 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Routes are exactly the SDLC §15 "Admin master data" list, the response shape is unchanged, and the schema is unchanged.

## 1. qrTokens: random from the API, fixed-seed in the seed only

- **Rooms and assets created through the API** get a fully random token from nanoid `customAlphabet` (crypto random): 10 characters from `23456789abcdefghjkmnpqrstuvwxyz` (no `0 1 i l o`), about 49 bits. The API never accepts a token in the body (strict bodies → 400) and never changes it on update. Code: `server/src/lib/qrToken.js`.
- **Seeded rooms and assets only** use nanoid `customRandom` fed by a fixed-seed generator (FNV-1a hash of `smart-campus-seed-v1:<key>` → mulberry32). The key is `room:<block>-<number>` or `asset:<assetCode>`, so a token depends only on its row. A full reset and reseed gives the same tokens, so printed demo QR stickers keep working (SDLC §19.3 "deterministic with a fixed random seed", §19.5 reseed the day before).
- **Trade-off:** seeded tokens can be recomputed by anyone with the repository. They are synthetic demo data, and a token only opens the public report page. Real deployments would create rooms and assets through the API, which uses random tokens.
- A random-token collision would hit the unique index and return 409. At 49 bits this is not expected to happen.

## 2. Asset types have no deactivate

The locked schema has no `isActive` on `asset_types`, so `/api/asset-types` offers list, create and update only. Sending `isActive` returns 400.

## 3. Self-lockout guard on users

An admin cannot set `isActive: false` on their own account or change their own `role`; both return **409 CONFLICT**. Sending their current role unchanged is allowed. This rule is not in the SDLC; it keeps the person making the change able to log in.

## 4. Other choices

- **Asset code:** when `assetCode` is missing, the server suggests `<prefix>-<block>-<room>-<nn>`, where `nn` is one more than the highest number in use for that base, padded to 2 (`-01`, `-02`, … `-100`). Moving an asset to another room or type does not change its code. Two creates at the same moment can pick the same code; the second gets 409 and is retried. Block codes and room numbers are letters and digits only (no `-`), so codes stay readable.
- **Unique values → 409 in one place:** the error handler maps Prisma `P2002` to `409 CONFLICT` with `details: [{ field, message: "Already in use." }]`, and `P2025` (row vanished before an update) to 404.
- **Unknown ids:** an id in the URL that does not exist → 404; an id in the body (`blockId`, `roomId`, `assetTypeId`, `departmentId`) that does not exist → 400 on that field.
- **Strict bodies:** unknown fields → 400. An empty PATCH → 400. Query strings are not strict.
- **`validate` middleware:** body → `req.validated` (unchanged), query → `req.validatedQuery`, params → `req.validatedParams`. Express 5 does not let code replace `req.query`.
- **Lists:** `page` (default 1), `pageSize` (default 20, max 100), `meta: { page, pageSize, total }`. Inactive and retired rows are included. Filters: rooms `blockId`; assets `blockId`, `roomId`, `assetTypeId`, `status`, `q` (code or name, case-insensitive); users `role`, `departmentId`.
- **Asset responses:** `installedOn` and `warrantyUntil` as `YYYY-MM-DD`, `replacementCost` as a number (or null), `nextServiceDue` computed from `lastServicedAt + serviceIntervalDays` and never stored.
- **Create returns 201**; list, get and update return 200.
- **Inactive rooms and blocks are not blocked** from receiving new assets or rooms. P2 decides what public pages show for inactive rows.
- **Controllers and routes:** the six resources share one controller factory (`controllers/masterDataController.js`) and one routes file (`routes/masterData.js`), because their actions are identical. The plan listed one controller and one routes file per resource; this replaces them.
  - **The shared controller holds no business rules.** It reads the validated input, calls the service it was given, and sends `{ data }` (201 on create). The routes file gives each resource its own validators and its own service.
  - **Resource rules live in that resource's service** (Playbook §1 rule 6):
    - `usersService.js`: password hashing on create and on a password reset; a technician must have a department (checked on the result after the change); the self-lockout guard.
    - `assetsService.js`: asset code suggestion (the pure function is `assetCode.js`), random `qrToken`, and the computed `nextServiceDue`.
    - `roomsService.js`: random `qrToken`.
    - `assetTypesService.js`, `roomsService.js`, `assetsService.js` and `usersService.js`: checks that ids sent in the body exist.
  - A resource that later needs different behaviour gets its own controller function, rather than a branch inside the shared one.

## 5. Seed v1 part 2

- Blocks 32 and 33; floors 1–3; rooms x01–x04 per floor (101–104, 201–204, 301–304): 24 rooms.
- Three assets per room by position, 72 in all, every type used: x01 Computer lab (AC, PC, PRJ), x02 Classroom (FAN, LGT, PRJ), x03 Classroom (FAN, SB, FUR), x04 Staff room (AC, WC, PLB). Room 204 in block 32 holds **AC-32-204-01** for the planted risk case (P3).
- Criticality, replacement cost, service interval, warranty and install dates are fixed per type (synthetic, in `ASSET_PROFILES`). `lastServicedAt` uses fixed dates from 2026-08-01.
- Upserts by block `code`, room `(blockId, number)` and `assetCode`. Running it again rewrites the seeded fields of seeded rows (including `status` and `lastServicedAt`) back to the seed values and leaves other rows alone. Postgres upserts use up sequence numbers, so ids can have gaps.

## Package

`nanoid` **5.1.16**, exact, server only (SDLC §12 allows it). Version 6.0.2 exists; 5.x was the approved plan, and an upgrade is not needed for these two functions.
