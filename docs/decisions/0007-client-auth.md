# 0007: Client auth, protected routes and role redirects

**Card:** P1-T4 · **Date:** 2026-11-15 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. No package, route, schema or rule was added. The server is unchanged; this card only reads `GET /api/auth/me` (decision 0004).

## 1. Who is signed in: one cached `/auth/me` call

`AuthProvider` (`client/src/context/AuthContext.jsx`) runs a TanStack Query call for `GET /api/auth/me`, so no new state library is needed. The cookie is httpOnly, so the page cannot read it and must ask the server.

- `status` is `loading`, `authed`, `guest` or `error`.
- A 401 from `/me` means "guest", a normal answer. Any other failure (server down) is `error`, and protected pages show "Can't check your session" with a Try again button instead of sending the user to `/login`.
- `login()` puts the returned user into the cache. `logout()` calls the API, then clears the cached user and every other cached query, only after the API call succeeds. If the logout call fails, the user stays signed in and the menu says so, because the cookie is still valid on the server.
- Refreshing a staff page re-runs `/me`, so the session survives. While it runs, protected pages show a skeleton, never a flash of the login page.

## 2. The 401 interceptor

`onSessionExpired(handler)` in `client/src/api/client.js` adds an Axios response interceptor. On a 401 from any call **except** `/auth/login`, `/auth/me` and `/auth/logout` (where a 401 is an expected answer), it calls the handler. `AuthProvider` registers a handler that sets the cached user to `null`.

Protected pages then redirect to `/login` by themselves, because the user is gone. Public pages are not affected. There is no `window.location` jump and no router code inside the interceptor.

## 3. Who may open what

`ProtectedRoute` takes a list of roles. The list sits next to each path in `routes.jsx`.

| Routes | Roles |
| --- | --- |
| `/admin`, `/admin/tickets`, `/admin/locations`, `/admin/settings`, `/admin/qr-sheet/:blockId` | ADMIN |
| `/tech` | ADMIN, TECHNICIAN (an admin may act on technician tickets, SDLC §7) |
| `/tickets/:id`, `/assets`, `/assets/:id` | ADMIN, TECHNICIAN |
| `/styleguide` | everyone (decision 0003) |

- Not signed in: redirect to `/login`, remembering the page in router state (`from`).
- Signed in with the wrong role: redirect to the user's own home page (`/admin` for an admin, `/tech` for a technician). A technician opening `/admin` lands on `/tech`.
- This is only for the screen. The server still checks the role on every request (SDLC §7).

## 4. After login

- An admin goes to `/admin`, a technician to `/tech`.
- If the user was sent to `/login` from a page, they go back there. `safeInternalPath` only follows paths that start with a single `/`, so a crafted link cannot send people to another site. If they may not open that page, `ProtectedRoute` sends them to their home page.
- A signed-in user who opens `/login` is sent on at once.

## 5. Login page and header

- Errors show the server's `error.message` as-is (`Invalid email or password.`, the 429 rate-limit text). With no answer at all, a friendly "Can't reach the server" message is shown.
- Empty fields are caught in the browser before any request.
- The staff user menu shows name, email, role and department, and has Log out. On `/styleguide` with nobody signed in, it offers "Staff login".
- The sidebar hides links the role cannot open (`STAFF_NAV` has a `roles` list per link). With nobody signed in (`/styleguide`) all links show, as before.
- On phones the user menu stays in the top bar, so Log out is reachable without the drawer.

## 6. Not done here

- The server is unchanged, so a deactivated user's old token fails on the next call (decision 0004 §4) and the interceptor then signs the browser out.
- No "remember me" or password reset: not in the SDLC.
