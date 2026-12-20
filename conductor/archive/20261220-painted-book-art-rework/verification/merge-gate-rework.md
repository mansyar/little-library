# Merge-Gate Rework — Tower Human Decision

- **Track:** `20261220-painted-book-art-rework`
- **Date:** `2026-12-21` (local) / `2026-12-20T13:45:00Z`
- **Branch:** `feat/20261220-painted-book-art-rework`
- **PR:** https://github.com/mansyar/little-library/pull/18
- **Trigger:** Tower `CONDUCTOR_DECISION action=rework` after human merge-gate review.
- **Result:** verified pending push / CI confirmation

## Fixes

### 1. Stale review-render links after archival

- Updated every live review-render reference from `conductor/tracks/20261220-painted-book-art-rework/verification/review-renders/` to the archived location `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`:
  - `README.md` (lines 59, 113)
  - `docs/reader-shell.md` (lines 56, 117)
  - `docs/art/fidelity-checklist.md` (line 37)
  - `docs/art/painted-art.md` (line 102)
  - `docs/art/style-bible.md` (lines 248, 358)
  - `conductor/tech-stack.md` (line 6)
- Updated review tooling output constant `PAINTED_REVIEW_DIR` in `tools/assets/render-painted-review.ts` to the archived review-renders directory so `pnpm build && pnpm review:art` regenerates the committed archived pack in place (no new `conductor/tracks/...` directory is created).
- Updated `tests/unit/painted-review-plan.test.ts` expected directory and `tests/unit/check-docs.test.ts` `REVIEW_DIR`; added a regression assertion that the six live docs contain the archived path and contain no stale `conductor/tracks/20261220-painted-book-art-rework/verification/review-renders` reference.
- Verified `pnpm check:docs` (33 files, 342 links, 0 issues) and full unit suite pass.

### 2. Story Page 7 daisy-basket hotspot positioning

- Root cause: at reduced-motion/calm tablet layouts the calm-mode topbar message grows the story panel downward (`panel.bottom + 70px clearance` reaches ~674px at 1280×800 and ~690px at 1024×768). The previous anchor `(375, 840)` mapped to `(300, 672)` at 1280 and `(186, 645)` at 1024 — inside the avoidance clearance — so `projectHotspot` chose the first fallback candidate to the right of the panel and displaced the cue/response ~394 px / ~501 px off the basket onto the path near Hare's feet.
- Fix: moved the manifest `daisy-basket` anchor from `(375, 840)` to `(365, 920)` in `stories/tortoise-and-hare/art.json`. The new point is inside the painted basket bounds (`x 291..437`, `y 777..940` from the 1600×1000 master) and clears the calm-mode panel/topbar avoidance clearance at both tablet sizes (1280×800 raw `(292, 736)` vs clearance bottom 674; 1024×768 raw `(177.9, 706.6)` vs clearance bottom 690 — ≥16 px margin in both Chromium and WebKit where calm panel bottom is 619.9 px). It now projects to its exact painted point with zero avoidance displacement in normal and calm modes at both tablet sizes; no projection logic changes were made, so other pages' behaviour is unchanged.
- Updated expected manifest anchors in `tests/unit/painted-art-manifest.test.ts` (both assertions).
- Added E2E regression test `keeps the Story Page 7 daisy-basket cue and response on the painted basket at both tablet sizes in normal and calm modes` in `tests/e2e/reader-painted-views.spec.ts`: asserts anchor id `daisy-basket`, button/cue centers match the projected `(365, 920)` point exactly, cue transform equals `(365, 920)`, the point lies inside the painted basket bounds at both 1280×800 and 1024×768 in normal + reduced-motion modes, and the activated response transform matches the cue.
- Refreshed the four Page 7 Chromium visual baselines (`story-page-7`, `-hotspot-activated`, `-calm`, `-hotspot-calm-activated`) after confirming cue/response on the painted basket in the updated renders.
- Regenerated the review pack with `pnpm build && pnpm review:art` (79 artifacts under archived verification): Page 7 all 8 states now show cue/response on the painted daisy basket in normal and calm states (visually checked `...page-7-1280x800-hotspot-calm-activated.webp` and `...page-7-1024x768-hotspot-calm-activated.webp`). As in prior regenerations, a few unrelated hotspot-activated WebPs varied byte-wise due to pre-existing pointer-parallax capture timing.

### 3. Accepted art observations

- Per the tower decision, Page 2/Page 6 1024×768 edge crops, the library card portrait crop, and Tortoise partly behind the panel on Pages 1/2/5 are accepted as-is. No art masters or runtime WebPs were changed (`pnpm optimize:art:check` 11/11 byte parity).

## Verification

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| targeted E2E | `pnpm test:e2e -- --project=chromium --project=webkit tests/e2e/reader-painted-views.spec.ts -g "daisy-basket cue"` | 0 | 2/2 passed (Chromium + WebKit) for the new Page 7 regression check. |
| visual baseline refresh | `pnpm test:visual -- -u -g "story page 7"` | 0 | 2 tests passed; 4 Page 7 baselines regenerated. |
| review pack | `pnpm build && pnpm review:art` | 0 | 79 artifacts regenerated under the archived review-renders directory. |
| full gate | `pnpm verify:full` | 0 | format 188 files; oxlint 0 errors (pre-existing warnings only); svelte-check 0/0; Vitest 36 files / 567 tests passed with coverage 90.6% statements / 85.38% branches / 90.37% functions / 90.7% lines; `validate:assets` 8/8; `optimize:art:check` 11/11; `validate:content` 1 story; `check:docs` 33 files / 342 links / 0 issues; build OK (`index.html` 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.83 KiB); E2E Chromium + WebKit 338 tests: 334 passed, 4 expected WebKit skips, 0 failed (axe zero serious/critical; offline painted views); visual 28/28 passed. |

## Evidence Paths

- `stories/tortoise-and-hare/art.json` (Page 7 anchor `365, 920`)
- `tools/assets/render-painted-review.ts` (`PAINTED_REVIEW_DIR` archived path)
- `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-review-plan.test.ts`, `tests/unit/check-docs.test.ts`, `tests/e2e/reader-painted-views.spec.ts`
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-7*.png` (4 refreshed baselines)
- `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/` (79 regenerated artifacts)
- `README.md`, `docs/reader-shell.md`, `docs/art/fidelity-checklist.md`, `docs/art/painted-art.md`, `docs/art/style-bible.md`, `conductor/tech-stack.md`

## Notes

- No `.conductor/goal.json` reactivation was performed for this tower decision turn.
- Human final-art approval remains pending at the tower merge gate; re-run `CONDUCTOR_REPORT ... status=awaiting-merge` after pushing the fix commit and confirming PR CI.
