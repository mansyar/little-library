# Phase R1 Verification - Review Fixes (F1, F2, F3)

- **Track:** 20261217-vertical-slice-production-spread
- **Phase:** R1 - Review fixes for production rig composition, animated-group metrics/active-only compositing and committed inline scene generator
- **Date:** 2026-12-17
- **Branch:** `feat/20261217-vertical-slice-production-spread`
- **Code checkpoint:** `0d37e06` (`fix(review): resolve review findings F1, F2, F3`); phase base `b97f683`
- **Result:** verified (all product, unit, asset, docs, build, E2E and visual checks pass; default concurrency `pnpm verify:full` E2E leg flakes on unrelated timeouts under host load - details below)

## Commands Run

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Verify stage (final tree) | `pnpm verify` (foreground, synchronous) | 0 | `format:check` clean on 202 files; `lint` errors 0 (existing warnings only); `svelte-check` 0 errors / 0 warnings; `test:coverage` 33 files / 507 tests passed, coverage 94.38% statements / 88.38% branches / 96.77% functions / 94.42% lines; `validate:assets` 8/8 OK; `check:production-scene` inline scene fresh; `validate:content` 1 story manifest; `check:docs` 27 files / 201 links / 0 issues; `vite build` passed (PWA 14-entry precache). |
| Build measurements | `pnpm build` (inside `pnpm verify`) | 0 | JS 307.76 kB raw / 86.44 kB gzip; CSS 32.69 kB raw / 6.27 kB gzip; HTML 200.87 kB raw / 28.09 kB gzip; PWA precache 14 entries / 607.21 KiB. |
| Full gate attempt 1 | `pnpm verify:full` | 1 | `verify` passed (33 files / 507 tests; assets/content/docs/build OK). E2E under default 10 workers: 243 passed, 3 skipped, 4 failed - unrelated timeouts in `reader-hotspots.spec.ts` (`:677`, `:1376`, `:1529`, `:1606`). Targeted rerun of those four passed 4/4 (12.3 s). |
| Full gate attempt 2 | `pnpm verify:full` | 1 | `verify` passed; E2E 242 passed, 3 skipped, 5 failed - unrelated parallel-load timeouts in `reader-narration.spec.ts` (`:267`, `:312`, `:389`, `:464`) and `reader-shell.spec.ts` (`:745`). Targeted rerun of those five across Chromium + WebKit passed 10/10 (23.4 s). |
| Full gate attempt 3 | `pnpm verify:full` | 1 | `verify` passed (same counts/metrics as final verify stage above). E2E 243 passed, 3 skipped, 4 failed - unrelated parallel-load timeouts in `art-kit.spec.ts:56` (`prop-winding-path`, 30 s `boundingBox`), `reader-hotspots.spec.ts:1791` (60 s / `ERR_ABORTED`), `reader-narration.spec.ts:180` and `:389` (30 s context/timeout). All four tests passed in prior full E2E runs/attempts; no source change followed. |
| Complete E2E, reduced workers | `pnpm test:e2e --workers=4` | 0 | Full Chromium + WebKit suite: 247 passed, 3 skipped (Chromium-only PWA tests skipped in WebKit), 0 failed in 4.3 m. Confirms every E2E test passes with concurrency headroom; no test relaxed. |
| Visual baselines | `pnpm test:visual` | 0 | 26 tests / 40 baseline comparisons passed (22.4 s / 23.0 s across two runs). No baseline files changed; all Page 3 captures and placeholder captures matched unchanged. |
| Generator freshness | `pnpm check:production-scene` | 0 | `index.html inline production scene is fresh (174644 raw SVG bytes, 1338 elements, 27 placements, 6 animated placements, 30 animated rig groups, 36 total rig groups).` |
| Generator regeneration | `pnpm build:production-scene` | 0 | Deterministically rewrote the anchored template/metadata block in `index.html`; repeated `--check` reported fresh; formatter clean. |
| Targeted unit suite | `pnpm exec vitest run tests/unit/art-scene.test.ts tests/unit/motion-rig.test.ts tests/unit/reader-production-scene.test.ts tests/unit/production-scene-generator.test.ts tests/unit/reader-shell-discipline.test.ts` | 0 | 5 files / 51 tests passed (after correcting one generator test expectation). Full coverage run later passed 507/507. |

