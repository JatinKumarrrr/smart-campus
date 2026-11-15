# 0008: Admin master-data screens and the technician asset list

**Card:** P1-T5 · **Date:** 2026-11-16 · **Status:** Approved by the project owner, awaiting PR review

This card builds `/admin/locations`, `/assets` and `/admin/settings`. One server rule changes (section 1), with the project owner's approval. No package, schema, route path or response shape changes.

## 1. Technicians may read the asset list (server change)

- `GET /api/assets` (the list, with its filters and paging) is now open to **ADMIN and TECHNICIAN**. Before, only admins could call it; technicians could already read one asset with `GET /api/assets/:id`.
- `POST /api/assets` and `PATCH /api/assets/:id` stay **Admin only** (403 for a technician). No login still gets 401.
- `GET /api/blocks`, `/api/rooms` and `/api/asset-types` stay **Admin only**. So a technician's `/assets` screen offers **search and status filters only**, and the client never calls those lists for a technician.
- **Why:** SDLC §17 #11 lists `/assets` as "Admin (Tech read-only)", and the project lead asked for a read-only asset list for technicians. The asset list only shows data that `GET /api/assets/:id` already shows a technician, one asset at a time.
- **Code:** `masterDataRouter` takes a `listAccess` option (default Admin only); the assets router passes the staff check. `server/tests/api/masterDataAccess.test.js` now checks technician list → 200, technician create/edit → 403, and no login → 401.
- **Report follow-up for the project owner:** SDLC §7's permission matrix says only "View asset detail and risk: Technician read-only". It should be updated to **"View asset list and detail: Technician read-only"** to match this decision and §17 #11.

## 2. Lists, filters and paging

- **TanStack Query** keys are `['master', resource, params]`. Any save refreshes every `master` list, so a renamed block shows up in the rooms and assets lists at once. Saving a user also refreshes `/auth/me`, so an admin who renames themself sees the new name in the header.
- Lists keep the previous page on screen while the next one loads (`keepPreviousData`), with a thin progress bar.
- **Filters, page, page size and the settings tab live in the URL** (`?status=RETIRED&page=2`, `?tab=users`), so a refresh or a shared link keeps them. Changes replace the history entry. A bad number in the link (`?page=abc`, `?pageSize=500`) falls back to the default instead of failing.
- Changing a filter goes back to page 1. Page sizes are 10, 20, 50 and 100 (the API maximum).
- Search waits 300 ms after typing stops (a small hand-written hook, no package).
- **Every list** shows a skeleton while loading, an empty state (a different one when filters match nothing, with Clear filters), and an error state with Try again.

## 3. Forms and API errors

- `formErrors()` in `client/src/api/masterData.js`:
  - **400:** each `details[].field` message is shown under that field, as the server wrote it.
  - **409 with a field:** "Already exists." under that field. A room's unique pair `(blockId, number)` is shown on **Number** only.
  - **An error that fits no field** (the self-lockout 409, "Send at least one field to change.", a 500, no network): the message shows at the top of the dialog.
- The browser checks only empty required fields and the 8-character password minimum, with friendly text. Everything else is left to the server, so the rules live in one place.
- **Edit sends only the fields that changed.** Save stays disabled until something changes, because the API rejects an empty PATCH. A cleared optional field is sent as `null`.
- **Asset code:** left empty on create, the server suggests one (decision 0005). On edit it is required.
- **Last serviced on** is a date input; it is sent as local midnight in ISO form.
- **Replacement cost** shows ₹, as in the SDLC report.

## 4. Deactivate, reactivate, retire

- **Deactivate** (blocks, rooms, departments, users) and **retire** (assets) ask first in `ConfirmDialog` (danger tone). If the server refuses, its message shows inside the dialog, using a new optional `error` prop on `ConfirmDialog` (existing uses are unchanged).
- **Reactivate** is one click with a success message, because it takes nothing away. A row's button stays disabled until its own request finishes.
- A retired asset is brought back by changing its status in the edit dialog.
- **Self-lockout:** on the admin's own row, Deactivate is disabled ("You can't deactivate your own account."), and in their own edit dialog the Role field is disabled. If the server still answers 409 (for example from a second tab), its message is shown.
- Asset types have no deactivate (decision 0005).

## 5. Dropdown lists: up to 100 rows

Dropdowns (blocks, rooms of a block, asset types, departments) load one page of 100, the API maximum. The seed is far below that (2 blocks, 12 rooms per block, 9 types, 5 departments). If a list ever grows past 100, the item being edited stays choosable, and the Locations page does not drop a block id from the URL unless every block is loaded. A searchable picker would be the next step then.

## 6. Other choices

- **Route titles** `/assets` → "Assets" and `/admin/settings` → "Settings", so the top bar matches each page heading. The paths and roles are unchanged.
- **Room QR** (SDLC §17 #12): a QR button per room opens its code from `GET /api/rooms/:id/qr`, with the URL and a PNG download. Each block links to `/admin/qr-sheet/:blockId`, which P1-T6 builds.
- **Inactive blocks, rooms and departments** stay choosable in forms, marked "· inactive", as decision 0005 allows.
- **Shared pieces added:** `ResourceTable`, `FormDialog`, `ErrorState`, `SectionCard`, `RowAction`, `Toast`, `ActiveChip`, `AssetStatusChip`, `CriticalityChip`, and the hooks `useResourceList`, `useResourceOptions`, `useSaveResource`, `useEntityForm`, `useStatusAction`, `useSearchState`, `useDebouncedValue`. All colours come from the theme.
- **Test helpers:** `mockApi` answers GET calls by URL (`routes`) and spies on PATCH; `apiError()` and `listPage()` build fake answers.

## 7. Not done here

- Asset QR and the asset detail page (`/assets/:id` is still a placeholder; the list links to it).
- The QR print sheet itself (P1-T6).
