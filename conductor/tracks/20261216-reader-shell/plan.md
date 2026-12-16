# Build the library entry screen and reader shell with SVG stage, typography, routing, page navigation, and local state restore - Implementation Plan

> **Branch:** `feat/20261216-reader-shell`
> **Base:** `main` @ `88cd31d2d3dc2eafe20a45900fff609bcc47d9cb`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Reader Data, Routing, and Progress Foundations

- **Goal:** Pure, unit-tested modules discover and validate library stories from `stories/*/book.json`, parse and normalize canonical path routes, persist versioned page progress safely, and derive end-page copy.
- **Depends on:** none
- **Covers:** FR-2, FR-7, FR-8, NFR-3, NFR-4, NFR-7, AC-2, AC-7
- **Touches:** `src/lib/reader/**`, `tests/unit/reader-*.test.ts`
- **Verification:** `pnpm verify`
- **Status:** pending

- [ ] **P1.T1: Build the library discovery and validation module** - covers: FR-2, NFR-7
  - Discover story manifests from `stories/*/book.json` with Vite eager glob imports, validate each with `BookManifestSchema`, expose a deterministic title-then-id sorted library list, and exclude invalid or duplicate-id entries safely.
- [ ] **P1.T2: Build the canonical route parser, matcher, and URL builder** - covers: FR-7
  - Implement canonical views (`/`, `/stories/:storyId`, `/stories/:storyId/page-1`..`page-8`, `/stories/:storyId/end`), `/cover` alias and trailing-slash normalization, unknown/malformed route detection, `href` builders, and history-state/URL helpers with no DOM dependency where possible.
- [ ] **P1.T3: Build progress persistence, page-copy, and reader view-model helpers** - covers: FR-8, FR-4, FR-5
  - Implement a versioned localStorage schema keyed by story id, safe read/write/clear with corrupt/unavailable/quota fallbacks, Continue-reading eligibility, end closing-line derivation from `readAloud` plus `moral` without duplication, and page-indicator helpers.
- [ ] **P1.T4: Add unit tests for discovery, routing, progress, and page copy** - covers: FR-2, FR-7, FR-8, NFR-4, AC-2, AC-7
  - Cover valid/invalid/duplicate/empty libraries, every route shape and normalization, unknown routes, storage round-trips with corrupt/outdated/invalid/unavailable storage, Continue eligibility, end copy, and deterministic sorting using fixtures; keep new-code coverage ≥ 80%.

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-1.md
-->

## Phase 2: Library-First Reader UI, Browser Baseline, and Visual Snapshots

- **Goal:** Replace the scaffold start screen with the complete library-first reader shell (library reading nook, cover, story pages, end page, not-found, responsive layout, navigation inputs) and make the updated E2E and Chromium visual gate pass with Linux-canonical baselines.
- **Depends on:** Phase 1
- **Covers:** FR-1, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-10, NFR-1, NFR-2, NFR-5, NFR-6, AC-1, AC-3, AC-4, AC-5, AC-6, AC-9, AC-10
- **Touches:** `src/App.svelte`, `src/lib/ui-strings.ts`, `src/lib/content.ts`, `src/lib/reader/**`, `src/components/reader/**`, `src/styles/**`, `index.html`, `tests/e2e/**`, `tests/visual/**`, `tests/unit/reader-*.test.ts`
- **Verification:** `pnpm verify:full`
- **Status:** pending

- [ ] **P2.T1: Add centralised reader UI strings, reader tokens, and responsive layout styles** - covers: FR-9, FR-10, NFR-1, NFR-5
  - Add the typed UI strings module, retire start-screen-only copy, define reader typography/spacing/layout tokens using existing `--type-*`/`--art-*` values, and implement the full-bleed 16:10 stage frame with safe-zone HTML overlays and portrait best-effort flow.
- [ ] **P2.T2: Build the library entry screen with the sunlit reading-nook placeholder** - covers: FR-1, FR-2, NFR-5
  - Build the polished inline token-SVG nook (paper wall, sunbeam, honey-oak shelf, terracotta plant, face-out book cover placeholder, bookend/future shelf space) with accessible HTML wordmark and one large Open card per discovered story; render friendly empty state when no valid stories exist.
- [ ] **P2.T3: Build cover, story, end, not-found, and placeholder-stage components** - covers: FR-3, FR-4, FR-5, FR-9, NFR-1, NFR-5
  - Build the shared 1600×1000 placeholder stage with page-specific token-SVG compositions (focal content in the 4:3 safe zone), cover title/tagline/credit with Start story and conditional Continue reading, story read-aloud overlay + "Page N of 8" + Back/Next, end closing line + moral callout + credit + Read again/Back to library, and the friendly not-found view.
