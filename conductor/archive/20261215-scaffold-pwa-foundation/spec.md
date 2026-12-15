# Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Create the project foundation for Little Library: a Vite + Svelte + TypeScript
static SPA, fully pinned with pnpm, with design tokens, self-hosted OFL fonts, a
minimal branded start screen, a minimal PWA build foundation, and the complete
verification command contract (`pnpm verify`, `pnpm verify:full`, etc.) wired to
real checks. No reader, story, audio or art-pipeline features are built here.

## Problem / Motivation

The repository is pre-scaffold with no application code, package manifest or
runnable verification scripts. Every later track depends on the command contract
in `conductor/workflow.md` and on shared tokens, fonts and tooling being in place
first.

## Goals & Success Metrics

- **Goal:** a clean checkout becomes a running, testable, production-buildable
  SPA with a passing phase gate and full browser/visual gate.
- **Metric:** `pnpm verify` and `pnpm verify:full` pass from a clean install;
  axe reports zero serious/critical violations on the start screen on Chromium
  and WebKit; the visual baseline is deterministic; the 80% coverage gate is
  enforced.

## Scope

### In Scope

- Vite + Svelte + TypeScript strict SPA at repo root; pnpm exact pinning; Node 24
  contract; repo hygiene; MIT code licence; starter README;
  dependency-licence note.
- Single token source (CSS custom properties for colour, typography, spacing,
  radius, shadow, motion, layout) consumed by the start screen.
- Self-hosted Andika (body) + Fredoka (display), OFL licence files, swappable
  via the display-font token.
- Minimal branded, static, accessible start screen ("Little Library" heading +
  tagline + tokenised visual accent; no reader controls).
- Minimal PWA foundation: manifest, placeholder 192/512/maskable icons,
  build-time generated service worker, production-only registration.
- All 15 required package scripts (`dev`, `build`, `preview`, `test`,
  `test:watch`, `test:coverage`, `lint`, `format`, `format:check`, `check`,
  `validate:assets`, `test:e2e`, `test:visual`, `verify`, `verify:full`).
- Real `validate:assets` starter-contract validator (pure Node), Vitest unit
  test + 80% coverage gate, Playwright E2E + axe on Chromium and WebKit,
  Chromium visual baseline.

### Out of Scope

- Reader shell, page navigation, story manifest/schema, Motion, Zod,
  audio/narration, SVG art kits, story content, full PWA offline/install/update
  UX (RM-16), GitHub remote/Cloudflare Pages and CI workflow (RM-2), SvelteKit,
  router, backend, accounts.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Vite + Svelte + TypeScript strict SPA at repo root with `src/main.ts`, root component, `index.html`, Vite config and clean typecheck; no SvelteKit, router or backend. | must |
