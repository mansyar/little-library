# Review: Build the library entry screen and reader shell with SVG stage, typography, routing, page navigation, and local state restore

- **Track:** `20261216-reader-shell`
- **Type:** `feature`
- **Branch:** `feat/20261216-reader-shell`
- **Range:** `88cd31d2d3dc2eafe20a45900fff609bcc47d9cb..88085b1`
- **Date:** `2026-12-16`
- **Verdict:** PASS
- **Round-1 history:** initial round-1 verdict `PASS WITH FINDINGS`; both Medium/Low findings resolved below; no Critical/High

## Summary

The library-first reader shell meets the functional, non-functional, and acceptance requirements in `spec.md`: eager manifest discovery, canonical History routing, full reader journeys, keyboard/swipe navigation, accessible responsive layouts, progress persistence with safe fallbacks, self-hosted typography, budgets, PWA precache and Linux-canonical visual baselines all pass the full gate. Two non-blocking findings were reported: malformed JSON syntax in a `book.json` module was not excluded by the discovery boundary (Medium), and `BookCoverArt` reused one SVG `<defs>` id per card (Low). Both were resolved in the round-1 review-fix fast path and verified with `pnpm verify:full`; no findings remain. The documented visual glyph-capture deviation is accepted: it preserves text layout geometry and E2E asserts visible copy, fonts, titles and focus.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| lint | `pnpm lint` | pass | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| typecheck | `pnpm check` | pass | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| test | `pnpm test:coverage` | pass — 16 files / 279 tests | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| coverage | `pnpm test:coverage` | pass — 94.75% statements / 88.97% branches / 98.97% functions / 94.80% lines | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| assets | `pnpm validate:assets` | pass — 8/8 | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| content | `pnpm validate:content` | pass — 1 story | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| docs | `pnpm check:docs` | pass — 27 files / 187 links / 0 issues | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| build | `pnpm build` | pass — JS 55,864 B gzip, CSS 3,867 B gzip | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| e2e | `pnpm test:e2e` | pass — 137 passed, 3 Chromium-only PWA skips in WebKit | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |
| visual | `pnpm test:visual` | pass — 4/4 | `conductor/tracks/20261216-reader-shell/verification/integrated.md` |

