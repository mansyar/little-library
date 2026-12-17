# Phase 3 Verification — Production Page 3 Spread: Accessibility, Visual, Performance & Offline

- **Track:** 20261217-vertical-slice-production-spread
- **Phase:** 3 — Page 3 production spread verified across browsers, tablet/phone viewports, accessibility, visual baselines, performance/offline budgets
- **Date:** 2026-12-17
- **Branch:** `feat/20261217-vertical-slice-production-spread`
- **Base commit:** `c3f7632c9592604361a109841c31aa21c96f3a2b`
- **Head commit (feature/test changes):** `304657a` plus Phase 3 rework `test(e2e): harden hotspot timing for parallel WebKit runs`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Full verification gate | `pnpm verify:full` | 0 | Ran `verify` → `test:e2e` → `test:visual` in the foreground to completion. Format clean (198 files), oxlint only pre-existing warnings, svelte-check 0 errors/0 warnings, unit coverage 32 files / 502 tests passed, asset/content/docs checks passed, build passed, E2E 247 passed / 3 skipped / 0 failed, visual 26 passed / 0 failed. |
| Format | `pnpm format:check` (inside verify) | 0 | All matched files formatted correctly. |
| Lint | `pnpm lint` (inside verify) | 0 | No errors; existing warning-only baseline. |
| Type/Svelte check | `pnpm check` (inside verify) | 0 | `svelte-check found 0 errors and 0 warnings`. |
| Unit coverage | `pnpm test:coverage` (inside verify) | 0 | 32 files, 502 tests passed; coverage 94.74% statements / 88.70% branches / 96.85% functions / 94.80% lines; configured 80% thresholds pass. |
| Asset/content/docs validation | `pnpm validate:assets && pnpm validate:content && pnpm check:docs` (inside verify) | 0 | Assets 8/8 OK; 1 story manifest validated; docs 27 files, 192 links, 0 issues. |
| Production build | `pnpm build` (inside verify) | 0 | JS 307.59 kB raw / 86.38 kB gzip; CSS 32.80 kB raw / 6.27 kB gzip; HTML 199.69 kB raw / 27.91 kB gzip; PWA precache 14 entries (606.00 KiB). |
| Browser E2E + axe | `pnpm test:e2e` (inside verify) | 0 | Post-rework full parallel Chromium + WebKit run (10 workers): 247 passed, 3 Chromium-only PWA tests skipped, 0 failed in 6.2m. Includes production Page 3 journey, hotspot states, viewport/focus/target checks, axe states, offline Page 3, budgets and invariants. |
| Visual baselines | `pnpm test:visual` (inside verify) | 0 | Post-rework Chromium: 26 tests / 40 baseline comparisons passed against unmodified baselines (only six Page 3 captures refreshed beforehand). |

## Phase 3 Rework — WebKit hotspot timing hardening

Independent verification of `6436ada` failed only WebKit E2E hotspot tests under full-suite parallel saturation (response settled before follow-up assertions in calm-mode, repeat, keyboard, touch and rapid-repeat tests). Production behavior was not changed; failures were test-timing races against `RESPONSE_DURATION_MS = 1440ms` and `CALM_FADE_DURATION_MS = 140ms`.

- Extended the test-only timer probe in `tests/e2e/reader-hotspots.spec.ts` to optionally stall matching response/cue-cleanup timeouts across navigations and reloads via `addInitScript`, with an explicit `fire(delay)` step so settle and cleanup callbacks still execute deterministically. `extendCueCleanupTimers` default margin is now 30s, matching longer `toHaveCount(0)` waits.
- Audited and hardened all hotspot tests asserting response/active state across roundtrips: calm cancellation/no auto-replay, repeat/restart, keyboard activation, touch tap, rapid-repeat timer cleanup, visibility/route cancellation, narration state interactions, OS reduced-motion cancellation, Sound-off/audio failure invariants, and response settle assertions. Assertions and coverage were preserved (settle assertions now fire the stalled timeout and verify DOM removal/active state).
- Raised `stretchHotspotResponseTimers` margins in `reader-fixtures.ts`, `reader-accessibility.spec.ts` and `reader-production-scene.spec.ts` to 30s.
- Also hardened the hotspot cue/response alignment test against WebKit layout/animation phase races by disabling the looping cue glow/shimmer animation during geometry measurement and waiting for fonts plus two animation frames before measuring; focus order, target sizes, alignment and response transform assertions are unchanged.
- No production files or `playwright.config.ts` worker count changed; no new deviations.

