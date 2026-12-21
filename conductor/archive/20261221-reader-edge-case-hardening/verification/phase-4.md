# Phase 4 Verification - Reader edge-case hardening

- Track: 20261221-reader-edge-case-hardening - Harden reader edge cases and reconcile roadmap debt
- Phase: 4 - Roadmap, archived metadata, and documentation truth sync
- Date: 2026-12-21
- Branch: feat/20261221-reader-edge-case-hardening
- Base commit: 678cdc81894d6b53470398fb720aae7999178cfa
- Task head commits: 247291a (P4.T1 roadmap), 0661391 (P4.T2 archived metadata), 39becf7 (P4.T3 docs); evidence committed separately.
- Result: verified

## Primary verification

- Command: `pnpm verify:full`
- Exit code: 0
- Result: passed (all verification layers completed cleanly on the final docs state; full log captured in `.conductor/evidence/phase-4-verify-full.log`)

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` | 0 | All matched files use the correct format (235 files). |
| Lint | `pnpm lint` | 0 | oxlint completed with no errors and warnings only from pre-existing plus E2E test naming/style warnings; no new lint errors. |
| Type/Svelte check | `pnpm check` | 0 | svelte-check found 0 errors and 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 50 files / 668 tests passed; coverage 91.09% statements, 85.73% branches, 91.16% functions, 91.18% lines (above the 80% gate). |
| Asset validation | `pnpm validate:assets` | 0 | 8/8 asset checks OK (tokens, art-tokens, art-plates, painted-art, manifest, icons, fonts, licenses). |
| Painted art optimization check | `pnpm optimize:art:check` | 0 | All 11 painted art WebPs match their masters. |
| Content validation | `pnpm validate:content` | 0 | 1 story manifest validated (stories/tortoise-and-hare/book.json). |
| Docs check | `pnpm check:docs` | 0 | 37 files checked, 601 links checked, 0 issues. |
| Build | `pnpm build` | 0 | Vite build succeeded; JS 373.49 kB / gzip 103.01 kB (test-encoded asset 102,375 bytes, within 102,400-byte budget); CSS 48.35 kB / gzip 8.48 kB; PWA precache 70 entries (5,123.13 KiB reported, 5,250,006 bytes). |
| Performance | `pnpm test:perf` | 0 | 5/5 suites passed: cold LCP 208 ms / CLS 0.0008 / zero pre-gesture prefetch; first nav LCP 40.5 ms; p95 frame 16.7 ms; initial library 471,947 bytes with zero audio and zero pre-gesture prefetch; prefetch warm-up zero pre-gesture prefetch and 2 post-gesture prefetch requests. |
| E2E | `pnpm test:e2e` | 0 | 644 passed, 16 skipped (documented Chromium-only service-worker/offline/update skips on WebKit/Firefox). Orientation, prefetch, loading/retry, error-boundary, audio-degradation, axe, offline/CSP suites passed across Chromium, WebKit and Firefox. |
| Visual | `pnpm test:visual` | 0 | 30/30 Chromium visual tests passed (44 committed snapshots); existing baselines unchanged, two intentional Phase 3 loading/unavailable-retry baselines remain. |
| Primary | `pnpm verify:full` | 0 | Full chain passed: verify + perf + e2e + visual. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-9 | Roadmap retires RM-13, RM-17, RM-18 from Next; V1 intro uses painted/hybrid wording; RM-24 and RM-33 retitled to painted review pack/painted masters and manifest; RM-20 row left for completion commit; other rows and `next-rm-id: 35` intact. | `conductor/roadmap.md`; commit `247291a`; diff saved at `.conductor/evidence/phase-4-roadmap.diff`. RM-20 materialization link commit `9061b48` verified present and RM-20 row unchanged in Phase 4. | passed (RM-20 retirement deferred to completion commit by brief design) |
| FR-10 | Audio archive metadata `status` is `complete` with other fields preserved; scaffold metadata keeps `pr_url: null`, adds direct-merge commit `9466ed3cc6542802a3977bab07acd3fba440504e` and truthful no-PR exception note; no fake PR URL. | `conductor/archive/20261218-audio-sfx-music-ducking/metadata.json`; `conductor/archive/20261215-scaffold-pwa-foundation/metadata.json`; commit `0661391`; JSON validation passed; diff saved at `.conductor/evidence/phase-4-metadata.diff`; doctor after log `.conductor/evidence/phase-4-doctor-after.txt`. | passed |
| FR-11 | All listed docs synced to delivered orientation, prefetch, loading/retry/error-boundary, cleanup, and pending human gates without claiming portrait reading or passed approvals. | `docs/accessibility.md`, `docs/reader-shell.md`, `docs/performance.md`, `docs/manual-qa.md`, `docs/deployment.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `README.md`; commit `39becf7`; `pnpm check:docs` 37 files / 601 links / 0 issues; stale-claim audit below. | passed |
| NFR-5 | `pnpm verify:full` passes all layers with coverage ≥80%, existing plus new tests, perf/visual/axe, zero docs issues, and no new lint errors or warnings. | Primary verification above: exit 0; unit 668 passed / coverage 91.09% statements; E2E 644 passed/16 skipped; visual 30/30; perf 5/5; docs 0 issues. | passed |
| NFR-6 | Manual QA, assistive technology, hardware audio/pronunciation, narration voice approval, and SFX/music listening approval remain explicitly pending/not run; docs/runbook/evidence never claim them passed. | `docs/manual-qa.md` all items remain pending; `docs/reader-shell.md`, `README.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md` state pending gates; stale-claim grep found no passed manual QA/listening claims in active docs. | passed (pending gates explicitly recorded, not executed) |
| AC-9 | Next no longer lists RM-13/RM-17/RM-18; V1 intro no longer says "modular SVG art"; RM-24/RM-33 no longer mention kit gallery/SVG sources; RM-20 row retired in completion commit and not earlier; other rows and `next-rm-id` intact. | Roadmap diff `247291a`: 3 removals from Next, intro rewritten to "painted/hybrid illustration", RM-24/RM-33 retitled, RM-20 row context unchanged, `<!-- next-rm-id: 35 -->` preserved. | passed (completion-commit retirement of RM-20 intentionally outside Phase 4) |
| AC-10 | Audio archive metadata `status: "complete"`; scaffold retains `pr_url: null` plus direct-merge commit and no-PR note; doctor no longer reports audio drift and reports only documented scaffold drift. | JSON parse validation "JSON valid" on both files; doctor after: errors 1, warnings 0, message "Tracks in drift state: 20261215-scaffold-pwa-foundation."; audio track drift warning cleared; `.conductor/evidence/phase-4-doctor-after.txt`. | passed |
| AC-11 | Listed docs describe landscape-only orientation and WCAG 1.3.4 essential-orientation rationale, prefetch/loading/retry/error-boundary, cleanup, and pending manual/listening approvals; check:docs zero issues; no active doc claims portrait reading support or passed manual QA. | Documentation edits commit `39becf7`; `pnpm check:docs` passed 37 files / 601 links / 0 issues; active-doc stale-claim audit below found no remaining stale claims. | passed |
| AC-12 | `pnpm verify:full` passes existing plus new suites; new-code coverage ≥80%; no new runtime deps/services/origins/storage keys; budgets/precache preserved; existing visual baselines unchanged unless documented. | Primary `pnpm verify:full` exit 0; 668 unit tests/91.09% statements; 5/5 perf with 70-entry / 5,250,006-byte precache and unchanged thresholds; E2E 644/16 skipped; visual 30/30; no source/config/dependency changes in Phase 4. | passed |

