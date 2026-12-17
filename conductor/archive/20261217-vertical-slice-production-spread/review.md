# Review: Prove the vertical slice: one production-grade spread end-to-end on tablet

- **Track:** `20261217-vertical-slice-production-spread`
- **Type:** `feature`
- **Branch:** `feat/20261217-vertical-slice-production-spread`
- **Range:** `b84473494f70578031b21a0208e12e4040235105..d1cad68`
- **Date:** `2026-12-17`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

Round-1 review found one High-severity functional defect (missing composed rig groups for the `drifting-petals-high` placement), two Medium issues (ambiguous animated-group budget metric with static `will-change` on all rig groups, and an uncommitted inline-scene generator), plus one Low doc-sync gap (product/guideline docs awaiting approval). Phase R1 (`0d37e06`) resolved F1, F2, and F3 and was independently verified.

Round-2 delta review confirmed all three fixes are complete, substantive, and covered by non-tautological tests: all six configured placements (including petal pivots) map to composed animated rig groups, budgets use explicit units (`animatedPlacementCount` 6, `rigGroupCount` 36, `animatedRigGroupCount` 30, `maxConcurrentAnimatedGroups` 1) with active-only `will-change`, and the committed generator/check is wired into `pnpm verify`. The only remaining finding is deferred Low debt F4: `conductor/product.md` and `conductor/product-guidelines.md` remain stale pending explicit user approval for product/guideline edits. Post-review sync is complete. Before PR creation the branch was rebased onto `origin/main` (`b844734`) per direct user instruction with the non-`conductor/` tree unchanged; checkpoint references in conductor artifacts were refreshed and `pnpm verify:full` passed again on the rebased tree (see `verification/integrated.md`).

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| Freshness diff | `git diff --name-only 161dba8..HEAD -- . ':!conductor'` | pass (empty) | round-2 delta review |
| Working tree | `git status --porcelain` | pass (clean) | round-2 delta review |
| format | `pnpm format:check` (inside `pnpm verify`) | pass | 200 files clean |
| lint | `pnpm lint` (inside `pnpm verify`) | pass | warnings only; no errors |
| typecheck | `pnpm check` (inside `pnpm verify`) | pass | svelte-check 0 errors / 0 warnings |
| test | `pnpm test:coverage` (inside `pnpm verify`) | pass | 33 files / 507 tests passed |
| coverage | `pnpm test:coverage` (inside `pnpm verify`) | pass | 94.38% statements / 88.38% branches / 96.77% functions / 94.42% lines (80% gate) |
| assets | `pnpm validate:assets` (inside `pnpm verify`) | pass | 8/8 checks |
| inline scene | `pnpm check:production-scene` (inside `pnpm verify`) | pass | fresh `index.html`; 174,644 raw SVG bytes, 1,338 elements, 27 placements, 6 animated placements, 36 rig groups / 30 animated |
| content | `pnpm validate:content` (inside `pnpm verify`) | pass | 1 story |
| docs | `pnpm check:docs` (inside `pnpm verify`) | pass | 27 files, 201 links, 0 issues |
| build | `pnpm build` (inside `pnpm verify`) | pass | JS 307.76 kB raw / 86.44 kB gzip <= 100 KB; CSS 32.69 kB raw / 6.27 kB gzip <= 30 KB; HTML 200.87 kB raw / 28.09 kB gzip; precache 14 entries / 607.21 KiB |
| e2e + axe | `pnpm test:e2e --workers=4` | pass | 247 passed, 3 Chromium-only PWA skipped, 0 failed (Chromium + WebKit) |
| visual | `pnpm test:visual` | pass | 26 tests / 40 baseline comparisons; no R1 baseline changes; only six Page 3 baselines differ from pre-track |
| integrated | Phase R1 primary verification at `0d37e06` (and Phase 4 `pnpm verify:full` exit 0 at `6d72439`) | pass | `verification/phase-R1.md`, `verification/integrated.md` |