Final foreground `pnpm verify:full` after rework: exit 0 (format clean, lint warnings only, svelte-check 0/0, unit 32 files / 502 passed, assets/content/docs passed, build JS 86.38 kB gzip / CSS 6.27 kB gzip, precache 14 entries, E2E 247 passed / 3 skipped, visual 26 passed).

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-7 | Page 3 accessible/responsive at 1280×800, 1024×768, 390×844; zero serious/critical axe violations normal/calm/hotspot/narration; visible focus, logical tab order, no horizontal overflow/overlapping controls, 64 px targets, contrast/non-color cues, reduced-motion equivalence, decorative SVG hidden from AT. | `tests/e2e/reader-production-scene.spec.ts` covers Page 3 DOM/placeholder parity, hidden decorative SVG (`aria-hidden`, `focusable="false"`, presentation), hotspot cue/response via pointer/keyboard/repeat/Sound/calm, and tablet landscape/portrait + phone layouts (1024×768, 768×1024, 390×844) with overflow, 64 px target, focus order/outline and non-overlap assertions. Existing `reader-accessibility.spec.ts` expanded to production hotspot alignment and axe-clean states in normal/calm, hotspot response and narration; all passed Chromium + WebKit. | pass |
| FR-8 | JS ≤100 KB gzip, CSS ≤30 KB gzip, Page 3 ≤600 KB raw SVG, ≤1,500 SVG elements/DOM nodes, ≤6 animated groups, no new runtime dependency, no external/runtime network requests, unchanged 14-entry shell-only precache, new-code coverage ≥80%. | Build 86.38 kB JS gzip / 6.27 kB CSS gzip. Page 3 inline scene 174,497 raw SVG bytes, 1,338 elements/DOM opening tags, 6 animated groups, 27 placements. `deploy-artifacts.spec.ts` enforces gzip budgets, inline scene budgets, exact runtime dependencies (`motion`, `svelte`, `zod`), and unchanged 14-entry precache / glob. `reader-production-scene.spec.ts` verifies zero art/kit/svg/third-party runtime requests and existing storage keys only. `pwa.spec.ts` verifies offline Page 3 deep link after first load. Coverage 94.74% statements / 88.70% branches / 96.85% functions / 94.80% lines; changed runtime modules 85.16–91.54% statements/lines. | pass |
| FR-9 | Deterministic automated visual baselines + E2E for production Page 3 states; fidelity review later in Phase 4; docs later. | `tests/visual/reader-shell.spec.ts` asserts production Page 3 scene/layers/animated groups/rig markers on normal, calm, activated-hotspot, highlighted read-along and Sound-off captures, asserts placeholder parity on pages 1,2,4–8, and freezes motion before production captures. Only six Page 3 baselines changed; all other baselines unchanged and full visual suite passes. E2E covers production journey states across Chromium/WebKit. | pass |
| NFR-1 | Performance/bundle discipline. | Inline shell template delivery removed kit manifest/SVG/zod scene runtime from the reader JS graph: JS gzip reduced from 133.57 kB to 86.38 kB (under 100 kB) without weakening assertions; CSS 6.27 kB gzip; inline scene budget tests added. | pass |
| NFR-2 | Offline / no new dependency / no new storage. | Precache remains 14 shell entries with unchanged `**/*.{js,css,html,woff2,txt}` glob; offline navigation to Page 3 verified via service worker; dependencies exact-pinned unchanged; E2E asserts only existing localStorage keys and no external/runtime art requests. | pass |
| NFR-3 | Motion robustness. | Single production rig owned by `StoryPageView` and passed as motion adapter to `TapHotspot`; fixed Motion mini WAAPI keyframe shape; stage keyed per scene/page so ambient nodes refresh after route changes; calm/OS reduced-motion, hidden-tab suspend/resume, route teardown and rapid repeat tests pass in Chromium and WebKit. | pass |
| NFR-5 | Full verification with Chromium+WebKit E2E/axe and visual. | Final post-rework `pnpm verify:full` exit 0: E2E 247 passed / 3 skipped (Chromium+WebKit), visual 26 passed (Chromium), unit 502 passed. | pass |
| NFR-6 | Accessibility verification across states and viewports. | Axe normal/calm/hotspot/response/Sound-off/narration states, viewport matrix, focus/calm controls, alignment and responsive checks passed in Chromium + WebKit; no serious/critical violations. | pass |
| AC-7 | Page 3 production spread meets accessibility, responsiveness, visual, performance and offline acceptance checks. | Combined evidence from `reader-production-scene.spec.ts`, `reader-accessibility.spec.ts`, visual suite, `deploy-artifacts.spec.ts`, `pwa.spec.ts`, and `pnpm verify:full` all green. | pass |
| AC-8 | Budget and invariant gates held without relaxation. | `deploy-artifacts.spec.ts` gzip limits unchanged (100 KiB JS / 30 KiB CSS) and now green; new invariant assertions added for runtime deps, precache entries/glob and inline scene budgets; no test weakening. | pass |

