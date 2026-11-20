# 0024: Security sweep

**Card:** P5-T1 · **Date:** 2026-11-21 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. No schema, route path or `rules.js` change. Server only.

## 1. Helmet

| Package | Version | Where | Why |
|---|---|---|---|
| `helmet` | 8.3.0 (exact) | server, runtime | Listed in SDLC §12 and NFR-03, but no card had installed it yet. 8.3.0 was released on 12 Jul 2026. It appears in no `npm audit` warning, and the total is still 23. |

- `app.use(helmet(...))` is the **first** middleware in `app.js`, so every response gets the headers, including 404s and errors. Helmet also removes `X-Powered-By: Express`.
- Helmet's defaults are kept, except that the CSP leaves out **`upgrade-insecure-requests`** (`contentSecurityPolicy.directives.upgradeInsecureRequests: null`). The SDLC §19 local demo fallback serves the app over plain `http://` on the laptop's LAN IP. That directive would make the browser request everything over `https://` and the page would break. Render serves HTTPS anyway, and helmet's `Strict-Transport-Security` header still keeps browsers on HTTPS there. Browsers ignore that header over plain http, so it does not affect the LAN fallback.
- Default CSP checked against what the client loads once Express serves it (P5-T3): Google Fonts (`style-src … https:`, `font-src … https:`), MUI/Emotion inline styles (`'unsafe-inline'` in `style-src`), QR codes as `data:` images (`img-src 'self' data:`), and the Vite bundle (`script-src 'self'`). All are allowed. If P5-T3 adds another origin, it must be added to the CSP.

## 2. Light rate limit on public reads

- **`publicReadLimiter`:** 60 requests per minute per IP, **one shared counter** across `GET /api/public/search`, `GET /api/public/duplicate-check` and `GET /api/public/track/:trackingCode`. Like the other limiters, it runs before validation, so invalid requests count too. 429 `RATE_LIMITED`, "Too many requests. Please try again later."
- The numbers live in `middleware/rateLimits.js` (`PUBLIC_READ_RATE_LIMIT`), not in `rules.js`, because `rules.js` is locked (as for feedback, decision 0013).
- **Why 60 a minute:** the search box is debounced, the report form calls duplicate-check when the issue type changes, and several phones on campus Wi-Fi can share one IP. At 60 a minute, guessing one of about 887 million tracking codes is not practical. This closes the P5-T1 items in decisions 0011 and 0013.
- **Not limited:** `GET /api/public/rooms/:qrToken` and `/assets/:qrToken`. A QR scan must always work, and their 10-character tokens are much harder to guess. Login, reports and feedback keep their own limiters.
- **For P5-T3:** without Express `trust proxy`, every request behind Render's proxy looks like one IP, so every limiter would be shared by all users. This is already in Known issues.

## 3. Input checks

- Every controller reads only `req.validated`, `req.validatedQuery` and `req.validatedParams`. A static test now fails if any controller or service reads `req.body`, `req.query` or `req.params`.
- `validate()` tags its middleware with `validates = 'body' | 'query' | 'params'` (additive, no behaviour change). The route sweep uses the tag to check that every route with a URL param has a params validator, and that every POST and PATCH has a body validator. Logout is the only exception: it reads no body.
- Login email now has `.max(200)`, the same cap as on users.

## 4. Permission and privacy sweeps (tests only)

- `tests/helpers/routeList.js` lists every route of the real app. Express 5 does not remember the path a router was mounted at, so the helper wraps `Router.prototype.use` to write it on each layer, then imports the app. This is test-only; app code is unchanged (option C, approved). Test files that use it must import the app through it.
- `tests/helpers/routeAccess.js` holds the hand-written `ROUTE_ACCESS` table (49 routes: `public`, `auth`, `staff`, `admin`). `securityRoutes.test.js` fails if a route is missing from the table, or if the table names a route that no longer exists. It then checks every route for no login (401), technician (403 on admin routes, never refused on staff/auth routes) and admin (never refused). It also checks that every GET leaves the database unchanged.
- `securityPrivacy.test.js` calls every public and technician route with real data and requires a 2xx. No response may contain a reporter's name, email or tracking code. The one exception: a reporter may see their own code on a route that takes it in the URL. A new public or technician route fails until it has a recipe in this file.
- **For P5-T5:** the card closes old RESOLVED tickets "on each ticket list request", so `GET /api/tickets` would write. P5-T5 must change the "GET routes only read" test on purpose and record why.

## 5. Not done

- **HawkScan was not run.** There is no `HAWK_API_KEY`, and the project owner skipped it.
- Malicious uploads (§16) are not applicable yet: photo upload is the P5-T2 stretch card.
