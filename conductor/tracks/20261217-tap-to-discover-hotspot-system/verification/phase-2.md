# Phase 2 Verification — Reader Hotspot UI, Placeholder Responses, Caption & Sound Wiring

- **Track:** 20261217-tap-to-discover-hotspot-system — Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility
- **Phase:** 2 — Reader Hotspot UI, Placeholder Responses, Caption & Sound Wiring
- **Date:** Thu Dec 17 2026
- **Branch:** `feat/20261217-tap-to-discover-hotspot-system`
- **Phase base commit:** `cd6b69ae7c2843ae134a180c19849dc3691e06b6`
- **Head commit (task-level changes):** `3d70443`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` | 0 | All matched files use the correct format (184 files). |
| Lint | `pnpm lint` | 0 | `oxlint .` passed; only pre-existing/non-blocking `no-underscore-dangle` and helper-scope warnings, no errors. |
| Typecheck | `pnpm check` | 0 | `svelte-check` found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 28 test files passed, 452 tests passed; 95.5% statements, 89.98% branches, 98.22% functions, 95.56% lines. |
| Assets | `pnpm validate:assets` | 0 | Asset validation passed: 8/8 checks OK. |
| Content | `pnpm validate:content` | 0 | 1 story manifest validated (`stories/tortoise-and-hare/book.json`). |
| Docs | `pnpm check:docs` | 0 | Files checked 27, links checked 191, issues 0. |
| Build | `pnpm build` | 0 | Built successfully; JS 82.88 kB gzip, CSS 5.95 kB gzip, 14 precache entries. |
| E2E | `pnpm test:e2e` | 0 | 199 passed, 3 skipped (Chromium + WebKit), 1.6m; includes new hotspot and accessibility coverage. |
| Visual | `pnpm test:visual` | 0 | 12 passed (Chromium), 8.5s; story baselines refreshed and 2 hotspot baselines added. |
| Full | `pnpm verify:full` | 0 | Combined format, lint, check, test:coverage, validate:assets, validate:content, check:docs, build, E2E and visual all green. |

The first full run failed at `pnpm lint` on one unused test binding in `tests/e2e/reader-hotspots.spec.ts`; it was fixed in `3d70443`, then `pnpm verify:full` was re-run and exited 0 (retry 1 of 2).

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-1 | One native hotspot per `page-1`..`page-8` from `tapMoment`, accessible name from `accessibleLabel`, none on cover/end. | `TapHotspot.svelte` native `<button type="button" aria-label={hotspot.accessibleLabel}>` rendered keyed in `StoryPageView.svelte`; `tests/unit/hotspot-ui.test.ts` SSR assertions; E2E `renders one labelled native hotspot and caption on every story page, none on cover or end`. | met |
| FR-2 | Visible non-color-only cue from page open, slow non-flashing idle shimmer, ≥64×64 target, visible focus ring, token SVG. | `.tap-hotspot-layer`/`.tap-hotspot-cue` glow + ring + diamond mark in `TapHotspot.svelte`; `.tap-hotspot` measured projection (`HOTSPOT_TARGET_SIZE = 72`) and focus-visible outline; unit projection tests at 1280×800, 1024×768, 390×844; E2E `shows a visible cue with slow idle shimmer, focus ring and reduced-motion override` and responsive viewport test. | met |
| FR-3 | Page-specific placeholder response for all 8 beat maps using transform/opacity-only motion and settle to baseline. | Token-SVG groups and CSS keyframes in `TapHotspot.svelte`/`reader.css` for butterfly, bluebird, daisy, oak leaf, snail, bell flower, basket and clover; `tests/unit/hotspot-ui.test.ts` visual coverage; E2E `plays each page-specific response visual in normal and calm modes`. | met |
| FR-4 | Persistent caption in story panel, `aria-describedby`, polite live announcement on every activation including repeats, read-aloud untouched. | `.story-tap-caption` and `.story-tap-status` in `StoryPageView.svelte`; `tests/unit/hotspot-ui.test.ts` SSR + live-region source checks; E2E repeat test asserts caption re-announcement and zero narration side effects; existing read-along tests stay green. | met |
| FR-5 | Calm mode (OS or in-app) uses static/held/gentle-fade equivalents, keeps cue/caption, responds live and stops active response without replay. | `preset.calm.className` and `data-calm` + `:root[data-calm='true']`/reduced-motion CSS overrides in `reader.css`; unit calm-class assertions; E2E calm loops + `stops an active response when calm mode turns on without auto-replaying`. | met |
| FR-6 | Shared Sound gates synthesized Web Audio cue, tap is gesture unlock, missing/failing audio silent, no autoplay on arrival, cancel on repeat/page/hidden/reset. | `createCueAudioEngine()` + controller in `TapHotspot.svelte`; `App.svelte` derives `soundEnabled = !audioSnapshot.muted`; E2E cue stub tests for Sound on/off, lazy AudioContext unlock, rapid repeat cancellation, missing/throw/reject-resume, hidden/route/history/Read-again cancellation. | met |
| FR-7 | Hotspot is repeatable/no-fail/independent: no navigation/progress/counting/narration impact; cleanup on leaving/re-entering/Read again/history/hidden; no stale callbacks. | Controller keyed/disposed in `TapHotspot.svelte`; E2E repeat test checks URL/history/progress/narration unchanged; cancellation test checks hidden, Next, history Back and Read again cleanup; visibility subscription in Phase 1 controller. | met |
| FR-8 | Native pointer/touch + Enter/Space activation, arrow navigation/anchors/swipe preserved, swipe starting on hotspot ignored, visible focus. | Native `<button>` last in DOM after overlay preserves existing control focus order; `isSwipeBlockedTarget` blocks `button`; E2E `supports keyboard activation and arrow navigation, and ignores swipes starting on the hotspot`; existing shell/accessibility suites green. | met |
| NFR-1 | WCAG 2.2 AA baseline: semantics, non-color-only cues, ≥3 px visible focus, ≥64×64 targets, caption contrast, polite live announcements, calm equivalents, zero serious/critical axe issues. | Unit markup/projection/calm tests; E2E accessibility hotspot axe test across 1280×800, 1024×768, 390×844 in normal/calm/idle/responding/Sound-off; existing accessibility suite green in Chromium and WebKit. | met |
| NFR-2 | No new runtime dependency; JS ≤100 KB gzip, CSS ≤30 KB gzip; lazy audio graph; transform/opacity-only animations; no new precache/asset rules. | `package.json` unchanged; `pnpm build` reports 82.88 kB JS / 5.95 kB CSS gzip and 14 precache entries; deploy-artifacts budget test passed. | met |
| NFR-3 | SSR-safe modules, offline/no network, silent unsupported audio/reduced motion handling, cleanup of timers/listeners/animation/audio, injectable test seams. | SSR tests in `tests/unit/hotspot-ui.test.ts` and `audio-ui.test.ts`; E2E missing/failing audio tests; controller disposal/visibility tests in Phase 1 unit suite; E2E route/history/Read-again cleanup test. | met |
| NFR-4 | ≥80% coverage on new/changed code, strict typecheck/lint/format/build, no new console errors/warnings, unit coverage of mappings/lifecycle/audio/SSR. | `pnpm test:coverage` 452 tests; reader lib 98.11% statements / 94.73% branches; `pnpm check` 0 errors/0 warnings; E2E `trackPageHealth` assertions report no console/page errors. | met |
| NFR-5 | Token/art discipline, no raw hex/rgb or `<text>` in stage SVG, no `src/lib/art/**` imports in reader shell, decorative SVG aria-hidden, hotspot copy centralized except manifest story copy. | `reader-shell-discipline.test.ts` includes `TapHotspot.svelte` in SVG checks and passes; `hotspot-ui.test.ts` checks no art imports/raw hex/`<text>`; `UI_STRINGS.hotspot` contains only generic region/status labels; no story copy duplicated. | met |
| NFR-6 | `pnpm verify:full` passes including existing narration/motion/progress suites and refreshed deterministic Chromium visual baselines for cue/caption/response/calm states. | Final `pnpm verify:full` exit 0; E2E 199 passed/3 skipped; visual 12 passed with 6 refreshed story baselines and 2 new activated/calm baselines. | met |
| NFR-7 | Typed model/controller/audio seams separated and reused by UI for future art/SFX/hint work. | UI consumes Phase 1 exported `resolveHotspot`, `getHotspotPreset`, `createHotspotController`, `createCueAudioEngine`; `TapHotspot.svelte` carries the pure projection helper and typed view snapshots; no Phase 1 module edits required. | met |
| AC-1 | Content walkthrough page-1..page-8 renders one button with manifest label/caption; cover/end zero; no duplicated strings. | SSR one-hotspot/caption test over all 8 pages and zero on cover/end; E2E label/caption walkthrough; `reader-ui-strings.test.ts` asserts no story copy in `UI_STRINGS`. | met |
| AC-2 | Keyboard reachable/focusable, visible focus, ≥64×64 target at 1280×800/1024×768/390×844, one activation per click/tap/Enter/Space, described by visible caption, zero serious/critical axe on library/cover/story/end normal/calm. | Unit projection tests assert ≥64×64 and bounds; E2E cue/focus/keyboard tests; accessibility axe test across views and hotspot states in Chromium and WebKit; existing title/keyboard/64px target suite green. | met |
| AC-3 | Every story page shows non-color-only shape cue from page open, slow idle shimmer normal, steady static cue calm, toggling calm stops motion without errors/replay. | E2E cue test computes glow/ring animation names and reduced-motion `none`; calm toggle E2E test asserts cancellation without replay; visual baseline includes cue/caption. | met |
| AC-4 | Activating pages 1–8 plays distinct response and settles; repeats restart; calm shows held/static equivalent; deterministic captures for baseline/response/calm; route/progress unchanged. | Unit all-visual/calm assertions; E2E normal/calm loop over all 8 pages plus settle/repeat; visual baselines `story-page-hotspot-activated.png` and `story-page-hotspot-calm-activated.png`; repeat test asserts route/history/progress unchanged. | met |
| AC-5 | Caption visible normal/calm/Sound-off; every activation updates polite live status with caption; read-aloud unchanged. | `StoryPageView` caption inside `.story-panel`; unit SSR checks caption and live-region markup; E2E repeat test observes live-region mutations; E2E Sound-off test asserts caption remains; `audio-ui` read-along tests unchanged and green. | met |
| AC-6 | Sound on invokes cue once per page with no new asset/storage; no cue on arrival; Sound off/missing/failing silent while visual runs; rapid taps cancel prior cue; route/page/hidden/reset cancel cue. | E2E `gates the synthesized cue on Sound...`, `swallows AudioContext...`, `stays silent...`, and cancellation tests; cue stub tracks lazy context, start/stop, cancel; no new storage key or asset. | met |
| AC-7 | Hotspot activation during any narration state does not pause/restart/duck narration or write Sound; narration/read-along and navigation/swipe/controls stay green; swipe on hotspot ignored. | E2E repeat side-effect test asserts HTML audio `playCalls` unchanged and progress untouched; existing narration suite 7 tests green; E2E keyboard/arrow/swipe test; existing shell swipe test green. | met |
| AC-8 | Navigating away/back, Read again, history, hidden or remount cleans response/audio/timers/live status and resets baseline; no stale callback/listener leak; storage schemas unchanged. | E2E cancellation test covers hidden, Next, history Back, Read again and asserts response/active cleanup + cue stops/close; `TapHotspot` cleanup disposes controller and ResizeObserver/resize listener; no storage schema changes. | met |

## Paths

- `src/components/reader/TapHotspot.svelte` (new)
- `src/components/reader/StoryPageView.svelte`
- `src/App.svelte`
- `src/styles/reader.css`
- `src/lib/ui-strings.ts`
- `tests/unit/hotspot-ui.test.ts` (new)
- `tests/unit/reader-ui-strings.test.ts`
- `tests/unit/reader-shell-discipline.test.ts`
- `tests/e2e/reader-hotspots.spec.ts` (new)
- `tests/e2e/reader-accessibility.spec.ts`
- `tests/visual/reader-shell.spec.ts`
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page.png` (refreshed)
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-calm.png` (refreshed)
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-highlighted.png` (refreshed)
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-sound-off.png` (refreshed)
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-hotspot-activated.png` (new)
- `tests/visual/__screenshots__/reader-shell.spec.ts/story-page-hotspot-calm-activated.png` (new)
- `conductor/tracks/20261217-tap-to-discover-hotspot-system/verification/phase-2.md` (this evidence file, left uncommitted for primary state commit)

`src/lib/reader/index.ts` was in Touches but required no change because Phase 1 exports were sufficient.

## Deviations

- None from the planned Touches. The pure projection helper lives in the `TapHotspot.svelte` module script as permitted by the brief.
- Live status uses `aria-live="polite" aria-atomic="true"` without `role="status"` (brief explicitly allowed `aria-live="polite"`); this preserves the existing narration-only `role="status"` error locator and the existing SSR assertion that StoryPageView has no `role="status"`.
- `.reader-overlay` no longer establishes a lower z-index stacking barrier; overlay links/buttons and `.reader-topbar` are raised above `.tap-hotspot-layer` (z-index 2) so cues/hotspots stay visible above the stage/panel while interactive controls win hit-testing. All changes are confined to `src/styles/reader.css`.

## Notes

- **Screenshot baselines refreshed:** story-page, story-page-calm, story-page-highlighted, story-page-sound-off, plus new `story-page-hotspot-activated.png` and `story-page-hotspot-calm-activated.png`, updated through `pnpm test:visual -- --update-snapshots` and re-verified without update mode. Baselines are Linux-canonical in CI; captures use existing `waitForFonts`, `freezeMotion`, `hideGlyphRasterisation`, the existing audio stub, and a timer freeze helper before clicking the hotspot.
- **Audio stub approach:** `tests/e2e/reader-hotspots.spec.ts` installs a deterministic `window.AudioContext` init script before app load. The fake context starts suspended, counts lazy creation, `resume()` calls, oscillator/gain creation/connection/disconnection, voiced starts, scheduled vs cancellation stops and `close()`, with switchable `ok`/`throw`/`reject-resume` modes. Missing-API coverage removes `window.AudioContext`; narration uses the existing `installAudioStub` HTMLAudio stub; visibility changes use `installVisibilityStub` and are triggered in-page for deterministic cancellation before the natural cleanup timer.
- **E2E stability:** calm responses settle in 140 ms and cue voices clean up per motif (as fast as ~370 ms), so activation, repeat and navigation cancellation assertions run synchronously inside the page via DOM clicks/microtasks rather than separate Playwright round-trips; this made WebKit match Chromium deterministically.
- **Accessibility test state isolation:** the new hotspot axe test clears `SOUND_KEY` in an init script per viewport iteration because in-app Sound preference persists in localStorage.
- **Discipline:** `tests/unit/reader-shell-discipline.test.ts` now includes `TapHotspot.svelte` in decorative root-SVG checks (`aria-hidden="true"`, `focusable="false"`, 1600×1000 viewBox). No new CSS tokens, dependencies, storage keys, assets, or precache entries were added.
- **Commits:** `a6b68b5` feat UI/cue wiring; `0a26145` unit tests; `929cb66` E2E + axe; `eaac456` visual baselines; `e2c1034` WebKit deterministic E2E fix; `3d70443` lint cleanup. Evidence file left uncommitted for the primary state commit.

## Primary verification

- **Verified by:** Conductor primary (independent of phase subagent)
- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** Passed — format/lint/typecheck/unit+coverage/assets/content/docs/build all green; E2E 199 passed, 3 skipped (Chromium + WebKit); visual 12 passed (Chromium) including refreshed story cue/caption baselines and new activated/calm hotspot frames.
- **Phase guard:** `phase_guard.py --phase 2 --reported-commits a6b68b5,0a26145,929cb66,eaac456,e2c1034,3d70443` → `ok: true`, working tree clean, no state/secret/outside-touch violations, `can_squash: true`.
- **Review notes:** Checked `StoryPageView.svelte` (persistent caption, polite live status re-announcement, manifest-driven copy), `App.svelte` (`soundEnabled = !audioSnapshot.muted` only), `TapHotspot.svelte` module projection/native button/ARIA wiring, and Phase 2 evidence acceptance-criteria mapping. No new deployment, content, token, or storage contract changes.
