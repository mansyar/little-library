# Harden reader edge cases and reconcile roadmap debt — Implementation Plan

> **Branch:** `feat/20261221-reader-edge-case-hardening`
> **Base:** `main` @ `fda1f4bb2dbb0bf252b204bb5cb864cc72ec4ee9`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Landscape-only orientation and responsive layouts

- **Goal:** The PWA declares landscape orientation, attempts an installed/standalone orientation lock safely, shows a calm accessible portrait rotate gate on every route while preserving reader state, and passes responsive landscape checks across phone, tablet, and desktop sizes.
- **Depends on:** none
- **Covers:** FR-4, FR-5, FR-6, NFR-2, NFR-4, AC-4, AC-5, AC-6
- **Touches:** `tools/assets/manifest.json`, `src/main.ts`, `src/App.svelte`, `src/lib/pwa/**`, `src/components/reader/OrientationGate.svelte`, `src/lib/ui-strings.ts`, `src/styles/reader.css`, `tests/unit/**`, `tests/e2e/reader-orientation.spec.ts`, `tests/e2e/reader-shell.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/visual/**` (only intentional new states), `tests/e2e/pwa-install.spec.ts`
- **Verification:** `pnpm verify:full`
- **Result:** verified — Phase 1 gate passed (`pnpm verify:full`, exit 0)
- **Checkpoint:** dd2b41cecc6034286e80950d2f6b613859f887c7
- **Evidence:** `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-1.md`
- **Status:** verified

- [x] **P1.T1: Declare landscape manifest and add safe installed-lock attempt** — covers: FR-4
  - [x] **P1.T1.1: Add landscape orientation to the PWA manifest** — set `"orientation": "landscape"` in `tools/assets/manifest.json` and add/update build and unit assertions proving the generated manifest contains it while precache membership, CSP, icons, and existing manifest fields remain unchanged.
  - [x] **P1.T1.2: Add feature-detected Screen Orientation lock helper** — create an import-safe orientation helper that attempts `screen.orientation.lock('landscape')` once only in installed/standalone contexts when the API exists, silently handles synchronous errors and rejected promises, and does nothing in unsupported or non-standalone contexts; call it from startup and cover every branch with unit tests.
- [x] **P1.T2: Build the portrait rotate gate with state preservation** — covers: FR-5, NFR-2
  - [x] **P1.T2.1: Implement the accessible rotate-to-landscape gate** — add calm gate copy, markup, and styling for portrait viewports across library, story, grown-ups, and not-found routes; remove underlying reader content from focus, pointer, and assistive-tech interaction; move focus to the gate heading; pause active narration; respect calm/reduced-motion; and ensure no horizontal overflow.
  - [x] **P1.T2.2: Preserve reader state across rotation and resize** — wire the gate into the app so returning to landscape restores route, saved progress, calm/sound preferences, hotspot response, and narration sentence/position without reload or reset, with playback remaining under Listen control; add unit/E2E tests at 390×844 and 768×1024 covering all route types, rotate-while-narrating, and portrait/landscape boundary changes.
  - [x] **P1.T2.3: Add accessibility and visual coverage for the gate** — add axe checks for normal and calm gate states, verify underlying controls are inert/unfocusable, and add or update only intentionally changed visual baselines with documented evidence.
- [x] **P1.T3: Verify responsive landscape layouts across device sizes** — covers: FR-6, NFR-2, AC-6
  - [x] **P1.T3.1: Harden compact landscape layout behavior** — adjust reader/library/grown-ups/not-found styles and hotspot/layout logic as needed for 667×375 and 844×390 while preserving 1024×768 and 1280×800 composition; verify no horizontal overflow, no clipped or overlapping controls/panel/caption/hotspot, ≥64 px targets, logical tab order, and clean consoles in normal/calm plus narration/hotspot states.
  - [x] **P1.T3.2: Add landscape E2E coverage and close the phase gate** — extend E2E accessibility/responsive tests across the four landscape viewports and route/state matrix, run `pnpm verify:full`, and record orientation, responsive, axe, and visual results in `verification/phase-1.md`.

## Phase 2: Next-page warm-up and performance discipline

