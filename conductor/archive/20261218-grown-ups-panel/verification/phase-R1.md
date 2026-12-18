# Phase R1 verification — Review Fixes (round 1)

- Track: `20261218-grown-ups-panel` — Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger
- Phase: R1 — Review Fixes (round 1)
- Date: 2026-12-18
- Branch: `feat/20261218-grown-ups-panel`
- Base commit: `f50c0d1` (conductor(review): Record review for track '20261218-grown-ups-panel')
- Head commit (code fixes): `df695f2` (fix(grown-ups): resolve review findings F1-F4); this evidence file is committed separately/on top for the primary state commit
- Result: **blocked** — all four fixes are applied and committed, and the inner `pnpm verify` stage passes cleanly, but `pnpm verify:full` could not complete: the E2E stage failed solely because `http://127.0.0.1:4173` was already in use by a concurrent tower session on both the initial run and the one permitted retry. The visual stage (port 4174) was never reached. No processes were killed, per the brief port note. The primary should re-run `pnpm verify:full` when the ports are free.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Full gate (attempt 1) | `pnpm verify:full` | 1 | Failed immediately at `format:check`: formatting issues in `README.md` (table-prose length) and `tests/e2e/grown-ups.spec.ts` (multi-line array). Both fixed manually (see Findings/Notes). |
| Full gate (attempt 2) | `pnpm verify:full` | 1 | Inner `pnpm verify` passed in full: format check clean; lint warnings only (pre-existing warnings in unrelated specs, none introduced); `svelte-check` 0 errors / 0 warnings; unit coverage 36 files / 631 tests passed; asset validation 8/8; production-scene inline check fresh; content validation 1 story; docs check 30 files / 226 links / 0 issues; Vite build + PWA precache (14 entries) succeeded. Then `pnpm test:e2e` failed solely with `Error: http://127.0.0.1:4173 is already used, make sure that nothing is running on the port/url or set reuseExistingServer:true in config.webServer.` Visual stage not reached. |
| Full gate (retry, per port note) | `pnpm verify:full` | 1 | Retry once as instructed. Identical outcome: inner `pnpm verify` passed in full (631 unit tests, docs check clean, build succeeded), then E2E failed solely with the same `http://127.0.0.1:4173 is already used` error. Visual stage (4174) not reached. Reported blocked per brief; no processes killed. |

## Findings

| ID | Fix applied | Test evidence | Status |
| --- | --- | --- | --- |
| F1 (Medium, FR-2/FR-8/AC-2) | Added `flex-wrap: wrap;` to the `.library-topbar` override in `src/styles/grown-ups.css`, so the grown-ups link and calm toggle wrap instead of clipping at narrow widths. Extended the existing viewport test in `tests/e2e/grown-ups.spec.ts` ("keeps 64px targets and no overflow at viewports and 200% zoom"): after the `/grown-ups` loop it now also loads Library `/` at 320x568, asserts no horizontal overflow (`expectNoHorizontalOverflow`), and asserts both topbar controls (grown-ups link via the existing `grownUpsLink()` helper and the calm toggle button) are visible with bounding boxes at least 64x64px and fully inside the 320px viewport width. | Test written and format/lint/typecheck-clean (inner verify passed), but the E2E stage was blocked by port 4173 on both attempts, so the new Library-at-320 assertion has not yet been executed. | Fix applied; verification blocked pending port-free re-run |
| F2 (Low, FR-2/FR-8) | Removed `aria-label={UI_STRINGS.calmMode.regionLabel}` from `<header class="library-topbar">` in `src/components/reader/LibraryView.svelte`. Grep confirmed no test pins the old "Motion preferences" landmark label (the string definition remains in `ui-strings.ts` untouched, as the brief only directed removal of the attribute; only the definition and the review doc still mention it). | Inner verify passed (svelte-check 0 errors; 631 unit tests passed, including reader UI/accessibility-related unit suites). No test update was required. | Fixed |
| F3 (Low, NFR-4) | Removed unused `storageKeyLabel: 'Setting'` from `UI_STRINGS.grownUps` in `src/lib/ui-strings.ts` and its assertion in `tests/unit/reader-ui-strings.test.ts`. Post-fix grep confirms `storageKeyLabel` is referenced nowhere in code/tests (only in conductor review/plan docs). | Unit suite passed as part of the 631-test inner verify run (twice). | Fixed |
| F4 (Low, FR-7/AC-7) | `README.md`: line ~102 duplicate "and" removed (comma list ending in a single "and" before [For grown-ups]). Lines ~79/81: baseline wording now notes the two additional static `/grown-ups` baselines alongside the forty scene baselines; line 81 mirrors `docs/reader-shell.md` phrasing (names `grown-ups.png` / `grown-ups-calm.png`, byte-identical across modes because the page is fully static). Line 79 (Verification tiers table) is condensed — "(all forty views; +2 static `/grown-ups`)" — to preserve the table column width required by the formatter. `tests/unit/check-docs.test.ts` needed no change: its pins still hold and the docs check passed. | Docs check passed in inner verify (30 files, 226 links, 0 issues) and format check passes. | Fixed |

## Evidence paths

- This report: `conductor/tracks/20261218-grown-ups-panel/verification/phase-R1.md`
- Code-fix commit: `df695f2` (`fix(grown-ups): resolve review findings F1-F4`) touching `README.md`, `src/components/reader/LibraryView.svelte`, `src/lib/ui-strings.ts`, `src/styles/grown-ups.css`, `tests/e2e/grown-ups.spec.ts`, `tests/unit/reader-ui-strings.test.ts`

## Deviations

None. All changes are inside the brief's `Touches` list; `tests/unit/check-docs.test.ts` was in scope but required no change (no pin broke).

## Notes

- The only incomplete evidence is runtime browser evidence: because E2E (4173) was occupied by a concurrent tower session on both attempts, neither the new F1 Library-at-320x568 assertion nor the visual suite (4174) ran. Everything else in `pnpm verify:full` (format, lint, typecheck, 631 unit tests with coverage, asset/content/docs validation, production build) passed twice with identical results. Re-running `pnpm verify:full` on a free machine should complete the phase without code changes unless the new F1 assertion surfaces a browser-specific issue.
- No processes were killed and no server configuration was changed, per the port note.
- Lint output contains pre-existing warnings in unrelated specs (e.g. `reader-hotspots.spec.ts`, `audio-fixtures.ts` underscore-dangle warnings); none were introduced by this phase and lint still exits 0.

## Primary verification

- Subagent fixes (df695f2): F1 flex-wrap + Library 320x568 E2E assertion, F2 aria-label removal, F3 storageKeyLabel removal, F4 README wording.
- Primary guard (phase R1): clean tree, no state/secret/outside-Touches violations; diff 6 files, 21 insertions.
- Primary ran `pnpm verify:full`: verify stage passed (631 unit tests per subagent runs on same code) and full Chromium+WebKit E2E passed (390 passed, 4 skipped, including the new F1 Library assertion); the visual stage lost fixed port 4174 to a concurrent tower session mid-run.
- Primary then ran `pnpm test:visual` on the identical tree: first attempt partially failed under contention (15 passed); immediate re-run: 28 passed, exit 0 (including library baselines — flex-wrap does not change the 1280x800 layout).
- Squash guard can_squash true; squashing code+tests, evidence recorded in primary state commit.
