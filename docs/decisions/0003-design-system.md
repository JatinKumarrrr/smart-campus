# 0003: Design system packages and choices

**Card:** P0-T5 · **Date:** 2026-11-06 · **Status:** Accepted (colour variant pending)

docs/DESIGN.md overrides SDLC §17 "Design rules" (MUI default theme, light mode only). This note records the two packages P0-T5 adds and the implementation choices behind the design system. No LOCKED decision changes here.

## 1. Packages

Both were approved by the project owner before installation. Nothing else was added.

| Package | Version | Kind | React 18? | Why |
| --- | --- | --- | --- | --- |
| `@mui/icons-material` | 9.5.0 (`^9.5.0`) | direct, runtime | Peer `react ^17 \|\| ^18 \|\| ^19` | Icons, as DESIGN.md requires. Its peer is `@mui/material ^9.5.0`, so it must stay on the same version as `@mui/material`. |
| `motion` | 14.8.0 (pinned exactly) | direct, runtime | Peer `react ^18 \|\| ^19` (optional peers) | Animation (formerly framer-motion), as DESIGN.md requires. It brings `framer-motion@14.8.0` as its own dependency. 14.8.0 (29 Oct 2026) was chosen over the 2-day-old 14.9.1. |

After installing, `npm ls react react-dom` still shows exactly one `react@18.3.1` and one `react-dom@18.3.1`. npm reported 0 new vulnerabilities.

Icons are imported one per file (`@mui/icons-material/SearchRounded`), not from the package root, so tests and builds load only the icons in use.

## 2. Font

Plus Jakarta Sans (weights 400–800) loads from Google Fonts with a `<link>` in `client/index.html`, with `display=swap`, so system fonts show until it arrives. No font package is installed. With no internet, the app falls back to the system UI font.

## 3. Theme structure

- `client/src/theme.js` holds every colour in the app. `createAppTheme({ mode, variant })` builds the MUI theme.
- Extra tokens beyond MUI's palette:
  - `palette.tone.{neutral, primary, accent, info, success, warning, danger}`, each with `main`, `fg` (text), `bg` (tint) and `border`. Tints are mixed to solid colours so contrast can be measured exactly.
  - `palette.surfaceAlt`.
  - `theme.app`: radius, shadows, the glass header colours, the hero gradient mesh and the sidebar widths.
- Status colours (success, warning, danger, info) are shared by every variant, so a chip means the same thing whatever the brand colour.
- Filled-button text colour (white or near-black) is picked automatically for the higher contrast.
- `client/src/context/ThemeSettings.jsx` stores the mode preference (`system`, `light` or `dark`) and the variant in localStorage (`sc.themeMode`, `sc.themeVariant`). Every access is wrapped in try/catch. The default follows `prefers-color-scheme`.
- We did not use MUI's CSS-variables mode, because a plain theme object makes the side-by-side light/dark preview on `/styleguide` simple: it is just two nested `ThemeProvider`s.

## 4. Colour variants (temporary)

Three variants exist only so the project owner can compare them on `/styleguide`:

1. `indigoTeal`: Indigo + Teal. The current DESIGN.md palette and the default.
2. `midnight`: near-black navy surfaces and one vivid violet accent.
3. `cobaltGraphite`: cobalt blue on zinc greys, 8 px card radius, flatter shadows.

**When one is chosen:**
- Delete the other two entries in `variants`, the variant switcher on `/styleguide`, `VARIANT_KEY` and the variant state in `ThemeSettings.jsx`.
- Update DESIGN.md's brand tokens if the choice is not Indigo + Teal.
- Mark this note's status "Accepted" with the chosen variant.

## 5. Accessibility

- `theme.test.js` checks WCAG AA (4.5:1) for every variant in both modes:
  - primary and secondary text on the background and on surfaces;
  - primary colour used as text;
  - the text on every filled button colour;
  - every chip tone's text on its tint and on a plain surface.
- Status, priority and risk chips always show an icon and text.
- Overdue rows use a warning icon and text, not only colour.
- `prefers-reduced-motion`:
  - `<MotionConfig reducedMotion="user">` turns off Motion's transform animations.
  - A global CSS rule shortens all CSS transitions and animations, including MUI's.
  - `StatCard` shows its final number at once.

## 6. Lint rule: no hard-coded colours

An ESLint `no-restricted-syntax` rule in `eslint.config.js` fails on hex (`#4F46E5`), `rgb()`/`rgba()` and `hsl()`/`hsla()` strings in `client/src`. Only `theme.js` and `theme.test.js` are exempt. Anchors such as `#main-content` are not matched. Named CSS colours (`white`, `red`) are not checked, to avoid false positives.

## 7. `/styleguide` route

- Added at the project owner's request (DESIGN.md also asks for it).
- It renders inside StaffShell, is open to everyone, and is deliberately not in the sidebar.
- It is the only route added. SDLC §17's routes are unchanged.

## 8. Things left for later cards

- **The staff top-bar search is visual only** ("Search (coming soon)", disabled).
- **The user menu is a placeholder.** P1-T4 adds the real user and logout.
- **Bundle size.** The production JS bundle is about 813 kB (260 kB gzipped), and Vite warns above 500 kB. Code-splitting (for example, lazy-loading staff pages and `/styleguide`) fits P5 hardening.
- **Page exit animation.** Page transitions animate on enter only. An exit animation would need `AnimatePresence` with a frozen outlet, which is not worth the complexity now.
