# Phase 2 Verification Report — Transitions, Stage Parallax & Calm Toggle

- **Track:** `20261216-motion-parallax-calm-mode` — Build parallax depth, page transitions, and the reduced-motion calm-mode motion system
- **Phase:** 2 — Transitions, Stage Parallax & Calm Toggle
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-motion-parallax-calm-mode`
- **Base commit:** `df254f4`
- **Head commit:** `db3a706`
- **Phase commits:** `982f11d`, `69c41bc`, `db3a706`
- **Result:** `verified`

## Commands

The required verification command `pnpm verify` was run synchronously in the foreground and exited `0`. It chains:

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format check | `pnpm format:check` (`oxfmt --check .`) | 0 | 164 files checked, all correctly formatted |
| Lint | `pnpm lint` (`oxlint .`) | 0 | No errors |
| Type/Svelte check | `pnpm check` (`svelte-check --tsconfig ./tsconfig.json`) | 0 | 0 errors, 0 warnings |
| Unit tests + coverage | `pnpm test:coverage` (`vitest run --coverage`) | 0 | 21 test files, 354 tests passed; coverage 94.9% statements, 89.26% branches, 97.51% functions, 94.99% lines (`src/lib/motion` 96.18% stmts / 93.47% branches; `src/lib/ui-strings.ts` 100% stmts / 100% lines) |
| Asset validation | `pnpm validate:assets` | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses) |
| Content validation | `pnpm validate:content` | 0 | 1 story manifest validated |
| Docs check | `pnpm check:docs` | 0 | 27 files checked, 188 links checked, 0 issues |
| Production build | `pnpm build` (`vite build`) | 0 | 553 modules transformed; JS 218.58 kB raw / **66.04 kB gzip**; CSS 19.43 kB raw / **4.33 kB gzip** |
| **Required verification** | **`pnpm verify`** | **0** | **All layers passed** |
| Supplemental new-runtime coverage | `pnpm exec vitest run tests/unit/motion-ui.test.ts --coverage --coverage.include="src/components/reader/*.ts" --coverage.thresholds.lines=0 --coverage.thresholds.branches=0 --coverage.thresholds.functions=0 --coverage.thresholds.statements=0` | 0 | 21 tests passed; new `motion-runtime.ts` + `stage-parallax.ts` 89.72% statements, 83.7% branches, 95.45% functions, 89.72% lines (`motion-runtime.ts` alone 89.62% stmts / 83.62% branches / 95.23% funcs / 89.62% lines) |

The project's configured coverage include only instruments `src/lib/**` and `tools/**`, so the supplemental run above measures the new component runtime directly; all four metrics exceed the 80% gate. The final green `pnpm verify` run followed formatting and lint fixes (no remaining format or lint issues).

## Acceptance Criteria Coverage

E2E and visual acceptance belong to Phase 3 per the phase brief; the rows below record the Phase 2 unit/component and markup/CSS evidence.

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-3 | Route/page transitions complete without delaying focus, title, history, or navigation; deep-linked initial load has no entrance motion; rapid navigation settles cleanly. | `src/App.svelte` commits route/`committedHref`/progress immediately and only schedules `routeRunner.playEnter` after `tick()`; `hasMountedRoute` suppresses initial-load/deep-link entrance; `createMotionTransitionRunner` settles the active animation before starting the next and guards stale completions with a token; unit tests in `tests/unit/motion-ui.test.ts` cover normal/calm/immediate play, settle, suspend/resume, dispose, stale tokens, and throwing animate functions; SSR renders in `motion-ui.test.ts` and `reader-library-render.test.ts`. | Unit/component verified; Playwright E2E tracked for Phase 3 |
| AC-4 | Pointer parallax translates stage layers by depth within clamped bounds while text/controls stay static; ambient drift runs in normal mode; coarse/no-hover pointer disables pointer parallax. | `ReaderStage.svelte` groups art into `sky`/`far`/`mid`/`cast`/`foreground`/`light-atmosphere` with `data-layer`/`data-parallax` and inner `data-ambient-drift`; `LibraryNook.svelte` groups `sky`/`light-atmosphere`/`mid`/`foreground`; `createStageParallax` queries only `[data-parallax]`/`[data-ambient-drift]`, excludes `.reader-overlay`, links, buttons, form controls and `[role="button"]`, clamps normalized pointer to viewport, uses `computeLayerParallax` depth factors via token preset, restricts pointer parallax to `(hover: hover) and (pointer: fine)`, and runs ambient drift only outside calm; unit tests cover layer collection/exclusion, pointer clamping/depth transforms, rAF throttling + synchronous fallback, coarse pointer, media-query changes, pointerleave/blur reset, ambient start/stop; `reader-shell-discipline.test.ts` validates layer attributes and exclusion from controls/text. | Unit/component verified; Playwright E2E tracked for Phase 3 |
| AC-5 | System reduced-motion emulation and in-app calm toggle both produce calm behavior (no parallax/ambient, immediate/opacity-only transitions, CSS loops off), toggle persists across reload, live OS changes apply, and control has labels/state/focus/64px target. | `App.svelte` uses Phase 1 `createCalmMode` (versioned `little-library.motion.calm.v1` payload with safe fallbacks, live system media-query subscription), sets `data-calm` on `document.documentElement`, passes `calmState`/`calm`/`onToggleCalm` to views and `setCalm` to the route runner/stage controllers. `ReaderCalmToggle.svelte` renders a `type="button"` with `UI_STRINGS.calmMode` label/state/forced copy, `aria-pressed`, `data-calm-toggle`, `data-forced-by-system`, nonzero visible forced-by-OS meta text, decorative dot `aria-hidden="true"`; `.reader-action` token sizing gives ≥64px target and existing `:focus-visible` outline/box-shadow applies. `reader.css` disables transitions, hover transforms and `.library-nook__beam` animation under `:root[data-calm='true']` as well as `prefers-reduced-motion: reduce`; runtime calm disables parallax/ambient and uses opacity-only 140ms page presets or immediate mode. Phase 1 `motion-calm`/`motion-presets` tests cover storage/OS logic; new SSR tests cover toggle on/off and OS-forced markup; discipline tests check token-only CSS and calm rules. | Unit/component verified; Playwright E2E tracked for Phase 3 |
| AC-6 | Hiding the document suspends motion loops and returning restores them safely; route changes/unmount leave no errors; rapid interrupted navigation does not leak/throw. | `createStageParallax` uses Phase 1 `createMotionLifecycle` for visibility suspend/resume, cancels pending rAF and stops/clears pointer + ambient animations on suspend, restarts ambient on resume, and disposes visibility/media-query/listener cleanups, pending frames, animations and inline transforms. `App.svelte` registers its own `createMotionLifecycle` for route-transition suspend/dispose and uses a navigation token plus disposal flag; stage parallax is created by the `stageParallax` Svelte action in each view and disposed on route change/unmount. `motion-ui.test.ts` exercises hidden-at-start document, suspend/resume, resize/orientation reset, calm toggles, rapid pointer changes, double dispose, missing window/document, and SSR module imports without browser globals. | Unit/component verified; Playwright E2E tracked for Phase 3 |
| AC-7 | Axe reports zero serious/critical violations across reader views in normal and calm modes; layouts have no overflow at 1280×800, 1024×768 and 390×844. | Toggle uses native button semantics, `UI_STRINGS` accessible labels, `aria-pressed`, non-color-only forced text, visible focus from existing reader CSS, token-driven target sizing; no existing reader structure/labels changed; `reader-shell-discipline.test.ts` keeps token-only styling, outline/focus and reduced-motion checks; responsive `@media (max-width: 767px)` layout rules were extended for toggle/topbar wrapping; SSR renders all views in `motion-ui.test.ts`. | Partial at Phase 2: markup/unit checks pass; axe + viewport overflow E2E/visual checks are owned by Phase 3 |

## Evidence Paths

- `conductor/tracks/20261216-motion-parallax-calm-mode/verification/phase-2.md` (this report)
- `tests/unit/motion-ui.test.ts` (21 tests)
- `tests/unit/reader-shell-discipline.test.ts` (10 tests: existing checks + 4 new discipline groups)
- Runtime: `src/components/reader/motion-runtime.ts`, `src/components/reader/stage-parallax.ts`
- UI: `src/components/reader/ReaderCalmToggle.svelte`, `src/components/reader/ReaderStage.svelte`, `src/components/reader/LibraryNook.svelte`, all reader views, `src/App.svelte`, `src/lib/ui-strings.ts`, `src/styles/reader.css`

## Deviations

None. All code and test changes are within the Phase 2 Touches, plus this evidence file. Phase 1 foundation files (`src/lib/motion/**`, `src/styles/tokens.css`, `src/styles/global.css`) were consumed as-is and not modified.

## Notes

- **Bundle measurements:** JS is `218.58 kB` raw / `66.04 kB gzip` (budget ≤100 kB gzip; +29.78 kB raw / +9.46 kB gzip vs Phase 1's 188.80 kB / 56.58 kB gzip). CSS is `19.43 kB` raw / `4.33 kB gzip` (budget ≤30 kB gzip; +1.49 kB raw / +0.17 kB gzip vs Phase 1's 17.94 kB / 4.16 kB gzip). The production build includes `motion/mini` imported narrowly (not full `motion`), with no warnings/errors.
- **Motion implementation choice:** `src/components/reader/motion-runtime.ts` wraps `animate` from `motion/mini` (WAAPI-backed) for route transitions, pointer layer translation and ambient drift, consuming only Phase 1 token-derived policies/presets (`createMotionLifecycle`, `getMotionPolicy`, `computeLayerParallax`, `createPageTransitionPreset`, `parseMotion*` values via tokens). Components/CSS contain no hard-coded motion durations, easings or distances; CSS uses `--motion-*` tokens and existing `--layout-reader-action-min` (4rem = 64px).
- **Route transition behavior:** `App.svelte` wraps the route view chain in `.reader-route` (`bind:this` target). Navigation commits state synchronously; `tick()` then plays the enter preset (normal 420ms / 18px transform + opacity; calm 140ms opacity-only zero travel; immediate 0ms/no animation). Initial/deep-link loads are explicitly skipped (`hasMountedRoute`); rapid navigation increments `navigationVersion`, settles the active animation and ignores stale scheduled callbacks. `dispose()` settles and clears inline styles.
- **Stage layer markup & parallax:** `ReaderStage.svelte` exposes six decorative layers (`sky`, `far`, `mid`, `cast`, `foreground`, `light-atmosphere`; the `interactive` layer slot exists in `PARALLAX_LAYERS` but is not applied to reader text/controls — those are excluded by selection and query filter). `light-atmosphere` contains an inner `data-ambient-drift` group so ambient drift animates separately from pointer translation. `LibraryNook.svelte` exposes `sky`, `light-atmosphere`, `mid` and `foreground` groups. Pointer parallax listens on `window` pointermove (rAF-throttled, synchronous fallback), clamps normalized pointer coordinates, uses depth factors from `PARALLAX_LAYERS`, resets on pointerleave/blur/coarse-pointer media change/resize/orientation, and is suppressed while document hidden or calm. Ambient drift uses an alternating WAAPI loop from the ambient policy and stops in calm; the existing CSS `.library-nook__beam` loop is disabled in calm via `:root[data-calm='true']` and reduced-motion rules.
- **Calm toggle details:** `ReaderCalmToggle.svelte` is rendered in each reader view's topbar/controls region (`CoverView`, `StoryPageView`, `EndView`, `LibraryView`, `NotFoundView`) with defaults preserving existing SSR tests. Effective calm = Phase 1 `createCalmMode` state (OS `prefers-reduced-motion: reduce` OR persisted in-app `little-library.motion.calm.v1`, `{version: 1, calm: boolean}`); toggling persists via Phase 1 helpers, live OS changes apply, and `document.documentElement.dataset.calm` reflects effective state as `'true'`/`'false'`. OS-forced indication is both text (`UI_STRINGS.calmMode.forcedBySystem`) and `data-forced-by-system`, not color alone.
- **Cleanup/lifecycle coverage:** `createMotionLifecycle` subscriptions handle document visibility suspend/resume; `createStageParallax.dispose()` removes pointermove/pointerleave/blur/resize/orientationchange listeners, media-query listeners, visibility cleanup, cancels pending rAF, stops pointer/ambient animations and clears inline `transform`/`opacity`; `stageParallax` action calls `setCalm` on prop updates and `dispose` on destroy; `App.svelte` disposes calm controller, route runner, lifecycle and invalidates pending row callbacks on unmount. SSR safety is maintained: new modules and components do not touch `window`/`document`/`matchMedia`/`localStorage` at module evaluation, and SSR tests load all views through Vite `ssrLoadModule`.
- **Tests:** 21 unit test files / 354 tests (up from 20 files / 329 tests in Phase 1; +21 in `tests/unit/motion-ui.test.ts` and +4 in `tests/unit/reader-shell-discipline.test.ts`). Existing SSR test pattern (`vite` dev server with `svelte()` plugin, `ssrLoadModule`, `svelte/server` `render`) is used for reader views and toggle; fake window/document/media-query/animate doubles test runtime lifecycle without browser dependencies. No existing unrelated tests or files outside Touches were edited. Evidence file is left uncommitted for the primary state commit.

## Primary verification

- **Reviewer:** primary agent (independent re-run)
- **Date:** 2026-12-16
- **Command:** `pnpm verify` (format:check, lint, check, test:coverage, validate:assets, validate:content, check:docs, build)
- **Exit code:** 0
- **Result:** Passed - 21 test files / 354 tests passed; overall coverage 94.9% statements / 89.26% branches / 97.51% functions / 94.99% lines; svelte-check 0 errors / 0 warnings; asset, content, and docs checks OK; production build JS 218.58 kB raw / 66.04 kB gzip, CSS 19.43 kB raw / 4.33 kB gzip (within JS 100 KB and CSS 30 KB gzip budgets). `phase_guard.py` confirms no state/secret violations, no files outside Touches, and clean working tree except this evidence file.
