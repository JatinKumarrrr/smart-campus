# Smart Campus — Design spec (overrides SDLC report section 17 "Design rules")

## Feel
Modern, professional SaaS dashboard with a polished public side. Clean first,
fancy second: subtle depth, smooth motion, strong typography. No neon, no
gradients everywhere, no clutter.

## Brand tokens — "Midnight" (chosen in P0-T5, see docs/decisions/0003-design-system.md)
Near-black navy surfaces with one vivid violet accent. The source of truth for exact values
is client/src/theme.js.
- Primary: Violet #6D28D9 (dark mode #A78BFA)
- Accent: Violet #8B5CF6 (dark mode #A78BFA) — one accent family, no second brand colour
- Status: success #16A34A, warning #F59E0B, danger #DC2626, info #0EA5E9
  (dark mode: #22C55E, #F59E0B, #F87171, #38BDF8)
- Neutrals: cool navy greys. Light bg #F5F6FA, surface #FFFFFF, border #E1E4EE, text #0A0F1F.
  Dark bg #05070D, surface #0C111D, border #1B2233, text #EEF0F7
- Font: "Plus Jakarta Sans" (Google Fonts link in index.html), tabular numbers for KPIs
- Radius: 14px cards, 10px inputs/buttons, 999px chips
- Shadows: soft and layered (e.g. 0 1px 2px rgba(0,0,0,.06), 0 8px 24px rgba(15,23,42,.06))
- Spacing: 8px grid; generous whitespace

## Themes
- Light and dark mode for the whole app, toggle in the header, remembered per browser,
  default follows system preference.
- Every colour comes from the MUI theme. No hard-coded colours in components.

## Motion (Motion / framer-motion)
- Page transitions: fade + 8px slide, 200ms.
- Cards lift slightly on hover; buttons have press feedback.
- KPI numbers count up on load; lists animate items in with a small stagger.
- Success screens use an animated checkmark.
- Respect prefers-reduced-motion (turn animations off).

## Public side (mobile-first)
- Landing page `/`: hero with product name and tagline "Scan. Report. Fixed.",
  subtle gradient mesh background, 3-step "How it works" (Scan → Report → Track),
  buttons "Find an asset", "Track a report", small "Staff login" link.
- Glass-style sticky header (backdrop blur) on public pages.
- Report form: large tappable issue-type tiles with icons, one question per section,
  sticky submit button on mobile.
- Confirmation: animated check, big tracking code with copy button.
- Tracking page: horizontal status stepper with icons and a clean timeline.

## Staff side (desktop-first, responsive)
- Layout: collapsible left sidebar with icons + labels, top bar with page title,
  search, theme toggle, user menu.
- Dashboard: KPI cards with tinted icon badge, value, and small trend; Recharts styled
  to the theme (rounded bars, soft grid, tooltips); at-risk list with risk badges.
- Tables: sticky header, row hover, status and priority chips, overdue rows marked
  with an icon and text (not colour only).
- Ticket detail: two columns — main info + vertical timeline on the left,
  actions/asset card on the right.
- Asset page: radial risk gauge with factor bars and reason list.

## Components (build once in P0-T5, reuse everywhere)
PublicShell, StaffShell, PageHeader, StatCard, StatusChip, PriorityChip, RiskGauge,
Timeline, EmptyState (with simple SVG illustration), skeleton loaders, ThemeToggle,
ConfirmDialog. Preview all of them on `/styleguide`.

## Rules
- Use these components instead of styling raw MUI on each page.
- Loading = skeletons, never a blank page. Every list has an empty state.
- Contrast meets WCAG AA in both themes; colour is never the only signal.
- Icons: @mui/icons-material. Animation: Motion. No other UI libraries.     