| FR-2 | pnpm sole package manager; exact `packageManager` pin, `engines` Node 24, `.npmrc save-exact=true`; every direct dependency exact-pinned; `pnpm-lock.yaml` committed; only dependencies this track uses are installed. | must |
| FR-3 | Single documented token source defines CSS custom properties for colour, typography, spacing, radius, shadow, motion and layout; start screen consumes `var(--token)`; tokens are override-ready (e.g. theme class/attribute) without component edits. | must |
| FR-4 | Andika (body) and Fredoka (display) self-hosted as local WOFF2 with OFL licence files; `font-display: swap`; display face swappable through one token; zero third-party runtime requests. | must |
| FR-5 | Minimal branded start screen: `lang="en"`, descriptive title/meta, single `<h1>Little Library</h1>`, short tagline, tokenised visual accent, no interactive controls or reader features, no console/page errors, reduced-motion safe, no horizontal overflow at tablet landscape and 390 px portrait. | must |
| FR-6 | Minimal PWA foundation with `vite-plugin-pwa`: valid manifest (name, short_name, start_url, display standalone, theme/background from tokens, icons), placeholder PNG icons (192×192, 512×512, 512×512 maskable), service worker generated on build and registered only in production; dev does not register it. | must |
| FR-7 | All 15 required scripts exist and work. `pnpm verify` = `format:check → lint → check → test:coverage → validate:assets → build`. `pnpm verify:full` = `verify → test:e2e → test:visual`. Browser scripts build/preview themselves and terminate cleanly. | must |
| FR-8 | `pnpm validate:assets` is a pure Node script (no Python) that verifies required token groups, manifest + icons, bundled font files and OFL licence files; prints a concise summary; exits non-zero with actionable errors on failure. | must |
| FR-9 | Vitest unit tests with v8 coverage enforce the 80% gate on included scaffold source; tests cover starter modules and validator pass/fail behaviour; deterministic, no network. | must |
| FR-10 | Playwright E2E + axe on Chromium and WebKit: start screen renders, heading visible, clean console/page errors, no third-party requests, reduced-motion emulated, no horizontal overflow at 1280×800 and 390×844, zero serious/critical axe violations. | must |
| FR-11 | Chromium visual baseline for the start screen at a fixed tablet-landscape viewport/DPR with fonts loaded and animations disabled/paused; baseline committed; updates only via `pnpm test:visual -- -u` after review. | must |
| FR-12 | Repo hygiene: `.editorconfig`, `.nvmrc` (Node 24), `.gitattributes` (LF), expanded `.gitignore`, MIT `LICENSE`, starter `README.md` (prereqs, browser install step, commands, structure, licences, pre-alpha status), and a dependency-licence note verified from installed packages. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Small, fast scaffold: start-screen production JS ≤ 100 KB gzip and CSS ≤ 30 KB gzip (fonts/icons excluded); `pnpm dev` serves promptly with HMR; phase gate runs in tens of seconds, not minutes. |
| NFR-2 | Accessibility baseline: WCAG 2.2 AA, contrast ≥ 4.5:1 for body text, zoom not disabled, reduced-motion honoured, zero serious/critical axe violations. |
| NFR-3 | Privacy/security: no secrets or env files, no analytics/cookies, zero third-party runtime requests; runtime dependencies use permissive licences and all direct dependency licences are recorded. |
| NFR-4 | Type safety/code quality: `svelte-check` zero errors, strict TypeScript, oxlint zero errors, deterministic oxfmt formatting, code follows `conductor/code_styleguides/`. |
| NFR-5 | Determinism/portability: scripts work from a clean install on Windows PowerShell (no shell-specific hacks), browser commands are self-contained, visual test waits for fonts and is stable across consecutive runs. |
| NFR-6 | Browser reach: current evergreen Chromium/Chrome, Safari/iPadOS and Firefox best-effort; Playwright exercises Chromium and WebKit. |
| NFR-7 | Licensing: app code MIT; Andika/Fredoka under OFL with licence texts included; testing/dev tools (e.g. axe-core, oxlint, oxfmt, Playwright) recorded in the notices note; nothing GPL redistributed. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | After `pnpm install`, `pnpm dev` serves the branded "Little Library" start screen styled by the token source and bundled Andika + Fredoka. | FR-1, FR-3, FR-4, FR-5 |
| AC-2 | `package.json` contains all 15 required scripts; `pnpm verify` runs the six layers in the specified order and exits 0 on the finished scaffold. | FR-7 |
| AC-3 | From a clean checkout after install, `pnpm verify:full` exits 0, including Chromium + WebKit E2E and chromium visual comparison, with no leftover server process. | FR-7, FR-9, FR-10, FR-11, NFR-5 |
| AC-4 | `pnpm validate:assets` passes valid starter assets and exits non-zero with a clear message when a token group, manifest/icon, or font/licence file is missing or invalid; unit tests cover pass and fail paths. | FR-8, FR-9 |
| AC-5 | The start screen references tokens only via `var(--...)`; a runtime theme override changes its computed colour without editing components. | FR-3 |
| AC-6 | Built app serves Andika + Fredoka from same-origin bundled assets only; OFL licence files are present; E2E observes zero requests to non-same-origin hosts. | FR-4, NFR-3, NFR-7 |
| AC-7 | `pnpm build` emits a valid web manifest, 192/512/maskable PNG icons and a service worker; preview registers the worker (Chromium check); dev does not. | FR-6, NFR-3 |
| AC-8 | E2E passes on Chromium and WebKit: heading visible, no console/page errors, reduced-motion emulation passes, no horizontal overflow at 1280×800 or 390×844, axe zero serious/critical. | FR-5, FR-10, NFR-2, NFR-6 |
| AC-9 | `pnpm test:visual` passes on two consecutive runs against the committed baseline and fails when the start screen changes; baseline update workflow (`pnpm test:visual -- -u`) works. | FR-11, NFR-5 |
| AC-10 | `pnpm test:coverage` passes at ≥ 80% coverage and is configured to fail below the threshold; coverage output is clear. | FR-9, NFR-4 |
| AC-11 | Hygiene files exist (`LICENSE` MIT, README, `.editorconfig`, `.nvmrc`, `.gitattributes`, expanded `.gitignore`, dependency-licence note); README commands are complete and accurate, including `pnpm exec playwright install chromium webkit`. | FR-12, NFR-7 |
| AC-12 | `pnpm format:check`, `pnpm lint`, `pnpm check` pass with zero errors; direct dependency versions are exact; lockfile committed; build output stays within the NFR-1 gzip budgets (measured and recorded in evidence). | FR-2, NFR-1, NFR-4 |

