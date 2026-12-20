# Phase R1 Verification — Review Fixes

- **Track:** `20261220-painted-book-art-rework` — Replace inline SVG production art with a painted/hybrid illustration pipeline across all reader views
- **Phase:** R1 — Review Fixes
- **Date:** 2026-12-20
- **Branch:** `feat/20261220-painted-book-art-rework`
- **Base commit:** `d5946b9` (actual `git rev-parse HEAD` before starting; the brief-listed `6b3d0a0` is not present in this checkout)
- **Task commits:** `e25dd30` (F1 + F4), `14b52d2` (F2), `86665ef` (F3), `8e7594e` (F5), `261b63e` (review pack regeneration); this evidence file is committed immediately after
- **Result:** verified (agent verification complete; **final-art approval status remains pending human approval at the merge gate**)

## Findings Resolved

| Finding | Resolution | Tests / evidence | Status |
| --- | --- | --- | --- |
| **F1** — Painted motion controller kept animating detached DOM nodes after image-error fallback | `PaintedStage.svelte` now passes `use:paintedStageMotion={{ calm: calm || failed }}` and sets `data-painted-calm` from `calm || failed`, so entering error fallback stops drift, cancels pending frames and clears pointer motion while freezing overlays. | `tests/e2e/reader-painted-views.spec.ts` image-error fallback test now records WAAPI/Animation instances before load, asserts at least one animation was created, zero running animations after the image error, and no new animations after a post-error `pointermove`; also asserts `data-painted-calm="true"`. `tests/unit/reader-shell-discipline.test.ts` source assertion and `tests/unit/painted-stage.test.ts` component source assertions updated to the frozen-fallback contract. | resolved |
| **F2** — Story Page 4 hotspot anchor collided with topbar/panel clearance at both tablet viewports | Moved `oak-leaves-above-hare` from `(780, 160)` to `(1050, 230)` in `stories/tortoise-and-hare/art.json`. Measured clearance at both tablet viewports: 1280x800 screen point `(840, 184)` clears panel right+70 by 146 px and topbar bottom+70 by 18 px; 1024x768 screen point `(704, 177)` clears panel right+70 by 17 px and topbar bottom+70 by 12 px. Cue/response now sits on the painted oak canopy above Hare instead of the grass beside Tortoise. | Updated expected anchors in `tests/unit/painted-art-manifest.test.ts` (both assertions). Added primary-tablet (1280x800, 1024x768) declared-painted-anchor displacement assertion (`<= HOTSPOT_SAFE_AREA_CLEARANCE`) in `tests/e2e/reader-accessibility.spec.ts`. Refreshed four Page 4 visual baselines under `tests/visual/__screenshots__/reader-shell.spec.ts/` (`story-page-4`, `-calm`, `-hotspot-activated`, `-hotspot-calm-activated`). Regenerated review pack; visually checked `verification/review-renders/tortoise-and-hare-page-4-1280x800.webp`, `...-page-4-1024x768-hotspot-activated.webp` and the refreshed normal/calm activated baselines. | resolved |
| **F3** — Incomplete HTML escaping of `&&` in generated review contact sheet | Exported `buildPaintedReviewContactSheetHtml` and changed `.replace('&', '&amp;')` to `.replaceAll('&', '&amp;')` in `tools/assets/render-painted-review.ts`. Regenerated review pack; `contact-sheet.html` now contains `pnpm build &amp;&amp; pnpm review:art`. | Added escaping unit test in `tests/unit/painted-review-plan.test.ts` asserting the full escaped command and absence of `&amp;& ` / raw `&&`. | resolved |
| **F4** — Overloaded `data-painted-stage` attribute on nested elements in `StoryPageView.svelte` | Removed `data-painted-stage` from the `.reader-stage` wrapper; the child `PaintedStage` remains the single element carrying `data-painted-stage={scene.sceneKey}`. | Updated wrapper assertions in `tests/unit/painted-stage.test.ts` (no boolean `data-painted-stage="true|false"`; unknown-story fallback renders no `data-painted-stage`). Added `[data-painted-stage]` count equals scene count in `tests/e2e/reader-painted-views.spec.ts`. | resolved |
| **F5** — Prose duplication and stale Zod provenance summary | Changed `docs/dependency-licenses.md` to “AI-generated at build time under human art direction” and `src/lib/grown-ups/data.ts` Zod provenance to “Used in the app to validate story, art and narration manifests”. | Existing `tests/unit/grown-ups-data.test.ts` and grown-ups/E2E/docs checks pass in full gate. | resolved |

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| targeted unit | `pnpm test` | 0 | 36 files, 567 tests passed (includes new contact-sheet escaping test, updated anchors/wrapper/component assertions). |
| static | `pnpm format` / `pnpm check` / `pnpm lint` | 0 | Formatting applied; `svelte-check` 0 errors / 0 warnings; oxlint 0 errors (pre-existing-style warnings only). |
| targeted e2e | `pnpm test:e2e -- --project=chromium --project=webkit tests/e2e/reader-painted-views.spec.ts -g "falls back"` | 0 | Chromium + WebKit fallback motion teardown test passed. |
| targeted e2e | `pnpm test:e2e -- --project=chromium tests/e2e/reader-accessibility.spec.ts -g "aligns cue and response"` | 0 | 1280x800, 1024x768 and 390x844 anchor/projection/focus checks passed with new primary-tablet displacement assertion. |
| visual baseline refresh | `pnpm test:visual -- -u -g "story page 4"` | 0 | 2 tests passed; 4 Page 4 baselines regenerated after reviewing old vs new cue/response placement. |
| review pack | `pnpm build && pnpm review:art` | 0 | 79 artifacts regenerated (76 WebPs + `contact-sheet.html` + `contact-sheet.png` + `manifest.json`); `contact-sheet.html` contains escaped `&amp;&amp;`. |
| static / unit / asset / content / docs / build (full gate) | `pnpm verify` (inside `pnpm verify:full`) | 0 | 188 files formatted; oxlint 0 errors; svelte-check 0/0; Vitest 36 files / 567 tests; coverage 90.6% statements / 85.38% branches / 90.37% functions / 90.7% lines; `validate:assets` 8/8; `optimize:art:check` 11/11; `validate:content` 1 story; `check:docs` 33 files / 342 links / 0 issues; build OK (`index.html` 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.83 KiB). |
| e2e + a11y | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 336 tests — 332 passed, 4 expected WebKit skips (Chromium-only SW/offline), 0 failed; axe zero serious/critical; Chromium + WebKit. |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 28/28 passed against 42 baselines (refreshed Page 4 baselines included). |
| full gate | `pnpm verify:full` | 0 | Passed end-to-end in the foreground (~5.2 min E2E + 21.8 s visual). |