Freshness reuse: `pnpm verify:full` exited 0 at `17b9fe5`; `1135cea` is docs-only and `88085b1` adds only `verification/integrated.md`, so `git diff 1135cea..HEAD -- . ':!conductor'` is empty. The reviewer re-checked that reuse condition instead of rerunning the full gate.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P2.T1 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-shell-discipline.test.ts`, `tests/visual/reader-shell.spec.ts` | covered |
| FR-2 | P1.T1, P2.T1 | `tests/unit/reader-library.test.ts`, `tests/unit/reader-library-render.test.ts`, `tests/e2e/reader-shell.spec.ts` | covered (F1 resolved) |
| FR-3 | P2.T2, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-copy.test.ts` | covered |
| FR-4 | P2.T2 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-copy.test.ts` | covered |
| FR-5 | P1.T4, P2.T2 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-copy.test.ts` | covered |
| FR-6 | P1.T3, P2.T3, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/unit/reader-input.test.ts` | covered |
| FR-7 | P1.T2, P2.T3, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-routes.test.ts` | covered |
| FR-8 | P1.T3, P2.T3, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-progress.test.ts` | covered |
| FR-9 | P2.T1, P2.T2 | `tests/e2e/reader-shell.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/unit/reader-ui-strings.test.ts` | covered |
| FR-10 | P2.T1, P2.T5 | `tests/e2e/start-screen.spec.ts`, `tests/unit/reader-ui-strings.test.ts`, `tests/visual/reader-shell.spec.ts` | covered |
| FR-11 | P4.T1, P4.T2 | `pnpm check:docs`, `docs/reader-shell.md`, `README.md` | covered |
| NFR-1 | P2.T3, P3.T2 | `tests/e2e/reader-accessibility.spec.ts`, `tests/unit/reader-shell-discipline.test.ts` | covered |
| NFR-2 | P2.T5, P3.T3 | `tests/e2e/deploy-artifacts.spec.ts`, `pnpm build` | covered |
| NFR-3 | P2.T5, P3.T2 | `tests/e2e/pwa.spec.ts`, `tests/e2e/reader-shell.spec.ts` | covered |
| NFR-4 | P1, P3.T3 | `tests/unit/reader-*.test.ts`, `pnpm test:coverage` | covered |
| NFR-5 | P2.T1, P2.T5 | `tests/unit/reader-shell-discipline.test.ts`, `tests/e2e/reader-accessibility.spec.ts` | covered |
| NFR-6 | P2.T5, P3.T1 | `tests/e2e/**`, `tests/visual/reader-shell.spec.ts`, Linux baselines | covered |
| NFR-7 | P1.T1, P2.T1, P3.T3 | `tests/unit/reader-*.test.ts`, `tests/e2e/reader-shell.spec.ts` | covered (F2 resolved) |
| AC-1 | P2.T1, P2.T5 | `tests/e2e/reader-shell.spec.ts`, `library.png` | covered |
| AC-2 | P1.T1, P1.T2, P3.T3 | `tests/unit/reader-library.test.ts`, `tests/unit/reader-library-render.test.ts` | covered (F1 resolved) |
| AC-3 | P2.T2, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `cover.png` | covered |
| AC-4 | P2.T2, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `story-page.png` | covered |
| AC-5 | P1.T4, P2.T2, P2.T4 | `tests/e2e/reader-shell.spec.ts`, `end-page.png` | covered |
| AC-6 | P2.T3, P2.T4, P3.T1 | `tests/e2e/reader-shell.spec.ts` | covered |
| AC-7 | P1.T3, P2.T4, P3.T1 | `tests/e2e/reader-shell.spec.ts`, `tests/unit/reader-progress.test.ts` | covered |
| AC-8 | P1.T2, P2.T4, P3.T1, P3.T2 | `tests/e2e/reader-shell.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts` | covered |
| AC-9 | P2.T3, P3.T2 | `tests/e2e/reader-accessibility.spec.ts` | covered |
| AC-10 | P2.T5, P3.T3 | `pnpm verify:full`, `tests/visual/reader-shell.spec.ts` | covered |
| AC-11 | P4.T1, P4.T2 | `docs/reader-shell.md`, `README.md`, `pnpm check:docs` | covered |

## Findings

### Critical

- None.

### High

- None.

### Medium

- **F1 — Malformed JSON manifest syntax breaks discovery instead of being excluded**
  - **File:** `src/lib/reader/library.ts:33-37`, `src/lib/reader/library.ts:57-60`
  - **What:** The eager glob imports `book.json` through Vite’s normal JSON loader, so JSON parsing happens before `buildLibraryFromModules` runs `BookManifestSchema.safeParse`. Syntactically malformed JSON fails Vite transform/build/dev instead of being excluded.
  - **Why:** FR-2 / NFR-7 and the Edge Cases require invalid manifest JSON never to crash the library; invalid entries are excluded and the empty state remains usable.
  - **Fix:** Import raw JSON text with `?raw`, parse each module inside `try/catch` before schema validation, and cover malformed JSON syntax with a unit fixture.
  - **Requirement:** FR-2; NFR-7; AC-2.
  - **Test gap:** No malformed JSON syntax fixture (for example `'{not json'`) proving exclusion.

### Low

- **F2 — Multiple book-cover cards reuse the same SVG defs id**
  - **File:** `src/components/reader/BookCoverArt.svelte:128,131,134,146`
  - **What:** Every card instance hardcodes `id="cover-daisy"` and references `<use href="#cover-daisy">`.
  - **Why:** Rendering multiple valid stories produces duplicate DOM ids; `<use>` resolves the first matching id.
  - **Fix:** Avoid the shared id by inlining/repeating the daisy shapes or generating a per-card id; add a two-story LibraryView render test for unique ids and cards.
  - **Requirement:** NFR-7.
  - **Test gap:** `reader-library-render.test.ts` only renders the empty library.

## Resolution

- **F1 resolved** in the round-1 review-fix commit: `src/lib/reader/library.ts` uses Vite eager `?raw` imports and parses each module inside `try/catch` before schema validation; `tests/unit/reader-library.test.ts` covers malformed JSON text alongside valid raw manifest text.
- **F2 resolved** in the round-1 review-fix commit: `src/components/reader/BookCoverArt.svelte` renders daisy geometry via a local snippet without shared SVG ids; `tests/unit/reader-library-render.test.ts` renders two stories and verifies card count, unique ids and absence of `cover-daisy`.
- Evidence: `conductor/tracks/20261216-reader-shell/verification/phase-R1.md` — targeted tests pass and `pnpm verify:full` exits 0 (281 unit tests; E2E 137 passed / 3 Chromium-only skips; visual 4/4; JS 56.58 kB gzip, CSS 3.89 kB gzip).

## Overrides

- None.

## Plan compliance

All four phases are marked verified with `Result`, `Checkpoint`, `Evidence`, and matching metadata (`phases_verified: 4`, `tasks_done: 14`, `last_checkpoint: e281f9a`). All 14 tasks are `[x]` and implemented. Phase 2 retired `src/lib/content.ts`, `tests/unit/content.test.ts` and the start-screen tests/baseline as required by FR-10, recorded as a deviation in phase evidence. The docs-sync commit `1135cea` narrowly updated stale start-screen wording in `docs/deployment.md`, `docs/art/{art-kit,fidelity-checklist,style-bible}.md` and `docs/content-schema.md`; `conductor/workflow.md` was intentionally left untouched. Parallel-track changes from `origin/main` merged at `6d49a12` are preserved and not attributed to this track.

## Out of scope

Narration/AudioController/Sound toggle (RM-9), motion/parallax/transitions/calm-mode (RM-10), hotspots (RM-11), production spreads/final art (RM-12/RM-13), multi-book catalog management, sound preference persistence, tower merge-gate verification and deployment.

## Debt

- None deferred. No issues created. The visual snapshot glyph-capture policy is an accepted documented deviation recorded in `docs/deployment.md`, phase-2 evidence and `integrated.md`, not an unresolved finding.

## Doc sync

`updated` — post-review sync updated `docs/reader-shell.md` (raw `?raw` imports plus guarded JSON parse before schema validation; id-free cover snippet and two-story render coverage), `conductor/tech-stack.md` (same discovery note and refreshed 56.58 kB JS / 279.62 KiB precache build figures), and `verification/integrated.md` (post-review delta at `40f0dc9`).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 1 | 0 |
| 1 (after fixes) | PASS | 0 | 0 | 0 | 0 | 2 |