## Finding Resolution Evidence

### F1 (High) - `drifting-petals-high` rig gestures composed

- `src/lib/art/scenes/tortoise-and-hare-page-3.ts` now declares `rigGroups: ['petal-one', 'petal-three', 'petal-four']` on the `drifting-petals-high` placement (all three pivots exist in `prop-petal-accent` in `kit.json`).
- `src/lib/art/scene-schema.ts` adds `ScenePlacementSchema.superRefine` rejecting any placement with `animated: true` and missing/empty `rigGroups` ("animated placements must declare at least one rig group"). Existing composer validation continues to reject unknown kit pivots and duplicate groups.
- `index.html` regenerated with `pnpm build:production-scene`: composed rig groups increased from 33 to 36, animated rig groups from 27 to 30, including `drifting-petals-high:petal-one`, `:petal-three`, `:petal-four`.
- Tests:
  - `tests/unit/art-scene.test.ts` asserts the composed scene has 36 rig groups / 30 animated rig groups, the three petal groups are animated, and schema/composer rejects animated placements missing or with empty `rigGroups`.
  - `tests/unit/reader-production-scene.test.ts` asserts every selector from `listProductionRigSelectors()` exists in the composed scene, composed SVG, adapted scene and inline `index.html` template, and that inline rig-group count equals scene metrics.
  - `tests/unit/motion-rig.test.ts` no longer fabricates a fake group for every selector; `createFakeRoot` is derived from the real composed Page 3 `scene.rigGroups`, and a new test asserts every configured selector maps to a composed animated rig group and SVG hook.

### F2 (Medium) - explicit animated-group metrics and active-only `will-change`

- `src/lib/art/scene-schema.ts` replaces ambiguous `maxAnimatedGroups` with explicit `SCENE_ASSET_BUDGETS`: `maxAnimatedPlacements: 6`, `maxConcurrentAnimatedGroups: 1`, `maxElementCount: 1500`, `maxRawSvgBytes: 600 * 1024`.
- `src/lib/art/scene-runtime.ts` replaces `animatedGroupCount` with explicit metrics: `animatedPlacementCount` (6), `rigGroupCount` (36), `animatedRigGroupCount` (30), `maxConcurrentAnimatedGroups` (1, contract aligned with `getRigMotionPreset(...).maxConcurrentGestures = 1`), plus existing element/placement/raw-size metrics. Metadata carries the same fields.
- `src/lib/reader/production-rig.ts` sets `data-rig-active="true"` on the active rig group when an ambient or daisy response gesture starts and clears it in `stopAmbientGesture`, `stopResponse`, calm, hidden-tab suspend, cancel and teardown/dispose. No numeric duration literals were added (reader-shell discipline stays clean).
- `src/styles/reader.css` applies `will-change: transform` only to `.production-scene [data-rig-group][data-rig-active='true']`; removed the static bare `[data-rig-group]` rule and its calm/reduced-motion overrides. Inactive groups default to `will-change: auto`.
- Tests:
  - `tests/unit/art-scene.test.ts` enforces `animatedPlacementCount <= SCENE_ASSET_BUDGETS.maxAnimatedPlacements` (6), asserts `getRigMotionPreset(false).maxConcurrentGestures` equals the reported concurrent limit, and asserts exact placement/rig-group counts.
  - `tests/unit/reader-production-scene.test.ts` guards the active-only CSS selector, absence of the static bare rule, and updated metrics; freshness failure messages name `pnpm build:production-scene`.
  - `tests/unit/motion-rig.test.ts` asserts the active marker is present only during a gesture and cleared on settle/cycle, calm, suspend, response cancel/auto-clear and dispose.
  - `tests/e2e/deploy-artifacts.spec.ts` budget test now asserts ≤6 animated placements, metadata `animatedPlacementCount` equals DOM animation markers and ≤6, `rigGroupCount` equals SVG/metadata rig groups (36), `animatedRigGroupCount` equals animated metadata groups (30) and ≤ total rig groups, `maxConcurrentAnimatedGroups` ≤1, no baked `data-rig-active` in the static inline scene, and active-only CSS with no static bare rule.
  - `tests/e2e/reader-production-scene.spec.ts` asserts 6 animated placements, 30 animated rig groups (`[data-scene-animated="true"] [data-rig-group]`), 36 total rig groups; runtime asserts at most 1 active group, inactive computed `will-change: auto`, active `transform`, calm clears all markers, and daisy hotspot response activates only `daisy-patch:bloom-center` with `transform` while others remain `auto`.
  - `tests/visual/reader-shell.spec.ts` asserts 6 animated placements, 36 rig groups and 30 animated rig groups on the six Page 3 captures.
