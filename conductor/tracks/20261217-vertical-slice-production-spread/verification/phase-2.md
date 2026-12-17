# Phase 2 Verification — Production Page 3 Reader, Motion & Hotspot

- **Track:** 20261217-vertical-slice-production-spread
- **Phase:** 2 — Production Page 3 Reader, Motion & Hotspot
- **Date:** 2026-12-17
- **Branch:** feat/20261217-vertical-slice-production-spread
- **Base commit:** 2632f632f86a4b2a0f7ba3c9ad276be1f7bbce5f
- **Head commit (at verification):** 59c0019
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
|---|---|---:|---|
| Format changed files | `pnpm exec oxfmt src/components/reader/StoryPageView.svelte src/components/reader/TapHotspot.svelte src/components/reader/ProductionStoryStage.svelte src/lib/motion/index.ts src/lib/motion/rig.ts src/lib/reader/index.ts src/lib/reader/production-scene.ts src/lib/reader/production-rig.ts src/lib/reader/production-hotspot.ts src/styles/reader.css tests/unit/reader-shell-discipline.test.ts tests/unit/motion-rig.test.ts tests/unit/reader-production-scene.test.ts` | 0 | Reformatted 13 changed files. |
| Targeted unit tests | `pnpm exec vitest run tests/unit/motion-rig.test.ts tests/unit/reader-production-scene.test.ts tests/unit/reader-shell-discipline.test.ts tests/unit/hotspot-ui.test.ts tests/unit/motion-ui.test.ts tests/unit/art-scene.test.ts` | 0 | 6 files, 73 tests passed. |
| Focused rig lifecycle test | `pnpm exec vitest run tests/unit/motion-rig.test.ts` | 0 | 1 file, 10 tests passed (includes ambient resume after daisy response settle). |
| Full verification | `pnpm verify` | 0 | format:check passed (197 files); lint passed (warnings only, all pre-existing in untouched E2E/existing test files); svelte-check 0 errors / 0 warnings; test:coverage 32 files / 501 tests (statements 94.82%, branches 88.78%, functions 97.01%, lines 94.88%); validate:assets 8/8 OK; validate:content 1 story; check:docs 27 files / 192 links / 0 issues; vite build 611 modules (JS 592.47 kB / gzip 133.57 kB, CSS 32.80 kB / gzip 6.27 kB); PWA precache 14 entries / 689.82 KiB (unchanged shell-only assets). |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| FR-2 / AC-2 | Only Story Page 3 (`tortoise-and-hare/page-3`, `sceneKey: tortoise-and-hare-page-3`) renders the inline production scene; other views and pages keep placeholder `ReaderStage`; no runtime asset fetch or new precache entry. | `getProductionStageScene` resolves via typed recipe metadata and returns `null` for other pages; `StoryPageView.svelte` conditionally renders `ProductionStoryStage` or placeholder `ReaderStage`; inline scene comes from bundled kit raw imports; `tests/unit/reader-production-scene.test.ts` asserts Page 3 production markup and Page 1/2/4/cover/end placeholder markup; `reader-shell-discipline.test.ts` forbids fetch/XHR/raster/art imports outside approved modules. Existing route aliases, history/deep-link/scroll/focus behavior are untouched and covered by passing `reader-routes`/`reader-edge-cases` suite in `pnpm verify`. | verified |
| FR-3 / AC-3 | Production layers use existing `data-layer`/`data-parallax`/`data-ambient-drift` motion hooks with existing presets/tokens; calm mode and hidden tab suspend/cancel motion and leave static equivalents. | `production-scene.ts` rewrites numeric layer parallax hooks to semantic `PARALLAX_LAYERS` names and adds ambient-drift marking; `ProductionStoryStage.svelte` binds existing `stageParallax` via stage root and wires calm/visibility lifecycle; `tests/unit/reader-production-scene.test.ts` asserts all seven semantic layer hooks + ambient hook; passing `motion-ui`, `motion-presets`, `motion-calm`, `motion-lifecycle` tests cover pointer-only/calm/visibility behavior. | verified |
| FR-4 / AC-4 | Gentle Page 3 pivot-driven rig motion shares Motion runtime and timing tokens, one gesture at a time, transform/opacity only, repeat-safe, stable calm pose and teardown. | `src/lib/motion/rig.ts` defines token-derived presets/keyframes; `src/lib/reader/production-rig.ts` cycles ambient rig groups on Page 3 only and exposes Hotspot motion adapter for single daisy response gesture; `tests/unit/motion-rig.test.ts` covers token presets, calm/held disabled motion, single ambient gesture, calm/hidden cancel/resume, repeat-safe daisy response, ambient restoration and idempotent dispose. | verified |
| FR-5 / AC-5 | Page 3 daisy hotspot is re-anchored to production daisies with RM-11 native button, label/caption/live status, repeat-safe bob/sway + two petals, calm static, shared Sound preference/cue audio, keyboard and swipe exclusion; never pauses/seeks/tracks narration/progress. | `production-hotspot.ts` derives anchor from composed scene hotspot (`daisy-patch` at 1000,760) and adapted preset; `TapHotspot.svelte` consumes the production anchor without importing art sources, preserves native button ≥72 px, aria-label/`aria-describedby`, polite live status, calm variant, cue audio controller and rig motion adapter; `tests/unit/hotspot-ui.test.ts` and `hotspot-model`/`hotspot-controller` suites pass unchanged; discipline test allows only approved production modules while retaining token/raster/`<text>`/no-fetch rules. | verified |
| FR-6 / AC-6 | Narration/read-along, word highlights, controls, Back/Next, and visible HTML copy remain present and unobscured over production art; hotspot activation does not disturb narration. | `StoryPageView.svelte` overlay/panel/topbar structure and narration wiring preserved; `reader.css` adds token-only production scrims for topbar cluster and overlay, calm/reduced-motion overrides, and mobile readability rules; `tests/unit/reader-production-scene.test.ts` asserts read-along active highlight, narration labels, Back/Next hrefs and simultaneous caption/status/hotspot button on Page 3; existing narration/audio/hotspot UI tests pass in `pnpm verify`. | verified |
| NFR-4 | Typed/data-driven scenes, stage/overlay separation, placeholder fallback, token-only discipline narrowed only for approved production modules. | `production-scene.ts`, `production-rig.ts`, `production-hotspot.ts` import validated art scene APIs; `ReaderStage` fallback retained; `tests/unit/reader-shell-discipline.test.ts` adds approved production source allowlist with no-raster/`<text>`/token/no-fetch assertions and keeps stageSource restrictions. | verified |
| NFR-5 | Motion robustness/determinism: transform/opacity only, calm/hidden-tab settle, teardown cleanup, no timing races. | Injectable animate/timers in production rig; `motion-rig.test.ts` deterministic fake timers/animation calls; existing `motion-lifecycle`/`motion-ui` visibility/cleanup tests; `ProductionStoryStage` and `TapHotspot` unsubscribes/disposes on destroy; `pnpm verify` passes. | verified |

