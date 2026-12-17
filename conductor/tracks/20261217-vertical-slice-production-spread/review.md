# Review: Prove the vertical slice: one production-grade spread end-to-end on tablet

- **Track:** `20261217-vertical-slice-production-spread`
- **Type:** `feature`
- **Branch:** `feat/20261217-vertical-slice-production-spread`
- **Range:** `47fa5fb964844fe8de8a0df47d9bb86555098548..3617ff3`
- **Date:** `2026-12-17`
- **Verdict:** `BLOCK`

## Summary

Round-1 review found one High-severity functional defect in the production rig wiring (one of the six declared animated placements has no composed rig groups and silently never animates) plus two Medium issues (animated-group budget/metric mismatch and an uncommitted inline-scene generator) and one Low doc-sync gap.

The vertical slice is broadly well-built: the Page 3 recipe, schema, composer, kit additions, inline delivery, production hotspot, rig/calm lifecycle, E2E/visual coverage, and documentation sync are substantial and mostly aligned with `spec.md` and `plan.md`. The reviewer verified the checkpoint diffs and cross-phase diff, confirmed freshness reuse at `78b58f1` (non-`conductor/` diff empty), and did not re-run the heavy suite because `pnpm verify:full` passed on the identical tree. F1 blocks merge until fixed and re-verified.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| Freshness diff | `git diff --name-only 78b58f1..HEAD -- . ':!conductor'` | pass (empty) | `verification/integrated.md` at `3617ff3` |
| Working tree | `git status --porcelain` (ignoring `.conductor/`) | pass (clean) | reviewer check |
| format | `pnpm format:check` (reused) | pass | 198 files clean |
| lint | `pnpm lint` (reused) | pass | warnings only |
| typecheck | `pnpm check` (reused) | pass | svelte-check 0 errors / 0 warnings |
| test | `pnpm test:coverage` (reused) | pass | 32 files / 502 tests passed |
| coverage | `pnpm test:coverage` (reused) | pass | 94.74% statements / 88.70% branches / 96.85% functions / 94.80% lines (80% gate) |
| assets | `pnpm validate:assets` (reused) | pass | 8/8 checks |
| content | `pnpm validate:content` (reused) | pass | 1 story |
| docs | `pnpm check:docs` (reused) | pass | 27 files, 200 links, 0 issues |
| build | `pnpm build` (reused) | pass | JS 307.59 kB raw / 86.38 kB gzip <= 100 KB; CSS 32.80 kB raw / 6.27 kB gzip <= 30 KB; HTML 199.69 kB raw / 27.91 kB gzip; precache 14 entries / 606.00 KiB |
| e2e + axe | `pnpm test:e2e` (reused) | pass | 247 passed, 3 Chromium-only PWA skipped, 0 failed (Chromium + WebKit) |
| visual | `pnpm test:visual` (reused) | pass | 26 tests / 40 baseline comparisons; only six Page 3 baselines changed |
| integrated | `pnpm verify:full` at Phase 4 checkpoint `78b58f1` | pass | `verification/phase-4.md`, `verification/integrated.md` at `3617ff3` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T2; `scene-schema.ts`, `scene-runtime.ts`, `tortoise-and-hare-page-3.ts`; 36-part kit incl. 4 new props | `art-scene.test.ts`, `art-kit-catalog.test.ts`, `validate:assets` 8/8, E2E | covered |
| FR-2 | Inline `<template>` + metadata in `index.html`; freshness unit test; E2E no art requests/precache | `reader-production-scene.test.ts`, `reader-production-scene.spec.ts`, `deploy-artifacts.spec.ts`; **regeneration depends on uncommitted script (F3)** | partial |
| FR-3 | P2.T1, P2.T2; `production-scene.ts` layer/ambient adaptation; `StoryPageView.svelte` rig lifecycle/calm/visibility; `stageParallax` | `motion-rig.test.ts`, `reader-motion.spec.ts`, `reader-production-scene.spec.ts` | covered |
| FR-4 | P2.T2; `motion/rig.ts`, `production-rig.ts`, `StoryPageView.svelte`; all six placements configured | `motion-rig.test.ts`, `reader-production-scene.spec.ts`; **`drifting-petals-high` rig groups missing from composed scene (F1)** | partial |
| FR-5 | P2.T3; `production-hotspot.ts`, `TapHotspot.svelte`, `StoryPageView.svelte` | `reader-production-scene.spec.ts`, `reader-hotspots.spec.ts`, `reader-accessibility.spec.ts`, unit tests | covered |
| FR-6 | P2.T4; `StoryPageView.svelte`; SSR production tests | `reader-production-scene.test.ts`, `reader-narration.spec.ts`, `reader-accessibility.spec.ts` | covered |
| FR-7 | P3.T1, P3.T2; E2E at 1024x768, 768x1024, 390x844; axe zero serious/critical; target sizes, overflow, tab order | `reader-production-scene.spec.ts`, `reader-accessibility.spec.ts`, Phase 4 fidelity record | covered |
| FR-8 | P3.T4; measured budgets and `deploy-artifacts.spec.ts` assertions; coverage >80% | `deploy-artifacts.spec.ts`, unit coverage; **animated-group metric/count mismatch and static `will-change` (F2)** | partial |
| FR-9 | P3.T3, P4.T1, P4.T2; six Page 3 baselines + assertions; Phase 4 fidelity review; listed docs updated; `check:docs` clean | `reader-shell.spec.ts`, `verification/phase-4.md`, `check:docs`; **product docs remain stale pending approval (F4)** | partial |
| NFR-1 | P3.T4; build/asset budgets pass; no heavy filters | `deploy-artifacts.spec.ts`; **animated-group definition and `will-change` caveat (F2)** | covered with F2 caveat |
| NFR-2 | P3.T2; axe, targets, focus, calm equivalents, reduced-motion tests | `reader-accessibility.spec.ts`, `reader-motion.spec.ts` | covered |
| NFR-3 | P3.T1, P3.T4; PWA Page 3 offline test; exact dependency assertion; no third-party/runtime art requests; storage keys unchanged; precache unchanged | `pwa.spec.ts`, `deploy-artifacts.spec.ts`, `reader-production-scene.spec.ts` | covered |
| NFR-4 | P1, P2; reader type-only art imports; shell discipline tests; token-driven CSS/SVG; no rashes/text/scripts; freshness guard | `reader-shell-discipline.test.ts`, `art-scene.test.ts` | covered |
| NFR-5 | P2.T2; rig presets/keyframes token-derived, rest at endpoints, calm zero; visual freeze; lifecycle tests | `motion-rig.test.ts`, `reader-motion.spec.ts`, `reader-shell.spec.ts` | covered |
| NFR-6 | P3, P4; full verification | `pnpm verify:full` exit 0 at `78b58f1`; `verification/integrated.md` at `3617ff3` | covered |
| NFR-7 | P4.T2; FR-9 docs updated and link-checked | `check:docs`; **`conductor/product.md` and `product-guidelines.md` still describe pre-slice state (F4)** | partial |
| AC-1 | Mirrors FR-1 | Mirrors FR-1 | covered |
| AC-2 | Mirrors FR-2 | Mirrors FR-2; F3 generator gap | partial |
| AC-3 | Mirrors FR-3 | Mirrors FR-3 | covered |
| AC-4 | Mirrors FR-4 | Mirrors FR-4; F1 dead petal rig wiring + F2 metric mismatch | partial |
| AC-5 | Mirrors FR-5 | Mirrors FR-5 | covered |
| AC-6 | Mirrors FR-6 | Mirrors FR-6 | covered |
| AC-7 | Mirrors FR-7 | Mirrors FR-7 | covered |
| AC-8 | Mirrors FR-8 | Mirrors FR-8; F2 | partial |
| AC-9 | Mirrors FR-9 | Mirrors FR-9; listed docs/baselines verified, product-doc sync pending | covered with pending doc sync |

