## Summary

Replaces the starter start screen with Little Library's library-first reader shell: a polished, responsive reading-nook entry screen and full cover → story page → end journeys built from original inline token-SVG placeholder art and self-hosted Fredoka/Andika typography. It adds validated manifest discovery, canonical History API routing, keyboard/swipe page navigation, accessible focus/title management, versioned local progress with safe fallbacks, friendly empty/not-found states, PWA offline precache, and Linux-canonical Chromium visual baselines for the four new reader views.

## Track

- **ID:** `20261216-reader-shell`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-reader-shell/spec.md`](conductor/archive/20261216-reader-shell/spec.md)
- **Plan:** [`conductor/archive/20261216-reader-shell/plan.md`](conductor/archive/20261216-reader-shell/plan.md)
- **Review:** [`conductor/archive/20261216-reader-shell/review.md`](conductor/archive/20261216-reader-shell/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Reader data, routing, and progress foundations | Pure library discovery, canonical routes, progress store, copy helpers, view models | verified | `993a10e` | No DOM/window side effects; unit coverage 100% lines for `src/lib/reader` |
| 2: Library-first reader UI, browser baseline, and visual snapshots | Entry nook, cover/story/end/not-found views, input handling, styles, E2E and Linux visual baselines; retire start screen | verified | `61eedca` | `tests/unit/content.test.ts` replaced by reader unit tests; baseline provenance recorded |
| 3: Reader journeys, accessibility, and offline hardening | Complete deep-link, persistence, failure, keyboard/swipe, responsive and PWA journey coverage | verified | `8acf956` | Chromium + WebKit; 3 Chromium-only PWA tests skip in WebKit; real empty-state SSR test added |
| 4: Product alignment and reader documentation | Reader reference, README, product/guidelines/tech-stack and art conventions alignment | verified | `e281f9a` | Followed by narrow docs-sync `1135cea` for remaining stale start-screen references |

Integrated verification was recorded in `88085b1`. Review round 1 returned `PASS WITH FINDINGS` (`36cd82e`); both findings were fixed in `40f0dc9` and post-review docs were synchronized in `aa212d3`.

## Requirements

- [x] `FR-1` — Library-first `/` reading nook with inline token-SVG placeholder art, accessible HTML wordmark and card controls, no rasters, no SVG `<text>`, no production kit imports (`tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/reader-shell.spec.ts`)
- [x] `FR-2` — Eager discovery from `stories/*/book.json` with raw JSON parsing, `BookManifestSchema` validation, title-then-id sorting, duplicate/invalid exclusion, and friendly empty state (`tests/unit/reader-library.test.ts`, `tests/unit/reader-library-render.test.ts`)
- [x] `FR-3` — Path routes `/`, cover, `page-1`..`page-8`, `/end`, `/cover` alias and trailing-slash normalization, friendly not-found view (`tests/unit/reader-routes.test.ts`)
- [x] `FR-4` — Cover displays manifest title, tagline and credit with Start story and conditional Continue reading (`tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-copy.test.ts`)
- [x] `FR-5` — Story pages overlay the complete `readAloud`, "Page N of 8", and Back/Next boundary actions (`tests/e2e/reader-shell.spec.ts`)
- [x] `FR-6` — End page shows closing line and separate non-duplicated moral callout, credit, Read again and Back to library (`tests/unit/reader-copy.test.ts`, `tests/e2e/reader-shell.spec.ts`)
- [x] `FR-7` — History API client navigation, popstate Back/Forward, reload/deep links, canonical replace without page reloads (`tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-routes.test.ts`)
- [x] `FR-8` — ArrowLeft/ArrowRight, horizontal swipe with vertical/control/read-aloud blocking, focus movement, per-view document titles, no auto-advance (`tests/unit/reader-input.test.ts`, `tests/e2e/reader-shell.spec.ts`)
- [x] `FR-9` — Versioned per-story localStorage progress with corrupt/outdated/unavailable/quota fallbacks; Read again clears only the current story (`tests/unit/reader-progress.test.ts`, `tests/e2e/reader-shell.spec.ts`)
- [x] `FR-10` — Self-hosted Fredoka/Andika, token-driven styles and centralized UI copy; starter start screen, copy module, tests and baseline retired (`tests/e2e/start-screen.spec.ts`, `tests/unit/reader-ui-strings.test.ts`, `tests/visual/reader-shell.spec.ts`)
- [x] `FR-11` — Reader reference, README, product, product-guidelines, tech-stack and art conventions aligned (`docs/reader-shell.md`, `README.md`, `conductor/tech-stack.md`)
- [x] `NFR-1` — Zero serious/critical axe violations on library, cover, story page, end and not-found; keyboard focus and 64px targets (`tests/e2e/reader-accessibility.spec.ts`)
- [x] `NFR-2` — Built JS 56.58 kB gzip (≤100 kB) and CSS 3.89 kB gzip (≤30 kB) (`tests/e2e/deploy-artifacts.spec.ts`)
- [x] `NFR-3` — PWA precache and offline navigation/deep-link behavior (`tests/e2e/pwa.spec.ts`)
- [x] `NFR-4` — Unit coverage exceeds the 80% gate with no new runtime dependencies (`pnpm test:coverage`)
- [x] `NFR-5` — No overflow and usable controls at 1280x800, 1024x768 and 390x844; visible focus (`tests/e2e/reader-accessibility.spec.ts`)
- [x] `NFR-6` — Chromium + WebKit E2E and Linux-canonical loading/cover/story/end visual snapshots at documented tolerance (`tests/e2e/**`, `tests/visual/reader-shell.spec.ts`)
- [x] `NFR-7` — Pure dependency-light reader modules, strict manifest validation, safe storage fallbacks, SVG discipline (`tests/unit/**`, `tests/unit/reader-shell-discipline.test.ts`)
- [x] `AC-1` through `AC-5` — Entry screen, manifest edge cases, cover actions, story reading pages, and end callbacks verified in E2E and unit tests
- [x] `AC-6` through `AC-8` — History/deep links, keyboard/swipe/focus, and persistence/fallback behavior verified in Chromium and WebKit
- [x] `AC-9` through `AC-11` — Accessibility/responsive audits, budgets/visual gate, and documentation checks pass

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass | `conductor/archive/20261216-reader-shell/verification/integrated.md` |
| lint | `pnpm lint` | pass | `conductor/archive/20261216-reader-shell/verification/integrated.md` |
| typecheck | `pnpm check` | pass — 0 errors / 0 warnings | `conductor/archive/20261216-reader-shell/verification/integrated.md` |
| unit | `pnpm test:coverage` | pass — 16 files / 281 tests | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| coverage | `pnpm test:coverage` | pass — 94.76% statements / 88.98% branches / 98.98% functions / 94.81% lines | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| assets | `pnpm validate:assets` | pass — 8/8 | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| content | `pnpm validate:content` | pass — 1 story manifest | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| docs | `pnpm check:docs` | pass — 27 files / 187 links / 0 issues | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| build | `pnpm build` | pass — JS 56.58 kB gzip, CSS 3.89 kB gzip, 14 precache entries | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| e2e | `pnpm test:e2e` | pass — 137 passed, 3 Chromium-only PWA skips in WebKit | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| visual | `pnpm test:visual` | pass — 4/4 Linux-canonical baselines | `conductor/archive/20261216-reader-shell/verification/phase-R1.md` |
| integrated | `pnpm verify:full` | exit 0 at `40f0dc9`; docs-only `aa212d3` rechecked with `pnpm check:docs` and `pnpm format:check` | `conductor/archive/20261216-reader-shell/verification/integrated.md` |

## Media

Captured at `aa212d3` from the production preview build at 1280x800; committed baselines are in `tests/visual/__screenshots__/reader-shell.spec.ts/` and these demo captures are not committed.

![Little Library library entry screen](.conductor/media/20261216-reader-shell/library.png)

![The Sunny Meadow Race cover](.conductor/media/20261216-reader-shell/cover.png)

![The Sunny Meadow Race page 3](.conductor/media/20261216-reader-shell/story-page.png)

![The Sunny Meadow Race end page](.conductor/media/20261216-reader-shell/end-page.png)

## Review

- **Verdict:** `PASS`
- **Rounds:** 1 review round plus one fix pass
- **Fixed:** 2 findings (F1 Medium: raw manifest parsing before validation; F2 Low: duplicate `cover-daisy` SVG id)
- **Accepted/deferred:** 0 review findings deferred; the documented visual capture glyph policy is an accepted deviation (see below)

## Deviations and risks

- **Visual snapshot glyph policy:** because the repository's tolerance (`threshold: 0.2`, `maxDiffPixelRatio: 0.002`) must stay unchanged, the reader visual spec renders glyph ink transparent during pixel capture to avoid cross-OS FreeType/DirectWrite rasterisation noise; layout, wrapping space, art, spacing and control geometry remain pixel-checked. Chromium + WebKit E2E independently asserts visible copy, font loading, document titles and focus. This is documented in `docs/deployment.md`, `verification/phase-2.md` and `verification/integrated.md`.
- **Starter retirement:** `src/lib/content.ts`, `tests/unit/content.test.ts`, the start-screen E2E baseline coverage and the old start-screen alone were replaced by reader shell tests and the four reader visual baselines, as required by the track spec.
- **No concept raster committed:** the temporary sunlit-nook concept image was used only as visual direction and is not committed, referenced in code or bundled.
- **Parallel docs track preserved:** `origin/main` (including docs-quality guardrails) was merged normally at `6d49a12`; shared `conductor/workflow.md` was intentionally not rewritten by this track.
- No production art kit imports, no raster assets, no SVG `<text>`, and no new runtime dependencies; narration/motion/hotspots/final art remain out of scope.

## Follow-ups

None. Narration/audio (RM-9), motion/transitions/calm mode (RM-10), hotspots (RM-11), and production art (RM-12/RM-13) remain future roadmap tracks.

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No persisted data migration is involved. Existing local progress under `little-library.reader.progress` is versioned and safely ignored when absent or invalid; clearing that key restores a fresh reader state.
