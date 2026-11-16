# 0015: Public pages

**Card:** P2-T6 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Routes, response shapes and `rules.js` are unchanged, and no package was added. One additive field was added to an existing response (section 1).

## 1. `qrToken` on room-page assets (server, additive)

The room page must link to something that survives a refresh and a pasted link. `/report/:assetId` cannot do that, because no public endpoint looks an asset up by number. The project owner chose **option C**:

- `GET /api/public/rooms/:qrToken` now sends `qrToken` for each asset. No new route. The room's own token and criticality are still not sent.
- Room-page cards link to `/a/:assetToken`. Find-page results already did (decision 0011 sends `qrToken` from search).
- The server test now checks the field, and that criticality and the room token are still absent. Decision 0011 has an addendum.
- An asset token only opens the same public asset page its printed QR code opens, so nothing new is exposed.

## 2. `/report/:assetId` is a fallback only

It shows "We need to know which asset this is" with buttons to Find an asset and Track a report. It never shows a form. `/a/:assetToken` is the real report form.

## 3. Report form

- **Sections:** 1 issue type, 2 description, 3 optional name and email. Below the `sm` breakpoint (600 px) one section shows at a time with Back and Next and a "Step n of 3" bar; from `sm` up all three show. Each Next checks only its own section. A server error on a field in an earlier section sends the reporter back to that section.
- **Issue tiles** are real radio buttons (arrow keys and screen readers work) drawn as large tiles with icons, two per row at 360 px.
- **Duplicate panel:** after an issue type is chosen the page asks `duplicate-check` for that asset and type, every time, with no caching. If there is a `suggestedTicket`, the reporter must pick **Add my report to this ticket** (sends `linkToTicketId`) or **Report as a new problem** (omits it). The choice is stored with the ticket id it was made for, so it can never be applied to a different ticket. Changing the issue type clears it. `otherOpenIssues` are listed as information only. If the check fails, the form still works and says so.
- **The action button is disabled while the duplicate check runs**, so the reporter cannot send before seeing the panel.
- **A 400 on `linkToTicketId`** (the ticket stopped matching) clears the choice, asks again and shows "That ticket changed. Please check the option again." next to the choice.
- **Honeypot `website`:** a text input moved 10000 px off-screen, 1 px in size, `aria-hidden`, `tabIndex -1`, `autoComplete off`. It is deliberately not `display: none`, because some bots skip those. It is sent as an empty string. Known small risk: a browser that autofills it would get a 400 for a real person; `autoComplete="off"` makes that unlikely.
- **Sticky submit** is fixed to the bottom on phones (with the iOS safe-area inset and a spacer so it never covers a field) and an ordinary row from `sm` up. It reads "Sending…" and is disabled while the request runs; the fields are disabled too, and a second send is ignored.
- **Safety notice:** `ELECTRICAL_HAZARD` shows "keep away, tell a member of staff in person" under the tiles and again on the last section.
- **Browser checks** copy the server's limits (`lib/issueTypes.js` `REPORT_LIMITS`: description 10–500, name ≤ 100, email format and ≤ 254). The server checks again and its messages are shown on the same fields. 404 and 429 get friendly sentences.
- The labels in `lib/issueTypes.js` are a copy of the server's `ISSUE_LABELS`. A test fails if the two lists drift apart.

## 4. Tracking and confirmation

- The code is trimmed and upper-cased. A malformed code is rejected in the browser (and in the URL) without asking the server, using the same pattern as the server's `TRACKING_CODE_PATTERN`.
- **Stepper:** Submitted → Assigned → In progress → Resolved → Closed. Done steps show a tick, the current step is outlined and has `aria-current="step"`. A REJECTED ticket shows a notice instead of the stepper (the reason is in the history).
- **Fixed / Still broken** render only when the server's `feedbackAllowed` is true (not from the status text). The optional comment says "Only staff can read this", which matches decision 0013 (the comment is private). After a successful answer the page shows the server's returned view and a thank-you message. A 409 re-fetches the page and says it was just updated. 429 shows the friendly rate-limit sentence.
- "Target" (the `dueAt`) is hidden for CLOSED and REJECTED tickets.
- **Confirmation:** the reference and whether the report was linked come from router state, so a cold open (a pasted link) still works with just the code. Copy uses `navigator.clipboard`, with a textarea fallback for plain-http pages (a phone on the campus network).

## 5. Dates and times

Public pages show Asia/Kolkata with "IST" (`formatDateTimeIst`), whatever the device's time zone is. "3 days ago" style ages (`timeAgo`) are differences, so time zones do not matter. The staff pages are unchanged.

## 6. Fetching

`hooks/usePublic.js` wraps the calls. A 4xx answer is never retried (it cannot change); network and 5xx errors are retried once after 300 ms. The app-wide default would retry a 404 too, making "not found" pages slow.

## 7. Tests and the existing suite

- `client/src/publicPages.test.jsx` (60 tests): room, report form (duplicate panel, validation, sending, honeypot, hazard notice, phone sections, asset states), find, confirmation, tracking, the `/track` form, IST formatting and the issue-type list.
- Two older tests changed because the pages are no longer placeholders: `routes.test.jsx` (the public routes now render real pages from faked data) and `auth.test.jsx` (the find page's heading is "Find an asset").

## 8. Not done / for later

- Headless browser runs were skipped (project owner). The 360 px layout is built with narrow-first rules but **was not checked in a browser**; the owner should look at it on a phone.
- Photo upload is a stretch item and is not built.
