# Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts — Implementation Plan

> **Branch:** `chore/20261215-scaffold-pwa-foundation`
> **Base:** `main` @ `b2ad06e581c10be871d621f4b09dfe460c68f4dd`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Foundation, tokens, fonts, start screen, and command contract

- **Goal:** A pinned Vite + Svelte + TypeScript strict SPA builds and serves the tokenised, self-hosted-font "Little Library" start screen, with all 15 package scripts wired, unit coverage at ≥ 80%, and `pnpm verify:full` passing.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-7, FR-8, FR-9, FR-10, FR-11, NFR-1, NFR-2, NFR-4, AC-1, AC-2, AC-3, AC-4, AC-5, AC-9, AC-10
- **Touches:** `package.json`, `pnpm-lock.yaml`, `.npmrc`, `.nvmrc`, `.editorconfig`, `.gitattributes`, `.gitignore`, `tsconfig*.json`, `vite.config.*`, `index.html`, `src/**`, `public/**`, `tools/assets/**`, `tests/unit/**`, `tests/e2e/**`, `tests/visual/**`, `vitest.config.*`, `playwright.config.*`, `.oxlintrc.json`, `.oxfmtrc.json`
- **Verification:** `pnpm verify:full`
- **Status:** verified

**Result:** verified
**Checkpoint:** 6da4eec
**Evidence:** conductor/tracks/20261215-scaffold-pwa-foundation/verification/phase-1.md

- [x] **P1.T1: Initialize pinned Vite + Svelte + TypeScript strict SPA and repo foundation configs** - covers: FR-1, FR-2
- [x] **P1.T2: Configure oxlint, oxfmt, svelte-check, Vitest coverage, and the 15-script command contract** - covers: FR-7, FR-9
- [x] **P1.T3: Add single-source design tokens and self-hosted Andika + Fredoka fonts with OFL files** - covers: FR-3, FR-4, AC-5
- [x] **P1.T4: Build the minimal branded start screen with semantic markup, reduced-motion rules, and responsive layout** - covers: FR-5, NFR-2
- [x] **P1.T5: Implement starter `validate:assets` token/font/licence checks and unit tests meeting the 80% gate** - covers: FR-8, FR-9, AC-4, AC-10
- [x] **P1.T6: Add Playwright Chromium + WebKit smoke tests and an initial deterministic Chromium visual baseline for the start screen** - covers: FR-7, FR-10, FR-11, AC-3, AC-9

## Phase 2: PWA foundation, complete asset validator, and full browser/visual coverage

- **Goal:** The production build ships a valid manifest, placeholder icons and a generated service worker (registered only in production); `validate:assets` covers the complete starter contract; Chromium + WebKit E2E/axe and the deterministic visual baseline cover all start-screen criteria; bundle budgets are measured; `pnpm verify:full` passes.
- **Depends on:** Phase 1
- **Covers:** FR-6, FR-8, FR-9, FR-10, FR-11, NFR-1, NFR-2, NFR-3, NFR-5, NFR-6, AC-3, AC-4, AC-6, AC-7, AC-8, AC-9, AC-12
- **Touches:** `package.json`, `pnpm-lock.yaml`, `vite.config.*`, `index.html`, `public/icons/**`, `tools/assets/**`, `tests/unit/**`, `tests/e2e/**`, `tests/visual/**`, `playwright.config.*`
- **Verification:** `pnpm verify:full`
- **Status:** verified

**Result:** verified
**Checkpoint:** 3650d84
**Evidence:** conductor/tracks/20261215-scaffold-pwa-foundation/verification/phase-2.md

- [x] **P2.T1: Configure vite-plugin-pwa with manifest, placeholder 192/512/maskable PNG icons, and production-only service-worker registration; confirm emitted artifacts and measure gzip budgets against NFR-1** — covers: FR-6, NFR-1, NFR-3
- [x] **P2.T2: Extend `validate:assets` to verify manifest, icons, fonts and licence files, with unit tests for every pass/fail path** — covers: FR-8, FR-9, AC-4
- [x] **P2.T3: Expand Playwright E2E + axe on Chromium and WebKit — clean console, third-party request guard, reduced motion, overflow at 1280×800 and 390×844, zero serious/critical axe violations** — covers: FR-10, NFR-2, NFR-3, NFR-6, AC-6, AC-8
- [x] **P2.T4: Refine the Chromium visual test — wait for fonts, disable animations, prove consecutive-run stability and baseline update workflow** — covers: FR-11, NFR-5, AC-9

## Phase 3: Documentation, licences, and repo hygiene

- **Goal:** README, MIT LICENSE and the dependency-licence notice are complete and accurate, repo hygiene files are audited and fixed, and a clean install followed by `pnpm verify:full` passes.
- **Depends on:** Phase 2
- **Covers:** FR-12, NFR-5, NFR-7, AC-6, AC-11, AC-12
- **Touches:** `README.md`, `LICENSE`, `docs/**`, `.editorconfig`, `.nvmrc`, `.gitattributes`, `.gitignore`, `.npmrc`
- **Verification:** `pnpm verify:full`
- **Status:** verified

**Result:** verified
**Checkpoint:** 5720f4f
**Evidence:** conductor/tracks/20261215-scaffold-pwa-foundation/verification/phase-3.md

- [x] **P3.T1: Write the starter README — prerequisites, Playwright browser install step, all commands, verification tiers, structure, tokens/fonts/PWA notes, pre-alpha status** — covers: FR-12, AC-11
- [x] **P3.T2: Add MIT LICENSE (2026 mansyar) and a dependency-licence notice verified from installed packages and bundled OFL font files** — covers: FR-12, NFR-7, AC-6, AC-11
- [x] **P3.T3: Audit hygiene files (`.editorconfig`, `.nvmrc`, `.gitattributes`, `.gitignore`, exact pins, lockfile) and fix any gaps found** — covers: FR-12, NFR-5, AC-12
