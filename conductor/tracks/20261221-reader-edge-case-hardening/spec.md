# Harden reader edge cases and reconcile roadmap debt — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

This track completes RM-20's reader-resilience work while retiring stale Conductor and roadmap debt. It hardens the delivered tablet-landscape-first storybook PWA against slow or flaky networks, failed assets, uncaught UI errors, and non-landscape viewports; makes the app effectively landscape-only through PWA orientation metadata, a best-effort installed Screen Orientation API lock, and a calm portrait rotate gate; verifies responsive landscape layouts on phone, tablet, and desktop; preserves the existing 404, blocked-audio, and offline contracts; and reconciles roadmap rows, retired SVG-era wording, and archived metadata drift honestly.

## Problem / Motivation

The reader already has friendly not-found routes, blocked/missing narration recovery, offline precache, painted-stage image fallback, and responsive tablet checks. However, it still lacks a top-level error boundary, deliberate next-page warm-up, complete loading/retry states for painted art, and a landscape-only orientation contract; phone-landscape responsiveness is not explicitly verified. Maintainers also face stale roadmap rows and wording left by completed or superseded tracks, plus a known archived-metadata mismatch. Without this work, children and grown-ups can hit blank/confusing failure states on slow or offline networks, portrait phone behavior does not match the product's landscape direction, and Conductor planning state becomes harder to trust.

## Goals & Success Metrics

- **Goal:** Reader failures and slow-network transitions are calm, recoverable, and never blank the stage, while the app presents a consistent landscape experience.
  **Metric:** New unit, E2E, axe, visual, and performance checks cover all FRs and pass in `pnpm verify:full`.
- **Goal:** Roadmap and archived metadata truthfully reflect completed and absorbed work.
  **Metric:** Stale Next rows and SVG-era wording are removed or repainted, the audio metadata mismatch is fixed, the scaffold direct-merge exception is documented, and docs checks pass.

## Scope

### In Scope

- Post-gesture next-page painted-art and first-narration-clip warm-up with Save-Data, deduplication, and last-page guards.
- Calm accessible loading/retry UI for painted art and preserved retryable narration failure UX; silent graceful degradation for ambience, music, and hotspot cues.
- Top-level Svelte error boundary with Reload and Back to library recovery and local-only logging.
- Manifest `orientation: "landscape"`, best-effort installed/standalone Screen Orientation API lock, and a calm portrait rotate gate across every route.
- Responsive landscape verification across phone, tablet, and desktop sizes, including existing 4:3 and 16:10 targets.
- Preservation and regression coverage of existing 404, offline precache, CSP, blocked-audio, and route behavior.
- Roadmap cleanup: retire RM-13, RM-17, and RM-18; repaint RM-24 and RM-33 wording; keep RM-20 until its completion commit.
- Archived metadata reconciliation for `20261218-audio-sfx-music-ducking` and `20261215-scaffold-pwa-foundation`.
- Documentation truth sync across product, reader-shell, accessibility, performance, manual QA, deployment, README, and related docs.

### Out of Scope