- Docs aligned: `docs/art/art-kit.md`, `docs/art/fidelity-checklist.md`, `docs/reader-shell.md`, `conductor/tech-stack.md`; plus minimal doc-sync deviations recorded below.

### F3 (Medium) - committed deterministic inline scene generator

- `tools/assets/build-production-scene-inline.ts` is a committed Node/TypeScript tool using Vite SSR (`createServer({ appType: 'custom', configFile: false, logLevel: 'silent', server: { middlewareMode: true } })`, `ssrLoadModule('/src/lib/art/index.ts')`, `ssrLoadModule('/src/lib/reader/production-scene.ts')`). It composes `getProductionScene('tortoise-and-hare-page-3')`, adapts it for the reader, expands self-closing tags and ambient drift, serializes metadata with escaped `<`, and deterministically replaces the anchored oxfmt-ignored template/script block in `index.html`. `--check` verifies freshness without writing.
- `package.json` adds `build:production-scene` (`pnpm build:production-scene`) and `check:production-scene` (`pnpm check:production-scene`), and wires `pnpm check:production-scene` into `pnpm verify` after `pnpm validate:assets`.
- `tests/unit/production-scene-generator.test.ts` covers deterministic block generation/replacement, anchored block insertion, package script/verify wiring and executes `main([... '--check'])` asserting exit 0, fresh message and unchanged `index.html`.
- `tests/unit/reader-production-scene.test.ts` freshness failures now name the exact regeneration command `pnpm build:production-scene`.
- Documented in `docs/art/art-kit.md`, `docs/reader-shell.md`, `docs/art/asset-conventions.md`, `README.md` and `conductor/tech-stack.md`.

## Updated Measured Budgets

| Measurement | Phase 4 | Phase R1 |
| --- | --- | --- |
| Built JS | 307.59 kB raw / 86.38 kB gzip | 307.76 kB raw / 86.44 kB gzip |
| Built CSS | 32.80 kB raw / 6.27 kB gzip | 32.69 kB raw / 6.27 kB gzip |
| Built HTML | 199.69 kB raw / 27.91 kB gzip | 200.87 kB raw / 28.09 kB gzip |
| PWA precache | 14 entries / 606.00 KiB | 14 entries / 607.21 KiB |
| Inline Page 3 raw SVG | 174,497 bytes | 174,644 bytes (≤ 600 KB) |
| Inline SVG elements | 1,338 | 1,338 (≤ 1,500) |
| Placements | 27 | 27 |
| Animated placements | reported 6 (old `animatedGroupCount`) | 6 (≤ 6 budget `maxAnimatedPlacements`) |
| Rig groups | 33 | 36 total: 30 animated rig groups, 6 non-animated |
| Concurrent animated groups | static `will-change` on all 33 | `maxConcurrentAnimatedGroups: 1` (rig preset 1; only active group has `will-change: transform`) |
| Inline template size | 184,831 bytes | 185,164 bytes |
| Inline metadata JSON size | 13,812 bytes | 14,658 bytes |

## Deviations