## Edge Cases

- Clean clone with no `dist/`: browser scripts must build/preview themselves.
- Service-worker caching across Playwright runs and visual captures: isolated test
  contexts; no stale-build flake.
- Fonts not loaded at screenshot time: wait for `document.fonts.ready`; missing
  WOFF2 fails the build/test rather than silently falling back.
- Missing Playwright browser at test time: README documents install; if WebKit
  truly cannot launch, follow the workflow fallback ladder and mark partial —
  never skip silently.
- Windows vs POSIX script execution: use cross-platform commands/Node scripts;
  LF normalised by `.gitattributes`.
- `oxfmt` needs the installed `svelte` compiler and `svelte: true`; `oxlint`
  does not lint Svelte templates, so `svelte-check` + axe + Playwright carry
  template correctness.
- Corrupt or missing manifest/icons/tokens/fonts: `validate:assets` gives
  actionable errors and non-zero exit.
- Bundle budget measured by gzip; if a placeholder dependency inflates it beyond
  budget, investigate rather than waiving silently.

## Dependencies

- **Tracks:** none.
- **External:** network only at install/setup time for pnpm packages, fonts (if
  Fontsource packages) and Playwright browsers; no runtime services, credentials
  or env files.

## Open Questions & Assumptions

- **Assumption:** versions are the current stable releases at implementation
  time, exact-pinned; none pre-decided here.
- **Assumption:** Andika 400/700 and Fredoka 500/600 (or available
  variable/static equivalents); packaging via Fontsource npm packages or vendored
  OFL files both acceptable.
- **Assumption:** manifest uses `name`/`short_name` "Little Library"; icons are
  simple token-coloured placeholder brand marks to be replaced in RM-16.
- **Assumption:** MIT copyright holder is `mansyar` (from git config), year
  2026; easy to update before public release.
- **Assumption:** starter copy may use a short tagline such as "A quiet corner
  for stories."; final landing art and copy come later.
- **Assumption:** no SvelteKit, router, Motion or Zod installed yet; later tracks
  add them when used.
- **Assumption:** CI workflow and GitHub remote belong to RM-2; final palette
  tokens and Fredoka-vs-Baloo 2 are confirmed in RM-4.
- **Open question deferred to RM-4:** final token values and display face.

## References

- `conductor/product.md`
- `conductor/product-guidelines.md`
- `conductor/tech-stack.md`
- `conductor/workflow.md` (Command contract, Verification Tiers)
- `conductor/roadmap.md` (RM-1)
- `conductor/code_styleguides/`
