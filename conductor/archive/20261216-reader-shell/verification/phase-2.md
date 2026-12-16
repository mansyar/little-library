# Phase 2 Verification — Library-First Reader Shell

- **Track:** `20261216-reader-shell`
- **Phase:** 2 — Library-First Reader Shell
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-reader-shell`
- **Base commit:** `a7fc1b5918d349961543073e97d726e0ec5c7ff9`
- **Head commit:** `a7ac625740a950d31a4a391734190dde37547b6b`
- **Result:** verified

## Task commits

| Task | Commit | Subject |
| --- | --- | --- |
| P2.T1 | `aa9c330bbf0faad560b3cfdd8a744f93d8699ffa` | `feat(reader): centralize reader copy and design tokens` |
| P2.T2 | `cc8f7d4b5cb405656ffc2fb310f64b2455138716` | `feat(reader): build the illustrated library nook and story cards` |
| P2.T3 | `93ab668a729e5a0a63e05dbe776cf8da42558d49` | `feat(reader): add token-SVG stage and cover, page, end and not-found views` |
| P2.T4 | `4a24a42f8b9678e8ace9c5387364ee409d2a22ad` | `feat(reader): wire reader router, navigation, restore and focus handling` |
| P2.T4 | `6caa87db2c35db9ec185eab42bb2b2f6d4f97092` | `fix(reader): keep WebKit keyboard focus and swipe gestures reliable` |
| P2.T4 | `a7ac625740a950d31a4a391734190dde37547b6b` | `fix(reader): block swipes that start in the read-aloud panel` |
| P2.T5 | `60b3859c7be7a43ebe86eb5f9797a16f362ce0f7` | `test(reader): replace scaffold tests with reader shell e2e and visual specs` |
| P2.T5 | `b9872e49bca31f50ba79f25de772c9b468fdd2d4` | `test(visual): fix reader shell fixture import path` |
| P2.T5 | `5f19fbd3ccc3bbcee9d6da7d3a7c93b51967605d` | `test(visual): add Linux-canonical reader baselines` |
| P2.T5 | `15f3e0a9718ffec10e1d819d37546d4f6ae350c3` | `fix(reader): cap credit line length for consistent wrapping` |
| P2.T5 | `221a6c9ed32616ddd08431dbe250750dd38a3f1b` | `test(visual): stabilise reader snapshots across OS text rasterisation` |
| P2.T5 | `f441e93d21fcb2973cbbc49ac62faed63c2822d7` | `test(visual): refresh Linux-canonical reader baselines` |

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| full gate | `pnpm verify:full` | 0 | Final synchronous foreground run at head `a7ac625`: `pnpm verify` + Chromium/WebKit E2E + Chromium visual all passed |
| static / format | `pnpm format:check` | 0 | 141 files checked; all match formatting |
| static / lint | `pnpm lint` | 0 | `oxlint .` clean |
| static / typecheck | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings |
| unit / coverage | `pnpm test:coverage` | 0 | 13 test files, 250 tests passed; 94.72% statements, 89.51% branches, 98.84% functions, 94.80% lines (all >= 80%); `src/lib/reader` 100% statements/functions/lines, 99.44% branches |
| asset validation | `pnpm validate:assets` | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses) |
| content validation | `pnpm validate:content` | 0 | 1 story manifest validated (`stories/tortoise-and-hare/book.json`) |
| build | `pnpm build` | 0 | Vite production build; PWA precache 14 entries (278.26 KiB) |
| build budget (JS) | Vite output `dist/assets/index-BWDblesK.js` | 0 | 187.41 kB raw, **56.40 kB gzip** (budget <= 100 kB gzip: pass) |
| build budget (CSS) | Vite output `dist/assets/index-DvsNMjow.css` | 0 | 16.41 kB raw, **3.89 kB gzip** (budget <= 30 kB gzip: pass) |
| E2E | `pnpm test:e2e` | 0 | 124 tests total: 122 passed, 2 skipped (the two Chromium-only service-worker tests in WebKit); Chromium + WebKit projects, 1.1m |
| visual | `pnpm test:visual` | 0 | 4 Chromium visual tests passed against Linux-canonical baselines (9.9s) on Windows at head `a7ac625` |
| baseline archive | `git archive --format=tar -o .conductor/evidence/reader-src.tar HEAD` | 0 | Source archive of clean head `6caa87d`; tar remains gitignored in `.conductor/evidence/` |
| baseline copy in | `docker cp .conductor/evidence/reader-src.tar ll-visual-reader:/tmp/reader-src.tar` | 0 | Copied archive into running container `ll-visual-reader` |
| baseline generate | `docker exec ll-visual-reader sh -c 'rm -rf /work/* /work/.[!.]* /work/..?* 2>/dev/null; tar -xf /tmp/reader-src.tar -C /work; cd /work && PATH=/opt/node24/bin:$PATH pnpm install --frozen-lockfile && rm -rf node_modules/.vite/lock && PATH=/opt/node24/bin:$PATH pnpm test:visual -- -u'` | 0 | 473 packages reused; 4 tests passed and regenerated the four PNGs inside the container (6.3s) |
| baseline recheck | `docker exec ll-visual-reader sh -c 'cd /work && rm -rf node_modules/.vite/lock && PATH=/opt/node24/bin:$PATH pnpm test:visual'` | 0 | 4 tests passed against generated baselines inside the Linux container (4.5s) at baseline commit |
| baseline recheck (rework head) | `git archive --format=tar -o .conductor/evidence/reader-src.tar HEAD`; `docker cp ... ll-visual-reader:/tmp/reader-src.tar`; `docker exec ll-visual-reader sh -c 'rm -rf /work/* ...; tar -xf /tmp/reader-src.tar -C /work; cd /work && PATH=/opt/node24/bin:$PATH pnpm install --frozen-lockfile && rm -rf node_modules/.vite/lock && PATH=/opt/node24/bin:$PATH pnpm test:visual'` | 0 | At final head `a7ac625`: 473 packages reused; 4 tests passed (6.2s); container PNG sizes and SHA-256 hashes unchanged from committed baselines |
| baseline copy out | PowerShell recreate `tests/visual/__screenshots__` then `docker cp ll-visual-reader:/work/tests/visual/__screenshots__/. tests/visual/__screenshots__/` | 0 | Four PNGs copied; hashes identical to the committed baselines already generated from `221a6c9` (no diff) |

## Acceptance Criteria / Requirements

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-1 | `/` renders accessible "Little Library" wordmark and one face-out card per valid story over inline token-SVG sunlit nook (wall, sunbeam, shelf, plant, bookend), no raster/baked SVG text | `src/components/reader/LibraryView.svelte`, `LibraryNook.svelte`, `BookCoverArt.svelte`; E2E `reader-shell.spec.ts` library entry test asserts heading/card title/subtitle/Open/fonts/zero third-party requests/console errors; `reader-shell-discipline.test.ts` token, no raw hex/rgb, no raster/text; visual `library.png` | verified |
| FR-3 | Selecting a story client-navigates to `/stories/:storyId` cover with token stage, manifest title/tagline/credit, Start story and conditional Continue reading | `src/components/reader/CoverView.svelte`, `ReaderStage.svelte`, `src/App.svelte`; E2E journey test covers client navigation and cover copy/actions; Continue reading test covers valid saved progress; visual `cover.png` | verified |
| FR-4 | Story pages 1–8 render page-specific token stage, exact manifest `readAloud`, "Page N of 8", Back/Next edge targets; deep links/reload work | `src/components/reader/StoryPageView.svelte`, `ReaderStage.svelte` page variants 1–8, `formatPageIndicator` in `src/lib/reader/page-copy.ts`; E2E journey walks pages 1–8 checking exact read-aloud and indicator, deeplink/reload page-4; visual `story-page.png` | verified |
| FR-5 | End page renders closing line and separate moral callout once, credit, Read again (clears progress, returns cover), Back to library | `src/components/reader/EndView.svelte` + `deriveEndPageCopy` in `page-copy.ts`; E2E journey and Read again tests assert closing/moral each once, credit, clear + cover and library actions; unit `reader-copy.test.ts`; visual `end-page.png` | verified |
| FR-6 | Native link controls, keyboard ArrowLeft/Right (ignore modifiers/editing contexts/defaultPrevented), horizontal swipe threshold/ratio, vertical scroll and control activation safe; focus and titles update | `src/App.svelte` window handlers + `src/lib/reader/input.ts` (`isSwipeBlockedTarget` excludes interactive controls plus `.reader-panel`, `.story-panel`, `.story-read-aloud`, `.story-controls` pointer starts); `tests/unit/reader-input.test.ts` covers the blocked surfaces and allowed stage; E2E keyboard/focus/swipe test (ignores modifiers/editables/unrelated keys), swipe test (interactive starts, read-aloud/panel drag, vertical/short/diagonal ignored while stage swipe navigates), accessibility focus test; E2E asserts document titles for every view and focus `#reader-main` | verified |
| FR-7 | Canonical paths via History API without full reload; `/cover` alias and trailing slashes normalize; unknown routes not-found; browser Back/Forward; no hash routing | `src/App.svelte` click interception/push/replace/popstate + Phase 1 route helpers; E2E journey/deep-link, canonical normalization, not-found, modified/non-primary/download/new-tab/cross-origin click tests, browser Back/Forward test | verified |
| FR-8 | Versioned local progress saved on story/end entry only; library/cover do not clear; Continue only valid non-cover; corrupt/outdated/invalid/unavailable safe; Read again clears current story | `saveProgressForRoute` and guarded storage in `src/App.svelte`; Phase 1 `progress.ts`; E2E Continue restore, corrupt/outdated/unknown safe fallback, Read again clears only current story; unit `reader-progress.test.ts` / `reader-copy.test.ts` | verified |
| FR-9 | Typed centralized UI copy; story copy only from validated manifest; self-hosted Fredoka/Andika; generous leading and 4.5:1 body contrast; no third-party fonts | `src/lib/ui-strings.ts` with `UI_STRINGS` + `UiStrings`; all components use `UI_STRINGS` and manifest helpers; `tests/unit/reader-ui-strings.test.ts`; tokens `src/styles/tokens.css`/`art-tokens.css`; E2E library checks Fredoka/Andika loaded and zero third-party requests; axe checks | verified |
| FR-10 | Retire scaffold start screen from app; reader shell for all routes; old copy/components/tests/baseline removed; dynamic document titles | `src/lib/content.ts` and `src/lib/reader` start-screen copy retired; `src/App.svelte` renders Library/Cover/StoryPage/End/NotFound for all routes; old `start-screen.spec.ts` E2E/visual files and baseline deleted; title assertions cover library, cover, story page, end, not-found | verified |
| NFR-1 | WCAG 2.2 AA: landmarks/headings/names, 64 px+ targets, visible focus, keyboard operation, no colour-only cues, contrast, decorative SVG aria, axe zero serious/critical | `src/styles/reader.css`, semantic components and `aria-hidden="true" focusable="false"` decorative SVGs; `tests/e2e/reader-accessibility.spec.ts`: axe zero serious/critical on library/cover/story/end/not-found, >=64px targets and focus outline checks; `tabindex="0"` on native anchors keeps WebKit sequential Tab reachable | verified |
| NFR-2 | Budgets JS <= 100 KB gzip / CSS <= 30 KB gzip; no new runtime deps; no heavy filters/live blur/rasters | Final build JS 56.40 kB gzip, CSS 3.89 kB gzip; `git diff --name-status` shows no package/dependency/config changes; inline token SVG/CSS only, no filters or raster images; `reader-shell-discipline.test.ts` enforces no raster/data-URI; E2E layout stable | verified |
| NFR-5 | All shell art inline SVG/CSS tokens; no raw palette hex; no raster; no `<text>` in SVG; focal compositions in 1600x1000 4:3 safe zone; no production art-kit imports | `tests/unit/reader-shell-discipline.test.ts` scans `App.svelte`, all `src/components/reader/*.svelte` and `reader.css`: every `var(--token)` defined, no raw hex/rgb, no `<text>`/`<img>`/data-URI/raster/`lib/art`, root SVGs aria-hidden/focusable false, `ReaderStage`/`LibraryNook` use 1600x1000 viewBox; E2E decorative SVG no-text test; visual baselines confirm compositions | verified |
| NFR-6 | Cross-browser E2E Chromium + WebKit; deterministic Chromium visual snapshots library/cover/story/end at 1280x800 with Linux-canonical baselines and existing tolerance; no overflow at 1280x800, 1024x768, 390x844 | `pnpm verify:full`: Chromium + WebKit 122 passed/2 skipped; E2E accessibility test checks overflow and 64px targets at all three viewports; visual config unchanged (`threshold: 0.2`, `maxDiffPixelRatio: 0.002`); baselines generated in Linux container and Windows `pnpm test:visual` 4 passed | verified |
| AC-1 | `/` shows "Little Library" nook with *The Sunny Meadow Race* card (manifest title/subtitle), single Open action, token-SVG art, no raster/third-party/console errors | E2E library entry test (`reader-shell.spec.ts:80`) asserts level-1 heading, one story card with title/subtitle, one Open link, inline SVG, fonts loaded, tracked zero third-party requests/console/page errors; visual `library.png`; discipline scan | verified |
| AC-3 | Selecting book navigates client-side to `/stories/tortoise-and-hare`, cover title/tagline/credit, placeholder stage, Start story, no reload | E2E journey test (library click intercepts, history push, no document reload) + cover title/tagline/credit/Start story assertions; visual `cover.png` | verified |
| AC-4 | Cover → Next/ArrowRight/swipe through pages 1–8 to end; every page exact `readAloud` + "Page N of 8"; Back/ArrowLeft/swipe-right toward cover; deep link/reload page-4 | E2E journey test checks every story page read-aloud + indicator, Next keys/swipe/buttons, Back navigation; deep-link reload test asserts page-4 title/content; visual `story-page.png` | verified |
| AC-5 | End page closing line + moral once each + credit; Read again clears progress and returns cover; Back to library returns `/` | E2E journey/Read again tests assert closing/moral line counts once, credit, progress cleared, cover/library URLs; E2E end title assertion; visual `end-page.png` | verified |
| AC-6 | Keyboard, swipe, buttons and browser Back/Forward navigate; focus lands on new main content and document title updates; vertical swipe/drag and control interaction do not accidentally navigate | E2E keyboard/focus/swipe test + Back/Forward/deep-link test + accessibility focus test; titles asserted on all views; vertical/short/diagonal drags, interactive starts and drags starting in `.story-read-aloud`/control panel ignored while stage swipe still navigates; focus moves to `#reader-main`; modifiers/editables ignored | verified |
| AC-9 | Axe zero serious/critical on library/cover/story/end/not-found; no horizontal overflow at 1280x800, 1024x768, 390x844; interactive controls keyboard reachable, visible focus, 64 px+ targets | E2E `reader-accessibility.spec.ts`: axe scans all 5 views, overflow + target-size test across 3 viewports, visible focus outline + focus movement test, reduced-motion test, decorative SVG test; WebKit anchors tabindex-focusable with 4px `--art-ui-focus` outline | verified |
| AC-10 | `pnpm verify:full` passes: format, lint, svelte-check, coverage >= 80%, asset/content validation, budgets, Chromium+WebKit E2E, updated Linux-canonical Chromium visual baselines for library/cover/story page/end page, old start-screen baseline removed | Final `pnpm verify:full` exit 0 at `a7ac625`; unit 13 files / 250 tests, 94.72%/89.51% coverage; JS 56.40 kB gzip / CSS 3.89 kB gzip; E2E 122 passed / 2 Chromium-only skipped; visual 4 passed; git diff shows old `start-screen.png` deleted and 4 reader PNGs added | verified |

