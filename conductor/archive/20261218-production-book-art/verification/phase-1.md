# Phase 1 Verification — Complete the production kit inventory and scene recipes

- Track: 20261218-production-book-art — Produce the remaining spreads, cover, and end page to production fidelity and approve the final art
- Phase: 1 — Complete the production kit inventory and scene recipes
- Date: 2026-12-18
- Branch: `t3/production-book-art`
- Base commit: `0f2ccd0`
- Head commit (code, at verification): `8747add`
- Result: **verified**

## Summary

The modular art kit grew from 36 to 43 parts and the scene registry from 1 to 11
production scenes (library, cover, Story Pages 1–8, end), each with a validated,
style-bible-compliant recipe. The delivered Story Page 3 recipe, metrics, and inline
freshness numbers are unchanged. `pnpm verify` passes end to end.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` (via `pnpm verify`) | 0 | All 203 files correctly formatted |
| Lint | `pnpm lint` (via `pnpm verify`) | 0 | No errors; pre-existing warnings in e2e specs only |
| Types | `pnpm check` (via `pnpm verify`) | 0 | svelte-check: 0 errors, 0 warnings |
| Tests | `pnpm test:coverage` (via `pnpm verify`) | 0 | 34 files, 585 tests passed; coverage 94.34% statements |
| Assets | `pnpm validate:assets` (via `pnpm verify`) | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses) |
| Production scene | `pnpm check:production-scene` (via `pnpm verify`) | 0 | Inline scene fresh: 174644 raw SVG bytes, 1338 elements, 27 placements, 6 animated placements, 36 rig groups (Page 3 unchanged) |
| Content | `pnpm validate:content` (via `pnpm verify`) | 0 | 1 story manifest validated |
| Docs | `pnpm check:docs` (via `pnpm verify`) | 0 | 29 files, 204 links, 0 issues |
| Build | `pnpm build` (via `pnpm verify`) | 0 | Vite production build succeeded |
| Assets (tooling) | `pnpm optimize:assets` | 0 | Canonicalized the 7 new kit SVGs (43 total) |
| Assets (tooling) | `pnpm gallery:assets` | 0 | Regenerated kit gallery (2 files, index.html changed) |
| Tests (targeted) | `pnpm test tests/unit/art-production-scenes.test.ts tests/unit/art-scene.test.ts tests/unit/art-kit-catalog.test.ts tests/unit/art-kit-schema.test.ts tests/unit/art-kit-gallery.test.ts tests/unit/validate-assets.test.ts tests/unit/optimize-svg.test.ts tests/unit/production-scene-generator.test.ts` | 0 | 8 files, 177 tests passed |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Registry/recipe validation covers all 11 production scene keys; Page 3 still passes its delivered contract | `tests/unit/art-production-scenes.test.ts` (registry order, book key match, per-scene schema validity); existing Page 3 assertions in `tests/unit/art-scene.test.ts` unchanged and green; `check:production-scene` freshness line identical to baseline | Pass |
| AC-2 | Every scene uses catalogued parts in canonical layer order with lighting, safe-zone content, token-only art, no text/raster/script/external refs, within budgets (≤600 KB, ≤1500 elements, ≤6 animated placements, ≤1 concurrent rig group) | Per-scene tests in `art-production-scenes.test.ts`: layer order/parallax/lighting, safe-zone anchors, compose metrics within `SCENE_ASSET_BUDGETS`, determinism, token-only/no-forbidden-markup assertions; runtime budget throws in `scene-runtime.ts`; schema animated-budget + safe-zone rules in `scene-schema.ts` | Pass |
| AC-3 | `pnpm validate:assets` passes for the final inventory, canonical SVGs, and fresh gallery | `pnpm verify` assets layer: 8/8 checks OK; `art-kit-catalog.test.ts` updated to 43 parts with new-part metadata/gallery exposure tests | Pass |
| P1.T1 | Scene key registry + schema/runtime extended for all production views; Page 3 preserved; deterministic composition | `SCENE_KEYS` (11 keys) and superRefine safe-zone/animated-budget rules in `src/lib/art/scene-schema.ts`; registry + budget enforcement in `src/lib/art/scene-runtime.ts`; commit `ef01629` | Done |
| P1.T2 | Only required reusable parts added, fully integrated (catalog, canonical SVGs, validator inventory, optimizer, gallery, tests) | 7 new parts: `prop-oak-leaf`, `prop-library-shelf`, `prop-library-bookend`, `prop-library-plant`, `layer-library-wall`, `layer-library-panel`, `layer-library-foreground`; `kit.json`, `REQUIRED_KIT_PART_IDS`, optimizer + gallery reruns; commit `25a3a5e` | Done |
| P1.T3 | Production recipes for library, cover, Pages 1–2 and 4–8, end per style bible; safe-zone `interactive` hotspot per Story Page 1–8 matching `tapMoment`; Page 3 intact | `src/lib/art/scenes/tortoise-and-hare-production.ts`; hotspot labels verified against `stories/tortoise-and-hare/book.json` tapMoments in tests (Page 3 keeps its delivered-closeup label); commit `ef01629` | Done |
| P1.T4 | Unit/asset coverage for every production scene, budget, hotspot placement, Page 3 regression; clear failures for unknown keys/parts, invalid placements, stale artifacts | `tests/unit/art-production-scenes.test.ts` (70 tests) plus updated `art-kit-catalog.test.ts` and registry expectation in `art-scene.test.ts`; existing validator failure tests in `validate-assets.test.ts` remain green; commits `ffbbaeb`, `8747add` | Done |

## Evidence paths

- `conductor/tracks/20261218-production-book-art/verification/phase-1.md` (this file)
- `src/lib/art/scenes/tortoise-and-hare-production.ts` — the 10 new production recipes
- `src/lib/art/scene-schema.ts`, `src/lib/art/scene-runtime.ts` — registry, validation, budgets
- `src/lib/art/kits/tortoise-and-hare/kit.json` and the 7 new canonical part SVGs under `layers/` and `props/`
- `tests/unit/art-production-scenes.test.ts` — production scene coverage

## Deviations

- `docs/art/gallery/index.html` regenerated via `pnpm gallery:assets` (outside Phase 1 Touches). Required: `validate-assets` enforces gallery freshness against the extended 43-part catalog, and `pnpm verify` must stay green. `gallery.css` was unchanged. Recorded per brief P1.T2.

## Notes

- Page 3 recipe file, metrics (27 placements, 36 rig groups, 6 animated placements), hotspot, and inline freshness output are byte-identical to the phase base; all pre-existing Page 3, motion-rig, reader, and generator tests pass unchanged.
- New parts were limited to what remaining scenes genuinely needed: the library nook (wall/panel/foreground layers, shelf, bookend, plant) and an oak-leaf tap prop for Page 4. All other scenes compose the existing 36 parts.
- All verification commands were run synchronously in the foreground. One `pnpm verify` attempt failed at lint (conditional expects in the new test file); fixed in `8747add` and the full verify was re-run green.
- Reader/inline wiring remains Phase 2 per the brief; no reader or generator files were touched.
