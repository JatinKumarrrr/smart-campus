# 0002: Client packages and version choices

**Card:** P0-T3 · **Date:** 2026-11-05 · **Status:** Approved by the project owner, awaiting PR review

SDLC §12 says no dependency beyond its list may be added without a decision note. This note records the seven packages P0-T3 adds outside that list, and the versions chosen for all client packages. No LOCKED decision changes here.

Versions below are what is installed. `package.json` uses `^` ranges and `package-lock.json` holds the exact versions.

## 1. Packages outside SDLC §12

All seven were approved by the project owner before installation.

| Package | Version | Kind | Purpose | Why it is needed |
| --- | --- | --- | --- | --- |
| `@emotion/react` | 11.14.0 | direct, runtime | MUI's styling engine | Required peer of `@mui/material`. MUI does not run without it. |
| `@emotion/styled` | 11.14.1 | direct, runtime | MUI's styling engine | Required peer of `@mui/material`. |
| `@vitejs/plugin-react` | 6.2.1 | direct, dev | Lets Vite compile JSX | The client is written in `.jsx`, and Vite needs this plugin for React. |
| `jsdom` | 29.1.1 | direct, dev | A simulated browser for tests | Vitest needs it to render components. It is an optional peer of Vitest, so it must be installed on purpose. |
| `@testing-library/dom` | 10.4.2 | direct, dev | The core of React Testing Library | Required peer of `@testing-library/react`. Named directly so its version cannot drift. |
| `@testing-library/jest-dom` | 7.0.1 | direct, dev | Readable checks such as `toBeInTheDocument()` | Not strictly required. Listed by the project lead because it makes tests clearer. |
| `eslint-plugin-react` | 7.37.5 | direct, dev (root) | React lint rules | Without it, ESLint wrongly reports components used only in JSX as unused. The only alternative is ignoring unused capitalised names, which would hide real mistakes. |

## 2. Version decisions

Each package is the newest version that supports both locked React 18 and Node 22.20.0, the version on the development machine.

| Package | Version | Reason |
| --- | --- | --- |
| `react`, `react-dom` | 18.3.1 | React 18 is LOCKED in SDLC §12. npm's newest is 19.x. |
| `react-router-dom` | 7.18.5 | `react-router` 8 needs React 19.2.7 or newer and Node 22.22.0 or newer. |
| `jsdom` | 29.1.1 | jsdom 30 needs Node 22.22.2 or newer. |
| `@mui/material` | 9.5.0 | Peer range includes React 18. |
| `@tanstack/react-query` | 5.106.0 | Peer range includes React 18. |
| `axios` | 1.21.0 | Newest version. Not a React package. |
| `vite` | 8.3.5 | Needs Node 22.12 or newer. |
| `vitest` | 5.1.0 | Needs Node 22.12 or newer. |
| `@testing-library/react` | 16.3.3 | Peer range includes React 18. |

**Revisit when:** the team moves to Node 22.22.2 or newer, jsdom can move to 30.

**Node floor:** jsdom 29 needs Node 22.13 or newer, so that is the real minimum for running client tests. The root `engines` field still says `>=22`, and the README states the minimum.

## 3. Transitive packages to know about

These arrive through other packages. We did not choose them directly, and no override is applied.

- **`react-is`: three copies.** Version 19.3.1 comes from `@mui/material` and `@mui/utils`. Version 17.0.2 comes from `pretty-format`, used by Testing Library. Version 16.13.1 comes from `prop-types` and `hoist-non-react-statics`. It has no dependency on React, so 19.3.1 does not bring in React 19. The 18 route tests and a real browser run confirm that MUI renders correctly on React 18.
- **`@types/react` 19.3.0.** Pulled in by MUI and other packages that ship type information. It contains only types and does not run in the app. This project is JavaScript only, so nothing uses it. The version number does not mean React 19 is installed.
- **`react-router` 7.18.5.** The dependency of `react-router-dom`.

`npm ls react react-dom` shows exactly one `react@18.3.1` and one `react-dom@18.3.1`.

## 4. Lint choices

- **`react/prop-types` is turned off.** The project has no TypeScript. Keeping the rule on would mean adding runtime prop checks to every component that takes props.
- **`eslint-plugin-react-hooks` is deferred, by the project owner's decision.** It is not installed, so ESLint does not currently catch wrong use of React hooks. Reconsider it when a later card adds real hook logic. Adding it needs approval.
- **ESLint stays on version 9.** `eslint-plugin-react` 7.37.5 does not support ESLint 10.

## 5. Left out on purpose

`@mui/icons-material` and `motion` belong to P0-T5. `recharts` belongs to P4. `@testing-library/user-event` is not needed yet.
