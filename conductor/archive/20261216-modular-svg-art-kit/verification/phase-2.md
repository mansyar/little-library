# Phase 2 Verification

- **Track:** `20261216-modular-svg-art-kit`
- **Phase:** `Modular Sunny Meadow Kit SVG Masters and Catalog`
- **Date:** `2026-12-16T17:48:00+11:00`
- **Branch:** `feat/20261216-modular-svg-art-kit`
- **Base commit:** `b7c205235efe3c6c14c0b2fbd419b133ff1a7c45`
- **Head commit:** `45fd633901337e2af82a5740ea97447dd8f9245f` (phase checkpoint; task commits `921569a`, `1aee4c1`, `1094344`, `3728fbd`, `eecc5e4` squashed into this commit)
- **Result:** `verified`

## Commands

| Layer       | Command                                                   | Exit | Summary                                                                                                                               |
| ----------- | --------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------- |
| format      | `pnpm format:check`                                       | 0    | 111 files formatted (including `kit.json`).                                                                                           |
| lint        | `pnpm lint`                                               | 0    | oxlint clean.                                                                                                                         |
| typecheck   | `pnpm check`                                              | 0    | svelte-check 0 errors, 0 warnings.                                                                                                    |
| coverage    | `pnpm test:coverage`                                      | 0    | 5 files, 139/139 tests; global 93.23% stmts / 88.26% branches / 97.54% funcs / 93.18% lines.                                         |
| asset check | `pnpm validate:assets`                                    | 0    | 7/7 existing checks OK.                                                                                                               |
| content     | `pnpm validate:content`                                   | 0    | 1 story validated.                                                                                                                    |
| build       | `pnpm build`                                              | 0    | Vite build succeeded; unchanged start-screen bundle and 14-entry precache.                                                            |
| e2e         | `pnpm test:e2e`                                           | 0    | Chromium + WebKit: 32 passed, 2 skipped (service-worker tests Chromium-only by design).                                               |
| visual      | `pnpm test:visual`                                        | 0    | Chromium start-screen tablet-landscape baseline matches unchanged.                                                                     |
| phase gate  | `pnpm verify:full`                                        | 0    | Full gate passed.                                                                                                                     |
| catalog     | Node schema parse of `kit.json` via `parseKitManifest`    | 0    | `kit ok tortoise-and-hare 32`.                                                                                                         |
| render      | `node .conductor/evidence/art-kit/render-review.mjs`      | 0    | Both browsers: 32/32 parts, zero non-zero-bounds gaps, 0 console/page/failed/external errors, lead expression toggles verified.        |
| generator   | `node .conductor/evidence/art-kit/generate.mjs`           | 0    | 32 SVG parts + `kit.json`; 219.6 KB total; max part 18,009 bytes / 127 elements.                                                        |

## Acceptance criteria

| ID   | Criterion | Evidence | Status |
| ---- | --------- | -------- | ------ |
| AC-2 | Exact 32-part `tortoise-and-hare` kit catalog and SVG masters with required IDs/files, rig pivots, ground anchors, lead expressions, lighting variants and bleed layers. | `src/lib/art/kits/tortoise-and-hare/kit.json` (9 characters, 12 props, 11 layers); SVGs under `characters/`, `props/`, `layers/`; generator self-check asserting `data-part`/`data-pivot`/`data-ground`/`data-expression`/`data-layer`/`data-parallax`/`data-lighting`; catalog pivots and viewBoxes match. | pass |
| AC-3 | SVG safety, palette tokens and budget rules; genuine render → critique → refine pass across all 32 parts. | Generator safety check (no script/events/external resources/raster/text/filters; exact `var(--art-*, #fallback)` tokens from `art-tokens.css`; no pure black); `<200 KB` & `<800` elements per part; review screenshots and critique under `.conductor/evidence/art-kit/`; refined path, clover, signpost; Chromium + WebKit clean. | pass |

## Evidence