## Findings

### Critical

- none

### High

- **F1 - `drifting-petals-high` rig gestures are configured but have no composed rig groups**
  - **File:** `src/lib/art/scenes/tortoise-and-hare-page-3.ts:329`, `src/lib/reader/production-rig.ts:79`, `src/lib/reader/production-rig.ts:387`
  - **What:** `drifting-petals-high` is marked `animated: true` and `PRODUCTION_RIG_PLACEMENTS` configures `petal-one`, `petal-three`, and `petal-four`, but the recipe placement has no `rigGroups` entry. The composer therefore emits no `data-rig-group="drifting-petals-high:petal-*"` nodes. A direct check of `index.html` confirms there are 33 `transform-box: view-box` rig groups and none for `drifting-petals-high`. At runtime `findRigGroup` returns `null` and `runNextAmbientGesture` skips those entries, so the petals never animate while `metrics.animatedGroupCount` still reports 6.
  - **Why:** Functional gap against FR-4/AC-4 (gentle pivot motion for petals/butterflies is part of the intended Page 3 choreography). The metric and docs claim six animated groups while only five placements can actually animate.
  - **Fix:** Add `rigGroups: ['petal-one', 'petal-three', 'petal-four']` to the `drifting-petals-high` placement (all three pivots exist in `prop-petal-accent` in `kit.json`), then regenerate the inline template. Alternatively, if petals are intentionally static, remove them from `PRODUCTION_RIG_PLACEMENTS`, clear `animated: true`, and correct counts/docs. Add a test that asserts every configured `placementId:group` selector exists in the composed scene/metadata; consider a composer/schema check that every placement with `animated: true` declares at least one valid `rigGroups` entry.
  - **Requirement:** FR-4, AC-4 (also FR-1/FR-8 accuracy)
  - **Test gap:** `tests/unit/motion-rig.test.ts:50-65` fabricates a fake root containing every selector from `listProductionRigSelectors()`, so missing scene groups are invisible. `tests/e2e/reader-production-scene.spec.ts:57` and `tests/visual/reader-shell.spec.ts` only assert `rigGroups > 0` / a count, not the expected rig group set.

