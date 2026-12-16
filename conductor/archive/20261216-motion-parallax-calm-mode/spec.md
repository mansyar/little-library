# Build parallax depth, page transitions, and the reduced-motion calm-mode motion system — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Introduce the MIT-licensed Motion library as the reader's animation driver and
build a calm, token-driven motion system: gentle page-view transitions, layered
stage parallax driven by pointer and restrained ambient drift, and a calm mode
that honors the system `prefers-reduced-motion` setting plus a persisted in-app
toggle. The work applies to the existing placeholder reader stage and shell
without importing production scene art, and leaves reusable motion primitives
for later scenes. This is a feature track.

## Problem / Motivation

The reader shell is functional and visually composed, but the storybook feels
static: pages swap instantly, the stage has no depth response, and the only
reduced-motion handling is ad hoc CSS. Families using tablets expect a picture
book to feel alive, while motion-sensitive visitors need a reliably calm
experience that never loses content or accessibility. Adding animation without
a system would also risk bundle bloat, jank, and inconsistent motion rules for
later production spreads. If not solved now, RM-11/RM-12/RM-13 would each invent
their own motion behavior and accessibility fallback.

## Goals & Success Metrics

- **Goal:** Motion (`15.0.3`, exact-pinned) drives gentle route/page transitions
  and stage parallax while calm mode (system or in-app) reliably disables travel,
  parallax, and ambient loops with accessible state.
- **Metric:** Chromium and WebKit E2E prove transitions, pointer/ambient
  parallax, live system reduced-motion changes, in-app calm toggle persistence,
  and clean lifecycle cleanup; axe reports zero serious/critical violations;
  visual baselines cover normal and calm states deterministically.
- **Goal:** Motion stays within the existing performance and bundle budgets and
  never interferes with route focus, titles, or history.
- **Metric:** `pnpm verify:full` passes with JS ≤100 KB gzip and CSS ≤30 KB gzip,
  focus/titles sync on every navigation, and no motion timers while hidden/idle.

## Scope

### In Scope

- Install and exact-pin `motion@15.0.3` (MIT) as a runtime dependency, recorded
  in the tech stack, using tree-shakeable imports within the existing budgets.
- Extend motion design tokens and create a typed, SSR-safe motion module with
  reusable presets for page transitions, parallax depth/ambient drift, settle
  behavior, and calm-mode equivalents.
- Gentle page-view transitions between reader routes/pages (cover, story pages,
  end, library/not-found as applicable) using transform/opacity only, without
  delaying focus/title updates, history, or navigation; initial/deep-link loads
  do not play an entrance sequence.
- Stage parallax on the existing placeholder `ReaderStage` by grouping its art
  into semantic depth layers (`data-layer`/`data-parallax`): subtle
  pointer-driven translation with depth factors and clamping plus restrained
  ambient drift; text and controls are excluded; pointer parallax is disabled on
  coarse/no-hover pointers.
- Calm mode that is effective when `prefers-reduced-motion: reduce` matches
  (including live media-query changes) or the persisted in-app calm-mode toggle
  is on. Calm mode disables pointer parallax and ambient drift, replaces page
  transitions with an immediate swap or short opacity-only fade, and turns off
  existing decorative CSS loops (e.g. nook breathing).
- Accessible in-app calm-mode toggle in the reader shell with persisted
  preference (versioned key, safe storage fallbacks), `aria-pressed` state,
  UI_STRINGS copy, visible focus, and 64px+ target.
- Lifecycle handling: suspend motion/rAF/listeners when the document is hidden,
  clean up on route changes and unmount, tolerate rapid interrupted navigation,
  and remain SSR-safe (no `window`/`matchMedia` at module evaluation).
- Documentation updates for reader shell, style bible/asset conventions motion
  tokens, tech stack, and README as needed.

### Out of Scope

- Device-tilt/gyroscope parallax and iOS motion permission (RM-27).
- Production kit scene composition, art replacement, or new story art (RM-12,
  RM-13); only the existing placeholder stage is layered.