## Acceptance / Review Coverage

| Requirement | Evidence | Status |
| --- | --- | --- |
| FR-4, AC-4 (F1) | Fallback E2E verifies zero running animations and no new pointer animation on the stage after image error; `data-painted-calm="true"`. | pass |
| FR-6, AC-6 (F2) | Page 4 anchor updated to `(1050, 230)`, unit manifest anchors updated, primary-tablet anchor displacement E2E guard added, baselines and review renders refreshed and visually checked. | pass |
| FR-11 (F5) | Dependency licences wording and grown-ups Zod ledger description updated; grown-ups/unit/docs checks pass. | pass |
| FR-12, AC-12 (F3) | Contact-sheet HTML escaping unit test; regenerated `contact-sheet.html` uses `&amp;&amp;`. Human final-art approval still pending at merge gate. | pass (human approval pending) |
| No duplicate `data-painted-stage` (F4) | Wrapper attr removed; unit/E2E single painted-stage element assertions pass. | pass |
| FR-13, AC-13 | `pnpm verify:full` exit 0 with all static/unit/asset/content/docs/build/E2E/axe/visual layers passing. | pass |

## Evidence Paths

- Evidence report: `conductor/tracks/20261220-painted-book-art-rework/verification/phase-R1.md`
- Review pack (regenerated): `conductor/tracks/20261220-painted-book-art-rework/verification/review-renders/` (76 WebPs, `contact-sheet.html`, `contact-sheet.png`, `manifest.json`)
- Page 4 visual baselines: `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-4*.png` (4 files)
- Changed source/tests/docs: `src/components/reader/PaintedStage.svelte`, `src/components/reader/StoryPageView.svelte`, `stories/tortoise-and-hare/art.json`, `tools/assets/render-painted-review.ts`, `docs/dependency-licenses.md`, `src/lib/grown-ups/data.ts`, `tests/unit/painted-art-manifest.test.ts`, `tests/unit/painted-review-plan.test.ts`, `tests/unit/painted-stage.test.ts`, `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`

