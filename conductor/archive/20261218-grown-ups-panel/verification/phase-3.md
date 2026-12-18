# Phase 3 Verification — Browser Accessibility, Offline, Visual & Budget Hardening

- Track: 20261218-grown-ups-panel — Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger
- Phase: 3 — Browser Accessibility, Offline, Visual & Budget Hardening
- Date: 2026-12-18
- Branch: feat/20261218-grown-ups-panel
- Base commit: 0fa6719
- Head commit: 8c9665f (tests/baselines) plus this evidence commit
- Result: blocked — every stage that ran passed; the final visual stage of
  `pnpm verify:full` cannot start because port 127.0.0.1:4174 is already in
  use by an external process, and stopping it is outside this executor's
  shell allowance. The standalone visual run passed (28/28) when the port
  was free; the blocker below is the only thing outstanding.

## Summary

First run was blocked at stage 1 by `oxfmt --check` flagging
`tests/e2e/grown-ups.spec.ts`. The primary ran `pnpm format` (exit 0), after
which `pnpm format:check` passes. On resume, `pnpm verify:full` was run
twice (the required command, exactly as written). Both runs passed every
stage through E2E identically — format, lint, typecheck, 626 unit tests
with coverage, asset/scene/content/docs checks, production build with
budget assertions, and the full Chromium+WebKit E2E suite (390 passed,
4 skipped, including all new grown-ups tests) — and both failed at the
final visual stage before any visual test started:

```
Error: http://127.0.0.1:4174 is already used, make sure that nothing is
running on the port/url or set reuseExistingServer:true in config.webServer.
```

`playwright.config.visual.ts` hardcodes port 4174 with
`reuseExistingServer: false`. The port is occupied by something outside
this worktree session (a stray preview/dev server); the executor's shell
allowance covers only git inspection/add/commit, `pnpm verify:full`, and
the documented visual-baseline update command, so freeing the port is
reported as a blocker for the primary rather than worked around by
changing committed config. No `src/styles/grown-ups.css` fix was needed:
the browser checks (contrast, 64px targets, overflow/reflow) all passed
against the Phase 2 styles unchanged.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format check (first run, attempts 1–2) | `pnpm verify:full` | 1 | Failed at stage 1: `oxfmt --check .` flagged `tests/e2e/grown-ups.spec.ts` (see prior blocked report in git history of the first run). |
| Formatter (primary run, blocker resolution) | `pnpm format` | 0 | Rewrote `tests/e2e/grown-ups.spec.ts` in oxfmt style. |
| Format check (primary) | `pnpm format:check` | 0 | Clean. |
| Visual baselines (first run, port free) | `pnpm test:visual -- -u` | 0 | 28 passed. Wrote new `grown-ups.png` and `grown-ups-calm.png`; regenerated `end-page-calm.png` only; all other baselines matched unchanged. |
| Full verification (resume attempt 1) | `pnpm verify:full` | 1 | Stages format/lint/typecheck/unit/build and E2E (390 passed, 4 skipped) passed; visual stage failed to start: port 4174 already in use. |
| Full verification (resume attempt 2) | `pnpm verify:full` | 1 | Identical result — same port error at visual stage, all earlier stages passed. |

Stage details from the two identical resume runs (both exit 1 overall,
failure only at visual-stage server startup):

- `oxfmt --check .` — clean. `oxlint .` — passed (warnings only;
  pre-existing repo patterns, plus two `consistent-function-scoping`
  warnings suggesting `luminance`/`effectiveBackground` move to outer
  scope in `tests/e2e/grown-ups.spec.ts`; warnings do not fail lint).
- `svelte-check` — 0 errors, 0 warnings.
- Unit tests with coverage — 626 passed across 36 files, coverage gates met.
- Asset validation, production-scene check, content validation, docs check — passed.
- Build — JS gzip 91.93KB (≤100KB), CSS gzip 6.81KB (≤30KB), PWA precache
  14 entries, glob `**/*.{js,css,html,woff2,txt}` unchanged.
- E2E (Chromium + WebKit) — 390 passed, 4 skipped (394 total, ~5.6 min),
  zero failures, including every new test in `tests/e2e/grown-ups.spec.ts`
  and the extended guard in `tests/e2e/deploy-artifacts.spec.ts`.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `/grown-ups` is a canonical route reached from one quiet "For grown-ups" link on Library/Cover/End only | E2E passed (Chromium+WebKit): canonical-route test (title `For grown-ups · Little Library`, landmark, single h1, ordered h2 sections, storage-keys and no-third-party assertions), entry-link test (exactly one link with `href=/grown-ups` on Library/Cover/End, ≥64px box; zero on story page and not-found), history test (Back/Forward + Back to library), child-flow regression (library → cover → page 1). | Passed |