- Catalog: `src/lib/art/kits/tortoise-and-hare/kit.json` — `schemaVersion: 1`, id `tortoise-and-hare`, storyId `tortoise-and-hare`, stage `1600×1000`, safe zone `133.33,0,1333.33,1000`, bleed `-160,-100,1920,1200`.
- Characters (9): `char-tortoise`, `char-hare`, `char-squirrel`, `char-rabbit-tall`, `char-rabbit-small`, `char-robin`, `char-bluebird`, `char-butterfly`, `char-snail` — tight local numeric viewBoxes, `data-ground`, named `data-pivot` groups; Tortoise expressions `calm-smile` (default), `warm-nod`, `peaceful-hum`, `grateful-grin`; Hare expressions `joyful-grin` (default), `cheerful-pride`, `contented-yawn`, `sleepy`, `admiring-beam`.
- Props (12): `prop-oak`, `prop-winding-path`, `prop-daisy`, `prop-buttercup-cluster`, `prop-bluebell`, `prop-grass-tuft`, `prop-signpost`, `prop-start-line`, `prop-finish-line`, `prop-daisy-basket`, `prop-clover`, `prop-meadow-bell-flower` — tight local viewBoxes with pivots on animatable stems, leaves, blooms, posts, swags, garland, bow, handle, basket, daisies, clover leaves and signpost board.
- Layers (11): `layer-sky-{morning,midday,golden-hour}`, `layer-light-{morning,midday,golden-hour}`, `layer-far-hills`, `layer-far-treeline`, `layer-mid-meadow-ground`, `layer-foreground-left`, `layer-foreground-right` — bleed viewBox `-160 -100 1920 1200`, root `data-layer`/`data-parallax`/`data-lighting`; parallax ranges: sky 0.06, far 0.26/0.32, mid 0.58, foreground 1.12/1.16, light-atmosphere 0.1.
- Review evidence (gitignored, not committed): `.conductor/evidence/art-kit/review-notes.md`, `.conductor/evidence/art-kit/review/report.json`, contact sheets `characters`, `props`, `layers`, `expressions` in Chromium and WebKit, composites `morning`/`midday`/`golden-hour` in Chromium and WebKit, and per-part solo renders under `.conductor/evidence/art-kit/review/parts/`.
- Generator source (gitignored): `.conductor/evidence/art-kit/{common,catalog,characters-lead,characters-friends,props-nature,props-race,layers,generate,render-review}.mjs`.

## Art review pass

- Round 1 findings: winding path read as a straight plank; clover overlapped into a dark pinwheel; signpost board read as a paddle; golden-hour halo heavy in the first composite.
- Round 2 refinements: rewrote winding path as a variable-width S-curve ribbon with highlights/dashes/tufts; rebuilt clover leaves with shorter base, inner heart layer and clear center; reshaped signpost into a distinct rounded arrow; re-reviewed golden-hour composite with readable foreground.
- Re-rendered all 32 parts and composites in Chromium and WebKit; 0 errors; expression toggles verified (only selected expression visible).
- Verdict: Approve for Phase 2; final art approval remains a human merge-gate decision.

## Deviations

- None in scope or contract. The art generator/review harness lives under gitignored `.conductor/evidence/art-kit/` as working evidence; the committed deliverables are only the catalog and 32 SVG masters under `src/lib/art/kits/tortoise-and-hare/`.

## Notes

- Existing `validate:assets` (7 checks) still passes unchanged; kit enforcement is intentionally added in Phase 4 per plan.
- `kit.json` was formatted with oxfmt after generation; regenerating with the review generator should be followed by `pnpm exec oxfmt src/lib/art/kits/tortoise-and-hare/kit.json`.

## Primary verification

- Independent primary re-run of `pnpm verify:full` from task-commit head `eecc5e4`: exit 0 — format, lint, typecheck, coverage (139 tests), existing asset/content validation, build, Chromium+WebKit E2E (32 passed, 2 skipped), Chromium visual baseline (1 passed).
- Confirmed phase diff touches only `src/lib/art/kits/tortoise-and-hare/**`; working tree clean at phase head.
- Catalog schema parse confirmed via `parseKitManifest`; generator self-check and review self-check both clean.