## Measured Budgets

| Metric | Measured | Limit | Status |
| --- | --- | --- | --- |
| JavaScript gzip | 86.38 kB (307.59 kB raw) | ≤100 KB gzip | pass |
| CSS gzip | 6.27 kB (32.80 kB raw) | ≤30 KB gzip | pass |
| Page 3 raw SVG | 174,497 bytes | ≤600 KB (614,400 bytes) | pass |
| Inline template SVG (serialized) | 184,831 bytes | — | informational |
| Inline scene metadata JSON | 13,812 bytes | — | informational |
| SVG elements / DOM nodes | 1,338 | ≤1,500 | pass |
| Animated groups | 6 | ≤6 | pass |
| Scene placements | 27 | — | informational |
| Precache entries | 14 (606.00 KiB) | unchanged 14 shell entries | pass |
| Precache glob | `**/*.{js,css,html,woff2,txt}` | unchanged | pass |
| Coverage | 94.74% stmts / 88.70% branch / 96.85% funcs / 94.80% lines | ≥80% thresholds | pass |

## Evidence Paths

- `conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-3.md` (this report)
- `.conductor/evidence/phase-3-measurements.json`
- `.conductor/evidence/generate-inline-scene.mjs` (inline scene generator used to produce `index.html` template/metadata; freshness enforced by unit test)
- `.conductor/evidence/compare-template.mjs` (browser DOM serialization comparison for deterministic inline markup)
- `index.html` (inline Page 3 `<template>` + JSON metadata)
- `src/lib/reader/production-scene.ts`, `src/lib/reader/production-rig.ts`
- `src/components/reader/ProductionStoryStage.svelte`, `StoryPageView.svelte`, `TapHotspot.svelte`
- `tests/e2e/reader-production-scene.spec.ts`, `reader-accessibility.spec.ts`, `reader-hotspots.spec.ts`, `reader-motion.spec.ts`, `reader-fixtures.ts`, `pwa.spec.ts`, `deploy-artifacts.spec.ts`, `art-kit.spec.ts`
- `tests/unit/reader-production-scene.test.ts`, `reader-shell-discipline.test.ts`, `audio-ui.test.ts`, `hotspot-ui.test.ts`, `motion-ui.test.ts`, `reader-library-render.test.ts`
- `tests/visual/reader-shell.spec.ts` and six refreshed Page 3 baselines under `tests/visual/__screenshots__/reader-shell.spec.ts/`

## Deviations

| File | Reason |
| --- | --- |
| `index.html` | Outside listed Touches; required to inline the validated Page 3 production SVG + metadata in the app shell so it ships in the existing 14-entry shell precache without runtime asset fetches or bundling kit SVG strings into JS. Uses `<!-- oxfmt-ignore -->` to preserve byte-stable serialized template markup; freshness is enforced by `tests/unit/reader-production-scene.test.ts`. |
| `tests/unit/reader-production-scene.test.ts` | Outside Touches; updated reader scene loader tests for DOM inline template + metadata, added freshness comparison to composed recipe, and isolated Vite SSR `cacheDir` to prevent Windows parallel `EPERM` rename races. |
| `tests/unit/reader-shell-discipline.test.ts` | Outside Touches; updated source-discipline assertions for type-only art imports and inline template hook while continuing to reject value imports/art assets. |
| `tests/unit/audio-ui.test.ts` | Outside Touches; added unique Vite SSR `cacheDir` only to eliminate Windows parallel cache rename race; no assertion changes. |
| `tests/unit/hotspot-ui.test.ts` | Outside Touches; added unique Vite SSR `cacheDir` (both server setups) only to eliminate Windows parallel cache rename race; no assertion changes. |
| `tests/unit/motion-ui.test.ts` | Outside Touches; added unique Vite SSR `cacheDir` only to eliminate Windows parallel cache rename race; no assertion changes. |
| `tests/unit/reader-library-render.test.ts` | Outside Touches; added unique Vite SSR `cacheDir` only to eliminate Windows parallel cache rename race; no assertion changes. |