## Deviations

- `tests/unit/reader-shell-discipline.test.ts` (outside plan R1 `Touches`): updated its exact-source assertion from `use:paintedStageMotion={{ calm }}` to `use:paintedStageMotion={{ calm: calm || failed }}`, required by the F1 fix; no other behavior changed.
- Regenerated review pack contains 9 unrelated hotspot-activated WebPs beyond Page 4 (e.g. Page 1 1024x768, Page 5 1024x768/1280x800, Page 6 1024x768, Page 7 1024x768/1280x800, Page 8 1280x800) plus `contact-sheet.png`. These are outputs of the mandated `pnpm review:art` run; repeated runs showed the tool's hotspot-activated captures are not byte-deterministic due to pointer-parallax timing after programmatic clicks (pre-existing behavior; only the F3 escaping issue was in scope). Page 4 renders and `contact-sheet.html` are the intentional changes.

## Notes

- All code/test/doc edits stayed within F1–F5 scope; no Conductor state files (`plan.md`, `spec.md`, `metadata.json`, `tracks.md`, `conductor/index.md`), `review.md`, or `pr.md` were edited by this phase.
- The primary-tablet displacement guard uses `HOTSPOT_SAFE_AREA_CLEARANCE` (70 px) as the “large displacement” threshold: existing outer anchors have modest viewport-edge/clearance trims (e.g. Page 2 1024x768 ≈ 56 px, Page 8 1024x768 ≈ 60 px), while the old Page 4 placement shifted hundreds of pixels onto the grass and would fail.
- Full gate was run synchronously in the foreground after all edits and before committing; no files changed between the passing gate and the task commits (only this evidence file and commits followed).
- Human final-art approval (AC-12) remains pending at the merge gate; this phase does not claim human approval.

## Primary verification

- **Date:** 2026-12-20
- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass — format 188 files, oxlint 0 errors (pre-existing warnings only), svelte-check 0 errors/0 warnings, Vitest 36 files / 567 tests, coverage 90.6% statements / 85.38% branches / 90.37% functions / 90.7% lines, `validate:assets` 8/8, `optimize:art:check` 11/11, `validate:content`, `check:docs` 33 files / 342 links / 0 issues, build OK (`index.html` 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, Workbox precache 25 entries / 2,243.83 KiB); E2E Chromium + WebKit 336 tests: 332 passed, 4 expected WebKit skips, 0 failed including axe zero serious/critical; visual 28/28 against 42 baselines including refreshed Page 4 states.
- **Independent check:** viewed refreshed `verification/review-renders/tortoise-and-hare-page-4-1280x800-hotspot-activated.webp` — oak-leaf cue and response now sit on the oak canopy above Hare, clear of the text panel/topbar. Confirmed F1–F5 diffs are minimal root-cause fixes with tests.
- **Files/state review:** all changes are within R1 `Touches` except `tests/unit/reader-shell-discipline.test.ts` (documented deviation — exact source assertion updated for the F1 `calm: calm || failed` fix; accepted as necessary and minimal). The 19 regenerated `verification/review-renders/**` files are the plan-mandated review pack refresh from the F2/F3 fixes (including non-deterministic hotspot capture updates noted in deviations); accepted as evidence-artifact exception.
- **Acceptance:** F1, F2, F3, F4, F5 all resolved with tests; AC-4/AC-6/AC-11/AC-12/AC-13 evidence refreshed.
