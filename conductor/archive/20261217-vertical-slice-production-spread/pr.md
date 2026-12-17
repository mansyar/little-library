## Summary

Story Page 3 of *The Tortoise and the Hare* now renders a complete production-grade spread composed from the validated Sunny Meadow kit, with inline SVG delivery, pivot-driven rig motion, the existing parallax/calm contracts, and the production daisy hotspot. Only `/stories/tortoise-and-hare/page-3` uses the production scene; every other view and story page keeps its placeholder art, and shell-only precache/service-worker behavior is unchanged. The slice stays inside the JS/CSS/SVG/DOM budgets with no new runtime dependencies or runtime asset requests, and is covered by unit, browser/axe, visual, fidelity-review, and documentation evidence.

## Track

- **ID:** `20261217-vertical-slice-production-spread`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261217-vertical-slice-production-spread/spec.md`](conductor/archive/20261217-vertical-slice-production-spread/spec.md)
- **Plan:** [`conductor/archive/20261217-vertical-slice-production-spread/plan.md`](conductor/archive/20261217-vertical-slice-production-spread/plan.md)
- **Review:** [`conductor/archive/20261217-vertical-slice-production-spread/review.md`](conductor/archive/20261217-vertical-slice-production-spread/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Production Page 3 Scene Composition & Kit Support | Typed inline-ready Page 3 scene composed from validated kit parts and metadata, including any required new kit parts. | verified | `e2290ef` | Added four validated props (`prop-daisy-patch`, `prop-motion-trail`, `prop-music-notes`, `prop-petal-accent`), bringing the kit to 36 parts; added scene recipe/runtime/schema and gallery/validator/tests. |
| 2: Reader Integration, Rig Motion, Calm Mode & Production Hotspot | Render Page 3 in the reader with parallax, rig motion, calm equivalents, production daisy hotspot, and preserved narration/read-along. | verified | `0fd1306` | Added `ProductionStoryStage.svelte`, production scene/rig/hotspot adapters, rig runtime; page-scoped stage keying and single-owner rig lifecycle; placeholder views untouched. |
| 3: Browser, Accessibility, Visual & Performance Hardening | Verify Page 3 across browsers, viewports, accessibility, visual baselines, and performance/offline budgets. | verified | `4157aac` | Inlined validated Page 3 SVG/metadata into `index.html` inside the existing shell precache entry to meet the 100 KB gzip JS budget without runtime fetches; added E2E journeys, axe/viewport checks, six Page 3 visual baselines, and budget invariants. |
| 4: Fidelity Review & Documentation | Complete fidelity-checklist review, accurate docs, and a green final full gate. | verified | `6d72439` | Committed Page 3 fidelity review record (12 dimensions, accepted deviations, limitations) and synced README/art/reader/tech-stack docs without claiming whole-book final art. |
| R1: Review Fixes | Resolve review findings F1, F2, F3. | verified | `0d37e06` | Fixed missing `drifting-petals-high` rig groups, aligned explicit animated-budget metrics with active-only `will-change`, and committed the deterministic inline-scene generator/check (`pnpm build:production-scene`, `pnpm check:production-scene`). F4 Low deferred. |

## Requirements

- [x] `FR-1` — Story Page 3 is composed from validated kit parts across all seven layers and the beat map, with only needed kit additions passing catalog/schema/validator/optimizer/gallery/tests (tests: `tests/unit/art-kit-catalog.test.ts`, `tests/unit/art-scene.test.ts`).
- [x] `FR-2` — Production scene renders inline only on `/stories/tortoise-and-hare/page-3`; library, cover, end, and other pages keep placeholder art; route/history/fallback behavior is preserved (tests: `tests/e2e/reader-production-scene.spec.ts`, `tests/unit/production-scene-generator.test.ts`).
- [x] `FR-3` — Layers use existing `data-layer`/`data-parallax`, presets, transitions, and transform/opacity tokens; calm mode presents static/held/fade equivalents; hidden-tab and teardown cancel or settle motion (tests: `tests/unit/motion-rig.test.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-production-scene.spec.ts`).
- [x] `FR-4` — Gentle pivot-driven rig motion runs only on production Page 3, one gesture at a time, with calm equivalents and no rapid shake/zoom/flash (tests: `tests/unit/motion-rig.test.ts`, `tests/unit/reader-production-scene.test.ts`, `tests/e2e/reader-production-scene.spec.ts`).
- [x] `FR-5` — Production daisy hotspot preserves the RM-11 contract: accessible label, caption, 64px safe-zone target, focus/non-color cue, keyboard/tap/repeat safety, two drifting petals, calm static state, shared Sound preference/cue lifecycle, swipe exclusion, polite status, and no narration/progress side effects (tests: `tests/e2e/reader-production-scene.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, `tests/unit/reader-production-scene.test.ts`).
- [x] `FR-6` — Narration/read-along auto-play, controls, word highlighting, hidden-tab pause, error status, route stop/reset, and visible HTML copy remain functional over production art (tests: `tests/e2e/reader-narration.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-shell.spec.ts`).
- [x] `FR-7` — Zero serious/critical axe violations in normal, calm, hotspot, and narration states; focus order, no overflow/overlap, 64px targets, contrast/non-color cues, decorative SVG hidden; verified at 1280×800, 1024×768, and 390×844 in Chromium and WebKit (tests: `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/reader-production-scene.spec.ts`).
- [x] `FR-8` — Budgets enforced: JS 86.44 kB gzip ≤ 100 KB, CSS 6.27 kB gzip ≤ 30 KB, Page 3 SVG 174,644 raw bytes ≤ 600 KB, 1,338 elements ≤ 1,500, 6 animated placements ≤ 6, 30 animated rig groups with at most 1 concurrent animated group, active-only `will-change`, no new runtime dependency, no external/runtime asset requests, unchanged 14-entry shell-only precache, coverage ≥ 80% (tests: `tests/e2e/deploy-artifacts.spec.ts`, `tests/unit/art-scene.test.ts`).
- [x] `FR-9` — Deterministic Page 3 visual baselines (normal/calm/highlighted/hotspot/calm-hotspot/sound-off) and remaining baselines unchanged; committed fidelity review record; documented slice architecture/deviation/limitations (tests: `tests/visual/reader-shell.spec.ts`, `verification/phase-4.md`, docs under `docs/art/` and `docs/reader-shell.md`).
- [x] `NFR-1` — Performance/bundle discipline holds; production SVG/metadata is inline with no runtime fetch, element/animated budgets pass, and `will-change` is applied only to active rig groups.
- [x] `NFR-2` — WCAG 2.2 AA baseline and inclusive motion verified through axe, keyboard/focus/target checks, non-color cues, and calm/reduced-motion equivalence.
- [x] `NFR-3` — Offline/privacy/dependency discipline holds: exact runtime dependencies unchanged, no analytics/accounts, no third-party or art runtime requests, unchanged storage keys and shell-only precache.
- [x] `NFR-4` — Production scene is typed/data-driven from kit metadata and reusable; stage/overlay separation and placeholder fallback remain; discipline tests are narrowed only for approved production modules (tests: `tests/unit/reader-shell-discipline.test.ts`, `tests/unit/reader-production-scene.test.ts`).
- [x] `NFR-5` — Motion uses transform/opacity only, settles/cancels on calm/hidden teardown, avoids timing races, and tests freeze motion/audio deterministically; mid-motion calm leaves a stable composition (tests: `tests/unit/motion-rig.test.ts`, `tests/e2e/reader-motion.spec.ts`, `tests/e2e/reader-production-scene.spec.ts`).
- [x] `NFR-6` — `pnpm verify:full` passes with Chromium + WebKit E2E/axe and visual baselines, coverage above 80%, and docs checks; evidence recorded under the track verification folder.
- [x] `NFR-7` — Slice docs, README, docs/art pages, and tech-stack accurately describe production Page 3 only without claiming all spreads are final. Product/guideline docs (`conductor/product.md`, `conductor/product-guidelines.md`) are intentionally deferred under review finding F4 pending explicit user approval.
- [x] `AC-1` — Complete production Page 3 scene in correct layer order/beat map, validated token-only kit parts, covered by catalog/schema/validator/optimizer/gallery tests.
- [x] `AC-2` — Only Page 3 renders production art inline with zero runtime SVG/asset requests and no new precache entry; route aliases/history/reload/fallback pass.
- [x] `AC-3` — Production layers respond to pointer/ambient parallax and page transitions; calm/reduced-motion and hidden-tab/teardown checks pass.
- [x] `AC-4` — Rig motion is observable only on Page 3 in normal mode, uses transform/opacity tokens, has held calm poses, repeats cleanly without drift/overlap, and leaves a stable scene after settle/teardown.
- [x] `AC-5` — Production daisy cue/response is anchored to the kit daisies and supports click/tap/keyboard, repeat-safe response, caption/label/live status, Sound on/off, swipe exclusion, and calm equivalent.
- [x] `AC-6` — Narration controls, highlighting, auto-play-after-unlock, hidden-tab pause, error status, Sound persistence, and visible read-aloud copy remain functional over production art.
- [x] `AC-7` — Chromium + WebKit browser/axe checks pass at 1280×800, 1024×768, and 390×844 in normal/calm plus hotspot/narration states with zero serious/critical violations, no overflow/overlap, focus order, and 64px targets.
- [x] `AC-8` — Build stays ≤ 100 KB gzip JS and ≤ 30 KB gzip CSS; Page 3 stays within raw SVG/element/animated-group budgets; coverage ≥ 80% for new code; no new dependency/external requests; shell-only precache unchanged; `pnpm verify:full` passes.
- [x] `AC-9` — Page 3 normal/calm/hotspot visual baselines updated while other baselines remain unchanged; fidelity review record committed; docs/README/tech-stack synced accurately; docs check and full gate pass (F4 product-doc caveat recorded in review).

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format + lint + types | `pnpm format:check` / `pnpm lint` / `pnpm check` | pass | 200 files formatted; lint warnings only, no errors; svelte-check 0 errors / 0 warnings |
| unit + coverage | `pnpm test:coverage` | pass | 33 files / 507 tests; 94.38% statements / 88.38% branches / 96.77% functions / 94.42% lines |
| asset + content + docs | `pnpm validate:assets` / `pnpm check:production-scene` / `pnpm validate:content` / `pnpm check:docs` | pass | assets 8/8; inline scene fresh (174,644 SVG bytes, 1,338 elements, 27 placements, 6 animated placements, 36 rig groups / 30 animated); 1 story manifest; 29 docs files / 202 links / 0 issues |
| build + budgets | `pnpm build` | pass | JS 307.76 kB raw / 86.44 kB gzip; CSS 32.69 kB raw / 6.27 kB gzip; HTML 200.87 kB raw / 28.09 kB gzip; precache 14 entries / 607.21 KiB |
| e2e + axe | `pnpm test:e2e` | pass | 250 tests: 247 passed, 3 Chromium-only PWA tests skipped, 0 failed across Chromium and WebKit (post-rebase, 2.9m) |
| visual | `pnpm test:visual` | pass | 26 tests / 40 baseline comparisons passed in Chromium (16.8s); only six Page 3 baselines changed from pre-track |
| integrated | `pnpm verify:full` (post-rebase rerun) | pass | `conductor/archive/20261217-vertical-slice-production-spread/verification/integrated.md`, `verification/phase-R1.md`, `verification/phase-4.md` |

