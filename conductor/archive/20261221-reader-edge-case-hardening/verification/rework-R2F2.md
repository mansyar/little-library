# Post-Review Rework Verification: R2-F2

- Track: 20261221-reader-edge-case-hardening - Harden reader edge cases and reconcile roadmap debt
- Branch: feat/20261221-reader-edge-case-hardening
- Fix commit: 88b29ff500509e3bca120f1b79a4fca9ebc2c34d (`fix(reader): keep compact landscape library layout unclipped`)
- Trigger: tower `CONDUCTOR_DECISION action=rework` after R2-F1, following a user report of cut-off words and stale PR screenshots
- Scope: compact/short landscape library layout in default and painted-notice states, E2E layout coverage, PR media refresh, archive evidence
- Result: verified

## Changes

- `src/styles/reader.css`: added a compact/short landscape library layout block under `@media (orientation: landscape) and (max-height: 760px)`. The library overlay now uses integer `0.25rem` padding and gap, a `100dvh` height, and a compact wordmark size; `.library-cards` (default and `:has(.painted-stage__notice)`) participates in a static flex column (`position: static; flex-direction: column; align-items: center; justify-content: flex-start; overflow-y: auto`) instead of the absolutely positioned `bottom: calc(21.4% - 4.75rem)` placement; the card cover/label/title/subtitle/Open action scale with `dvh` and viewport width so the card fits or scrolls cleanly inside the overlay. Loading-notice state reserves a compact bottom safe zone (`padding-bottom: clamp(4rem, 16vh, 7rem)`), and the earlier compact notice rule remains compatible with the taller short-landscape layout. No horizontal overflow is introduced.
- `tests/e2e/reader-edge-hardening.spec.ts`: added `expectLibraryLayoutClean` covering document horizontal overflow, topbar/wordmark/cards/card/cover/label/title/subtitle/action visibility, non-overlap between topbar, wordmark, cards, card, label and notice, card scroller containment, default fit, notice-state scroll-to-Open reachability and hit-testing, and axe checks. Added `keeps default and painted-notice library layouts unclipped across compact and short landscape viewports` covering default library layouts at `844x390`, `1024x600`, `1280x600`, `1280x720`, `667x375`, `640x400`, `568x320`, `480x320`; failed painted-notice layouts at the same compact/short sizes; and loading painted-notice layouts at `844x390`, `1024x600`, `1280x600`, `480x320`.
- First fresh gate attempt exposed three Firefox failures where compact overlay padding placed the topbar at fractional `y=7.2px` and Playwright `boundingBox()` reported `63.999997px` for 64px action targets. Changed compact overlay padding/gap to integer `0.25rem` values; targeted Firefox and Chromium runs then passed.

## Measured layout results (Chromium, final build)

- `844x390` default library (painted art loaded): topbar `4..68`, wordmark `72..100`, card `104..384` with no clipping or overlap and no scroll needed; `Open` is visible inside the card.
- `1280x600` default library: topbar/card separated, card fits within the viewport with no overlap or horizontal overflow.
- `667x375`, `568x320`, `480x320` phone-landscape defaults: compact responsive card fits within the viewport with no overlap or horizontal overflow.
- `844x390` failed notice: cards scroller starts below the wordmark and scrolls to bring the `Open` action above the notice; action remains clickable by hit-test. Loading notice: cards fit/scroll above the loading notice without clipping the wordmark.
- `568x320` failed notice: card scrolls inside the cards container; sub-pixel rounding tolerance is 1px in the E2E scroller containment assertion.

## Primary verification

`pnpm verify:full` was run on the exact final code tree committed for R2-F2 and exited 0 (log: `.conductor/evidence/rework-R2F2-verify-full.log`; exit record: `.conductor/evidence/rework-R2F2-verify-exit.txt`).

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Primary gate | `pnpm verify:full` | 0 | Full chain passed: verify + performance + E2E + visual. |
| Format | `pnpm format:check` | 0 | All matched files use the correct format. |
| Lint | `pnpm lint` | 0 | Zero errors; only pre-existing warnings outside touched files (`reader.css`, `reader-edge-hardening.spec.ts` clean). |
| Type/Svelte check | `pnpm check` | 0 | `svelte-check found 0 errors and 0 warnings`. |
| Unit + coverage | `pnpm test:coverage` | 0 | 50 files / 669 tests passed; 91.09% statements. |
| Asset validation | `pnpm validate:assets` | 0 | 8/8 checks OK. |
| Painted art check | `pnpm optimize:art:check` | 0 | 11 WebPs match masters. |
| Content validation | `pnpm validate:content` | 0 | 1 story manifest validated. |
| Docs check | `pnpm check:docs` | 0 | 37 files, 601 links, 0 issues. |
| Build | `pnpm build` | 0 | Vite built; CSS 50.68 kB raw / 8.87 kB gzip; JS 373.57 kB raw / 103.04 kB gzip (test-encoded 102,400 bytes at the 102,400-byte budget); 70 precache entries at 5125.48 KiB within the 5.5 MiB budget. |
| Performance | `pnpm test:perf` | 0 | 5/5 performance suites passed; thresholds unchanged. |
| E2E | `pnpm test:e2e` | 0 | 656 passed, 16 documented WebKit/Firefox service-worker/offline skips; Chromium/WebKit/Firefox. |
| Visual | `pnpm test:visual` | 0 | 30/30 visual tests passed (44 snapshots); no existing baselines changed. |

Targeted pre-gate checks also passed: Chromium layout test (`keeps default and painted-notice library layouts...`, 6.7s) and Firefox `grown-ups.spec.ts`/`pwa-install.spec.ts` checks after the integer-padding fix.

## Media refresh

Captured from the final R2-F2 build (`88b29ff`) via `.conductor/media/20261221-reader-edge-case-hardening/capture.mjs` and attached to PR #22:

- `orientation-gate.png` at `390x844`.
- `compact-landscape.png` at `844x390`, waiting for the painted library art loaded state; shows the full `Little Library` heading and clean unclipped card/Open action.
- `painted-loading-notice.png` at `844x390` on the End view with `end.webp` held; shows clean `Read again`/`Back to library` and `Listen`/`Replay`/`Sound On` controls plus the loading notice.

## Requirement coverage

- FR-2, FR-6, AC-2, AC-6: compact/short landscape library layouts (default and painted loading/failure notices) no longer overlap or clip the topbar, wordmark, card, label, or Open action, and scroll cleanly where space is tight.
- FR-11, NFR-6: PR media and docs/evidence refreshed; manual real-device/AT QA, narration voice approval, and SFX/music listening approval remain explicitly pending and were not claimed passed.

## Pending human gates

Real-device/assistive-technology manual QA, narration voice approval, and SFX/music listening approval remain explicitly pending and were not claimed passed.