Default 10-worker `pnpm verify:full` E2E runs on this Windows host exhibited unrelated parallel-load timeout flakes across three subagent attempts; the complete suite passes with `--workers=4` and every layer passes independently. No test or budget assertion was relaxed; round-2 reviewer accepted this as a non-blocking host artifact.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T2; `scene-schema.ts`, `scene-runtime.ts`, `tortoise-and-hare-page-3.ts`; 36-part kit incl. 4 new props | `art-scene.test.ts`, `art-kit-catalog.test.ts`, `validate:assets` 8/8, E2E; R1 schema rejects animated placements without rigGroups | covered |
| FR-2 | Inline `<template>` + metadata in `index.html`; committed deterministic generator `tools/assets/build-production-scene-inline.ts`; `pnpm build:production-scene` / `check:production-scene` wired into verify | `reader-production-scene.test.ts`, `production-scene-generator.test.ts`, `reader-production-scene.spec.ts`, `deploy-artifacts.spec.ts` | covered |
| FR-3 | P2.T1, P2.T2; `production-scene.ts` layer/ambient adaptation; `StoryPageView.svelte` rig lifecycle/calm/visibility; `stageParallax` | `motion-rig.test.ts`, `reader-motion.spec.ts`, `reader-production-scene.spec.ts` | covered |
| FR-4 | P2.T2; `motion/rig.ts`, `production-rig.ts`, `StoryPageView.svelte`; all six placements configured; `drifting-petals-high` now has `petal-one`, `petal-three`, `petal-four` rig groups | `art-scene.test.ts`, `motion-rig.test.ts` (real composed scene), `reader-production-scene.test.ts`, `reader-production-scene.spec.ts` | covered |
| FR-5 | P2.T3; `production-hotspot.ts`, `TapHotspot.svelte`, `StoryPageView.svelte` | `reader-production-scene.spec.ts`, `reader-hotspots.spec.ts`, `reader-accessibility.spec.ts`, unit tests | covered |
| FR-6 | P2.T4; `StoryPageView.svelte`; SSR production tests | `reader-production-scene.test.ts`, `reader-narration.spec.ts`, `reader-accessibility.spec.ts` | covered |
| FR-7 | P3.T1, P3.T2; E2E at 1024x768, 768x1024, 390x844; axe zero serious/critical; target sizes, overflow, tab order | `reader-production-scene.spec.ts`, `reader-accessibility.spec.ts`, Phase 4 fidelity record | covered |
| FR-8 | P3.T4; explicit budgets/metrics (`animatedPlacementCount` 6, `rigGroupCount` 36, `animatedRigGroupCount` 30, `maxConcurrentAnimatedGroups` 1), active-only `will-change`, generator freshness; coverage >80% | `deploy-artifacts.spec.ts`, `reader-production-scene.spec.ts`, unit coverage | covered |
| FR-9 | P3.T3, P4.T1, P4.T2; six Page 3 baselines + assertions; Phase 4 fidelity review; listed docs updated; R1 docs/counts synced; `check:docs` clean; product docs deferred under F4 | `reader-shell.spec.ts`, `verification/phase-4.md`, `check:docs` | covered with F4 caveat |
| NFR-1 | P3.T4/R1; build/asset budgets pass; explicit metrics aligned with rig preset; `will-change` only active groups; no heavy filters | `deploy-artifacts.spec.ts`, `reader-production-scene.spec.ts`, unit tests | covered |
| NFR-2 | P3.T2; axe, targets, focus, calm equivalents, reduced-motion tests | `reader-accessibility.spec.ts`, `reader-motion.spec.ts` | covered |
| NFR-3 | P3.T1, P3.T4; PWA Page 3 offline test; exact dependency assertion; no third-party/runtime art requests; storage keys unchanged; precache unchanged | `pwa.spec.ts`, `deploy-artifacts.spec.ts`, `reader-production-scene.spec.ts` | covered |
| NFR-4 | P1, P2, R1; reader type-only art imports; shell discipline tests; token-driven CSS/SVG; no rashes/text/scripts; freshness guard | `reader-shell-discipline.test.ts`, `art-scene.test.ts`, `production-scene-generator.test.ts` | covered |
| NFR-5 | P2.T2; rig presets/keyframes token-derived, rest at endpoints, calm zero; visual freeze; lifecycle tests | `motion-rig.test.ts`, `reader-motion.spec.ts`, `reader-shell.spec.ts` | covered |
| NFR-6 | P3, P4, R1; full verification | Phase R1 primary `pnpm verify` + full E2E `--workers=4` + visual; Phase 4 `pnpm verify:full` exit 0; `verification/integrated.md` | covered |
| NFR-7 | P4.T2/R1; FR-9 listed docs updated and link-checked; product/guideline docs stale pending approval | `check:docs`; F4 deferred debt | partial (F4) |
| AC-1 | Mirrors FR-1 | Mirrors FR-1 | covered |
| AC-2 | Mirrors FR-2 | Mirrors FR-2 | covered |
| AC-3 | Mirrors FR-3 | Mirrors FR-3 | covered |
| AC-4 | Mirrors FR-4 | Mirrors FR-4; petal rig groups restored and active marker lifecycle verified | covered |
| AC-5 | Mirrors FR-5 | Mirrors FR-5 | covered |
| AC-6 | Mirrors FR-6 | Mirrors FR-6 | covered |
| AC-7 | Mirrors FR-7 | Mirrors FR-7 | covered |
| AC-8 | Mirrors FR-8 | Mirrors FR-8; explicit budgets, active-only `will-change`, JS 86.44 kB gzip | covered |
| AC-9 | Mirrors FR-9 | Mirrors FR-9; listed docs/baselines verified, product/guideline sync deferred under F4 | covered with F4 caveat |