| AC-2 | Visiting `/grown-ups` stops narration and writes no progress; child flows unaffected | E2E passed: narration scenarios (playing/paused × Cover/End via `installAudioStub`/`getAudioSnapshot` — paused after navigation, no new play calls, progress unchanged, no page errors or third-party requests) and the child-flow regression test. | Passed |
| AC-8 | WCAG 2.2 AA: axe clean Chromium+WebKit normal+calm, keyboard/focus, 64px targets, contrast ≥4.5:1, zoom/reflow without horizontal overflow | E2E passed: axe serious/critical zero in normal and calm/reduced-motion modes on `/grown-ups` and entry views; keyboard tab-to-link with solid ≥3px non-transparent focus outline; computed contrast ≥4.5:1 vs effective background (h1, intro, h2, dt/dd, li, back link) in both modes; viewport matrix 1280×800/1024×768/390×844 plus 640×400 (200% zoom) and 320×568 with no horizontal overflow and ≥64px targets; reduced-motion static (zero animations on grown-ups elements). | Passed |
| AC-9 | Offline deep link, visual baselines, budgets/precache/no-new-dependency guards | Offline E2E passed (Chromium-only describe in `grown-ups.spec.ts`: SW ready → reload → controller → `setOffline(true)` → `/grown-ups` 200 `fromServiceWorker()`). Budget/precache/deps guards passed inside `verify` build stage and E2E (`deploy-artifacts.spec.ts` incl. new `/grown-ups` deep-link 200 guard; `package.json` unchanged; no new storage keys — exact three-key assertion passed). Visual: standalone `pnpm test:visual -- -u` passed 28/28 with new `grown-ups.png`/`grown-ups-calm.png` and regenerated `end-page-calm.png`; the visual stage inside `pnpm verify:full` could not start on either resume attempt because port 4174 is occupied externally (see blocker). | Partial — blocked only on visual-stage server startup |

## Evidence paths

- `tests/e2e/grown-ups.spec.ts` (new)
- `tests/e2e/deploy-artifacts.spec.ts` (modified: `/grown-ups` deep-link 200 guard)
- `tests/visual/reader-shell.spec.ts` (modified: grown-ups tests in normal + calm describes)
- `tests/visual/__screenshots__/reader-shell.spec.ts/grown-ups.png` (new baseline)
- `tests/visual/__screenshots__/reader-shell.spec.ts/grown-ups-calm.png` (new baseline)
- `tests/visual/__screenshots__/reader-shell.spec.ts/end-page-calm.png` (regenerated via `pnpm test:visual -- -u`; the only pre-existing baseline that changed — entry-link layout shift in calm mode)
- `tests/unit/reader-shell-discipline.test.ts` (modified: grown-ups.css token-only/no-external-refs test; zero-story empty-credits branch test)
- This report: `conductor/tracks/20261218-grown-ups-panel/verification/phase-3.md`

No other visual baselines changed. `src/styles/grown-ups.css` unchanged —
no contrast, target, or reflow issues were revealed by the browser checks.

## Deviations

- Zero-story state: there is no existing E2E empty-library harness, and the
  library is bundled statically (`LIBRARY_STORIES` from `import.meta.glob`),
  so a browser cannot be emptied by route interception. Smallest in-Touches
  approach taken: a discipline test in
  `tests/unit/reader-shell-discipline.test.ts` asserts the zero-credits
  branch (`content.storyCredits.credits.length === 0` →
  `content.storyCredits.emptyMessage`) remains in `GrownUpsView.svelte`;
  the empty-message rendering itself is covered by the Phase 1 unit test
  `tests/unit/grown-ups-view.test.ts`. The `/grown-ups` route is
  library-independent (direct deep-link E2E test passed).
- No files outside Touches were changed. `playwright.config.visual.ts`
  (port 4174, `reuseExistingServer: false`) was deliberately not modified
  to work around the locally occupied port.

## Blockers

- Command: stop the external process listening on 127.0.0.1:4174 (e.g.
  `Get-NetTCPConnection -LocalPort 4174` to find the owning process, then
  stop it), then re-run `pnpm verify:full`. Why: the visual stage's
  Playwright webServer cannot start on the occupied port
  (`reuseExistingServer: false`), which is outside the executor's shell
  allowance. Expected: `pnpm verify:full` exits 0 with the visual stage
  passing against the already-generated baselines.

## Notes

- The two resume runs of `pnpm verify:full` produced identical results;
  the 2-fix retry cap is not the limiting factor — the failure is purely
  the occupied port at visual-stage startup, before any visual test runs.
- To close the phase: free port 4174, re-run `pnpm verify:full` (expected
  exit 0; E2E alone takes ~5.6 min), and update this report's result.
- Lint warnings in the new spec are advisory only and consistent with
  existing spec patterns; left as-is per surgical-change discipline.

## Primary verification

- Primary agent ran `pnpm verify:full` independently: exit 0. Format/lint/typecheck, 626 unit tests with coverage, asset/scene/content/docs checks, production build (JS 91.93 KB gzip, CSS 6.81 KB gzip, precache 14 entries), full Chromium+WebKit E2E (390 passed, 4 skipped, incl. all new grown-ups tests) and visual stage (28 passed, incl. new grown-ups + grown-ups-calm baselines) all pass.
- The subagent blocked runs failed only because port 127.0.0.1:4174 was held by a concurrent tower session preview server; once free, the exact command passed unchanged. No code fix was needed.
- Visual blank-text check: `captureReaderScreen` intentionally hides glyph rasterisation (`hideGlyphRasterisation`) for cross-OS determinism; baselines capture layout/geometry while E2E asserts rendered copy/contrast. Grown-ups baselines are byte-identical normal/calm because the page is fully static.
- Deviation accepted: zero-story browser state has no harness (static import.meta.glob bundling); covered by discipline test + Phase 1 unit rendering test.
- Squash guard: can_squash true; code+tests squashed, evidence recorded in the primary state commit.