## Evidence Paths

- `src/lib/reader/production-scene.ts`
- `src/lib/reader/production-rig.ts`
- `src/lib/reader/production-hotspot.ts`
- `src/lib/reader/index.ts`
- `src/lib/motion/rig.ts`
- `src/lib/motion/index.ts`
- `src/components/reader/ProductionStoryStage.svelte`
- `src/components/reader/StoryPageView.svelte`
- `src/components/reader/TapHotspot.svelte`
- `src/styles/reader.css`
- `tests/unit/reader-production-scene.test.ts`
- `tests/unit/motion-rig.test.ts`
- `tests/unit/reader-shell-discipline.test.ts`
- `conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-2.md`

## Deviations

None. All tracked code/test changes are within Phase 2 Touches (`src/components/reader/**`, `src/lib/reader/**`, `src/lib/motion/**`, `src/styles/reader.css`, `tests/unit/reader-*.test.ts`, `tests/unit/motion-*.test.ts`). No edits were made to `src/lib/art/**`, `src/lib/ui-strings.ts`, docs, E2E/visual tests or Conductor state files; no new dependencies, no runtime fetch, no precache changes, and no cross-cutting production edits were needed.

## Notes

- Commits:
  - `eb2c95c` — `feat(reader): add page 3 production scene and rig runtime`
  - `8e4c3f1` — `feat(reader): render page 3 production stage and daisy hotspot`
  - `59102ba` — `style(reader): add production stage scrims and calm hotspot overrides`
  - `59c0019` — `test(reader): cover page 3 scene, rig motion and read-along coexistence`
- Build size observation for downstream Phase 3: `pnpm verify` built JS gzip 133.57 kB (CSS gzip 6.27 kB), with the full inline Page 3 production scene in the client bundle. This exceeds FR-8/AC-8's 100 KB JS gzip budget target. Phase 2 scope explicitly defers performance/budget instrumentation and optimization to Phase 3 (`P3.T4`); recorded here as an unresolved budget risk rather than claimed as met.
- Production scene/rig/hotspot modules are imported through `src/lib/reader/index.ts`, so placeholder pages keep their existing `ReaderStage` path with no art-runtime dependency.
- `pnpm verify` completed cleanly on the first full Phase 2 run (no intermittent coverage timeout occurred).

## Primary verification

- **Verifier:** primary orchestrator
- **Date:** 2026-12-17
- **Working tree:** clean before state updates (`git status --porcelain` empty)
- **Phase guard:** `ok: true`, `can_squash: true`, no blockers (run before state updates)
- **Independent command:** `pnpm verify` — exit 0 (one run): format:check passed; lint passed (pre-existing warnings only); svelte-check 0 errors / 0 warnings; test:coverage 32 files / 501 tests passed (statements 94.82%, branches 88.78%, functions 97.01%, lines 94.88%); validate:assets 8/8; validate:content 1 story; check:docs 27 files / 192 links / 0 issues; vite build JS 133.57 kB gzip, CSS 6.27 kB gzip; PWA precache 14 entries unchanged.
- **Acceptance criteria review:** AC-2, AC-3, AC-4, AC-5 and AC-6 verified from the code diff, unit tests and independent full verification. Budget risk: JS gzip 133.57 kB exceeds the FR-8/AC-8 100 KB target; explicit Phase 3 P3.T4 work remains, recorded as an open risk rather than claimed as met.
- **Result:** verified; code commits `eb2c95c`, `8e4c3f1`, `59102ba`, `59c0019` squashed to checkpoint `e421ae0`; evidence committed with the phase state.