## Roadmap and metadata cleanup evidence

- Roadmap commit `247291a` (`docs(roadmap): retire completed rows and refresh painted wording`):
  - Removed Next rows RM-13 (`20261218-production-book-art`), RM-17, RM-18; kept RM-20, RM-21, RM-22, RM-23.
  - Rewrote V1 intro from `production-grade modular SVG art` to `painted/hybrid illustration`.
  - Retitled RM-24 to "Expand the painted review pack into an interactive story inspector with state deep links and accessibility annotations" and RM-33 to "Produce a print-ready storybook PDF export from the same painted masters and manifest".
  - Left `<!-- next-rm-id: 35 -->`, all other rows, and the RM-20 row intact. Full diff in `.conductor/evidence/phase-4-roadmap.diff`.
- RM-20 materialization check: `git show --stat --oneline 9061b48` confirms `9061b48 chore(conductor): link roadmap item RM-20 to track 20261221-reader-edge-case-hardening` exists (1 file, 1 insertion, 1 deletion in `conductor/roadmap.md`). Phase 4 did not alter RM-20; retirement is delegated to the completion commit.
- Metadata commit `0661391` (`chore(conductor): reconcile archived metadata drift`):
  - `conductor/archive/20261218-audio-sfx-music-ducking/metadata.json`: `"status": "completed"` -> `"status": "complete"`; all other fields preserved (progress 4/4 phases, 13/13 tasks, review_verdict `APPROVE_WITH_WARNINGS`, `pr_url` pull/17).
  - `conductor/archive/20261215-scaffold-pwa-foundation/metadata.json`: added `"direct_merge_commit": "9466ed3cc6542802a3977bab07acd3fba440504e"` and `"direct_merge_note": "Merged directly to main without a pull request under the documented no-PR exception; pr_url stays null because no PR exists."`; `pr_url` remains `null`.
  - Full diff in `.conductor/evidence/phase-4-metadata.diff`.
