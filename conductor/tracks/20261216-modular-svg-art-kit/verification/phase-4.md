# Phase 4 Verification — Kit Validator, Generated Gallery, and Browser Render Verification

- **Track:** `20261216-modular-svg-art-kit`
- **Phase:** 4 — Kit Validator, Generated Gallery, and Browser Render Verification
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-modular-svg-art-kit`
- **Base commit:** `4ec630db3a507dd23733dd55c787926689992619`
- **Head commit:** `ea640201b3ceb347f7fa63adfcadac15aa435866` (squashed phase commit)
- **Result:** verified

## Commands

| Command | Result | Notes |
| --- | --- | --- |
| `pnpm exec vitest run tests/unit/validate-assets.test.ts` | passed | 42 tests; existing 7-check assertions updated to 8 with `art-kit`; temp fixtures generate minimal valid 32-part kit + gallery. |
| `pnpm exec vitest run tests/unit/art-kit-gallery.test.ts` | passed | 6 tests; escaping, determinism, metadata/controls/legend, CSS token/no-external checks, missing-input errors, CLI modes. |
| `pnpm verify:full` | passed | `pnpm verify`: format 116 files OK; lint clean; svelte-check 0 errors/warnings; unit 7 files / 174 tests; coverage 93.86% statements / 88.02% branches / 98.47% functions / 93.94% lines (new/changed: `art-kit-gallery` covered, `validate-assets` 95.28% stmts, `optimize-svg` 94.61%, `art-kit` gate 8/8 checks OK); `validate:content` 1 story; Vite build unchanged with PWA precache 14 entries / 116.05 KiB. E2E Chromium + WebKit 102 passed / 2 skipped, including 70 art-kit tests. Visual Chromium baseline 1 passed, untouched. |

## Acceptance criteria

| Criterion | Evidence |
| --- | --- |
| AC-3 — safe, token-only SVGs within budgets | `art-kit` check in `pnpm validate:assets` validates every catalog part for XML safety, token fallback exactness, raw/pure-black colors, no scripts/event handlers/external resources/images/text, ≤200 KB / ≤800 elements per SVG, ≤2 MB total, ≤2 filters, canonical optimizer form, rig/pivot/ground/expression/layer metadata. Passed 8/8 on repo; negative tests cover each failure category. |
| AC-4 — validator fails with file + part context and aggregates errors | `tools/assets/validate-assets.ts` `kitCheck` reports `art-kit: ...` messages naming part IDs and relative files; appended validator tests cover missing/malformed/schema-invalid catalog, missing/extra/orphan parts, naming/layer mismatches, unsafe/token/budget failures, pivot/ground/expression mismatches, stale gallery, canonical drift, and aggregate multi-part errors. |
| AC-6 — docs-only generated gallery | `tools/assets/build-kit-gallery.ts` generates deterministic LF `docs/art/gallery/index.html` + `gallery.css` from `kit.json` (all 32 parts grouped by kind/layer, catalog-escaping, metadata/pivots/grounds, lead expression radio controls, keyboard-operable search/kind/layer/reset with live status, docs-only legend). `tests/unit/art-kit-gallery.test.ts` covers escaping and byte-identical rebuilds; `buildKitGallery` output matches committed files byte-for-byte in validator freshness check. |
| AC-8 — Chromium + WebKit render and non-shipping | `tests/e2e/art-kit.spec.ts` renders all 32 SVG files standalone in Chromium and WebKit with no console/page errors, no external requests, no failed local loads, and non-zero visible bounding boxes; renders the `file://` gallery in both engines, verifies all catalog coverage/metadata/accessible summary labels, cycles all lead expression states, exercises keyboard search/filter/reset and empty state, and asserts no kit/gallery source names or SVG files exist in `dist/` or `sw.js`. Existing start-screen and visual baseline remain unchanged. |

## Art review evidence

- Full render/critique/refine review notes for all 32 parts: `.conductor/evidence/art-kit/review-notes.md` (Phase 2); refreshed Chrome/WebKit gallery screenshots: `.conductor/evidence/art-kit/e2e/chromium-gallery.png` and `.conductor/evidence/art-kit/e2e/webkit-gallery.png`; per-part render screenshots under `.conductor/evidence/art-kit/e2e/` and `.conductor/evidence/art-kit/review/`.
- Optimized kit sources remain visually unchanged; gallery visually reviewed in Chromium and WebKit (no clipping, expression toggle works, search/filter controls and status legible).
- Final art approval remains a human merge-gate decision.

## Deviations

- Added `docs/art/gallery/**` to `.oxfmtrc.json` `ignorePatterns` because the generated HTML/CSS are deterministic artifacts; formatting them with oxfmt would break generated freshness/byte-identity. This file was not listed in plan P4 Touches. No app, runtime dependency, or bundle changes.
- `tests/e2e/art-kit.spec.ts` non-shipping scan matches part IDs with boundaries in shipped text assets because `dist/` legitimately contains existing story audio under `dist/audio/tortoise-and-hare/` and CSS art token custom properties such as `--art-char-tortoise-skin`; no kit files, gallery files, kit JSON, SVG sources, or gallery names are shipped or precached.

## Notes

- `docs/art/gallery` is not imported by `src/main.ts` or the app; `dist/` and `sw.js` contain no kit/gallery files or marks.
- No new runtime dependencies; `svgo` remains the only Phase 3 build/dev addition.
- Existing Chromium visual baseline untouched (`tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png` unmodified).

## Primary verification

Primary verified the dirty tree against `pnpm verify:full` (passed; 174 unit tests, 102 e2e passed / 2 skipped with Chromium + WebKit, 1 visual baseline passed, 8/8 asset checks). Scope review confirmed only Phase 4 files plus the generated gallery and `.oxfmtrc.json` ignore entry changed; no conductor state changes were made by implementation before the primary state update. The worktree was clean after task commits. Phase guard passed after recording run metadata and this evidence file; task commits were squashed into the phase commit and the state commit followed.
