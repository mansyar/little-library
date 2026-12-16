# Phase 3 Verification - Reader Journeys, Accessibility, and Offline Hardening

- **Track:** `20261216-reader-shell`
- **Phase:** 3 - Reader Journeys, Accessibility, and Offline Hardening
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-reader-shell`
- **Phase base commit:** `ec44266bc737f2b7784c451bf98478756a844d0f`
- **Head commit:** `8acf9562ec5472d515f4e0c1a1bdb4fe7216c3a8`
- **Result:** verified

## Task commits

| Task | Commit | Subject |
| --- | --- | --- |
| P3.T1 | `8acf9562ec5472d515f4e0c1a1bdb4fe7216c3a8` | `test(reader): harden journey, accessibility, offline and unit edge coverage` |
| P3.T2 | `8acf9562ec5472d515f4e0c1a1bdb4fe7216c3a8` | `test(reader): harden journey, accessibility, offline and unit edge coverage` |
| P3.T3 | `8acf9562ec5472d515f4e0c1a1bdb4fe7216c3a8` | `test(reader): harden journey, accessibility, offline and unit edge coverage` |

All Phase 3 changes are test-only and land in one grouped commit inside the strict Touches
(`tests/e2e/**`, `tests/unit/**`). No `src/**`, config, docs, package, or conductor files changed.

## Files changed

| File | Change |
| --- | --- |
| `tests/e2e/reader-shell.spec.ts` | Added first-load deep links for pages 1/4/8 and end, repeated-Enter single navigation/history/focus, no auto-advance, quota-exceeded storage fallback, and progress preservation/Start story/Back to library journeys; added unknown-story `/cover` and `/end` not-found paths; asserted end-page focus placement in the existing journey. |
| `tests/e2e/reader-accessibility.spec.ts` | Added title assertions for all five views and sequential Tab reachability / visible focus outline checks for every visible interactive control in DOM order on every view. |
| `tests/e2e/pwa.spec.ts` | Added Chromium-only offline precache test (registered worker, network disabled, `/` and `/stories/tortoise-and-hare/page-4` served from service worker plus client Next/Back navigation). |
| `tests/e2e/deploy-artifacts.spec.ts` | Added JS <= 100 KiB gzip and CSS <= 30 KiB gzip budget assertion over `dist/assets` using `node:zlib` `gzipSync`. |
| `tests/unit/reader-edge-cases.test.ts` | Added rejected-progress storage no-access checks, quota failure preserving prior progress, exact swipe threshold/ratio boundaries, lowercase arrow/editables/modifier keyboard cases, punctuation/Unicode/trimmed end-copy derivation, invalid page total, and query/hash/cover-alias normalization boundary cases. |
| `tests/unit/reader-library-render.test.ts` | Added real Svelte SSR render of `LibraryView` with `stories={[]}` verifying `.library-empty.reader-panel`, friendly heading/body strings, and no story cards. |

## Commands

| Layer | Command | Exit | Measured result |
| --- | --- | --- | --- |
| full gate | `pnpm verify:full` | 0 | All phases passed at head `8acf956`: format/lint/check, coverage, asset/content validation, build, Chromium+WebKit E2E, visual 4/4 |
| format | `pnpm format:check` | 0 | 143 files checked; all formatted |
| lint | `pnpm lint` | 0 | `oxlint .` clean |
| typecheck | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings |
| unit / coverage | `pnpm test:coverage` | 0 | **15 files / 257 tests passed** (baseline 13 / 250, +2 files / +7 tests); statements **94.72%** (1832/1934), branches **89.51%** (1178/1316), functions **98.84%** (257/260), lines **94.80%** (1787/1885); `src/lib/reader` 100% statements/functions/lines, 99.44% branches; all thresholds >= 80% |
| asset validation | `pnpm validate:assets` | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses) |
| content validation | `pnpm validate:content` | 0 | 1 story manifest validated (`stories/tortoise-and-hare/book.json`) |
| build | `pnpm build` | 0 | Vite 8.4.3 build, 237 modules, PWA precache 14 entries (278.26 KiB) |
| bundle budgets | `deploy-artifacts.spec.ts` via `node:zlib` `gzipSync` | 0 | JS `index-BWDblesK.js`: 187,415 raw bytes / **55,864 gzip bytes** (<= 102,400); CSS `index-DvsNMjow.css`: 16,419 raw bytes / **3,867 gzip bytes** (<= 30,720). Vite report: JS 56.40 kB gzip, CSS 3.89 kB gzip |
| E2E | `pnpm test:e2e` (inside `verify:full`) | 0 | **140 tests: 137 passed, 3 skipped** (Chromium-only PWA/SW tests skipped in WebKit: registration, offline precache, dev isolation); Chromium + WebKit; ~1.3m |
| E2E targeted | `pnpm test:e2e tests/e2e/reader-shell.spec.ts tests/e2e/reader-accessibility.spec.ts tests/e2e/pwa.spec.ts tests/e2e/deploy-artifacts.spec.ts` | 0 | 58 tests: 55 passed, 3 skipped (Chromium offline + registration + dev checks pass; WebKit SW tests skipped); 54.3s |
| visual | `pnpm test:visual` (inside `verify:full`) | 0 | **4/4 passed** Chromium at 1280x800 (library, cover, story page, end page) |

Offline verification detail: after production-preview registration and reload, the test asserts
`navigator.serviceWorker.controller` is present, calls `context.setOffline(true)`, and verifies
navigation to `/` and `/stories/tortoise-and-hare/page-4` returns HTTP 200 with
`fromServiceWorker()` true. It then clicks Next to page 5 and Back to page 4 while offline and
asserts titles, headings, indicators and zero page errors. The offline test is in the existing
`serviceWorkers: 'allow'` Chromium-only PWA pattern.

## Task / acceptance verification matrix

| Task | Requirement / edge | Evidence | Status |
| --- | --- | --- | --- |
| P3.T1 | Rapid double activation / repeated Next or Enter produces single navigation, one history entry, no focus loss | `reader-shell.spec.ts` - "rapid repeated Enter navigates once without duplicate history entries or focus loss" (two Enter presses on focused Next from page 3 -> page 4, history delta 1, focus `reader-main`, progress `page-4`); existing swipe test covers synchronous double click on Next | verified |
| P3.T1 | No auto-advance without reader input | `reader-shell.spec.ts` - "never auto-advances pages or leaves the end page without reader input" (1.2s waits on page 2 and end, unchanged URL/content/progress/history, clean console) | verified |
| P3.T1 | Storage quota-exceeded on write fallback | `reader-shell.spec.ts` - "keeps reading and navigating when storage quota rejects progress writes" (init script throws `QuotaExceededError` for progress key, counts rejections; Open -> Start -> Next -> ArrowRight -> page 3; end -> Read again -> cover, no Continue; localStorage remains null; focus main; zero console/page errors); unit test quota-on-write preserving prior progress | verified |
| P3.T1 | Direct first-load deep links to story pages and end | `reader-shell.spec.ts` - "direct first-load deep links render pages and end with progress and boundary actions" (fresh `page.goto` for pages 1, 4, 8 and end; titles, read-aloud, indicators, Back/Next boundary hrefs, saved progress; end -> Back to library client navigation keeps progress); existing journey now also asserts end-page focus `reader-main` | verified |
| P3.T1 | Unknown story id on cover, page and end | `reader-shell.spec.ts` not-found test missing paths now includes `/stories/unknown-story`, `/stories/unknown-story/cover`, `/stories/unknown-story/page-2`, `/stories/unknown-story/end`; friendly not-found title/body, Back to library click returns `/` | verified |
| P3.T1 | FR-4..FR-8 journey and state gaps | Journey/state coverage now includes first-load deep links (FR-4/FR-7), end focus and live content (FR-5/FR-6), no auto-advance (FR-6), quota fallback and library/cover preservation plus Start story overwriting to page 1 (FR-8); "library and cover visits preserve saved progress while Start story begins at page 1" adds `Start story -> page-1` clearing stale page-3 state and Back to library from cover | verified |
| P3.T2 | Accessibility: axe zero serious/critical, keyboard reachability, visible focus, focus placement, titles, 64px targets, overflow, reduced motion | Existing axe all 5 views, overflow + 64px targets all 3 viewports, reduced-motion, decorative SVG tests retained; new accessibility test asserts correct titles for all 5 views and sequential Tab reaches every visible link/button in DOM order with solid >=3px outline and non-transparent color; existing story navigation focus placement retained; responsive/axe all pass Chromium+WebKit | verified |
| P3.T2 | Offline-after-first-load verification | New PWA offline precache test passes Chromium; WebKit skipped per existing Chromium-only service-worker pattern; existing manifest/SW artifact tests and dev isolation test pass | verified |
| P3.T2 | Deploy artifacts / deep-link and gzip budget assertions | Existing wrangler config, required dist artifacts, asset paths, SPA deep-link fallback retained; new `deploy-artifacts.spec.ts` test asserts all `dist/assets/*.js` gzip <= 100 KiB and `*.css` gzip <= 30 KiB via `node:zlib` on both Chromium and WebKit | verified |
| P3.T3 | Unit edge branches: discovery/invalid/duplicate, storage failures, routes, swipe threshold/direction, keyboard modifiers, end-copy | Existing suites cover discovery/library sorting/duplicates, progress schema/read/write failures, route parsing/canonicalization, swipe/keyboard, end-copy and UI/design discipline; new `reader-edge-cases.test.ts` adds rejected-progress storage untouched, quota preserving prior entry, exact boundary gestures, lowercase arrow/editables/modifiers, punctuation/Unicode/trimmed end copy and invalid page total, query/hash/cover alias route edge cases | verified |
| P3.T3 | Real empty-library render | New `reader-library-render.test.ts` uses Vite `createServer` with `@sveltejs/vite-plugin-svelte` in middleware mode and loads both `LibraryView.svelte` plus `svelte/server` through `vite.ssrLoadModule` (same runtime instance), renders `stories={[]}`, asserts `.library-empty.reader-panel`, `UI_STRINGS.library.heading`/`emptyHeading`/`emptyBody`, and zero `.library-card`; passes | verified |
| P3.T3 | Coverage >= 80% and bundle budget assertion exists | Overall statements 94.72%, branches 89.51%, functions 98.84%, lines 94.80%; `src/lib/reader` 100% stmts/funcs/lines, 99.44% branches; gzip budget test added and passing | verified |

## Notes

- No application/config defect was exposed; no blocker.
- `LibraryView` empty-state SSR was feasible without config changes by loading the renderer through
  the same Vite SSR module graph (`vite.ssrLoadModule('svelte/server')`); the direct Node import
  shares no Svelte server context and is not used.
- WebKit intentionally skips the three Chromium-only service-worker tests per the existing PWA
  pattern; all remaining Chromium + WebKit E2E tests pass.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass — format check 143 files, oxlint clean, svelte-check 0 errors / 0 warnings, Vitest 15 files / 257 tests passed (94.72% statements, 89.51% branches, 98.84% functions, 94.80% lines), asset validation 8/8, content validation 1 story, build JS 56.40 kB gzip (budget 100 kB) and CSS 3.89 kB gzip (budget 30 kB), E2E Chromium + WebKit 140 tests: 137 passed / 3 Chromium-only PWA/SW skipped, visual 4/4 passed. Phase 3 commit `8acf956` (6 test files, +501/-1) lies strictly within `tests/e2e/**` and `tests/unit/**`.