- **Goal:** After first gesture on a painted story page, at most the next story page's WebP and first narration clip are warmed with correct guards and deduplication, while all existing initial-view performance and network budgets remain unchanged.
- **Depends on:** Phase 1
- **Covers:** FR-1, NFR-1, NFR-3, AC-1
- **Touches:** `src/lib/reader/prefetch.ts`, `src/App.svelte`, `src/lib/reader/**`, `tests/unit/**`, `tests/e2e/reader-prefetch.spec.ts`, `tests/performance/performance.spec.ts`
- **Verification:** `pnpm verify:full`
- **Result:** verified — Phase 2 gate passed (`pnpm verify:full`, exit 0)
- **Checkpoint:** 3a413dd203cdd865c1334d9fc7a245a853cf64a8
- **Evidence:** `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-2.md`
- **Status:** verified

- [x] **P2.T1: Implement next-page prefetch policy and app integration** — covers: FR-1
  - [x] **P2.T1.1: Add a pure prefetch planner/helper with full guard coverage** — resolve only the next story page's painted WebP and first narration clip for the current story; skip the cold library route, pre-gesture state, final story page, Save-Data enabled, already cached, and in-flight resources; return details needed for deterministic tests.
  - [x] **P2.T1.2: Wire post-gesture prefetch into the reader lifecycle** — start warm-up only after the current story page has painted and a user gesture has occurred; cancel or ignore work on unmount/navigation; swallow failures without console/page errors; keep service-worker precache and CSP behavior intact.
- [x] **P2.T2: Add prefetch E2E and performance regression coverage** — covers: FR-1, NFR-1, NFR-3, AC-1
  - [x] **P2.T2.1: Test prefetch behavior in fresh browser contexts** — assert at most one warm request per next-page resource, no prefetch on cold `/` or before gesture, final-page guard, Save-Data suppression, cache/in-flight deduplication, abort silence, and usable navigation/playback after prefetch failure.
  - [x] **P2.T2.2: Extend performance checks without changing thresholds** — assert zero prefetch/audio requests before a gesture and unchanged LCP, CLS, long-task, animation frame-p95, and initial encoded-byte results; run repeated passes and record measurements and any environment notes in evidence.
- [x] **P2.T3: Close the phase gate** — covers: FR-1, NFR-1, NFR-3, AC-1
  - [x] **P2.T3.1: Run `pnpm verify:full` on all engines** — confirm all existing and new tests, visual baselines, performance checks, and docs checks pass cleanly; record prefetch/network/performance evidence in `verification/phase-2.md`.

## Phase 3: Failure recovery, error boundary, and silent audio degradation

- **Goal:** Painted art has calm loading/retry states, uncaught app errors render a recoverable top-level boundary, narration failures stay retryable while beds/cues fail silently, and existing 404/offline/CSP/route contracts have regression coverage.
- **Depends on:** Phase 2
- **Covers:** FR-2, FR-3, FR-7, FR-8, NFR-2, NFR-3, AC-2, AC-3, AC-7, AC-8
- **Touches:** `src/components/reader/PaintedStage.svelte`, `src/components/reader/ErrorBoundary.svelte`, `src/App.svelte`, `src/main.ts`, `src/lib/reader/audio.ts`, `src/lib/reader/audio-mix.ts`, `src/lib/ui-strings.ts`, `src/styles/reader.css`, `tests/unit/**`, `tests/e2e/**`, `tests/visual/**` (only intentional new states)
- **Verification:** `pnpm verify:full`
- **Result:** verified — Phase 3 gate passed (`pnpm verify:full`, exit 0)
- **Checkpoint:** 678cdc81894d6b53470398fb720aae7999178cfa
- **Evidence:** `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-3.md`
- **Status:** verified

- [x] **P3.T1: Add painted-art loading and retry states** — covers: FR-2, NFR-2
  - [x] **P3.T1.1: Implement calm image loading and retryable failure UI** — track image load/decode state in `PaintedStage.svelte`, show a calm accessible loading state while pending, show a friendly accessible unavailable state with Retry on load/abort/decode failure, and retain token fallback behavior; unit-test pending, success, error, decode failure, retry success, and retry failure without blank stages or focus traps.
  - [x] **P3.T1.2: Add E2E, axe, and visual coverage for art failure recovery** — simulate slow, aborted, missing, and decode-failing art; verify Retry recovery and persistent-failure messaging; check axe, focus, and clean consoles; add/update baselines only for new loading/retry states with evidence.