- Tap-to-discover hotspots, cues, or haptics (RM-11, RM-32).
- Audio/narration integration or narration-synced beats (RM-9, RM-14).
- New themes or time-of-day palette variants (RM-30).
- PWA precache/update changes (RM-16).
- Rewriting unrelated CSS or visual design beyond the motion system and calm
  equivalents.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Install `motion` at the exact version `15.0.3` as a runtime dependency, record its MIT licence and version in `conductor/tech-stack.md`, and import it in a tree-shakeable way that preserves the ≤100 KB gzip JS and ≤30 KB gzip CSS budgets. | must |
| FR-2 | Provide a typed, SSR-safe motion policy/presets module driven by CSS custom properties/tokens: durations, easings, page-transition distances, parallax depth factors/max travel, ambient drift, and calm equivalents, with pure clamping helpers. | must |
| FR-3 | Animate navigation between reader routes/pages with a gentle transition using transform/opacity only. Transitions must not delay route commit, focus movement, document title updates, history, or link behavior; initial load/deep links render without an entrance motion; rapid/interrupted navigation settles cleanly. | must |
| FR-4 | Group the placeholder stage's art into semantic depth layers and apply subtle pointer-driven parallax with per-depth factors and clamped travel, plus restrained ambient drift. Read-aloud text, controls, and overlays never parallax; pointer parallax is off on coarse/no-hover pointers; rapid pointer changes settle smoothly. | must |
| FR-5 | Provide calm mode that is active when the system `prefers-reduced-motion: reduce` matches or the persisted in-app calm-mode preference is on, updating live when the media query changes. Calm mode disables pointer parallax and ambient drift, makes page transitions immediate or short opacity-only, and turns off decorative CSS loops; content, focus, and functionality remain identical. | must |
| FR-6 | Add an accessible in-app calm-mode toggle control in the reader UI with state persisted in a versioned local storage key (safe fallbacks for unavailable/corrupt storage), `aria-pressed`/labels from `UI_STRINGS`, visible focus, 64px+ target, and clear indication when the OS reduced-motion setting is forcing calm mode. | must |
| FR-7 | Suspend transitions/parallax/ambient loops while the document is hidden, resume safely when visible, clean up all listeners, observers, rAF/timers, and animations on route change/unmount, and keep modules SSR-safe with no uncaught errors or console noise. | must |
| FR-8 | Enforce the calm motion vocabulary from the style bible: slow/weighty/soft motion, one gesture at a time, no flashing/strobing, no rapid zoom/shake, no distracting looping motion, and all motion values token-driven rather than hard-coded. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Performance: transform/opacity-only animations, bounded layer count, no layout reads/writes per frame, no idle rAF/listeners when static or hidden, and a 60fps target on the current tablet hardware; keep JS ≤100 KB gzip and CSS ≤30 KB gzip. |
| NFR-2 | Accessibility: meet WCAG 2.2 AA for the calm toggle and motion behavior, including reduced-motion and in-app calm equivalents, keyboard operation, visible focus, 64px+ targets, labels/state, no color-only cues, and zero serious/critical axe violations across reader views and normal/calm states. |
| NFR-3 | Compatibility: work in Chromium and WebKit (iPad Safari), handle coarse/no-hover pointers, responsive layouts at 1280×800, 1024×768, and 390×844 without overflow, and match the existing deterministic visual-baseline glyph-masking policy. |
| NFR-4 | Privacy and reliability: local-only preferences with no third-party services/requests, safe storage fallbacks, deterministic behavior in tests, and graceful handling of live media-query changes and interrupted animations. |
| NFR-5 | Maintainability: keep motion policy/presets in reusable typed modules under `src/lib/motion/` for future scene components, exact-pin dependencies, and keep unit-test coverage of changed/new code at least 80%. |
| NFR-6 | Documentation: update `docs/reader-shell.md`, `docs/art/style-bible.md` and/or `docs/art/asset-conventions.md` motion token references, `conductor/tech-stack.md`, and README as needed; `pnpm check:docs` passes. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `motion@15.0.3` is exact-pinned with MIT licence recorded, and production builds remain within the JS/CSS gzip budgets. | FR-1, NFR-1 |
| AC-2 | Unit tests cover motion presets/policy, depth clamping, calm detection/preference storage, media-query change handling, and SSR/module evaluation safety. | FR-2, FR-5, FR-7, NFR-5 |
| AC-3 | E2E shows route/page transitions complete without delaying focus, title, history, or navigation; deep-linked initial load has no entrance motion; rapid navigation settles cleanly. | FR-3, FR-7 |
| AC-4 | E2E shows pointer parallax translates stage layers by depth within clamped bounds while text/controls stay static, ambient drift runs in normal mode, and coarse/no-hover pointer disables pointer parallax. | FR-4 |
| AC-5 | E2E shows system reduced-motion emulation and the in-app calm toggle both produce calm behavior (no parallax/ambient, immediate or opacity-only transitions, CSS loops off), the toggle persists across reload, live OS changes apply, and the control has accessible labels/state/focus/64px target. | FR-5, FR-6, NFR-2 |
| AC-6 | E2E shows hiding the document suspends motion loops and returning restores them safely, route changes/unmount leave no errors, and rapid interrupted navigation does not leak/throw. | FR-7, NFR-4 |
| AC-7 | Axe reports zero serious/critical violations across reader views in normal and calm modes; layouts have no overflow at the three viewports. | NFR-2, NFR-3 |
| AC-8 | Deterministic normal and calm visual baselines pass under the existing glyph-masking policy, with motion frozen at defined settle states. | FR-3, FR-4, FR-5, NFR-3 |
| AC-9 | Docs/token references/tech-stack/README are updated, `pnpm check:docs` passes, changed/new-code coverage is at least 80%, and `pnpm verify:full` passes. | FR-8, NFR-5, NFR-6 |