## Notes

- **Budget solution:** Runtime reader code now imports only types from `src/lib/art/**` (`import type`), while the composed Page 3 SVG and metadata are delivered inline in `index.html` inside the existing shell precache entry. The typed recipe/schema/composer remain in `src/lib/art/**` for validation/unit testing, and the freshness unit test prevents recipe/inline drift. No budget assertion was relaxed.
- **Runtime fixes:** Motion mini requires object keyframes (`{ transform: [...] }`), not an array of frames; fixed in `production-rig.ts`. Removed duplicate rig/timer/visibility ownership by keeping one rig in `StoryPageView` and passing its adapter into `TapHotspot`; stage markup keyed by page/scene so ambient nodes refresh on route transitions.
- **Visual determinism:** Existing dedicated Page 3 normal/calm/activated-hotspot/highlighted/Sound-off captures were retained with production assertions and motion freezing. Only those six Page 3 PNG baselines changed; no other baseline changed.
- **Test stabilization:** Response-timer stretches/timer holds are test-only fixture helpers for slow parallel browsers; production timing and application behavior are unchanged. Motion parallax assertions poll for animated rest states rather than relying on fixed delays. Phase 3 rework made short hotspot response/cue-cleanup timeouts deterministic via the test timer probe stall/fire API, extended margins to 30s, and froze cue glow/shimmer animation during safe-zone geometry measurement.
- **Task commits:** `4c24f65` perf(reader) inline scene + rig lifecycle; `703bf72` test(unit) Vite SSR cache isolation; `5be2854` test(reader) E2E/a11y/budget coverage; `304657a` test(visual) Page 3 baselines/assertions; Phase 3 rework `ad0cfd0` test(e2e) harden hotspot timing for parallel WebKit runs (tests + evidence).

## Primary verification

- **Verifier:** primary orchestrator
- **Date:** 2026-12-17
- **Working tree:** clean before state updates (`git status --porcelain` empty)
- **Phase guard:** `ok: true`, `can_squash: true`, no blockers (run before state updates); outside-Touches files are the documented deviations (`index.html`, six unit test files) and were reviewed as minimal and justified.
- **Independent command history:** two earlier independent `pnpm verify:full` runs failed only WebKit hotspot timing races (3 failures, then 4 failures) while all other layers passed. After rework commit `ad0cfd0`, targeted WebKit reruns of the failing tests passed 9/9, and the final independent full run passed:
  - `pnpm verify:full` — exit 0: format:check passed; lint warnings only; svelte-check 0 errors / 0 warnings; test:coverage 32 files / 502 tests passed (statements 94.74%, branches 88.70%, functions 96.85%, lines 94.80%); validate:assets 8/8; validate:content 1 story; check:docs 27 files / 192 links / 0 issues; vite build JS 307.59 kB raw / 86.38 kB gzip, CSS 32.80 kB raw / 6.27 kB gzip, index.html 199.69 kB raw / 27.91 kB gzip, PWA precache 14 entries (606.00 KiB); E2E 247 passed / 3 skipped / 0 failed across Chromium and WebKit (6.8m); visual 26 passed (31.2s).
- **Acceptance criteria review:** AC-7 and AC-8 verified from the code diff, E2E/axe/visual suites, budget tests and independent full verification. No budget assertion was relaxed; JS 86.38 kB gzip ≤ 100 KB, CSS 6.27 kB gzip ≤ 30 KB, raw SVG 174,497 bytes ≤ 600 KB, 1,338 elements ≤ 1,500, 6 animated groups ≤ 6, precache entries/glob unchanged. Only six Page 3 visual baselines changed; all other baselines passed unchanged.
- **Result:** verified; Phase 3 code/test/visual commits `4c24f65`, `703bf72`, `5be2854`, `304657a`, `6436ada`, `ad0cfd0` squashed to checkpoint `843e87c`; evidence committed with the phase state.