- [x] **P3.T2: Add the top-level Svelte error boundary** — covers: FR-3, NFR-2, NFR-3
  - [x] **P3.T2.1: Implement the recoverable top-level fallback** — create an error boundary with calm heading/message, Reload action, Back to library link, fallback focus management, loop-safe local-only logging, and no network/telemetry reporting; wrap the mounted app and unit/component-test a throwing child plus both recovery links.
  - [x] **P3.T2.2: Cover the boundary with E2E/axe checks using a safe deterministic trigger** — verify fallback rendering from a deep route, Reload and Back to library recovery, focus placement, clean local-only logging, zero telemetry/external requests, and zero serious/critical axe issues.
- [x] **P3.T3: Verify audio degradation and preserved route/offline contracts** — covers: FR-7, FR-8, NFR-2, NFR-3
  - [x] **P3.T3.1: Harden silent bed/cue failure handling and narration retry** — audit narration and audio-mix error paths; ensure ambience, music, and hotspot-cue load/play/decode failures are caught silently with no console errors, unhandled rejections, stuck controls, or blocked navigation; keep narration retryable and add unit tests for each failure mode.
  - [x] **P3.T3.2: Add E2E regression coverage for audio, 404, route failure, and offline behavior** — test simulated bed/cue failures, blocked/missing narration retry, unknown story/page/path not-found with Back to library, delayed/aborted route handling, Chromium offline deep-link/audio replay within the 70-entry ≤5.5 MiB precache, self-only CSP, zero external-origin requests, and explicit intentional service-worker skips.
  - [x] **P3.T3.3: Close the phase gate** — run `pnpm verify:full`, audit all engines/visual baselines/console logs, and record failure-recovery evidence in `verification/phase-3.md`.

## Phase 4: Roadmap, archived metadata, and documentation truth sync

- **Goal:** Roadmap rows and wording are reconciled, archived metadata drift is fixed or documented honestly, all active documentation matches delivered behavior and pending human gates, and the complete track passes integrated verification.
- **Depends on:** Phase 3
- **Covers:** FR-9, FR-10, FR-11, NFR-5, NFR-6, AC-9, AC-10, AC-11, AC-12
- **Touches:** `conductor/roadmap.md`, `conductor/archive/20261218-audio-sfx-music-ducking/metadata.json`, `conductor/archive/20261215-scaffold-pwa-foundation/metadata.json`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `docs/reader-shell.md`, `docs/accessibility.md`, `docs/performance.md`, `docs/manual-qa.md`, `docs/deployment.md`, `README.md`, `conductor/tracks/20261221-reader-edge-case-hardening/verification/**`
- **Verification:** `pnpm verify:full`
- **Result:** verified — Phase 4 gate passed (`pnpm verify:full`, exit 0)
- **Checkpoint:** 827f7a2512e0b04fc0c135a32c7a92f6ad0444a0
- **Evidence:** `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-4.md`
- **Status:** verified

- [x] **P4.T1: Reconcile roadmap debt** — covers: FR-9, NFR-5
  - [x] **P4.T1.1: Retire stale rows and repaint wording** — remove RM-13, RM-17, and RM-18 from Next; rewrite the V1 intro from modular SVG art to painted/hybrid illustration wording; retitle RM-24 and RM-33 to remove kit-gallery/SVG-source references while preserving intent; leave all other rows and `next-rm-id` intact.
  - [x] **P4.T1.2: Respect RM-20 lifecycle ordering** — verify the materialization link commit exists, keep the RM-20 row intact during implementation, and confirm retirement happens only in the completion commit; record diff evidence.
- [x] **P4.T2: Reconcile archived metadata drift honestly** — covers: FR-10, NFR-5
  - [x] **P4.T2.1: Fix the audio track status** — change `20261218-audio-sfx-music-ducking` archived metadata `status` from `"completed"` to `"complete"` while preserving all other fields, and validate the JSON.
  - [x] **P4.T2.2: Document the scaffold direct-merge exception** — add additive `direct_merge_commit` (`9466ed3cc6542802a3977bab07acd3fba440504e`) and `direct_merge_note` fields to the scaffold archived metadata while keeping `pr_url: null`; run `conductor-status --doctor` before/after and record that audio drift is cleared and only the documented scaffold drift remains.
