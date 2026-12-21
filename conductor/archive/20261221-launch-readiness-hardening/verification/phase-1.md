# Phase 1 Verification — Firefox E2E + axe parity

- **Track:** 20261221-launch-readiness-hardening
- **Phase:** 1 — Firefox E2E + axe parity
- **Date:** 2026-12-21
- **Branch:** `chore/20261221-launch-readiness-hardening`
- **Base commit:** `581593788a57ea467b4ee89f9fbe934df5ca5c97`
- **Head commit (verified code/tests):** `01337a4` (`fix(reader): reset stale swipe state for any primary press`)
- **Task commits:** `d120807` (P1.T1), `7754fa0` + `01337a4` (P1.T2)
- **Result:** verified

## Summary

Desktop Firefox (`devices['Desktop Firefox']`, Firefox 162.0 / Playwright firefox v1586) now runs alongside `chromium` and `webkit` in `playwright.config.ts`. Visual baselines remain Chromium-only in the separate `playwright.config.visual.ts`. Every browser-name skip was audited: only the 8 intentional service-worker/offline tests skip on WebKit and Firefox, each with an explicit Playwright service-worker automation capability reason; Chromium runs all of them. Two initial Firefox failures were triaged: one genuine app compatibility defect (lost `pointerup` outside the viewport leaving stale swipe state) fixed in `src/App.svelte` with an explicit cross-engine regression step, and one incorrect test assumption (Firefox `getBoundingClientRect()` on an SVG `<g>` with CSS-animated children) corrected by measuring the static centered cue mark. Final `pnpm verify:full` passed with zero unexpected failures, console errors or axe violations across Chromium, WebKit and Firefox.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Tooling | `pnpm exec playwright install firefox` | 0 | Installed Firefox 162.0 (playwright firefox v1586) to the local ms-playwright cache; no dependency or lockfile change. |
| Format | `pnpm format:check` | 0 | Passed for the P1.T1 and P1.T2 commits. |
| E2E (Firefox triage) | `pnpm test:e2e -- --project=firefox` | 1 | 188 tests: 178 passed, 8 skipped, 2 failed. Failures: `reader-painted-views.spec.ts` Page 7 cue alignment and `reader-shell.spec.ts` swipe-gesture test. |
| E2E (targeted Firefox) | `pnpm test:e2e -- --project=firefox tests/e2e/reader-shell.spec.ts:682 tests/e2e/reader-painted-views.spec.ts:259` | 0 | 2 passed (first fix). |
| E2E (targeted Chromium/WebKit) | `pnpm test:e2e -- --project=chromium --project=webkit tests/e2e/reader-shell.spec.ts:682 tests/e2e/reader-painted-views.spec.ts:259` | 0 | 4 passed; existing engine coverage unchanged. |
| E2E (repeat stability) | `pnpm test:e2e -- --project=firefox tests/e2e/reader-shell.spec.ts:682 --repeat-each=5 --workers=1` and `--repeat-each=20 --workers=2` | 0 | 5/5 and 20/20 passed on Firefox. |
| Full gate (attempt 1) | `pnpm verify:full` | 1 | `pnpm verify` passed; E2E 547 passed, 16 skipped, 1 failed (Firefox swipe test timeout after the first stale-state fix). Fixed in `01337a4` and re-run. |
| E2E (targeted Firefox after retry fix) | `pnpm test:e2e -- --project=firefox tests/e2e/reader-shell.spec.ts:682 --repeat-each=3 --workers=1` | 0 | 3/3 passed. |
| Full gate (final) | `pnpm verify:full` | 0 | `pnpm verify` passed (format, lint 0 errors with pre-existing warnings, `svelte-check` 0 errors/0 warnings, Vitest 45 files / 617 tests, asset validation 8/8, optimize-art check 11/11, content validation, docs 35 files / 510 links, build including PWA precache 70 entries); E2E 548 passed, 16 skipped, 0 failed (Chromium 188 passed; WebKit 180 passed + 8 skipped; Firefox 180 passed + 8 skipped); visual 28 passed Chromium-only. |

## Firefox failure triage