- Doctor before edits (observed): `doctor.errors: 1`; drift tracks included `20261215-scaffold-pwa-foundation` (state drift, next action Open PR) and `20261218-audio-sfx-music-ducking` (warning: registry `[x]` vs metadata status `completed`).
- Doctor after metadata edits (captured `.conductor/evidence/phase-4-doctor-after.txt`): exit 0; `errors: 1`, `warnings: 0`; message `Tracks in drift state: 20261215-scaffold-pwa-foundation.` Audio drift cleared; only the documented scaffold no-PR direct-merge drift remains.

## Stale-claim audit

- Ran case-insensitive/active-doc grep for `No orientation lock`, `both orientations`, `best-effort fallback`, `portrait and landscape`, `phone portrait is a`, `manual QA (is )?(passed|complete)`, `listening (approved|passed)` across `docs/`, `README.md`, and `conductor/`.
- Result in active docs (`README.md`, `docs/accessibility.md`, `docs/reader-shell.md`, `docs/performance.md`, `docs/manual-qa.md`, `docs/deployment.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`): zero matches. Remaining `conductor/archive/**` matches are historical archived track records and were not edited.
- Additional viewport audit: active docs describe portrait only as the rotate-gate state or historical pre-landscape-gate evidence explicitly labelled as such; current reading/reflow/hotspot coverage is landscape `667×375`, `844×390`, `1024×768`, `1280×800`, with compact landscape `640×400/667×375`. `docs/art/*` contains historical crop observations and was outside Touches.
- `pnpm check:docs` after all doc edits: `files checked 37, links checked 601, issues 0`.

## Pending human gates (not claimed passed)

- Real-device manual QA checklist in `docs/manual-qa.md` (iPad Safari, Android Chrome, VoiceOver, NVDA/JAWS, TalkBack, keyboard/switch/touch, zoom/text size, hardware audio/pronunciation, reduced motion): `Pending - not yet executed`.
- Narration voice approval (final voice/pronunciation listening): pending, not approved.
- SFX/music listening approval: pending, not approved.
- Automated tests, axe scans, performance measurements, and visual baselines are not a substitute for these human gates; this phase did not execute or claim them.

## Evidence paths

- `.conductor/evidence/phase-4-verify-full.log` - captured full final `pnpm verify:full` output (exit 0; gitignored evidence artifact).
- `.conductor/evidence/phase-4-roadmap.diff` - roadmap commit diff.
- `.conductor/evidence/phase-4-metadata.diff` - archived metadata commit diff.
- `.conductor/evidence/phase-4-doctor-after.txt` - doctor JSON after metadata reconciliation.
- `conductor/roadmap.md` - roadmap cleanup.
- `conductor/archive/20261218-audio-sfx-music-ducking/metadata.json` - status normalized.
- `conductor/archive/20261215-scaffold-pwa-foundation/metadata.json` - additive direct-merge truth.
- `docs/accessibility.md` - WCAG 1.3.4 landscape essential-orientation rationale and current landscape/gate viewport evidence.
- `docs/reader-shell.md` - orientation gate/lock, loading/retry, error boundary, prefetch, responsive landscape, cleanup, pending gates.
- `docs/performance.md` - post-gesture prefetch assertions and unchanged budgets.
- `docs/manual-qa.md` - landscape rotate-gate and recovery checks; all items pending.
- `docs/deployment.md` - runtime behavior/no deploy-config change and cleanup outcomes.
- `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `README.md` - product/stack/README truth sync.

## Deviations

- None. All edits stayed within the Phase 4 Touches list; no conductor state files (`plan.md`, `spec.md`, track `metadata.json`, `tracks.md`, `conductor/index.md`, `review.md`, `pr.md`) or the RM-20 roadmap row were modified.

## Notes

- The final `pnpm verify:full` run passed after one intermediate failure caused by updating the legacy build-size wording in `docs/reader-shell.md` and `README.md`: `tests/unit/check-docs.test.ts` explicitly asserts the historical strings `99.34 kB gzip JS` and `7.58 kB gzip CSS`. Since tests are outside Phase 4 Touches, the docs now retain that approved painted-art baseline wording while also truthfully recording the Phase 4 Vite build output (JS 373.49 kB raw / 103.01 kB Vite gzip, test-encoded asset 102,375 bytes within the 102,400-byte budget; CSS 48.35 kB raw / 8.48 kB gzip).
- Phase 1-3 source and test behavior was documented without code changes in Phase 4; no runtime dependencies, CSP headers, precache policy, thresholds, storage keys, or visual baselines were changed.
- The Phase 4 docs change was committed as `39becf7`; this evidence file is committed as a separate docs/evidence commit without amending.