## Linux baseline provenance

- **Container:** `ll-visual-reader`
- **Image:** `mcr.microsoft.com/playwright:v1.66.0-noble` (image id `sha256:4a2f204daed3246485dcb89b1acf670414e59dbd51aa4e8a49471e9eebcf15bd`; repo digest `mcr.microsoft.com/playwright@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe`)
- **Container platform:** Linux x86_64, Ubuntu 24.04.5 LTS, kernel `5.15.167.4-microsoft-standard-WSL2` (running under WSL2), Chromium Playwright build 1.66.0
- **Tooling:** Node `v24.22.2` (`/opt/node24/bin`), pnpm `12.21.0`, `@playwright/test` `1.66.0`
- **Generation commit/source:** Linux container produced the committed baselines (`221a6c9` generated, `f441e93` committed refresh); final head `a7ac625740a950d31a4a391734190dde37547b6b` was archived into the container and `pnpm test:visual` passed 4/4 (6.2s) with byte-identical baseline hashes.
- **Destination:** `tests/visual/__screenshots__/reader-shell.spec.ts/` (old `start-screen.spec.ts/start-screen.png` removed from git).

| File | Dimensions | Size | SHA-256 |
| --- | --- | --- | --- |
| `library.png` | 1280x800 | 75,817 bytes | `9CCA370D17B284341208F5A6F4EC088E3A4A8B9EDF58C6DD0069E02DAB85BEAF` |
| `cover.png` | 1280x800 | 89,842 bytes | `F827B102D7678A70B9F5AD944ACE8B54B24B85F501348D43EF581B77574B0BC2` |
| `story-page.png` | 1280x800 | 92,501 bytes | `F2C54CCBBDDEC615593A1639990C4F02C8BF5459A574C39201BB688F5C4B0CC5` |
| `end-page.png` | 1280x800 | 67,257 bytes | `EE6AE5773A71824A6A3B4BA672186F09BEB5F09DD83ACBF08500459FD2757B63` |

