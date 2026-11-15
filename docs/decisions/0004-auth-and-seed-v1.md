# 0004: Staff authentication details and seed v1 part 1

**Card:** P1-T1 · **Date:** 2026-11-15 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. The locked auth design (SDLC §16, Playbook P1-T1) is followed as written: bcryptjs cost 10, JWT HS256 in an httpOnly SameSite=Lax cookie (Secure in production), 8 h expiry, `requireAuth` + `requireRole`, login rate limit from `rules.js`.

## 1. Asset type → department mapping (seed)

| Prefix | Asset type | Department |
| --- | --- | --- |
| AC | Air conditioner | HVAC |
| FAN | Ceiling fan | ELEC |
| LGT | Light fitting | ELEC |
| PRJ | Projector | IT |
| PC | Desktop PC | IT |
| SB | Smart board | IT |
| WC | Water cooler | PLUMB |
| PLB | Plumbing fixture | PLUMB |
| FUR | Furniture | CIVIL |

SDLC §13 lists the prefixes but not the routing. This mapping drives auto-routing in P2, so later cards must use it. The asset type names are synthetic.

## 2. `npm run seed` runs `node server/prisma/seed.js` from the root

The Playbook says `prisma db seed`. That command needs a `package.json#prisma.seed` entry, which Prisma 6.19 marks as deprecated, and it runs inside `server/` where it cannot find the root `.env` (decision 0001 §2). The seed imports `server/src/config/env.js`, which loads the root `.env`. The `seed` script in `server/package.json` was removed so there is only one way to run it.

The seed upserts by unique key (department `code`, asset type `codePrefix`, user `email`), so running it again changes nothing except re-hashing the demo passwords from `SEED_PASSWORD`. It stops with an error if `SEED_PASSWORD` is not set; there is no default password.

## 3. Cookie name `sc_token`

The SDLC names no cookie. `sc_token`, path `/`, Max-Age 8 h. Logout clears it with the same options.

## 4. `requireAuth` reloads the user on every request

After checking the JWT, `requireAuth` reads the user from the database and rejects a deleted or inactive user with 401. Deactivating a user takes effect at once instead of after up to 8 h. Cost: one small query per staff request. `req.user` is the actor `{ id, role, departmentId }` from the database row, never from the request body.

## 5. Same answer for every failed login

Unknown email, wrong password and inactive user all return the same 401 body (`Invalid email or password.`). Each path runs exactly one bcrypt comparison: an unknown email is compared against a dummy hash made at startup, and an inactive user's password is still checked before the 401. Tests check the call count, not wall-clock time, to stay stable.

## 6. Small implementation choices

- `server/src/lib/passwords.js` holds the bcrypt cost and is the only place that calls bcryptjs (service and seed both use it).
- The login limiter uses an exported `MemoryStore`, so tests can empty it between tests. Limits come from `RATE_LIMITS.login` in `server/src/config/rules.js` (copied unchanged from Playbook §5).
- Logout does not require a login and always returns 200, so a second logout is harmless.
- `GET /api/auth/me` and login return `{ id, name, email, role, department: { id, code, name } | null }`. `passwordHash` is never selected.

## For later cards

- **P5-T3:** set Express `trust proxy` on Render. Without it, the rate limiter sees the proxy's IP and every user shares one login limit.
- **P1-T4:** the client reads `/api/auth/me` for `AuthContext`; the cookie is not readable from JavaScript, by design.