- `README.md`, `docs/art/asset-conventions.md` and `docs/art/style-bible.md` were updated for accurate unit/count/metric/documentation sync (F2/F3) even though only `docs/art/art-kit.md`, `docs/art/fidelity-checklist.md`, `docs/reader-shell.md` and `conductor/tech-stack.md` were listed in Touches. Changes are documentation-only, minimal, and required to remove stale "6 animated groups" / old measurement claims across the docs checked by `pnpm check:docs`. No Conductor state files or evidence records from prior phases were modified.
- The full default-concurrency `pnpm verify:full` command exited 1 on its E2E leg due unrelated parallel-load timeouts (different tests each run; each passed on rerun/prior runs). The final tree passed `pnpm verify` (exit 0), `pnpm test:e2e --workers=4` full suite (247 passed / 3 skipped, exit 0) and `pnpm test:visual` (26 passed, exit 0). No tests or source were relaxed to hide the flake.

## Notes

- No new runtime dependencies; asset bounds, precache glob/entries (14) and visual baselines remain unchanged.
- Only Story Page 3 is production art; all other views/pages remain placeholder. F4 (product/guidelines stale wording) was not touched and remains pending user approval.
- Working tree is clean ignoring `.conductor/` after code and evidence commits.

## Primary verification

- **Verifier:** primary orchestrator (independent of the Phase R1 subagent)
- **Date:** 2026-12-17
- **Base / reported commits:** `b97f683` -> `31fc29c` (code/tests/docs) + `24550e5` (evidence)
- **Pre-acceptance phase guard:** `phase_guard.py --phase R1 --phase-base b97f683 --reported-commits 31fc29c,24550e5` returned `can_squash: true`, clean working tree, no secret violations, no unreported commits, `has_primary_verification: false` before this section. Its only blocker was the known false-positive `state_violations: ["conductor/tech-stack.md"]`, which is explicitly listed in Phase R1 Touches as synchronized documentation. `outside_touches` was limited to documentation-only `README.md`, `docs/art/asset-conventions.md`, and `docs/art/style-bible.md`, recorded as justified deviations in the subagent evidence.
- **Independent static/unit/build gate:** `pnpm verify` -> exit 0 (format clean on 200 files; lint warnings only; svelte-check 0 errors / 0 warnings; 33 unit files / 507 tests passed; coverage 94.38% statements / 88.38% branches / 96.77% functions / 94.42% lines; validate:assets 8/8; check:production-scene fresh at 174,644 raw SVG bytes, 1,338 elements, 27 placements, 6 animated placements, 30 animated rig groups, 36 total rig groups; validate:content 1 story; check:docs 27 files / 201 links / 0 issues; build JS 307.76 kB raw / 86.44 kB gzip, CSS 32.69 kB raw / 6.27 kB gzip, HTML 200.87 kB raw / 28.09 kB gzip, PWA precache 14 entries / 607.21 KiB).
- **Independent full E2E gate:** `pnpm test:e2e --workers=4` -> exit 0 (complete Chromium + WebKit suite: 247 passed, 3 Chromium-only PWA tests skipped, 0 failed in 4.3m). The subagent recorded that default 10-worker `pnpm verify:full` E2E runs on this Windows host hit different unrelated 30-60s parallel-load timeout tests across three attempts; each affected test passed in targeted reruns/prior full runs and the complete suite passes with worker headroom. No test or budget assertion was relaxed.
- **Independent visual gate:** `pnpm test:visual` -> exit 0 (26 tests / 40 baseline comparisons passed in 22.5s; no baseline changed in R1).
- **Diff review:** primary inspected the R1 source/test diff. F1 adds `rigGroups` to `drifting-petals-high`, regenerates the inline scene to 36 rig groups / 30 animated, enforces non-empty `rigGroups` for animated placements in the schema, and derives rig tests from the composed scene. F2 replaces the ambiguous metric with `animatedPlacementCount` (6), `rigGroupCount` (36), `animatedRigGroupCount` (30) and `maxConcurrentAnimatedGroups` (1), and limits `will-change: transform` to `[data-rig-active='true']` with lifecycle cleanup. F3 commits the deterministic inline-scene generator, exposes `build:production-scene` / `check:production-scene`, wires freshness into `pnpm verify`, and documents regeneration. F1/F2/F3 are resolved; F4 remains deferred debt pending explicit user approval of product/guideline docs.
- **Result:** verified. No test or budget assertion was relaxed; the sole verification caveat is the documented default-10-worker host timeout flake, while `pnpm verify`, the complete E2E suite with `--workers=4`, and visual baselines all pass independently on the final tree.
