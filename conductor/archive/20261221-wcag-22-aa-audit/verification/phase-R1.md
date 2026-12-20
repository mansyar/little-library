# Phase R1 Verification — Review Fixes

- **Track:** 20261221-wcag-22-aa-audit — Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays
- **Phase:** R1 — Review Fixes
- **Date:** 2026-12-21
- **Branch:** `feat/20261221-wcag-22-aa-audit`
- **Base commit:** `d189b1725b4335191075704a116c84ff35c130e2`
- **Head commit (verified implementation state):** `8cfd981` (`fix(a11y): resolve review findings F1-F5`)
- **Result:** verified

## Findings resolution

| Finding | Severity | What changed | Commit |
| --- | --- | --- | --- |
| F1 — archive-safe links in `docs/accessibility.md` | Medium | Replaced the four Markdown links to `../conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md` and `phase-2.md` (Evidence bullet and Phase 1/Phase 2 verification-history bullets) with inline code spans matching the existing `phase-3.md` / `verification/` references. Confirmed no other Markdown link in `docs/accessibility.md` targets the unarchived track path; remaining track references are inline code spans only and no archive path was introduced. | `8cfd981` |
| F2 — stabilize WebKit focus-scroll assertion | Medium | In `tests/e2e/reader-accessibility.spec.ts` test "stacks compact-viewport hotspots clear of the story panel and caption while keeping them keyboard reachable", replaced the synchronous single `page.evaluate` bounds read/assert with `await expect.poll(...)` that waits for the focused hotspot's `getBoundingClientRect()` to settle inside the viewport (`top >= -1`, `bottom <= window.innerHeight + 1`, `left >= -1`, `right <= window.innerWidth + 1`). Kept `toBeFocused` on the hotspot button and the explicit solid, >=3px, non-transparent focus outline checks. | `8cfd981` |
| F3 — typo in `docs/accessibility.md` | Low | Replaced `consistently consistently placed` with `consistently placed` in the 3.2.6 Consistent Help row. | `8cfd981` |
| F4 — accurate route-count citation in `docs/accessibility.md` | Low | Updated both the layout-change regression-coverage paragraph and the 2.4.1 Bypass Blocks row: `tests/e2e/reader-accessibility.spec.ts`'s named-region test covers the 12 `.reader-view` routes (library, cover, pages 1–8, end, not-found), while `/grown-ups` (`.grown-ups-view`) is covered by `tests/e2e/grown-ups.spec.ts`. | `8cfd981` |
| F5 — rename helper in `tests/e2e/grown-ups.spec.ts` | Low | Renamed `expectBlockingAxeViolations` to `expectNoWcagAxeViolations` and updated both call sites and the helper definition. | `8cfd981` |

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Targeted E2E (affected spec, both browsers) | `pnpm test:e2e -- --project=webkit --project=chromium tests/e2e/reader-accessibility.spec.ts -g "stacks compact-viewport"` | 0 | 2 passed (Chromium 3.5s, WebKit 5.5s); compact-viewport focus-scroll assertion passes in both engines with the new `expect.poll` wait. |
| Formatting fix | `pnpm exec oxfmt docs/accessibility.md` | 0 | Reformatted `docs/accessibility.md` after the content edits (table-cell spacing); no other files changed. |
| Full verification gate (initial attempt) | `pnpm verify:full` | 1 | Stopped at `pnpm format:check`: `docs/accessibility.md` formatting needed `oxfmt` after the edits. Fixed with `oxfmt` on that file, then re-ran the exact full command. |
| Full verification gate (final, passed) | `pnpm verify:full` | 0 | `format:check` passed (195 files); `oxlint` warnings only, no errors; `svelte-check` 0 errors / 0 warnings; Vitest 38 files / 576 tests passed; coverage statements 90.6%, branches 85.38%, functions 90.37%, lines 90.7%; `validate:assets` 8/8; `optimize:art:check` 11/11; `validate:content` 1 story manifest; `check:docs` 35 files / 505 links / 0 issues; `vite build` + PWA precache 25 entries (JS 98.14 kB gzip, CSS 7.46 kB gzip, within budgets); Playwright E2E Chromium+WebKit 346 tests: 342 passed, 4 intentional Chromium-only skips (3.5m); visual baselines 28 passed (21.7s, no baseline updates). |

## Evidence paths

- `docs/accessibility.md`
- `tests/e2e/reader-accessibility.spec.ts`
- `tests/e2e/grown-ups.spec.ts`
- `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-R1.md`

## Deviations

- None from the brief's Touches. Only the three Touches code/doc files were edited, plus this evidence file.

## Notes

- The four converted `docs/accessibility.md` references remain plain inline code paths (no links) so `pnpm check:docs` stays valid before and after track archival; no archive path is referenced yet because the track is still under `conductor/tracks/`.
- The F2 poll keeps the assertion meaningful and deterministic: it waits for the keyboard-focused hotspot rect to settle inside the viewport instead of reading bounds immediately after Tab, and still asserts focus is on the hotspot button (`toBeFocused`) with a solid, >=3px, non-transparent focus outline.
- `oxlint` reported pre-existing warnings in existing test files only (no errors); `svelte-check` reported 0 errors and 0 warnings.
- No runtime/application code, dependencies, storage keys, network requests, or visual baselines changed.

## Primary verification

- **Independent guard:** working tree clean, changed files within Touches, no state/secret violations, no outside-touches files, squash guard clean, evidence present before this section was appended.
- **Independent verification command:** `pnpm verify:full` — exit code `0`, result passed.
  - `format:check` passed (195 files); `oxlint` warnings only, no errors; `svelte-check` 0 errors / 0 warnings.
  - Vitest 38 files / 576 tests passed; coverage statements 90.6%, branches 85.38%, functions 90.37%, lines 90.7%.
  - `validate:assets` 8/8, `optimize:art:check` 11/11, `validate:content` 1 story, `check:docs` 35 files / 505 links / 0 issues, build + PWA precache 25 entries.
  - Playwright E2E Chromium+WebKit: 342 passed, 4 intentional Chromium-only service-worker skips.
  - Visual baselines: 28/28 passed, no baseline updates.
- **Acceptance:** F1–F5 are resolved; all changes stay within the Phase R1 Touches and no application code or dependency changes were introduced.