| Test | Classification | Root cause and evidence | Fix / regression coverage |
| --- | --- | --- | --- |
| `tests/e2e/reader-shell.spec.ts:682` — swipe ignores interactive starts, vertical/short/diagonal drags and navigates once per valid swipe | Genuine compatibility defect | Firefox does not deliver `pointerup` (or `pointercancel`) when a drag released outside the 800 px viewport (`dragFromStage(page, 0.5, 0.78, 4, 190)` ends at y=814). The app kept its old `swipeStart` at x=640; the next short drag's `pointerdown` was ignored because a gesture was still stored, and its `pointerup` at x=994 resolved the stale gesture as `back`, navigating to page-2. | `src/App.svelte` `handlePointerDown` now clears stale swipe state on a fresh primary press (`event.isPrimary`), preserving multi-touch second-finger ignoring. First landed in `7754fa0` keyed on matching `pointerId`; strengthened in `01337a4` to any primary press after full-gate attempt 1 exposed a pointer-id edge case. Regression: existing test now also dispatches a synthetic primary `pointerdown` with no `pointerup` (lost-release simulation), then asserts the next short drag keeps the reader on page 3. |
| `tests/e2e/reader-painted-views.spec.ts:259` — keeps the Story Page 7 daisy-basket cue and response on the painted basket at both tablet sizes in normal and calm modes | Incorrect test assumption (browser measurement quirk) | On Firefox, `getBoundingClientRect()` on the `<g data-hotspot-cue transform="translate(365 920)">` group with CSS-animated children (`transform-box: fill-box`, scale/rotate glow and shimmer) reports a rect shifted +2.6167 px (center x 294.6083 vs raw anchor 292), matching the animated glow's scale offset. Diagnostic measurements showed every child rect — including the static `.hotspot-cue__mark` path — is centered at exactly (292, 736); the rendered cue is correctly anchored. | `tests/e2e/reader-painted-views.spec.ts` now measures the static centered `.hotspot-cue__mark` child instead of the animated `<g>` bounding box, with a comment explaining the Firefox quirk. No product code change; test passes on Chromium, WebKit and Firefox. |

No failure was waived as a browser-automation capability gap.

## Skip inventory

All `test.skip` gates in `tests/e2e/**` are Chromium-only service-worker/offline checks. There are no other browser-name branches, `fixme`s or silent skips in `tests/e2e/**`. In the final full run each of these 8 tests skipped on **WebKit and Firefox** (16 skips total) and ran on **Chromium** (0 skipped).

| Engine(s) skipped | Test file:line | Test | Explicit reason |
| --- | --- | --- | --- |
| WebKit, Firefox | `tests/e2e/csp.spec.ts:307` | registers the worker, precaches without CSP violations and serves a painted deep link offline | Playwright service-worker offline automation is Chromium-only: offline CSP deep-link check |
| WebKit, Firefox | `tests/e2e/grown-ups.spec.ts:407` | deep-links to /grown-ups offline from the shell precache | Playwright service-worker offline automation is Chromium-only: /grown-ups offline deep link |
| WebKit, Firefox | `tests/e2e/pwa-update.spec.ts:99` | surfaces one notice mid-story without interrupting narration and refreshes once | Playwright service-worker update simulation is Chromium-only |
| WebKit, Firefox | `tests/e2e/pwa-update.spec.ts:161` | dismisses for the page session, never reloads and keeps reading working | Playwright service-worker update simulation is Chromium-only |
| WebKit, Firefox | `tests/e2e/pwa.spec.ts:439` | registers the generated worker in Chromium and serves manifest assets | Playwright service-worker registration automation is Chromium-only |
| WebKit, Firefox | `tests/e2e/pwa.spec.ts:482` | serves the library, all 11 painted deep links and page navigation offline from precache | Playwright service-worker offline automation is Chromium-only |
| WebKit, Firefox | `tests/e2e/pwa.spec.ts:562` | plays narration and ambience/music beds from precache with network disabled | Playwright service-worker offline audio automation is Chromium-only |
| WebKit, Firefox | `tests/e2e/pwa.spec.ts:861` | does not register a service worker in dev | Playwright service-worker dev-isolation automation is Chromium-only |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `playwright.config.ts` includes `chromium`, `webkit` and `firefox` (Desktop Firefox) projects; `pnpm test:e2e` passes E2E + axe on all three engines; visual baselines remain Chromium-only. | `playwright.config.ts` (`firefox` project with `devices['Desktop Firefox']`, commit `d120807`); final `pnpm verify:full` log: E2E Chromium 188 passed, WebKit 180 passed + 8 skipped, Firefox 180 passed + 8 skipped, 0 failed; visual 28 passed with only the Chromium project in `playwright.config.visual.ts`. | Passed |
| AC-2 | Firefox run completes with zero unexpected failures, console errors or axe violations; every skipped test has an explicit documented capability reason; compatibility fixes are committed with regression tests. | Final `pnpm verify:full` log: 548 passed, 16 skipped, 0 failed, 0 unexpected errors; skip inventory above (8 tests × WebKit/Firefox, explicit reasons); triage table above; commits `7754fa0` and `01337a4` with `src/App.svelte` fix and cross-engine regression in `tests/e2e/reader-shell.spec.ts`; existing axe suite passes on all three engines including reduced-motion, calm and 64 px target checks. | Passed |

