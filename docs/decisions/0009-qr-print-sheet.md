# 0009: QR print sheet

**Card:** P1-T6 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Client only: the server, schema, routes and packages are unchanged. The page reads `GET /api/blocks/:id/qr-sheet` exactly as decision 0006 describes it.

## 1. The page (`/admin/qr-sheet/:blockId`, Admin only)

- Header (screen only): title "Print QR sheet", **Back to locations** (`/admin/locations`) and **Print** (`window.print()`). Print is disabled while loading, on an error and when the block has no active rooms.
- The sheet: block name, then "Block 32 · 12 rooms · 36 assets", then one section per room ("Room 32-204 · Staff room", "Floor 2"). Each section has the room's own card first, then one card per asset. Rooms and assets keep the API's order (floor, room number, asset code).
- Each card: the QR image (always on white), "Room" or "Asset", the room name (`<block code>-<number>`) or asset code, the room label or asset name, and "Scan to report a problem".
- States: skeleton while loading; "No QR codes to print" with a link to Locations when the block has no active rooms; "Block not found" for 404 and 400 (an id that is not a number); "Couldn't load the QR sheet" with Try again for anything else.

## 2. PUBLIC_APP_URL warning

`client/src/lib/urls.js` `isLocalUrl(url)` is true for `localhost` (and `*.localhost`), `127.x.x.x`, `0.0.0.0` and `[::1]`. A phone cannot open any of these, so this is a little wider than "contains localhost". When the first code's URL is local, the page shows a warning (screen only): set `PUBLIC_APP_URL` to the laptop's network address or the deployed URL, restart the API and reload.

## 3. Printing

- **StaffShell hides its sidebar, top bar and footer in print** and removes the page padding (`displayPrint: 'none'`). This applies to every staff page, so printing any staff page prints only the page itself.
- **The QR sheet page** adds `@page { size: A4; margin: 10mm }` (only while it is open, through `GlobalStyles`) and hides its header, buttons and warning.
- **Layout on paper:** 4 cards per row, each QR 36 mm, about 16 codes per A4 page. Cards have `break-inside: avoid`, so a code never splits across pages; room headings have `break-after: avoid`, so a heading does not end a page alone.
- **Colours:** new `theme.app.print` tokens in `client/src/theme.js` (`PRINT`: paper `#FFFFFF`, ink `#000000`, muted `#3F4558`, border `#9AA0B4`). They are the same in light and dark mode, so a dark screen still prints black on white. No shadows in print. A theme test checks the muted text meets WCAG AA on paper.

## Not checked by automated tests

jsdom cannot print or scan. The print preview (Ctrl+P) and scanning a printed code with a phone on the same network are manual checks for the project owner.
