# Complete the PWA: manifest, icons, precache budget, offline replay, install hint, quiet updates, and CSP headers - Implementation Plan

> **Branch:** `feat/20261221-pwa-completion`
> **Base:** `main` @ `d81420fea6ffbc9fa0f616f1d0c5125ee581cbd5`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Full Audio Precache, Offline Playback, and Manifest/Icons

- **Goal:** All 45 audio MP3s, 11 painted WebPs, shell, fonts and icons are precached (70 entries, ≤5.5 MiB) with offline narration/bed playback verified, and the manifest/icon set is complete including a linked 180×180 apple-touch-icon.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, AC-1, AC-2, AC-3
- **Touches:** `vite.config.ts`, `index.html`, `public/icons/**`, `tools/assets/manifest.json`, `tools/assets/validate-assets.ts`, `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts`, `tests/unit/**`, `docs/deployment.md`, `docs/reader-shell.md`, `README.md`, `conductor/tracks/20261221-pwa-completion/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 8f533bd
- **Evidence:** conductor/tracks/20261221-pwa-completion/verification/phase-1.md

- [x] **P1.T1: Full Audio Precache and Budget Guard** - covers: FR-1, FR-3
  - [x] **P1.T1.1: Add all 45 audio MP3s (narration plus ambience/music) to Workbox precache with explicit total-budget guard (≤5.5 MiB) and no unwanted docs/audition/raw entries**
  - [x] **P1.T1.2: Update `deploy-artifacts.spec.ts` and add unit/config tests asserting the 70-entry membership, audio/painted WebP inclusion, byte budget, and failure on omission/over-budget**
- [x] **P1.T2: Offline Audio Playback Verification** - covers: FR-2
  - [x] **P1.T2.1: Extend production PWA E2E to install the service worker, disable network, and play a narration clip plus an ambience/music bed from precache across the story flow**
  - [x] **P1.T2.2: Preserve and test blocked/missing clip calm fallback, Sound preference, ducking, and offline deep links for all 11 painted views**
- [x] **P1.T3: Manifest and Icon Completion** - covers: FR-4
  - [x] **P1.T3.1: Audit manifest/icons, add linked 180×180 `apple-touch-icon` (generated via existing tooling or committed asset), and keep any/favicon links and theme/background token sync valid**
  - [x] **P1.T3.2: Extend `validate-assets`/unit tests for icon dimensions, manifest fields, apple-touch-icon link, and token sync**
- [x] **P1.T4: Phase 1 Verification** - covers: AC-1, AC-2, AC-3
  - [x] **P1.T4.1: Run `pnpm verify`, run targeted offline PWA E2E as needed, record evidence in `verification/phase-1.md`, and mark phase verified**

## Phase 2: Install Hint and Quiet Update UX

- **Goal:** Library shows a quiet accessible Install control only when `beforeinstallprompt` is available, `/grown-ups` shows static Add-to-Home-Screen guidance, and waiting service-worker updates surface a calm Refresh notice that never auto-reloads mid-story.
- **Depends on:** Phase 1
- **Covers:** FR-5, FR-6, AC-4, AC-5
- **Touches:** `src/components/reader/LibraryView.svelte`, `src/components/reader/GrownUpsView.svelte`, `src/components/reader/PwaInstallControl.svelte`, `src/components/reader/PwaUpdateNotice.svelte`, `src/lib/pwa/**`, `src/lib/ui-strings.ts`, `src/App.svelte`, `src/main.ts`, `src/styles/reader.css`, `src/styles/grown-ups.css`, `vite.config.ts`, `index.html`, `tests/unit/**`, `tests/e2e/**`, `tests/visual/**`, `docs/grown-ups.md`, `docs/reader-shell.md`, `README.md`, `conductor/tracks/20261221-pwa-completion/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** Library Install control, `/grown-ups` Add-to-Home-Screen guidance, and prompt-mode waiting-worker update notice implemented with unit, E2E, axe, visual, and doc updates.
- **Checkpoint:** 007f954
- **Evidence:** `conductor/tracks/20261221-pwa-completion/verification/phase-2.md`

- [x] **P2.T1: Quiet Install Control and Grown-Ups Guidance** - covers: FR-5
  - [x] **P2.T1.1: Implement `beforeinstallprompt` capability manager + Library Install control (prompt call, appinstalled hide, in-memory session dismissal, no storage key, never on story pages) and static `/grown-ups` Add-to-Home-Screen guidance with no external links**
  - [x] **P2.T1.2: Add unit/E2E/axe tests for supported/unsupported prompt events, click prompt, install/dismiss states, story-page absence, accessible names/targets, and grown-ups guidance**
- [x] **P2.T2: Quiet Waiting-Worker Update Notice** - covers: FR-6
  - [x] **P2.T2.1: Switch to a prompt/waiting service-worker update flow (module registration without inline script if required) and render a calm accessible Refresh/Dismiss notice that never auto-reloads and activates the waiting worker on Refresh**
  - [x] **P2.T2.2: Add unit/component and production E2E/build tests for waiting detection, single notice, Refresh activation/reload, dismissal behavior, and no automatic reload**
- [x] **P2.T3: Accessibility, Visuals, and Docs for New UI** - covers: FR-5, FR-6
  - [x] **P2.T3.1: Verify axe zero serious/critical and keyboard/focus/target/contrast behavior for new controls in Chromium + WebKit, refresh affected visual baselines (e.g., grown-ups guidance), and update docs**
- [x] **P2.T4: Phase 2 Verification** - covers: AC-4, AC-5
  - [x] **P2.T4.1: Run `pnpm verify`, record evidence in `verification/phase-2.md`, and mark phase verified**

## Phase 3: Enforcing CSP/Security Headers, Budgets, Docs, and Full Verification

- **Goal:** The production build emits enforcing CSP and security headers in `_headers`, runs under the enforced policy with zero CSP violations in Chromium and WebKit, and all docs/tests/budgets pass `pnpm verify:full`.
- **Depends on:** Phase 2
- **Covers:** FR-7, FR-8, FR-9, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, AC-6, AC-7, AC-8
- **Touches:** `public/_headers`, `vite.config.ts`, `index.html`, `tests/e2e/**`, `tests/unit/**`, `docs/**`, `README.md`, `conductor/product.md`, `conductor/tech-stack.md`, `conductor/tracks/20261221-pwa-completion/verification/**`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** Enforcing self-only CSP and security headers emitted in `dist/_headers`, verified with zero violations in Chromium + WebKit, docs and final measurements sync complete, and `pnpm verify:full` passes.
- **Checkpoint:** 2851cdf
- **Evidence:** `conductor/tracks/20261221-pwa-completion/verification/phase-3.md`

- [x] **P3.T1: Enforcing CSP and Security Headers** - covers: FR-7
  - [x] **P3.T1.1: Add `public/_headers` with enforcing CSP (self-only defaults, no `unsafe-eval`, minimal documented inline-style allowance if needed) plus nosniff, Referrer-Policy, Permissions-Policy, X-Frame-Options/frame-ancestors, and remove any inline-script blockers**
  - [x] **P3.T1.2: Add parser/unit tests for the emitted `_headers` file and update `docs/deployment.md` header policy documentation**
- [x] **P3.T2: Enforced-CSP Production Verification** - covers: FR-7, FR-8
  - [x] **P3.T2.1: Serve the production build with the emitted headers in Playwright and verify app, service worker, fonts, images, audio, dynamic inline styles, offline flow, and zero CSP console violations in Chromium and WebKit**
- [x] **P3.T3: Docs, Budgets, and Records Sync** - covers: FR-9
  - [x] **P3.T3.1: Update deployment/reader-shell/README and product/tech-stack docs with final precache entry/byte counts, install/update UX, CSP/header policy, and any dependency/licence notes; refresh visual baselines only if intentionally changed**
- [x] **P3.T4: Full Gate and Phase Evidence** - covers: AC-6, AC-7, AC-8
  - [x] **P3.T4.1: Run `pnpm verify:full`, record evidence in `verification/phase-3.md`, and mark phase verified**

## Phase R1: Review Fixes

- **Goal:** Resolve review findings F1, F2, F3, F4, and F5.
- **Depends on:** Phase 3
- **Covers:** F1, F2, F3, F4, F5
- **Touches:** `src/components/reader/PwaInstallControl.svelte`, `src/components/reader/PwaUpdateNotice.svelte`, `src/lib/pwa/**`, `src/App.svelte`, `src/main.ts`, `vite.config.ts`, `tests/unit/**`, `tests/e2e/**`, `docs/deployment.md`, `conductor/tracks/20261221-pwa-completion/verification/**`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** PASS - F1–F5 resolved with unit and production E2E coverage (611 unit tests; targeted pwa-install/pwa-update E2E 16 passed, 2 skipped).
- **Checkpoint:** 54b8087
- **Evidence:** conductor/tracks/20261221-pwa-completion/verification/phase-R1.md

- [x] **R1.T1: Resolve F1 - page-session install runtime and SPA/deep-link E2E tests** - covers: F1
- [x] **R1.T2: Resolve F2 - update-manager installing/refresh lifecycle races and unit tests** - covers: F2
- [x] **R1.T3: Resolve F3-F5 - headers guard path samples, route-served test worker, and rollback doc wording** - covers: F3, F4, F5
- [x] **R1.T4: Run verification and record phase-R1 evidence** - covers: F1, F2, F3, F4, F5
