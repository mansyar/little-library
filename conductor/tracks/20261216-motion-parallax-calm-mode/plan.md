# Build parallax depth, page transitions, and the reduced-motion calm-mode motion system — Implementation Plan

> **Branch:** `feat/20261216-motion-parallax-calm-mode`
> **Base:** `main` @ `311a9bbeb86e20bad39c03740c31a3d2deab022a`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Motion Foundation & Calm Policy

- **Goal:** Motion is exact-pinned with token-driven typed presets, calm-mode detection/storage, and lifecycle helpers, verified by pure unit tests.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-5, FR-7, FR-8, NFR-1, NFR-4, NFR-5, AC-1, AC-2
- **Touches:** `package.json`, `pnpm-lock.yaml`, `src/styles/tokens.css`, `src/styles/global.css`, `src/lib/motion/**`, `tests/unit/motion-*.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 7ea001d
- **Evidence:** conductor/tracks/20261216-motion-parallax-calm-mode/verification/phase-1.md

- [x] **P1.T1: Install and exact-pin Motion 15.0.3** — covers: FR-1, NFR-1
  - Add `motion@15.0.3` (exact) as a runtime dependency, confirm MIT metadata, and check tree-shakeable import impact against the JS/CSS gzip budgets.
- [x] **P1.T2: Add motion tokens and typed presets/policy module** — covers: FR-2, FR-8
  - Define duration/easing/page-transition/parallax depth and ambient-drift tokens; expose typed presets, calm equivalents, and pure clamped depth/travel helpers under `src/lib/motion/`.
- [x] **P1.T3: Implement calm-mode detection and persisted preference** — covers: FR-5, NFR-4
  - Evaluate `prefers-reduced-motion` live, combine with a versioned in-app preference key with safe storage fallbacks, and expose effective calm state.
- [x] **P1.T4: Add lifecycle and SSR safety helpers** — covers: FR-7
  - Provide hidden-document suspension/resume and cleanup helpers, plus guards so module evaluation works without `window`/`matchMedia`.
- [x] **P1.T5: Unit-test motion foundation** — covers: AC-1, AC-2
  - Test presets/clamping, calm detection and live media-query changes, storage corruption/fallbacks, and SSR safety with fake matchMedia/storage doubles; record bundle impact evidence.

## Phase 2: Transitions, Stage Parallax & Calm Toggle

- **Goal:** Reader navigation transitions, layered stage parallax, and the accessible calm-mode toggle are integrated with clean lifecycle behavior.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, NFR-2, NFR-3, AC-3, AC-4, AC-5, AC-6, AC-7
- **Touches:** `src/App.svelte`, `src/components/reader/**`, `src/lib/ui-strings.ts`, `src/styles/reader.css`, `tests/unit/reader-shell-discipline.test.ts`, `tests/unit/motion-ui.test.ts`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** cfd7e62
- **Evidence:** conductor/tracks/20261216-motion-parallax-calm-mode/verification/phase-2.md

- [x] **P2.T1: Add reader route/page transitions via Motion** — covers: FR-3, FR-7
  - Wrap route views in a transition mechanism using transform/opacity presets, with no entrance motion on initial/deep-link loads and no impact on focus, titles, history, or links.
- [x] **P2.T2: Layer the placeholder stage and add pointer/ambient parallax** — covers: FR-4, FR-8
  - Group existing stage art into `data-layer`/`data-parallax` depth groups, drive clamped pointer translation plus restrained ambient drift through Motion, exclude text/controls, disable pointer parallax on coarse/no-hover pointers, and suspend when hidden.
- [x] **P2.T3: Add the calm-mode toggle and unified calm behavior** — covers: FR-5, FR-6, NFR-2
  - Render an accessible persisted toggle with `UI_STRINGS` copy, `aria-pressed`, OS-forced indication, 64px+ target, and visible focus; apply calm equivalents to transitions/parallax and disable decorative CSS loops via tokens/classes.
- [x] **P2.T4: Harden cleanup and interrupted-navigation handling** — covers: FR-7
  - Settle or cancel animations safely on rapid navigation, route change, unmount, visibility changes, resize/orientation, and calm toggles without stuck transforms or errors.
- [x] **P2.T5: Add UI/component tests and update discipline checks** — covers: AC-5, AC-7
  - Cover toggle labels/state, SSR/component rendering, token-only styling, reader-shell discipline rules, and responsive behavior.

## Phase 3: Browser Verification, Visuals & Docs

- **Goal:** Chromium+WebKit E2E, accessibility, deterministic visual baselines, budget checks, and documentation pass the full gate.
- **Depends on:** Phase 2
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, AC-1, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-9
- **Touches:** `tests/e2e/**`, `tests/visual/**`, `docs/reader-shell.md`, `docs/art/style-bible.md`, `docs/art/asset-conventions.md`, `conductor/tech-stack.md`, `conductor/product.md`, `README.md`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** fbaa5a0
- **Evidence:** conductor/tracks/20261216-motion-parallax-calm-mode/verification/phase-3.md

- [x] **P3.T1: Add deterministic E2E journeys for transitions, parallax, and calm behavior** — covers: AC-3, AC-4, AC-5, AC-6
  - In Chromium and WebKit, verify transition integrity (focus/title/history/deep link/rapid nav), pointer/ambient parallax and coarse-pointer disable, system reduced-motion emulation + toggle persistence + live media change, visibility suspension, and zero console errors.
- [x] **P3.T2: Add axe, accessibility, target, and responsive checks** — covers: AC-7
  - Run axe across reader views in normal and calm modes and assert toggle labels/state, visible focus, 64px+ target, and no overflow at the three viewports.
- [x] **P3.T3: Add deterministic normal/calm visual baselines** — covers: AC-8
  - Freeze animations at defined settle states and update/add baselines under the existing glyph-masking policy; include calm-mode screenshots.
- [x] **P3.T4: Verify performance and bundle budgets** — covers: AC-1, NFR-1
  - Confirm exact pin, JS ≤100 KB gzip and CSS ≤30 KB gzip, transform/opacity-only animation, no idle loops when hidden/static, and record evidence.
- [x] **P3.T5: Sync documentation and run the full gate** — covers: AC-9
  - Update reader shell, style bible/asset conventions motion tokens, tech-stack, product assumptions, and README; run `pnpm verify:full` and capture evidence.