## Edge Cases

- `prefers-reduced-motion` changes from no-preference to reduce (or back) while
  the app is open; effective calm mode updates immediately.
- System reduced-motion is active and the in-app toggle is off/on; OS setting
  must still force calm behavior and the UI must communicate why.
- `matchMedia` unavailable or SSR rendering; storage unavailable, throwing,
  corrupt JSON, or an older preference schema version.
- Pointer leaves the stage or window, pointercancel, touch/coarse pointer, or a
  device with no hover; rapid pointer movement or interrupted transitions.
- Browser Back/Forward, deep link, reload, or rapid Next/Back mid-transition.
- Document hidden mid-transition or mid-ambient drift; orientation/resize while
  parallax is active.
- Toggling calm mode while a transition/parallax is active settles immediately
  without jarring jumps or stuck transforms.
- Reduced-motion users still get all content, controls, focus behavior, and no
  hidden overlays or layout shifts.

## Dependencies

- **Tracks:** `20261216-modular-svg-art-kit`, `20261216-reader-shell` (both
  complete and archived on `main`).
- **External:** `motion@15.0.3` (MIT) npm package; no services or credentials.

## Open Questions & Assumptions

- **Question:** None blocking. Future production scenes (RM-12/RM-13) should
  adopt the same `data-layer`/`data-parallax` conventions.
- **Assumption:** Device-tilt parallax remains out of scope (RM-27); RM-10 only
  uses pointer position plus restrained ambient drift.
- **Assumption:** The in-app calm-mode preference uses its own versioned local
  storage key, separate from reader progress and sound preferences, and
  defaults to off; effective calm is `OS reduce OR in-app calm`.
- **Assumption:** In calm mode, page transitions become an immediate swap or a
  very short opacity-only fade (≤150 ms) with no translation/scale; ambient
  drift and decorative CSS loops stop entirely.
- **Assumption:** Only the existing placeholder `ReaderStage` layers are
  animated in this track; production kit scene composition stays with RM-12/13.
- **Assumption:** `motion@15.0.3` was the current published version when the
  track was planned and fits the existing budgets with tree-shakeable imports;
  if a smaller official entry point is required to stay within budget, it will
  still be Motion and documented in the tech stack.

## References

- [Roadmap RM-10](../roadmap.md)
- [Reader shell implementation notes](../../../docs/reader-shell.md)
- [Visual style bible — motion guidance](../../../docs/art/style-bible.md)
- [Art asset conventions](../../../docs/art/asset-conventions.md)
- [Product definition](../../product.md)
- [Tech stack](../../tech-stack.md)
- [Workflow](../../workflow.md)