### Medium

- **F2 - "6 animated groups" budget counts animated placements, not animated rig groups; static `will-change` applies to all 33 rig groups**
  - **File:** `src/lib/art/scene-runtime.ts:649`, `src/lib/art/scene-schema.ts:18`, `tests/e2e/deploy-artifacts.spec.ts:72`, `src/styles/reader.css:86`
  - **What:** `metrics.animatedGroupCount` is `placements.filter((placement) => placement.animated).length` (6), and `deploy-artifacts.spec.ts` counts `data-scene-animated="true"` placements as "Page 3 animated groups". The composed metadata actually marks 27 rig groups as animated (30 once F1 is fixed), and `reader.css` sets `will-change: transform` on every `[data-rig-group]` (33 elements) at all times in normal motion, only disabling it in calm/reduced-motion. `PRODUCTION_RIG_PLACEMENTS` itself notes "one at a time" (`maxConcurrentGestures: 1`).
  - **Why:** The FR-8 "<=6 animated groups" budget is reported using a different unit than the actual rig groups, which can mask future budget growth and misstates documentation ("6 animated groups", 33 rig groups in the fidelity record). Permanently promoting 33 SVG groups on tablet is unnecessary memory/compositing overhead when at most one group animates.
  - **Fix:** Define the budget metric explicitly and align schema/docs/tests: either (a) count concurrently animated groups (`maxConcurrentGestures = 1`) and separately report animated placements/rig groups, or (b) treat rig groups as the budget unit and raise/document the limit if 27-30 is intended. Rename `animatedGroupCount`/assertions/docs accordingly. Apply `will-change: transform` only while a gesture is active (toggle a class/data attribute in `production-rig.ts`) or remove it.
  - **Requirement:** FR-8, NFR-1
  - **Test gap:** `deploy-artifacts.spec.ts:72-73` counts animated placement flags rather than animated rig groups; add an assertion for the selected definition and a guard against static `will-change` on inactive groups.

