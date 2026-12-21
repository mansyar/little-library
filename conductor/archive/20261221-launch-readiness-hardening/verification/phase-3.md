# Phase 3 verification evidence — Unified manual QA runbook, performance docs and truth sync

- **Track:** `20261221-launch-readiness-hardening`
- **Phase:** 3 (P3.T1, P3.T2, P3.T3)
- **Date:** 2026-12-21
- **Branch:** `chore/20261221-launch-readiness-hardening`
- **Base before Phase 3:** `2eb5e693860ca7d0b4614bf3249db9c8c91b65de`
- **Head / commits:** see the Phase 3 commits listed in the task report and `git log --oneline 2eb5e693860ca7d0b4614bf3249db9c8c91b65de..HEAD`
- **Result:** verified (documentation and truth-sync contract met; manual QA items remain `pending — not yet executed` by design — no manual check is marked passed)

## Commands

| Purpose | Command | Exit code | Result |
|---|---|---|---|
| Docs link/anchor check | `pnpm check:docs` | 0 | `Docs check passed: files checked 37, links checked 603, issues 0.` |
| Full repository verification contract | `pnpm verify` | 0 | `format:check` passed (220 files); `oxlint` 0 errors (pre-existing warnings only); `svelte-check` 0 errors / 0 warnings; Vitest 45 files / 617 tests passed (coverage 90.89% statements, 85.81% branches, 90.89% functions, 90.99% lines); `validate:assets` 8/8 checks OK; `optimize:art:check` all 11 painted WebPs match masters; `validate:content` 1 story manifest validated; `check:docs` 37 files / 603 links / 0 issues; production `vite build` succeeded (70 precache entries, 5,106.48 KiB) |
| Archive immutability | `git diff --name-only -- conductor/archive` | 0 | empty (no archive record modified) |
| Stale-claim grep audit | see below | 0/1 as expected | no hits in active non-archive docs for stale final-art/placeholder/active-SVG phrases |

### Stale-claim grep audit (active non-archive docs)

Command:

```sh
rg -n "pending human approval at the merge gate|placeholder icons|Placeholder icons|placeholder PWA|placeholder-icon|final art approval is pending|Final art approval is pending|final-art approval pending|final-art approval is pending|final-art approval remains pending|final art approval remains pending|final-art approval status: pending" \
  README.md docs conductor/product.md conductor/product-guidelines.md conductor/tech-stack.md conductor/workflow.md --glob '!docs/art/reference/**'
```