- [ ] **P2.T4: Wire the app shell, router, navigation inputs, focus, and document titles** - covers: FR-6, FR-7, FR-8, FR-10, NFR-1
  - Replace `App.svelte`'s start screen with the route-driven reader shell: click interception with History API push/replace, popstate handling, progress save/clear, keyboard ArrowLeft/ArrowRight, horizontal swipe on the stage, focus placement after navigation, and per-view document titles.
- [ ] **P2.T5: Replace start-screen browser coverage and regenerate visual baselines** - covers: FR-10, NFR-1, NFR-2, NFR-6, AC-1, AC-3, AC-4, AC-5, AC-6, AC-9, AC-10
  - Replace start-screen E2E/visual tests with reader coverage (library, cover, story page, end page, not-found; journey and axe baseline; overflow at 1280×800, 1024×768, 390×844; zero third-party requests/console errors), update PWA/deploy-artifact tests if needed, remove the old start-screen baseline, and regenerate four Linux-canonical Chromium baselines (library, cover, story page, end) using the documented Playwright container recipe.

<!--
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-2.md
-->

## Phase 3: Reader Journeys, Accessibility, and Offline Hardening

- **Goal:** Prove every navigation path, persistence flow, failure mode, accessibility rule, and offline route in Chromium and WebKit, and close unit-test gaps.
- **Depends on:** Phase 2
- **Covers:** FR-4, FR-5, FR-6, FR-7, FR-8, NFR-1, NFR-2, NFR-3, NFR-4, NFR-6, AC-2, AC-4, AC-6, AC-7, AC-8, AC-9, AC-10
- **Touches:** `tests/e2e/**`, `tests/unit/**`
- **Verification:** `pnpm verify:full`
- **Status:** pending

- [ ] **P3.T1: Complete the E2E reader journey and state/route edge-case suite** - covers: FR-4, FR-5, FR-6, FR-7, FR-8, AC-4, AC-6, AC-7, AC-8
  - Cover library → Open → cover → Start → page-1 → Next/ArrowRight/swipe through page-8 → end → Read again → cover → Back to library; direct deep link + reload; `/cover` alias and trailing slash normalization; unknown story/page/top-level routes; browser Back/Forward; Continue reading restore and cleared progress; corrupt storage; vertical swipe/control safety.
- [ ] **P3.T2: Complete accessibility, responsive, and offline/PWA verification** - covers: FR-6, NFR-1, NFR-2, NFR-3, NFR-6, AC-9
  - Run axe zero serious/critical on library, cover, story, end, and not-found; assert keyboard reachability, visible focus, 64 px+ controls, focus placement, document titles, no horizontal overflow at 1280×800/1024×768/390×844, zero third-party requests/console errors, production build route/deep-link artifacts, and offline navigation after first load; keep bundle budgets asserted.
- [ ] **P3.T3: Close unit-test edge cases and confirm coverage/budgets** - covers: FR-2, FR-8, NFR-2, NFR-4, AC-2, AC-7, AC-10
  - Cover remaining branches for empty/invalid/duplicate libraries, storage failures, route edge cases, swipe threshold/direction, keyboard modifiers, and end-copy helpers; confirm new-code coverage ≥ 80% and JS/CSS gzip budgets.

<!--
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-3.md
-->

## Phase 4: Product Alignment and Reader Documentation

- **Goal:** Align product/technology documentation with the library-first reader shell, add the reader reference, and pass the final integrated gate.
- **Depends on:** Phase 3
- **Covers:** FR-11, NFR-6, NFR-7, AC-11
- **Touches:** `docs/reader-shell.md`, `docs/art/asset-conventions.md`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`
- **Verification:** `pnpm verify:full`
- **Status:** pending

- [ ] **P4.T1: Write the reader-shell reference and sync product/tech/README docs** - covers: FR-11, AC-11
  - Document route map, library discovery, progress storage key/schema, placeholder art status, responsive behavior, and RM-9/RM-10/RM-11 extension points; update README status/structure/caveats and Conductor product/guidelines/tech-stack wording for the library-first single-story entry screen and clarify multi-book catalog management remains out of scope; note placeholder stages never import the production kit.
- [ ] **P4.T2: Audit documentation claims, links, and final integrated verification** - covers: FR-11, NFR-6, AC-11
  - Check every doc/command/route/state description against the implementation, remove stale start-screen-only claims, verify internal links, and run `pnpm verify:full`; record evidence.

<!--
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/<track-id>/verification/phase-4.md
-->