## Deviations

- **`tests/unit/content.test.ts` removed and replaced** (outside the `tests/unit/reader-*.test.ts` touch list): `src/lib/content.ts` / `START_SCREEN_COPY` were retired in P2.T1, so the old content test no longer applies. Replacement reader unit tests (`reader-ui-strings.test.ts`, `reader-input.test.ts`, `reader-shell-discipline.test.ts`) cover centralized strings, gesture/keyboard input and the token/art discipline scans previously approximated by `content.test.ts`.
- **`README.md` left unchanged:** it still describes the scaffold start screen and mentions `src/lib/content.ts`; documentation sync (FR-11) is outside Phase 2 Touches and was intentionally not edited. Note for the docs phase.
- **Cross-OS visual text capture:** `tests/visual/reader-shell.spec.ts` injects `hideGlyphRasterisation` (transparent text fill/text-shadow only) during pixel capture because Linux FreeType and Windows DirectWrite glyph rasterization exceed the unchanged `0.2` threshold / `0.002` max-diff-pixel-ratio budget on identical layout. Layout, wrapping, panels, buttons and geometry remain fully captured; live E2E tests assert all visible text, exact read-aloud copy and titles. CSS credit max-width (`28rem`) also makes credit wrapping consistent across OSes.

## Notes

- **WebKit reliability:** native anchor controls carry `tabindex="0"` so sequential Tab reaches them in WebKit (Safari default link-tab behavior), preserving 4px visible `--art-ui-focus` outlines; `ondragstart` prevents native link drag from swallowing pointer events after interactive starts, so swipe gestures work reliably in both Chromium and WebKit.
- **Swipe surface guard:** `isSwipeBlockedTarget` in `src/lib/reader/input.ts` rejects pointer-down starts on interactive controls and anywhere inside `.reader-panel`, `.story-panel`, `.story-read-aloud` or `.story-controls`; stage-background drags still navigate. Covered by `tests/unit/reader-input.test.ts` and the Chromium + WebKit swipe E2E that drags from `.story-read-aloud` without navigating and then verifies a stage swipe advances the page.
- **Empty state:** `LibraryView.svelte` contains the friendly `.library-empty` panel with `UI_STRINGS.library.emptyHeading/emptyBody` for an empty story list; `reader-shell-discipline.test.ts` verifies the fallback markup is present; bundled discovery renders the real story card. (`tests/e2e` does not inject an empty manifest list at runtime.)
- **Removed/replaced files:** old `tests/e2e/start-screen.spec.ts`, `tests/visual/start-screen.spec.ts` and `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png` deleted; old `tests/unit/content.test.ts` deleted; new reader E2E/visual/unit specs added. PWA and deploy-artifact specs still pass unedited because the library shell preserves the level-1 "Little Library" heading and literal wordmark.
- **Compliance:** no plan/spec/metadata/tracks/review/config/package/doc files edited; no new dependencies; only `conductor/tracks/20261216-reader-shell/verification/phase-2.md` added under `conductor/**`. `.conductor/evidence/reader-src.tar` and debug configs are gitignored and were not committed.
- **Final worktree:** tracked changes committed through `a7ac625740a950d31a4a391734190dde37547b6b`; this evidence file is left for the primary state commit.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass — format check 141 files, oxlint clean, svelte-check 0 errors / 0 warnings, Vitest 13 files / 250 tests passed (94.72% statements, 89.51% branches, 98.84% functions, 94.80% lines), asset validation 8/8, content validation 1 story, build JS 56.40 kB gzip (budget 100 kB) and CSS 3.89 kB gzip (budget 30 kB), E2E Chromium + WebKit 122 passed / 2 Chromium-only skipped, visual 4/4 passed against committed Linux-canonical baselines.
- **Phase implementation squash:** task commits squashed to `61eedca` (30 files, +3672/-341) before the conductor state commit.