- [x] **P4.T3: Sync documentation and close the full gate** — covers: FR-11, NFR-5, NFR-6, AC-11, AC-12
  - [x] **P4.T3.1: Update delivered-behavior and orientation documentation** — revise `docs/accessibility.md` (landscape essential-orientation rationale for WCAG 1.3.4), `docs/reader-shell.md`, `docs/performance.md`, `docs/manual-qa.md`, `docs/deployment.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, and `README.md` for landscape gate/lock, responsive landscape, post-gesture prefetch, loading/retry/error-boundary behavior, cleanup outcomes, and pending manual QA/listening approvals.
  - [x] **P4.T3.2: Audit active docs for stale claims and verify docs integrity** — grep for and eliminate active claims of portrait reading support, no orientation lock, or passed manual QA/listening; record the audit in `verification/phase-4.md`; run `pnpm check:docs` and require zero issues.
  - [x] **P4.T3.3: Run the full integrated gate and record final evidence** — run `pnpm verify:full`, confirm coverage, all existing/new tests, performance, visual, axe, build, and docs checks pass; record final evidence and explicitly list pending human QA, voice, and listening gates without claiming they passed.

## Phase R1: Review Fixes

- **Goal:** Resolve all findings from review round 1 (F1–F7, L1–L4) without widening scope, restore clean lint/visual/a11y evidence, and re-run the full verification gate.
- **Depends on:** Phase 4
- **Covers:** FR-1, FR-2, FR-5, FR-6, FR-7, FR-11, NFR-2, NFR-4, NFR-5, AC-1, AC-2, AC-5, AC-7, AC-11, AC-12
- **Touches:** `src/components/reader/PaintedStage.svelte`, `src/lib/reader/prefetch.ts`, `src/App.svelte`, `src/styles/reader.css`, `tests/unit/**`, `tests/e2e/**`, `tests/visual/**`, `docs/accessibility.md`, `docs/reader-shell.md`, `conductor/tech-stack.md`, `conductor/tracks/20261221-reader-edge-case-hardening/verification/**`
- **Verification:** `pnpm verify:full`
- **Result:** verified — Phase R1 gate passed (`pnpm verify:full`, exit 0); all review round 1 findings F1–F7 and L1–L4 resolved
- **Checkpoint:** 22313b66a0a944494628e566f6b738cd9a870372
- **Evidence:** `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-R1.md`
- **Status:** verified

- [x] **R1.T1: Fix F1 painted-stage notice layering and coverage** - covers: FR-2, FR-6, NFR-2, AC-2
  - [x] **R1.T1.1: Layer the notice above overlay in an unoccluded safe zone** - remove the stacking-context trap, reserve layout space conditionally so the notice/Retry never overlaps topbar, panel, caption, or hotspots across `667×375`, `844×390`, `1024×768`, `1280×800` on all painted views, and regenerate only the two loading/unavailable visual baselines.
  - [x] **R1.T1.2: Add non-overlap and hit-test E2E coverage** - assert bounding-box non-overlap against `.reader-panel`/`.reader-topbar`/hotspot and `elementFromPoint` hit-testing for the notice and Retry across compact/short landscape and cover/end/library views.
- [x] **R1.T2: Fix F2 portrait gate history and swipe guards** - covers: FR-5, AC-5
  - [x] **R1.T2.1: Guard popstate navigation, focus, route enter, and swipe while portrait** - stop beds/narration and return early in `syncNarrationForRoute` while portrait; skip focus-main and route enter in `completeNavigation` while portrait; reset `swipeStart` entering portrait and guard `handlePointerUp`.
  - [x] **R1.T2.2: Add portrait popstate E2E regression** - unlock audio in landscape, rotate to portrait, trigger `page.goBack()`/`popstate`, and assert no narration playback, focus remains on the gate, and state/route restoration is safe.
- [x] **R1.T3: Fix F4 prefetch cancellation bookkeeping** - covers: FR-1, AC-1
  - [x] **R1.T3.1: Record attempted URLs only when fetch starts** - move `attempted.add` to immediately before `fetcher` after the aborted guard (or clean up abort path) so cancellation during cache check never poisons future prefetches.
  - [x] **R1.T3.2: Add cancel-during-cache-check regression test** - verify a subsequent prefetch call can still warm previously cancelled un-fetched resources.
- [x] **R1.T4: Fix F3, L1, L2, L3, L4 lint, state helper, feature-detection, test, and CSS hygiene** - covers: FR-2, NFR-4, NFR-5
  - [x] **R1.T4.1: Remove dead PaintedStage helpers or drive live state, feature-detect `image.decode()`, rename lint identifiers, remove duplicate assertion, and tidy `.error-boundary` CSS** - keep JS gzip budget within 102,400 bytes.
  - [x] **R1.T4.2: Add missing state/decode tests and verify zero new lint warnings** - cover missing `image.decode` and live component transitions; confirm lint warnings in touched files are zero.
- [x] **R1.T5: Fix F5 and F7 route-delay test and doc-truth sync** - covers: FR-7, FR-11, AC-7, AC-11
  - [x] **R1.T5.1: Add delayed/aborted route-loading E2E and correct phase-3 evidence rows** - prove the app never blanks and navigation remains usable; fix swapped FR-7/FR-8 and AC-7/AC-8 rows in `phase-3.md`.
  - [x] **R1.T5.2: Correct doc truth inaccuracies** - fix baseline count in `conductor/tech-stack.md`, compact landscape/bottom scroll-padding description and test name in `docs/accessibility.md` and `docs/reader-shell.md`, loading/retry spec-file credit, and evidence links through Phase R1.
- [x] **R1.T6: Fix F6 plan compliance fields** - covers: Plan compliance
  - [x] **R1.T6.1: Record Result, Checkpoint, and Evidence for Phases 1–4 and Phase R1 in plan.md and align metadata last_checkpoint** - primary-owned state update after verification.

---

**Plan summary:** 5 phases (4 delivery phases plus Phase R1 review fixes), 18 top-level tasks / 55 checkboxes total, disjoint phase scopes with dependencies `Phase 1 → Phase 2 → Phase 3 → Phase 4`. Phase 1 delivers landscape-only orientation and responsive layouts; Phase 2 adds guarded next-page warm-up and performance regression coverage; Phase 3 adds failure recovery and error handling; Phase 4 reconciles roadmap/metadata/docs and verifies the complete track.

## Post-Review Rework: R2-F1

- **Goal:** Resolve the remaining non-blocking round 2 finding R2-F1 after the tower `CONDUCTOR_DECISION action=rework`, keeping manual QA and listening gates explicitly pending.
- **Depends on:** Phase R1 and round 2 delta review
- **Covers:** FR-2, FR-6, AC-2, AC-6
- **Touches:** `src/styles/reader.css`, `tests/e2e/reader-edge-hardening.spec.ts`, `conductor/archive/20261221-reader-edge-case-hardening/verification/**`
- **Verification:** `pnpm verify:full`
- **Result:** verified - `pnpm verify:full` exit 0; R2-F1 fixed in `5f6eea22228cfabda0fcc662de7def3bc35179a3`
- **Checkpoint:** 5f6eea22228cfabda0fcc662de7def3bc35179a3
- **Evidence:** `conductor/archive/20261221-reader-edge-case-hardening/verification/rework-R2F1.md`
- **Status:** verified

At `844x390` with the painted-state notice shown, `.library-cards` now participates in the compact-landscape flex column (`bottom: auto; position: static; width: 100%`) and the E2E helper asserts the card/wordmark stay unclipped and do not overlap the notice or heading.

## Post-Review Rework: R2-F2

- **Goal:** Resolve the compact/short landscape library layout bug found after R2-F1 (default and painted-notice states overlapping/clipping wordmark and card; phone-landscape cards forcing long scroll), extend cross-viewport E2E coverage, and refresh all PR #22 media from the final build, while keeping manual QA and listening gates explicitly pending.
- **Depends on:** Post-Review Rework R2-F1 and tower `CONDUCTOR_DECISION action=rework`
- **Covers:** FR-2, FR-6, FR-11, AC-2, AC-6, NFR-6
- **Touches:** `src/styles/reader.css`, `tests/e2e/reader-edge-hardening.spec.ts`, `docs/reader-shell.md`, `conductor/tech-stack.md`, `conductor/archive/20261221-reader-edge-case-hardening/**`
- **Verification:** `pnpm verify:full`
- **Result:** verified - `pnpm verify:full` exit 0; R2-F2 fixed in `88b29ff500509e3bca120f1b79a4fca9ebc2c34d`
- **Checkpoint:** 88b29ff500509e3bca120f1b79a4fca9ebc2c34d
- **Evidence:** `conductor/archive/20261221-reader-edge-case-hardening/verification/rework-R2F2.md`
- **Status:** verified

Compact/short landscape (`(orientation: landscape) and (max-height: 760px)`) library layouts now use integer `0.25rem` overlay padding/gap, a static flex-column card scroller, viewport-scaled card typography/actions, and a compact loading safe zone; E2E asserts non-overlap, visibility, actionability and no horizontal overflow across default, failed-notice and loading-notice states at desktop-short and phone-landscape sizes; PR media refreshed from `88b29ff` (portrait gate, default compact library, clean End-view loading notice).