- New stories, art, narration clips, music, SFX, or content; narration voice and SFX/music listening approval remain human gates.
- New runtime dependencies, services, network origins, analytics, telemetry, or storage keys.
- A separately art-directed portrait reading mode or a CSS-rotated landscape composition.
- Changing CSP, the 70-entry service-worker precache membership, the 5.5 MiB precache budget, or existing performance thresholds.
- Fixing accepted audio debt N1 (`resetBusGains` instant-step risk).
- Executing real-device manual QA, running a child/family playtest, or changing archived review verdicts.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | After a story page has painted and a user gesture has unlocked audio, the reader warms at most the next story page's painted WebP and its first narration clip when not already cached or in flight. It issues no prefetch on the cold `/` route before a gesture, before the current story page paints, past the final story page, or when Save-Data is enabled. Prefetch failures are silent and never block navigation or playback. | must |
| FR-2 | Painted art shows a calm, accessible loading state while pending and a friendly, accessible, retryable unavailable state on load/abort/decode failure; Retry reattempts the same asset. Narration keeps a calm, accessible, retryable status for blocked, missing, unsupported, or aborted clips. These states never leave a blank stage, trap focus, or block reader navigation and controls. | must |
| FR-3 | The reader app is wrapped in a top-level Svelte error boundary. An uncaught child error replaces the reader with a calm, accessible fallback containing a plain-language message, a Reload action, and a Back to library link. Recovery works from any route, focus moves to the fallback heading, errors are logged locally only, and no network/telemetry report is sent. | must |
| FR-4 | The generated web app manifest declares `orientation: "landscape"`. In installed/standalone contexts that expose `screen.orientation.lock`, the app feature-detects and attempts `lock('landscape')` once after startup, silently ignoring a missing API or rejected promise. Absence or failure never throws or blocks reading. | must |
| FR-5 | On any route, a portrait viewport (`height > width`) replaces interactive reader content with a calm full-screen rotate-to-landscape gate with a clear heading and instruction. Underlying reader controls/links are inert, unfocusable, and unclickable; the gate has no horizontal overflow and respects calm/reduced-motion. Active narration pauses while the gate is shown. Returning to landscape dismisses the gate and restores the reader at the same route, saved progress, calm/sound preferences, hotspot response, and narration sentence/position without reload or reset; playback stays under the child's Listen control. | must |
| FR-6 | At landscape phone, tablet, and desktop viewports (including 667×375, 844×390, 1024×768, and 1280×800), library, cover, story pages, end, grown-ups, and not-found routes remain usable with no horizontal overflow, no clipped or overlapping controls/panel/caption/hotspot, at least 64 px touch targets, logical reading/tab order, and clean axe results in normal, calm, narration, and hotspot states as applicable. | must |
| FR-7 | Existing not-found behavior remains: unknown story/page/path routes render the friendly NotFoundView with a Back to library action. Route delay/abort does not blank the app. Production offline navigation and deep-link/audio replay remain supported from the 70-entry precache within the 5.5 MiB budget, with self-only CSP and zero external-origin requests. | must |
| FR-8 | Narration failures remain calm, accessible, and retryable through Listen/Retry. Ambience, music, and hotspot-cue load/play/decode failures degrade silently with no uncaught errors, console errors, unhandled rejections, stuck controls, or blocked navigation; no new bed-failure notice is added. | must |
| FR-9 | `conductor/roadmap.md` retires completed/stale RM-13, RM-17, and RM-18 rows from Next, replaces the V1 intro phrase "production-grade modular SVG art" with painted/hybrid illustration wording, and retitles RM-24 and RM-33 to reference painted storybook views/manifest and painted masters instead of the retired kit gallery or SVG sources. RM-20's row remains until the completion commit retires it; all other rows and `next-rm-id` stay intact. | must |
| FR-10 | `conductor/archive/20261218-audio-sfx-music-ducking/metadata.json` changes `status` from `completed` to `complete` while preserving other fields. `conductor/archive/20261215-scaffold-pwa-foundation/metadata.json` keeps `pr_url: null` and records the direct-merge commit `9466ed3cc6542802a3977bab07acd3fba440504e` with a truthful no-PR exception note; no fake PR URL is created. | must |
| FR-11 | Documentation is synced to delivered behavior: `docs/accessibility.md` records landscape as an essential-orientation decision for WCAG 1.3.4 rather than claiming portrait reflow support; `docs/reader-shell.md`, `docs/performance.md`, `docs/manual-qa.md`, `docs/deployment.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, and `README.md` reflect landscape-only orientation, prefetch, loading/retry/error-boundary behavior, cleanup outcomes, and pending manual QA/listening gates without claiming pending approvals passed. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Preserve all performance budgets and thresholds: initial library view LCP ≤ 2500 ms, CLS ≤ 0.05, longest long task ≤ 200 ms, painted-motion frame p95 ≤ 34 ms, and initial encoded response bytes ≤ 800 KiB excluding audio. The initial library view issues no audio or next-page prefetch requests before a gesture. Budgets are never loosened silently; any change requires documented rationale and before/after evidence. The 60 fps physical-device target remains manual. |
| NFR-2 | Maintain accessibility quality for new and changed surfaces: WCAG 2.2 A/AA practices, zero serious/critical axe violations, visible focus, keyboard operation, 64 px targets, contrast, calm/reduced-motion equivalence, and screen-reader-friendly status/fallback/rotate-gate copy. The landscape-essential rationale under WCAG 1.3.4 is documented explicitly. |
| NFR-3 | Preserve security, privacy, and offline guarantees: self-only CSP with no inline scripts, no new runtime dependencies/services/external origins, no telemetry or error reporting network calls, no new storage keys, and the 70-entry precache remains within 5.5 MiB. |
| NFR-4 | Feature-detect browser APIs and keep behavior compatible with Chromium, WebKit/Safari, and Firefox, including installed contexts, regular tabs, and Safari where Screen Orientation lock is unavailable. SSR/import-safety patterns for browser-only globals remain intact. |
| NFR-5 | `pnpm verify:full` passes with the unit coverage gate (≥80% new code), existing E2E/visual/performance/axe suites plus new tests, zero docs-check issues, and no new lint errors or warnings. Normal flows and handled failures produce clean consoles; tests are deterministic and not flaky. |
| NFR-6 | Real-device manual QA, assistive-technology checks, hardware audio/pronunciation checks, narration voice approval, and SFX/music listening approval remain explicitly pending/not run. The track updates the runbook and evidence but never claims those human gates passed. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | In a fresh browsing context on a story page after paint and first gesture, at most one warm request per resource targets the next page's painted WebP and first narration clip; there is no prefetch before a gesture, on cold `/`, after the final story page, or when Save-Data is enabled; cached/in-flight resources are skipped; an aborted prefetch produces no uncaught/console error and navigation/playback still work. | FR-1, NFR-1, NFR-3 |
| AC-2 | Delayed painted art shows a calm accessible loading state and resolves; aborted/failed/decode-error art shows a friendly retryable state whose Retry restores art on success; blocked/missing/unsupported narration still shows a calm retryable status; no blank stage, focus trap, or serious/critical axe violation occurs. | FR-2, NFR-2 |
| AC-3 | A deterministic throw inside the mounted app tree renders the top-level fallback with calm heading, working Reload, and working Back to library link; focus moves to the heading, fallback is axe clean, only local logging occurs, and no telemetry/network report is sent. | FR-3, NFR-2, NFR-3 |
| AC-4 | The built `manifest.webmanifest` contains `"orientation": "landscape"`; with a mocked standalone context and Screen Orientation API, `lock('landscape')` is called once; with the API missing/rejecting or in non-standalone mode, no unhandled error or blocked rendering occurs. | FR-4, NFR-4 |
| AC-5 | At portrait viewports (390×844 and 768×1024), every route shows an accessible calm rotate-to-landscape gate with inert/unfocusable underlying controls and no horizontal overflow; rotating/resizing to landscape hides the gate and preserves route, saved progress, calm/sound preferences, hotspot response, and narration sentence/position without reload or reset; axe has zero serious/critical issues. | FR-5, NFR-2 |
| AC-6 | At 667×375, 844×390, 1024×768, and 1280×800 landscape viewports, library, cover, story pages, end, grown-ups, and not-found routes pass no-horizontal-overflow, no-clipping/overlap, ≥64 px target, tab-order, and axe checks in normal/calm states plus narration/hotspot states where applicable, with clean consoles. | FR-6, NFR-2 |
| AC-7 | Unknown story/page/path routes still show NotFoundView with a working Back to library action; production offline Chromium deep-link and audio replay pass with the 70-entry ≤5.5 MiB precache, self-only CSP, and zero external-origin requests; delayed/aborted route loading does not blank the app. | FR-7, NFR-3 |
| AC-8 | Simulated ambience, music, and hotspot-cue load/play/decode failures produce no uncaught errors, console errors, unhandled rejections, stuck controls, or blocked navigation; narration retry remains available and no bed-failure notice is introduced. | FR-8, NFR-2, NFR-3 |
| AC-9 | `conductor/roadmap.md` Next no longer lists RM-13, RM-17, or RM-18; the V1 intro no longer says "modular SVG art"; RM-24 and RM-33 no longer mention the kit gallery or SVG sources; the RM-20 row is retired in the completion commit and not earlier; other rows and `next-rm-id` are intact. | FR-9, NFR-5 |
| AC-10 | Audio archive metadata has `status: "complete"`; scaffold metadata retains `pr_url: null` and records merge commit `9466ed3cc6542802a3977bab07acd3fba440504e` plus a no-PR exception note; `conductor-status --doctor` no longer reports audio drift and reports only the documented scaffold drift. | FR-10, NFR-5 |
| AC-11 | Docs listed in FR-11 describe landscape-only orientation and the WCAG 1.3.4 essential-orientation rationale, prefetch/loading/retry/error-boundary behavior, roadmap/metadata cleanup, and pending manual/listening approvals; `pnpm check:docs` passes with zero issues; no doc claims portrait reading support or passed manual QA. | FR-11, NFR-6 |
| AC-12 | `pnpm verify:full` passes with all existing suites plus new unit/E2E/perf/visual/axe coverage, new-code coverage ≥80%, no new runtime dependencies/services/origins/storage keys, existing budgets and precache preserved, and existing visual baselines unchanged unless intentionally documented. | FR-1–FR-11, NFR-1, NFR-5 |

## Edge Cases

- First gesture happens on the library route; direct deep link into a story with no gesture; gesture before story paint; rapid next/previous navigation; page 8 (no next story page); missing next page; Save-Data enabled after initial load; cached or in-flight prefetch; prefetch aborted by route change or unmount.
- Slow image load; image 404/abort/decode failure followed by successful Retry; offline art; narration blocked by autoplay policy, missing clip, unsupported format, network abort, rapid Listen/Pause toggles; bed/cue autoplay rejection or decode failure.
- Error thrown during initial mount, route switch, or inside a view; Reload and Back to library from a deep route; offline error recovery; no telemetry request; error logging does not create an infinite loop.
- Portrait gate on library, story, grown-ups, and not-found; resize across the portrait/landscape boundary; rotate while narration is playing; mobile browser chrome/viewport resize; very small landscape (667×375) and short-height viewports; 200%/400% zoom-equivalent widths; iOS Safari lacking orientation lock; standalone lock rejection.
- Unknown story id, invalid page number, unknown path, encoded/trailing paths; offline deep-link to not-found; production service-worker offline audio replay.
- Manual QA remains pending while automated checks are green; completion evidence clearly distinguishes automated pass from human-pending items.

## Dependencies

- **Tracks:** RM-9 `20261216-audio-controller-readaloud` (archived complete), RM-16 `20261221-pwa-completion` (archived complete), RM-19 `20261221-launch-readiness-hardening` (archived complete).
- **External:** none. No new credentials, services, or runtime APIs are required.

## Open Questions & Assumptions

- **Assumption:** The rotate gate applies to every route (library, cover/story/end, grown-ups, and not-found), and "portrait" means viewport `height > width`.
- **Assumption:** Next-page prefetch covers only the next story page in the current story (not the prior page or the end view); "first narration clip" means that next page's first sentence clip.
- **Assumption:** Save-Data is enabled when `navigator.connection?.saveData === true`; absence of the API is treated as not enabled.
- **Assumption:** Landscape is treated as an essential display orientation for the illustrated storybook under WCAG 1.3.4; portrait is replaced by the rotate gate rather than a separate reading layout.
- **Assumption:** The single remaining scaffold doctor drift is accepted and documented historical debt because no pull request ever existed for that direct merge; no fake PR URL is recorded.
- **Assumption:** Accepted audio debt N1 (`resetBusGains` instant-step risk) and untouched roadmap Later items remain out of scope.

## References

- `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `conductor/roadmap.md`, `conductor/tracks.md`
- `docs/reader-shell.md`, `docs/performance.md`, `docs/accessibility.md`, `docs/manual-qa.md`, `docs/deployment.md`, `README.md`
- `src/App.svelte`, `src/main.ts`, `src/components/reader/PaintedStage.svelte`, `src/lib/reader/*`, `src/lib/pwa/*`
- `tools/assets/manifest.json`, `vite.config.ts`, `.github/workflows/ci.yml`
- `tests/e2e/*`, `tests/unit/*`, `tests/performance/*`, `tests/visual/*`
- `conductor/archive/20261218-audio-sfx-music-ducking/metadata.json`, `conductor/archive/20261215-scaffold-pwa-foundation/metadata.json`
