# Integrated Verification — 20261216-reader-shell

- **Track:** Build the library entry screen and reader shell with SVG stage, typography, routing, page navigation, and local state restore
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-reader-shell`
- **Base commit:** `88cd31d2d3dc2eafe20a45900fff609bcc47d9cb` (`main`; `origin/main` merged at `6d49a12`)
- **Verified head:** `1135cea` (`17b9fe5` phase-4 state commit plus docs-only synchronization `1135cea`; application code unchanged since `17b9fe5`, final implementation commit `61eedca`)
- **Result:** pass — `pnpm verify:full` exit 0 for format, lint, svelte-check, unit/coverage, asset/content validation, docs links, build budgets, Chromium + WebKit E2E, and Chromium visual against Linux-canonical baselines. Merge, deployment and the tower merge-gate checks are deferred to the tower/user.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| full gate (logged) | `pnpm verify:full` at `17b9fe5` (log: `.conductor/evidence/integrated-verify-full.log`) | 0 | Runs `format:check`, `lint`, `check`, `test:coverage`, `validate:assets`, `validate:content`, `check:docs`, `build`, `test:e2e` and `test:visual`. |
| format | `pnpm format:check` (via `verify:full`, and again after docs sync) | 0 | 150 files formatted. |
| lint/types | `pnpm lint`, `pnpm check` (via `verify:full`) | 0 | oxlint clean; svelte-check 0 errors / 0 warnings. |
| unit/coverage | `pnpm test:coverage` (via `verify:full`) | 0 | 16 files / 279 tests passed; 94.75% statements, 88.97% branches, 98.97% functions, 94.80% lines; `src/lib/reader` 100% statements / 99.44% branches / 100% functions / 100% lines (80% gate). |
| assets/content | `pnpm validate:assets`, `pnpm validate:content` (via `verify:full`) | 0 | Assets 8/8 checks OK; content validation 1 story manifest (`stories/tortoise-and-hare/book.json`). |
| docs links | `pnpm check:docs` (via `verify:full`, then again after docs-only sync `1135cea`) | 0 | 27 files / 187 links / 0 issues at `1135cea`. |
| build/budgets | `pnpm build` (via `verify:full`) | 0 | 237 modules; PWA precache 14 entries / 278.26 KiB; JS `index-BWDblesK.js` 187.41 kB raw / 56.40 kB gzip (≤100 kB), CSS 16.41 kB raw / 3.89 kB gzip (≤30 kB). |
| E2E/a11y | `pnpm test:e2e` (via `verify:full`) | 0 | 140 tests: 137 passed, 3 Chromium-only PWA/service-worker checks skipped in WebKit; Chromium + WebKit journeys, deep links, append-only progress restore, not-found, keyboard/swipe/focus, axe zero serious/critical on library/cover/story/end/not-found, responsive and offline precache checks. |
| visual | `pnpm test:visual` (via `verify:full`) | 0 | 4 passed in Chromium against Linux-canonical baselines (`tests/visual/__screenshots__/reader-shell.spec.ts/{library,cover,story-page,end-page}.png`) at `threshold: 0.2`, `maxDiffPixelRatio: 0.002`. Baselines regenerated in pinned container `mcr.microsoft.com/playwright:v1.66.0-noble` (Node 24.22.2, pnpm 12.21.0) — see `conductor/tracks/20261216-reader-shell/verification/phase-2.md`. The old `start-screen` baseline/spec was removed. |

## Acceptance criteria status

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `/` shows the library nook with featured book title/subtitle from `book.json`, one Open action, token SVG placeholder art, no rasters or third-party requests/console errors. | `tests/e2e/reader-shell.spec.ts` library entry test; `src/components/reader/LibraryNook.svelte`, `LibraryView.svelte`; `phase-2.md` baseline `library.png` | pass |
| AC-2 | Library discovery sorts deterministically, accepts valid added stories without UI changes, excludes invalid manifests, renders friendly empty state. | `tests/unit/reader-library.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/unit/reader-copy.test.ts`; `src/lib/reader/library.ts` | pass |
| AC-3 | Opening a book navigates client-side to the cover with title/tagline/credit and Start story without reload. | `tests/e2e/reader-shell.spec.ts` journey; `tests/e2e/reader-accessibility.spec.ts`; cover baseline | pass |
| AC-4 | Story pages 1–8 render exact `readAloud`, `Page N of 8`, Back/Next, ArrowLeft/ArrowRight, swipes and deep-link reloads. | `tests/e2e/reader-shell.spec.ts`; `tests/unit/reader-copy.test.ts`; `src/lib/reader/page-copy.ts` | pass |
| AC-5 | End page shows closing line and moral once each plus credit; Read again returns to cover and clears progress; Back to library goes to `/`. | `tests/e2e/reader-shell.spec.ts`; `tests/unit/reader-copy.test.ts` (`deriveEndPageCopy`, `deriveEndClosingLine`); end baseline | pass |
| AC-6 | Keyboard, swipe, buttons and browser Back/Forward navigate; focus moves to main/heading and titles update; vertical drags, controls and read-aloud starts do not navigate. | `tests/e2e/reader-shell.spec.ts`; `tests/e2e/reader-accessibility.spec.ts`; `tests/unit/reader-input.test.ts` | pass |
| AC-7 | Continue reading resumes saved valid non-cover page; corrupt/outdated/invalid/unavailable/quota storage falls back safely; Start story resets page-1; library/cover preserve progress. | `tests/e2e/reader-shell.spec.ts`; `tests/unit/reader-progress.test.ts`, `tests/unit/reader-edge-cases.test.ts`; `src/lib/reader/progress.ts` | pass |
| AC-8 | Unknown routes render friendly not-found with Back to library; `/cover` and trailing slashes normalize; deep links refresh in production build. | `tests/e2e/reader-shell.spec.ts`; `tests/e2e/deploy-artifacts.spec.ts`; `tests/e2e/pwa.spec.ts`; `src/lib/reader/routes.ts` | pass |
| AC-9 | axe zero serious/critical on all five views; no horizontal overflow at 1280×800, 1024×768, 390×844; keyboard reachable with visible focus and 64 px+ targets. | `tests/e2e/reader-accessibility.spec.ts`; `tests/e2e/reader-fixtures.ts` helpers | pass |
| AC-10 | `pnpm verify:full` passes all gates and Linux-canonical Chromium baselines for library, cover, story page and end page; old start-screen baseline removed. | Commands above; `tests/visual/reader-shell.spec.ts`; `verification/phase-2.md`; `playwright.config.visual.ts` | pass |
| AC-11 | `docs/reader-shell.md` and README/Conductor docs synced, no stale start-screen-only claims, valid internal links. | `docs/reader-shell.md`; `README.md`; `conductor/product.md`; `conductor/product-guidelines.md`; `conductor/tech-stack.md`; `pnpm check:docs` | pass |
| NFR-1 | WCAG 2.2 AA semantics, focus, contrast, accessible placeholder SVG treatment. | `tests/e2e/reader-accessibility.spec.ts`; `tests/e2e/reader-shell.spec.ts` | pass |
| NFR-2 | JS ≤ 100 kB gzip, CSS ≤ 30 kB gzip; no new runtime dependency. | `dist` build output; `package.json` unchanged dependency set | pass |
| NFR-3 | Same-origin, no third-party requests, offline/deep links via precache and SPA fallback. | `tests/e2e/pwa.spec.ts` offline test; `tests/e2e/reader-fixtures.ts` tracking; `tests/e2e/deploy-artifacts.spec.ts` | pass |
| NFR-4 | Strict TS/Svelte, pure reader modules and 80% coverage gate. | `pnpm check`, `pnpm test:coverage` (94.75% statements) | pass |
| NFR-5 | Inline token SVG/CSS art only, no rasters/raw palette hex/SVG text/production kit imports, safe-zone placeholder compositions. | `tests/unit/reader-shell-discipline.test.ts`; `tests/e2e/reader-accessibility.spec.ts`; `src/components/reader/*` | pass |
| NFR-6 | Chromium + WebKit E2E, Linux-canonical visual baselines at documented tolerance, responsive viewport checks. | `test:e2e`, `test:visual`, `tests/e2e/reader-accessibility.spec.ts` | pass |
| NFR-7 | Adding valid `stories/<id>/book.json` lists and opens the story; invalid manifests excluded safely. | `tests/unit/reader-library.test.ts`, `tests/unit/reader-edge-cases.test.ts` | pass |

## Notes and non-blocking deviations

- Reader-shell visual snapshots hide glyph ink during pixel capture while preserving text layout; E2E asserts visible copy, font loading, titles and focus. Documented in `docs/deployment.md` and `verification/phase-2.md`.
- `/cover` and trailing-slash normalization, empty-state SSR render, `tests/unit/content.test.ts` retirement and stale-doc audit edits are documented in `verification/phase-2.md`, `phase-3.md`, `phase-4.md`, and the doc-sync commit `1135cea`.
- `.conductor/` state/media/logs are gitignored and remain untracked.

## Post-review delta

- Review round 1 returned `PASS WITH FINDINGS` (`F1` Medium: raw malformed JSON syntax broke manifest discovery; `F2` Low: per-card duplicate SVG defs id). Both were resolved in commit `40f0dc9` via the trivial review-fix fast path; detail in `conductor/tracks/20261216-reader-shell/verification/phase-R1.md`.
- Fresh `pnpm verify:full` at `40f0dc9` exited 0: 16 files / 281 unit tests, 94.76% statements / 88.98% branches / 98.98% functions / 94.81% lines; `check:docs` 27 files / 187 links / 0 issues; Workbox precache 14 entries / 279.62 KiB; JS 188.80 kB raw / 56.58 kB gzip (≤100 kB), CSS 16.41 kB raw / 3.89 kB gzip (≤30 kB); E2E 137 passed / 3 Chromium-only skips; visual 4/4 against unchanged Linux-canonical baselines. Review rechecked to `PASS`.
- Post-review doc sync updates `docs/reader-shell.md` and `conductor/tech-stack.md` for the raw-import guarded parse, id-free cover geometry and refreshed build sizes; source behavior is unchanged after `40f0dc9`.

## Evidence index

- `conductor/tracks/20261216-reader-shell/verification/phase-1.md`
- `conductor/tracks/20261216-reader-shell/verification/phase-2.md`
- `conductor/tracks/20261216-reader-shell/verification/phase-3.md`
- `conductor/tracks/20261216-reader-shell/verification/phase-4.md`
- `conductor/tracks/20261216-reader-shell/verification/phase-R1.md`

## Deferred to the tower/user merge gate

- Push the branch and open the PR against `main`; confirm remote `verify`, `e2e` and `visual` checks on the PR head (Linux CI).
- Cloudflare Workers Builds preview/PR check, preview URL verification, branch protection, merge and post-merge production checklist are owned by the tower/user per `docs/deployment.md`.