## Media

![Production Page 3 daisy hotspot response](https://github.com/user-attachments/assets/6f3fb01a-a74e-44a7-b8ab-4f38f964b7a9)

Short 7 fps capture of the production Page 3 spread at tablet width: daisy hotspot activation, bloom response, petals, and ambient rig motion (captured on branch HEAD `e1d6daf`; production code tree identical to reviewed checkpoint `0d37e06`).

![Production Page 3 hotspot frame](https://github.com/user-attachments/assets/7d0ae956-8999-40b3-952f-559b79a7aa20)

Still frame of the same hotspot response state at 1280×800 (`e1d6daf`).

## Review

- **Verdict:** `PASS WITH FINDINGS`
- **Rounds:** 2
- **Fixed:** 3 findings (F1 High, F2 Medium, F3 Medium)
- **Accepted/deferred:** 1 (F4 Low: `conductor/product.md` and `conductor/product-guidelines.md` remain stale pending explicit user approval)

## Deviations and risks

- **Inline scene delivery:** The full validated Page 3 SVG and scene metadata are delivered inline in `index.html` inside the existing app-shell precache entry instead of as JS-imported SVG strings or runtime fetches. This was required because the composed scene plus shell exceeded the 100 KB gzip JS budget; no runtime request or new precache entry is added, and `pnpm check:production-scene` enforces freshness. Risk: `index.html` is larger (about 28.09 kB gzip) and regenerated via the committed `pnpm build:production-scene` generator.
- **Out-of-Touches phase edits:** `index.html` and six unit test files were touched in Phase 3 to inline the scene and isolate Windows parallel Vite SSR cache directories; `README.md`, `docs/art/asset-conventions.md`, and `docs/art/style-bible.md` were touched in R1 for documentation-only count/metric/generator sync. All are recorded in phase evidence.
- **Guard false positive:** `conductor/tech-stack.md` is listed in Phase 4/R1 Touches as synchronized documentation; `phase_guard.py` flags it as a conductor state file, a known false positive also accepted for earlier tracks.
- **E2E host variance:** Phase R1 default 10-worker E2E runs hit unrelated parallel-load timeouts on this Windows host; the complete suite passed at `--workers=4` and the post-rebase `pnpm verify:full` passed at default concurrency. No assertions or budgets were relaxed.
- **Fidelity / approval scope:** The committed Phase 4 fidelity review supports human art-direction approval at merge; it does not sign off whole-book final art (RM-13) or substitute for real iPad hardware QA (RM-19, out of scope). The HTML reading panel overlaps part of the Tortoise shell at tablet widths (accepted in the fidelity review), and visual baselines mask text glyphs.
- **Rebase:** Before opening the PR the branch was rebased onto `origin/main` (`b844734`, PR #12 hygiene changes) per direct user instruction. The only conflict was `conductor/tracks.md`; both the merged hygiene track and this track rows were kept. The non-`conductor/` tree is unchanged from the reviewed checkpoint and `pnpm verify:full` passed again on the rebased tree.

## Follow-ups

- none filed. Deferred debt F4: sync `conductor/product.md` and `conductor/product-guidelines.md` with the production slice only after explicit user approval.
- RM-13 covers production art for the remaining spreads and whole-book art approval; RM-19 covers real iPad QA.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration or feature flag is involved. Reverting restores placeholder Page 3 art and removes the four added kit props, scene modules, inline template block, and associated tests/docs. Shell precache entry count remains unchanged, so no service-worker migration is needed.
