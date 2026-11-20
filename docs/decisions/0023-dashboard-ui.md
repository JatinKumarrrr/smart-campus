# 0023: Dashboard UI (`/admin`)

**Card:** P4-T2 · **Date:** 2026-11-20 · **Status:** Approved by the project owner, awaiting PR review

No LOCKED decision changes here. Client only: no server, schema, route or `rules.js` change. The page reads the P4-T1 endpoints (decision 0022), `/at-risk` and `/repeat-failures` (decision 0019), `GET /api/tickets` and `GET /api/blocks`.

## 1. Packages

| Package | Version | Where | Why |
|---|---|---|---|
| `recharts` | 3.10.1 (exact) | client, runtime | Approved in SDLC §12 ("Charts: Recharts"). 3.10.1 (25 Jul 2026) was chosen over 3.11.0, which was 3 days old. Peer `react ^16.8 \|\| ^17 \|\| ^18 \|\| ^19`. |

- **`react-is` 18.3.1 was approved, installed, then removed (project owner's choice).** Recharts has `react-is` as a peer and should get the copy that matches React 18. npm hoisted `recharts` to the root `node_modules`, where it finds MUI's `react-is` 19.3.1; the 18.3.1 copy in `client/node_modules` was never used by Recharts. A scoped npm `overrides` entry did not change this (npm does not apply it to peer dependencies), so it was reverted. MUI (`@mui/material`, `@mui/utils`, both `^19.3.0`) resolves its own 19.3.1, as before.
- **What that means:** Recharts uses `react-is` only for `isFragment()`, to flatten `<>…</>` children inside a chart. With 19.3.1 that check does not recognise React 18 fragments. **Do not put fragments directly inside a Recharts chart**; pass the series as direct children (as `TrendChart.jsx` does).
- After installing: one `react@18.3.1` and one `react-dom@18.3.1`; npm reported 0 vulnerabilities for the install. The client JS bundle grew from about 1,012 kB to 1,401 kB (428 kB gzipped); code-splitting is still left for P5.

## 2. KPI groups and clicks

- **"Right now"** (each with a "Now" chip, decision 0022 §3): Open tickets, Overdue tickets, Repeat-failure assets. The subtitle says they do not change with the date range.
- **"In selected period"** with the server's period ("22 Oct 2026 – 20 Nov 2026 (IST, both days included)"): MTTR, SLA met, Reopen rate, Duplicate reports linked, Maintenance spend.
- Rates show the two counts behind them ("25 of 39 resolved tickets on time"); spend shows "58 logs · 7 missing cost". `null` shows "—" (plus "No data" for screen readers), never 0.

| KPI | Click |
|---|---|
| Open tickets | **Option B (approved):** the card's caption splits it as "Submitted 8 · Assigned 9 · In progress 8"; each count links to `/admin/tickets?status=…`. The counts come from three small `GET /api/tickets?status=X&page=1&pageSize=1` requests reading `meta.total`, because the overview has no per-status counts and the queue filters one status at a time. They are separate requests, so for a moment they can disagree with the overview total if a ticket changes in between. |
| Overdue tickets | The whole card links to `/admin/tickets?overdue=true` |
| Repeat-failure assets | Opens a dialog with the flagged assets (`/repeat-failures`, loaded when opened), each linking to `/assets/:id` |
| The five period KPIs | Not clickable: no list can filter by resolved date or log date without a server change |

## 3. Date range

- Two IST date inputs plus 7 / 30 / 90-day presets. The range lives in the URL (`?from=&to=`). No range in the URL sends no `from`/`to`, so the server's default (last 30 days) applies and the 30-day preset shows as selected.
- The browser repeats the server's checks (valid dates, `from ≤ to`, at most 366 days). An invalid range shows a message under the field and sends nothing. An invalid range in a hand-edited URL is ignored (server default).
- The range drives the period KPIs and the heatmap. The trend (12 weeks), overdue list, at-risk list and right-now KPIs ignore it.

## 4. Chart, lists and heatmap

- **Trend:** Recharts line chart, created (solid line, round points) vs resolved (dashed line, square points), so colour is never the only signal. Colours, grid, axis text and cursor come from the new `theme.app.chart` tokens. A visually hidden table repeats the numbers for screen readers; Recharts' keyboard layer stays on. Animation is off with reduced motion. All-zero weeks show an empty state.
- **Overdue list:** `GET /api/tickets?overdue=true&page=1&pageSize=5`, in the queue's order (Submitted first, then due time), with "Showing 5 of N" and View all.
- **At-risk:** `/at-risk?limit=5`: score, band chip (icon and text) and the server's reasons, linking to `/assets/:id`.
- **Heatmap:** block selector (`?block=`; default the first active block), rooms grouped by floor, each cell printing the room number and "N tickets" (inactive rooms dashed and labelled). Five steps from the new `theme.app.heatmap` tokens: step 0 for no tickets, 1–4 relative to the busiest room in the block; the legend prints the counts each step covers. Text on every step meets 4.5:1 (tested).

## 5. Other changes

- `StatCard`: additive props `prefix`, `badge`, `caption`, `to` (whole card is a link) and `onClick` (whole card is a button); `value={null}` shows "—". `/styleguide` is unchanged.
- `routes.jsx`: `/admin` renders `DashboardPage` (same path, title and roles).
- Test helper `mockApi` now answers the dashboard's calls with empty, well-formed data unless a test gives its own, so other tests that pass through `/admin` (login redirect, sidebar) still render.
- KPI numbers count up with Motion and show at once with reduced motion; list rows come in with a small stagger.