Result: **no matches** (exit 1) across `README.md`, `docs/**`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`.

Additional active-doc checks:

- `placeholder` / `Placeholder`: no placeholder-icon or placeholder-PWA claims remain in active docs. The only active hits are historical or code-level (see Notes).
- `SVG production`: active docs mention it only as **retired/replaced** historical status (e.g. README, `docs/art/painted-art.md`, `docs/art/style-bible.md`, `docs/art/asset-conventions.md`, `docs/reader-shell.md`, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`); no active current-state wording implies the retired modular SVG production pipeline is active. `conductor/roadmap.md` retains stale modular-SVG wording but is outside Touches and was not edited (see Notes).
- Browser truth: active primary docs (`README.md`, `docs/accessibility.md`, `docs/deployment.md`, `docs/reader-shell.md`, `docs/grown-ups.md`, `docs/art/*`, `conductor/tech-stack.md`, `conductor/workflow.md`, `conductor/product.md`) state Playwright E2E + axe runs on Chromium, WebKit and Firefox, with the documented Chromium-only skip inventory (8 service-worker/offline/update tests skipped on WebKit and Firefox = 16 skips; Chromium runs them). Historical Phase 1/2/3 baseline statements in `docs/accessibility.md` remain as dated historical evidence.
- Final-art status in active docs points to the 2026-12-21 human approval record: `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md` (approval granted 2026-12-21 by `user` at the tower merge gate for PR #18 head `371d54a93cbb15c97a004d999da7117596c3baf8`; all 11 painted views approved; Story Page 2/6 4:3 right-edge crops and library card portrait crop accepted; Page 7 anchor rework `8816f48` accepted).
- PWA icons: production icons are committed in `public/icons/` and declared in `tools/assets/manifest.json` — `icons/icon-192.png` (any), `icons/icon-512.png` (any), `icons/icon-maskable-512.png` (maskable), plus `apple-touch-icon-180.png`; README now describes them as production PWA icons and makes no placeholder-icon claim. No `public/manifest.json` exists.

## Audited files and corrections

| File | Stale/incorrect claim found | Correction applied |
|---|---|---|
| `README.md` | Final art "pending human approval at the merge gate"; "final art/voice approval remains outstanding"; placeholder-icon claim for `public/icons/`; Playwright Chromium/WebKit only; verify/CI omitted `test:perf` and performance job; no unified manual QA/performance links | Final art approved 2026-12-21 with approval-record link; narration voice approval and SFX/music listening approval remain pending; production PWA icons wording; Playwright Chromium/WebKit/Firefox + 8-test skip inventory; `pnpm test:perf` + `docs/performance.md`; four CI jobs; links to unified `docs/manual-qa.md` (pending — not yet executed); install/commands include Firefox |
| `conductor/product.md` | Final-art pending in scope/status/constraints/decisions; browser/manual wording Chromium/WebKit only | Final art granted by a human on 2026-12-21 with archive link (RM-13 closed); voice and SFX/music listening remain pending; Firefox + skip inventory; unified manual QA runbook pending link |
| `conductor/product-guidelines.md` | RM-13 final art pending; "Planned for later tracks" listed final art; verification omitted Firefox/performance and scattered manual QA | Final art approved 2026-12-21 archive link with accepted crops; remaining pending approvals = narration voice + SFX/music listening; verification lists three browser engines, `pnpm test:perf`/`docs/performance.md`, unified `docs/manual-qa.md` all pending |
| `conductor/tech-stack.md` | Final-art pending in multiple sections; CI three jobs; E2E/axe/CSP Chromium+WebKit only; local env; manual QA per `docs/accessibility.md`; verify:full description | Final art approved archive link; voice + SFX/music listening pending; four CI jobs incl. `performance`; E2E/axe/CSP Chromium/WebKit/Firefox with skip inventory; runtime performance paragraph + `docs/performance.md`; unified `docs/manual-qa.md` pending; `verify:full` includes `test:perf`; local env includes Firefox |
| `conductor/workflow.md` | Config commands/layers omitted `test:perf`; manual exceptions listed final art approval; commands/verification tiers/quality gates/CI listed Chromium+WebKit and three CI jobs; RM-19 manual link only accessibility | `test_perf`/`verify_full` config; `performance` layer; manual exceptions updated (final art removed as approved 2026-12-21; narration voice, SFX/music listening, real-device/AT/hardware/zoom manual QA remain); Firefox + 8-skip inventory + performance layer/row; four CI jobs; manual QA unified runbook links (pending); final-art approval archive referenced |
| `docs/accessibility.md` | Method/tools and browser matrix Chromium+WebKit only; offline note said WebKit skip only; keyboard row tests Chromium+WebKit; manual handoff scattered/RM-19 checklist without unified runbook; stale next-step track path | Chromium/WebKit/Firefox throughout current-state sections; 8 SW/offline/update tests skipped WebKit/Firefox (16 skips), Chromium runs them; offline real-device checks point to unified runbook; keyboard row three engines + manual pending; RM-19 handoff points to single unified `docs/manual-qa.md` with every item `pending — not yet executed`; added Firefox parity + unified-handoff verification-history entry; historical evidence preserved as historical; no manual check marked passed |
| `docs/deployment.md` | CI table "all three jobs"; e2e install omitted Firefox; local equivalents omitted Firefox/`test:perf`; CSP section Chromium+WebKit; duplicate manual iPad smoke checklist in post-merge checklist; related docs lacked performance/manual QA | Four CI jobs incl. `performance` (20-min, Chromium) + e2e Firefox install/three-browser text; local equivalents include Firefox, `pnpm test:perf`, `pnpm verify:full` definition; CSP three engines + Chromium-only SW/offline wording with skip inventory pointer; duplicate iPad checklist replaced with concise pointer to unified `docs/manual-qa.md` (pending, deployment context preserved); branch protection required checks unchanged but performance job noted; related docs add `manual-qa.md`, `performance.md` |
| `docs/reader-shell.md` | Final-art pending in status/art/delivery/review-pack/RM-34 sections; browser references Chromium+WebKit; duplicate old CSP sentence | Final art approved 2026-12-21 archive links; swipes/motion/axe/CSP three engines + skip inventory; listening review remains pending and points to unified `docs/manual-qa.md` pending; pinned tokens/cross-links preserved |
| `docs/grown-ups.md` | Final-art pending in art/ledger sections; axe/E2E and CSP Chromium+WebKit only; no unified manual QA pointer | Final art granted 2026-12-21 at Tower merge gate with archive link; three engines + skip inventory; unified `docs/manual-qa.md` pending link; narration voice `af_heart` listening approval remains pending |
| `docs/dependency-licenses.md` | "Human final-art approval is pending at the merge gate." | Final art granted on 2026-12-21 with archive record path; cross-links preserved |
| `docs/art/style-bible.md` | Final-art pending in production status/downstream hand-off/final approval text | Final art approved on 2026-12-21 with archive approval link; generic human merge-gate process rule retained |
| `docs/art/fidelity-checklist.md` | Human final-art approval checklist items pending/unchecked; capture/approve rows and CSP/verify truth Chromium+WebKit, no `test:perf` | Final-art approval recorded as approved 2026-12-21 with archive link; checklist items checked for the approved 11 views; capture/approve rows and CSP/verify truth three engines + `test:perf`/`docs/performance.md`; generic future-track process rule retained |
| `docs/art/painted-art.md` | Final-art pending in status/approval/review steps; verify:full and CSP omitted performance/Firefox | Final art approved 2026-12-21 with archive link; review/verify step includes `pnpm test:perf` and three-engine E2E/axe; CSP three engines + skip inventory + `docs/performance.md` link |
| `docs/art/asset-conventions.md` | Final-art "remains a human merge-gate decision"; verify:full and art-plates Chromium+WebKit only | Final-art human decision wording plus current 11 views approved 2026-12-21 archive link; verify:full includes `test:perf` + three engines; art-plates three engines |
| `docs/art/painted-art-generation.md` | Final-art generic pending process wording; verify:full Chromium/WebKit | Current 11 views approved 2026-12-21 archive link after human-decision process rule; verify:full includes `test:perf` + three engines |
| `docs/audio/narration.md` | Audited: voice approval pending human listening (genuinely pending) | No change needed; remains explicitly pending (SFX/music listening pending per story-audio) |
| `docs/audio/story-audio.md` | Audited: SFX/music listening approval pending (genuinely pending) | No change needed; remains explicitly pending |
| `docs/audio/listening-review.md` | Generated by `tools/audio/listening_pack.py`; human approval checklist unprompted | Not hand-edited; remains generated/pending evidence (human listening not claimed) |
| `docs/content-schema.md` | Audited: no stale final-art/placeholder/active-SVG/browser claims found | No change needed |
| `docs/art/reference/**` | Static reference plates (images/assets), not prose docs | Not edited |
| `docs/performance.md` (new) | Did not exist | Authoritative runtime budget table, methodology, baseline, breakdown, exclusions, commands, CI job and governance rule |
| `docs/manual-qa.md` (new) | Did not exist; manual QA previously scattered | Single unified actionable runbook: QA-01 iPad Safari, QA-02 Android Chrome, QA-03 VoiceOver (macOS/iOS), QA-04 NVDA, QA-05 JAWS, QA-06 TalkBack, QA-07 keyboard/switch/touch, QA-08 200%/400% zoom + OS/browser text size, QA-09 hardware audio/pronunciation/ducking, QA-10 reduced motion/calm; each has device/AT preconditions, numbered steps, pass criteria, evidence fields (date, tester, device/OS/browser/AT version, result, notes/artifact link) and sign-off table; every item explicitly `pending — not yet executed`; human-gate note |
| `conductor/tracks/20261221-launch-readiness-hardening/verification/manual-qa-handoff.md` (new) | Did not exist | Lists pending manual item groups, links unified `docs/manual-qa.md`, explicit human gate for PR/merge noting track may complete/reach awaiting-merge with manual results pending and PR/merge note must surface gate without claiming pass; no manual check marked passed |

## Out-of-Touches test/ledger sync edits (recorded deviation)

The brief's `Touches` listed docs/README/conductor docs and verification evidence. Keeping docs truthful required three minimal companion edits because existing unit tests pin the old wording and keep the `/grown-ups` page ledger synchronized with `docs/grown-ups.md`:

| File | Why changed |
|---|---|
| `src/lib/grown-ups/data.ts` | `/grown-ups` in-app illustration note said `Human final-art approval is pending at the merge gate.`; updated to `Human final-art approval was approved at the merge gate on 2026-12-21.` so the shipped page and `docs/grown-ups.md` agree (sync tests enforce this). No behaviour/storage/network change; attribution/ledger content only. |
| `tests/unit/grown-ups-data.test.ts` | Updated pinned final-art assertions from pending-at-merge-gate to approved 2026-12-21 for both the ledger note and `docs/grown-ups.md`; all other provenance/licence/pending-voice assertions unchanged. |
| `tests/unit/check-docs.test.ts` | Active-doc final-art loop now asserts active docs contain `2026-12-21` and the archive approval record suffix (`20261220-painted-book-art-rework/verification/final-art-approval.md`, covering relative links from `conductor/` and `docs/`/README) and do not contain the old pending phrase; archive/historical fidelity-review assertion still uses the historical approval phrase. |

Also `pnpm exec oxfmt` was run on the touched Markdown/test files (8 files initially flagged) to satisfy `format:check`; two `pnpm verify` failures (format, then one unused constant) were fixed before the final passing run (within the retry budget: 2 failures fixed, third run green). No source/runtime logic, test thresholds, budgets, CI workflow, archive record, `conductor/roadmap.md`, `conductor/tracks.md`, `conductor/index.md`, or track state files were edited.

## Remaining genuinely pending claims

| Pending claim | Where stated | Status |
|---|---|---|
| Narration voice selection approval | README, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `docs/audio/narration.md`, `docs/grown-ups.md`, `docs/reader-shell.md` | Pending human listening — not executed/approved |
| SFX/music listening approval | README, `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/workflow.md`, `docs/audio/story-audio.md`, `docs/reader-shell.md` | Pending human listening — not executed/approved |
| Limited manual QA runbook QA-01–QA-10 (iPad Safari, Android Chrome, VoiceOver, NVDA, JAWS, TalkBack, keyboard/switch/touch, zoom/text-size, hardware audio/pronunciation, reduced-motion/calm) | `docs/manual-qa.md`, `verification/manual-qa-handoff.md`, README, `docs/accessibility.md`, `docs/deployment.md`, product docs | All `pending — not yet executed`; human merge/PR gate must surface; no manual check marked passed |
| Cloudflare Workers Builds project/domain dashboard setup exception | `conductor/workflow.md` manual exceptions | Pending human account/dashboard action (unchanged) |
| Final-art approval | Active docs point to archive record | **Approved 2026-12-21** by `user` at tower merge gate for PR #18 head `371d54a9`; not pending |

## Track acceptance criteria / requirements evidence

| ID | Evidence in this phase | Status |
|---|---|---|
| FR-5 | `docs/performance.md` documents every budget in `tests/performance/budgets.ts` (LCP ≤2500 ms, CLS ≤0.05, longest long task ≤200 ms, painted-motion frame p95 ≤34 ms, initial library view ≤819,200 bytes/800 KiB at 1280×800; warm-up 500 ms, sampling 2000 ms, settle 250 ms, routes), Chromium 1280×800 built preview, fresh context, fonts loaded, audio stub, `retries: 0`, owned port 4175, baseline from `phase-2.md` (3 consecutive runs + initial-view breakdown), exclusions, commands, CI `performance` job and no-silent-loosening governance rule; caught by `pnpm verify`/CI | Verified |
| FR-6 | `conductor/workflow.md`, `conductor/tech-stack.md`, `conductor/product-guidelines.md`, README updated for Firefox E2E + axe across Chromium/WebKit/Firefox, `pnpm test:perf` + CI wiring, documented 8-test WebKit/Firefox service-worker/offline skip inventory (Chromium runs them), unified manual QA handoff, and updated Manual Exceptions (final art removed as approved; narration voice, SFX/music listening, real-device/AT/hardware manual QA remain pending) | Verified |
| FR-7 | Active non-archive docs audited/corrected for final-art pending, placeholder PWA icons, retired-SVG current-state wording, browser truth; genuinely pending voice/SFX/manual QA preserved; archive untouched (`git diff --name-only -- conductor/archive` empty); stale-phrase grep clean in active docs | Verified (with out-of-scope observations in Notes) |
| NFR-4 | `docs/manual-qa.md` unified actionable runbook with 10 pending groups, preconditions, steps, pass criteria, evidence fields and sign-off; README/accessibility/deployment/product-guidelines point to it as single runbook; duplicate deployment iPad checklist removed/replaced by pointer; `manual-qa-handoff.md` explicit human gate; no manual check marked passed | Verified |
| AC-5 | `docs/performance.md` exists and records all committed budgets, methodology, baseline and exclusions; `pnpm verify` passes; `pnpm test:perf` is wired in CI and README/workflow docs | Verified |
| AC-6 | `docs/manual-qa.md` exists with every item `pending — not yet executed`; unified runbook linked from README, accessibility, deployment, product guidelines, workflow, handoff; `manual-qa-handoff.md` committed with pending groups and human merge gate | Verified |
| AC-7 | `pnpm check:docs` passed (37 files / 603 links / 0 issues); `pnpm verify` passed (617 tests, 0 errors); archive diff empty; active-doc stale-claim grep clean; audited file list and remaining pending claims recorded here | Verified |

## Notes / deviations / observations

- **No manual QA executed or claimed:** all QA-01–QA-10 items remain `pending — not yet executed`; automated tests, axe, performance budgets and docs checks are not substituted for real-device, real-AT, hardware, zoom or listening approval.
- **Final-art approval source (read-only archive):** `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md` — approval granted 2026-12-21 by `user` at tower merge gate for PR #18 (`https://github.com/mansyar/little-library/pull/18`), approved head `371d54a93cbb15c97a004d999da7117596c3baf8`; all 11 views approved; Story Page 2/6 4:3 right-edge crops and library card portrait crop accepted; Page 7 anchor rework `8816f48` accepted. Archive files untouched.
- **Out-of-scope stale observations (not edited per constraints):**
  - `tools/assets/render-painted-review.ts:304` still writes `Final-art approval status: pending human approval at the merge gate.` into generated review-pack HTML; the archived `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/contact-sheet.html` carries the historical phrase. Out of Touches; review-pack generator source should be corrected in a follow-up if the pack is regenerated.
  - `conductor/roadmap.md` retains older modular-SVG wording; not edited because roadmap is outside Phase 3 Touches (track state files forbidden). Follow-up owner should reconcile roadmap text.
  - `tools/assets/validate-assets.ts:1107` comment calls the PNG icons "placeholder PNG icons"; `tests/e2e/pwa.spec.ts:339` test title says "placeholder icons". Code/test naming only, not active user docs; left unchanged (out of Touches).
  - `src/lib/grown-ups/data.ts` was edited only to keep the shipped `/grown-ups` ledger aligned with `docs/grown-ups.md` and sync tests; see deviation table.
- **Archive/historical pending/placeholder/SVG phrases:** intentionally preserved in `conductor/archive/**` and historical track records; no archive file modified.
- **Evidence files:** this `phase-3.md`, the new `manual-qa-handoff.md`, and the new/updated docs are committed alongside Phase 3 task commits (see report commit list); no tracked `phase-3.md` existed before this phase.
- **Deviations summary:** (1) touched `src/lib/grown-ups/data.ts` + two pinned unit tests to preserve docs/ledger/test sync after truth-sync edits; (2) formatting normalization run on touched files; (3) no behavioural implementation, budget or test-threshold changes.

## Primary Verification (post-delegate independent check)

- Primary ran `pnpm verify` independently on Phase 3 head `e246378` plus a grammar-only polish (`src/lib/grown-ups/data.ts` and `tests/unit/grown-ups-data.test.ts`: "was approved" -> "was granted at the merge gate on 2026-12-21") with exit code 0; log: `.conductor/evidence/phase-3-primary-verify.log`.
- `pnpm verify`: format check clean, `oxlint` 0 errors, `svelte-check` 0 errors, Vitest 45 files / 617 tests passed, asset validation 8/8, optimize-art parity 11/11, content validation passed, docs check 37 files / 603 links / 0 issues, production build + PWA 70 precache entries passed.
- `pnpm check:docs`: 37 files / 603 links / 0 issues; `git diff --name-only 2eb5e693860ca7d0b4614bf3249db9c8c91b65de..HEAD -- conductor/archive` empty.
- Active non-archive stale-claim grep returned no matches (exit 1); UTF-8 scan of all changed files found no replacement characters.
- Phase_guard.py reports state_violations for `conductor/product.md`, `product-guidelines.md`, `tech-stack.md`, `workflow.md` and the verification handoff because its generic rule forbids `conductor/**` outside `verification/**`; those four docs and `verification/manual-qa-handoff.md` are explicitly in Phase 3 Touches/plan, so this is expected. Outside-Touches deviations (`src/lib/grown-ups/data.ts`, `tests/unit/check-docs.test.ts`, `tests/unit/grown-ups-data.test.ts`) are minimal docs/ledger/test-sync edits, accepted by the primary (no behavior, budget, threshold or archive changes).