### Covered requirements

| ID | Coverage evidence | Status |
| --- | --- | --- |
| FR-1 | Firefox project added; full E2E + axe suite runs on Chromium, WebKit and Firefox; visual config remains Chromium-only. | Verified |
| FR-2 | Both Firefox failures triaged; genuine swipe defect fixed with regression coverage; cue failure documented as test-measurement assumption; remaining skips explicit and capability-based. | Verified |
| NFR-2 | Deterministic fresh contexts per test; no retry masking added; `retries: 0`; repeated targeted runs stable (5×, 20×, 3×). | Verified |
| NFR-3 | Full axe suite passes on all three engines with zero violations; calm/reduced-motion and 64 px target tests pass on all three engines. | Verified |

## Evidence paths

- `conductor/tracks/20261221-launch-readiness-hardening/verification/phase-1.md` — this report.
- `.conductor/evidence/phase-1-firefox-run1.log` — initial Firefox-only triage run (2 failures).
- `.conductor/evidence/phase-1-verify-full-attempt1.log` — first full-gate attempt (1 Firefox swipe failure after initial fix).
- `.conductor/evidence/phase-1-verify-full.log` — final passing `pnpm verify:full` log.

## Deviations

- No files outside Touches were modified. `tests/e2e/run.ts` and `playwright.config.visual.ts` were not modified. `.conductor/evidence/*.log` are ignored local evidence artifacts allowed by the brief. Firefox browser binary installation is dev tooling only; `package.json` and `pnpm-lock.yaml` are unchanged.

## Primary verification

- **Verified by:** primary agent (independent of the phase delegate)
- **Guard:** clean working tree; only `conductor/tracks/20261221-launch-readiness-hardening/verification/phase-1.md` touched under `conductor/**`; no `.env*` files touched; `src/App.svelte` is within the plan's `src/**` minimal-compatibility-fix allowance and is a reported 5-line stale-swipe reset.
- **Command:** `pnpm verify:full` — **exit 0**
  - `pnpm verify`: format, lint (0 errors; pre-existing warnings only), `svelte-check` 0 errors/0 warnings, Vitest 45 files / 617 tests passed with coverage gate, assets 8/8, painted-art check 11/11, content validated, docs 35 files / 510 links / 0 issues, production build + PWA precache 70 entries.
  - `pnpm test:e2e`: **548 passed, 16 skipped, 0 failed** — Chromium 188 passed; WebKit 180 passed + 8 capability skips; Firefox 180 passed + 8 capability skips.
  - `pnpm test:visual`: **28 passed** Chromium-only.
  - Note: two earlier independent invocations hit a pre-existing 5 s subprocess timeout in `tests/unit/check-docs.test.ts` while the host was under heavy unrelated CPU load; that file passed standalone (27/27) and the complete final gate passed with no code changes, confirming the flake was environmental.
- **Result:** accepted; AC-1 and AC-2 criteria met, evidence and skip inventory present, no unexpected failures.

## Notes

- The first full-gate attempt after `7754fa0` timed out at `tests/e2e/reader-shell.spec.ts` after `swipeStageLeft`; strengthening stale-swipe cleanup from matching `pointerId` to any primary `pointerdown` in `01337a4` resolved it. This was the single retry applied to a failing fix.
- `pnpm verify:full` final run took longer than usual (~11.7m E2E, ~2.2m visual) due to local machine load; it exited 0 with all suites green.
- Pre-existing `oxlint` warnings remain unchanged (no errors); no new lint/type/format issues were introduced.