## Findings

### Critical

- none

### High

- none (F1 resolved in Phase R1)

### Medium

- none (F2, F3 resolved in Phase R1)

### Low

- **F4 - `conductor/product.md` and `conductor/product-guidelines.md` remain stale after the production slice (open, deferred debt)**
  - **File:** `conductor/product.md:83`, `conductor/product-guidelines.md:41` (also line 46)
  - **What:** `product.md` still describes the 32-part kit and `product-guidelines.md` still says shell art is "Placeholder art ... no production kit imports" and lists hotspots as planned. They were correctly left untouched during Phase 4/R1 because `conductor-implement §6` and the review workflow require explicit user approval for product/guideline changes.
  - **Why:** NFR-7 doc accuracy / final doc sync is incomplete; product source-of-truth prose contradicts the delivered 36-part kit and Page 3 production slice.
  - **Fix:** After explicit user approval, update `conductor/product.md` and `conductor/product-guidelines.md` to reflect the 36-part kit, the delivered Page 3 production slice, and the remaining placeholder scope. Do not edit them as part of the automated review.
  - **Requirement:** NFR-7
  - **Test gap:** `check:docs` validates links/anchors only, not stale statements.

## Resolved in Review Fixes

- **F1 (High) - resolved in `0d37e06`:** Added `rigGroups: ['petal-one', 'petal-three', 'petal-four']` to `drifting-petals-high`; regenerated `index.html` to 36 rig groups / 30 animated rig groups including all three petal groups. `ScenePlacementSchema.superRefine` now rejects `animated: true` placements with missing/empty `rigGroups`. Tests assert explicit petal groups, schema rejection, every configured selector exists in the composed scene/SVG/adapted scene/inline template, and motion-rig tests derive from the real composed scene rather than a fabricated root.
- **F2 (Medium) - resolved in `0d37e06`:** Replaced ambiguous `animatedGroupCount`/`maxAnimatedGroups` with explicit `SCENE_ASSET_BUDGETS` and metrics (`animatedPlacementCount` 6, `rigGroupCount` 36, `animatedRigGroupCount` 30, `maxConcurrentAnimatedGroups` 1 tied to rig preset `maxConcurrentGestures`). `will-change: transform` now applies only to `[data-rig-group][data-rig-active='true']`; `production-rig.ts` sets and clears `data-rig-active` on gesture lifecycle/calm/suspend/dispose. Unit, E2E, CSS and docs assert the selected definitions.
- **F3 (Medium) - resolved in `0d37e06`:** Committed deterministic generator `tools/assets/build-production-scene-inline.ts`, exposed `build:production-scene` and `check:production-scene`, wired freshness into `pnpm verify`, added generator/wiring/`--check` tests, made freshness failures name the regeneration command, and documented regeneration in `docs/art/art-kit.md` and `docs/reader-shell.md`.

## Overrides

- none

## Plan compliance

All four implementation phases are verified (Phases 1-4, 39/39 tasks). Phase R1 (`0d37e06`, evidence `verification/phase-R1.md`) resolved F1/F2/F3 and is marked verified with R1.T1-R1.T3 checked. Checkpoint ranges match the review scope. Documented deviations are acceptable: `index.html` inline template, six unit test cacheDir/architecture updates, and R1 documentation-only updates outside listed Touches (`README.md`, `docs/art/asset-conventions.md`, `docs/art/style-bible.md`). `conductor/tech-stack.md` is listed in Phase R1 Touches; phase_guard's `state_violation` on it is a recognized false positive. Default 10-worker E2E host flake is documented and non-blocking.

## Out of scope

- RM-13 whole-book final art approval / sign-off.
- RM-19 real iPad QA.
- Production art for library, cover, end, and Story Pages 1-2 and 4-8.
- RM-16 production offline narration audio precaching.
- Editing `conductor/product.md` and `conductor/product-guidelines.md` without explicit user approval.

## Debt

- **F4:** `conductor/product.md` and `conductor/product-guidelines.md` remain stale pending explicit user approval for product/guideline edits; proposed updates are recorded in F4 above. No issue created (documentation-only, Low, requires user approval).

## Doc sync

`updated` - Phase R1 review fixes refreshed README.md, `docs/art/*`, `docs/reader-shell.md`, and `conductor/tech-stack.md` with final generator, metric, budget and rig facts; post-review sync confirmed no further contract changes. `conductor/product.md` and `conductor/product-guidelines.md` remain deferred under F4 pending explicit user approval.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 1 | 2 | 1 | 0 |
| 2 | PASS WITH FINDINGS | 0 | 0 | 0 | 1 (F4 deferred) | 3 (F1, F2, F3) |