- **F3 - Inline Page 3 scene generator is uncommitted; no repository regeneration path**
  - **File:** `tests/unit/reader-production-scene.test.ts:68`, `index.html:15`
  - **What:** The 184,831-byte inline template and 13,812-byte metadata JSON in `index.html` are generated only by `.conductor/evidence/generate-inline-scene.mjs`, which is present locally but untracked/gitignored evidence, not a committed tool or package script. The freshness unit test checks equality between the composed scene and the inline template, but the repo has no committed command or documented procedure to regenerate `index.html`; a recipe/kit change will fail the test and leave a maintainer facing a 185 KB single-line manual edit.
  - **Why:** Weakens FR-2's "reusable data-driven wiring" and NFR-7 documentation accuracy. The source of truth (recipe composer) is duplicated into a checked-in artifact whose regeneration depends on a transient evidence script.
  - **Fix:** Commit a deterministic generator under `tools/assets/` (for example `build-production-scene-inline.ts`), expose it via a package script and/or integrate it into `validate:assets` (`--check` mode), document the command in `docs/art/art-kit.md` / `docs/reader-shell.md`, and have the freshness test failure message name the regeneration command.
  - **Requirement:** FR-2, NFR-7
  - **Test gap:** Freshness parity is tested, but no test checks that the regeneration workflow exists or is wired into scripts.

### Low

- **F4 - `conductor/product.md` and `conductor/product-guidelines.md` remain stale after the production slice**
  - **File:** `conductor/product.md:83`, `conductor/product-guidelines.md:41` (also line 46)
  - **What:** `product.md` still describes the 32-part kit and `product-guidelines.md` still says shell art is "Placeholder art ... no production kit imports" and lists hotspots as planned. They were correctly left untouched during Phase 4 because `conductor-implement §6` requires explicit user approval for product/guideline changes.
  - **Why:** NFR-7 doc accuracy / final doc sync is incomplete; product source-of-truth prose contradicts the delivered 36-part kit and Page 3 production slice.
  - **Fix:** After explicit user approval, update `conductor/product.md` and `conductor/product-guidelines.md` to reflect the 36-part kit, the delivered Page 3 production slice, and the remaining placeholder scope. Do not edit them as part of the automated review.
  - **Requirement:** NFR-7
  - **Test gap:** `check:docs` validates links/anchors only, not stale statements.

## Overrides

- none

## Plan compliance

All four phases have checkpoints and verified phase summaries; 39/39 plan tasks are marked complete. Checkpoint ranges match the supplied review scope, and the cross-phase diff contains only the expected production-slice code/tests/visuals/docs plus the documented `index.html`, cache-dir, and docs deviations. Phase 4 changed allowed synchronized docs (`README.md`, `docs/art/*`, `docs/reader-shell.md`, `conductor/tech-stack.md`) and no runtime/test source. Plan compliance is otherwise clean; F1 requires a code fix and regeneration of the inline artifact.

## Out of scope

- RM-13 whole-book final art approval / sign-off.
- RM-19 real iPad QA.
- Production art for library, cover, end, and Story Pages 1-2 and 4-8.
- RM-16 production offline narration audio precaching.
- Editing `conductor/product.md` and `conductor/product-guidelines.md` without explicit user approval.

## Debt

- **F4:** `conductor/product.md` and `conductor/product-guidelines.md` remain stale pending explicit user approval for product/guideline edits; proposed updates are recorded in F4 above. No issue created (documentation-only, Low, requires user approval).

## Doc sync

`pending` - awaiting review-fix round and post-review documentation sync.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 1 | 2 | 1 | 0 |
