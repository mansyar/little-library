# Review: Connect the GitHub remote and Cloudflare Pages project with PR previews and production deploys

- **Track:** `20261215-github-remote-cloudflare-pages`
- **Type:** `chore`
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Range:** `9466ed3cc6542802a3977bab07acd3fba440504e..f98029f`
- **Date:** `2026-12-15`
- **Verdict:** `PASS`

## Summary

The diff implements the three planned phases cleanly and stays strictly inside the union of `Touches` plus Conductor state/evidence. The CI workflow meets FR-1 through FR-5 and NFR-2; `_redirects` is correct and covered by the built-artifact E2E spec; the Linux-canonical visual baseline and measured tolerance are justified; and the runbook/README/Conductor doc sync are accurate and use only the authoritative production URL `https://little-library.ansyar.dev/`. No Critical, High, or Medium findings; two Low documentation/test-clarity nits remain. PR CI checks, Cloudflare PR preview verification, branch protection, merge, and post-merge smoke are explicitly deferred to the tower merge gate.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass | `verification/integrated.md`; primary check at `f98029f` |
| lint | `pnpm lint` | pass | `verification/integrated.md` |
| typecheck | `pnpm check` | pass | `verification/integrated.md` |
| coverage | `pnpm test:coverage` | pass (22/22; 98.36% stmts / 94.95% branches) | `verification/integrated.md` |
| assets | `pnpm validate:assets` | pass (5/5) | `verification/integrated.md` |
| build | `pnpm build` | pass | `verification/integrated.md` |
| e2e + a11y | `pnpm test:e2e` | pass (20 passed / 2 skipped, Chromium + WebKit) | `verification/integrated.md` |
| visual | `pnpm test:visual` | pass (Windows + Linux container; negative check failed 0.28% then restored) | `verification/phase-2.md` |
| markdown links | relative link/anchor check | pass (14 links, 0 broken) | `verification/integrated.md` |
| live repo | `gh repo view mansyar/little-library`, remote checks | pass | `verification/integrated.md` |
| live production | HTTP checks against `https://little-library.ansyar.dev/` | pass (200 HTML, assets, manifest, deep link, bundle copy) | `verification/integrated.md` |
| secrets/artifacts | secret pattern + tracked artifact scan | pass | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 `.github/workflows/ci.yml` | workflow review; AC-1 evidence | covered |
| FR-2 | P1.T1 `ci.yml` verify job | local `verify:full`; PR leg merge gate | covered |
| FR-3 | P1.T1 `ci.yml` e2e job | local E2E Chromium+WebKit; PR leg merge gate | covered |
| FR-4 | P1.T1 visual job; P2.T1/T2 config + baseline | `verification/phase-2.md`; Ubuntu CI leg merge gate | covered |
| FR-5 | P1.T1 failure artifact uploads | config review | covered |
| FR-6 | P1.T2 `public/_redirects`, deploy-artifact spec | deploy-artifact E2E + production deep-link check | covered |
| FR-7 | P3.T1/T2 runbook + docs sync | link check; phase-3 evidence | covered |
| FR-8 | live repo `mansyar/little-library` + remote | phase-3 live repo check | covered (branch push at PR open) |
| FR-9 | Cloudflare Pages production + preview flow | production checks; PR preview deferred to merge gate | partial — production covered |
| FR-10 | P3.T1 branch protection runbook | docs review; application at merge gate | partial — deferred |
| FR-11 | P3.T1 post-merge checklist; production baseline | phase-3 evidence; merge gate preview/smoke deferred | partial — production covered |
| NFR-1 | P1.T1 parallel jobs, pnpm cache, concurrency | workflow review; PR wall-clock at merge gate | covered |
| NFR-2 | P1.T1 read-only permissions, no secrets | workflow review + scan | covered |
| NFR-3 | `.nvmrc` Node 24, pnpm 12.21.0, baseline provenance | phase-2 provenance; docs/config review | covered |
| NFR-4 | no changes to local verify scripts; axe across engines | `verify:full` exit 0 | covered |
| NFR-5 | P3.T1/T2 docs synced, links resolve, authoritative URL only | link check; forbidden-host grep | covered |
| NFR-6 | generated outputs ignored/untracked | artifact check | covered |
| NFR-7 | no wrangler/Functions/runtime env vars | docs review; repo scan | covered |
| AC-1 | P1.T1 workflow config | phase-1 evidence + review | covered |
| AC-2 | PR checks green on track PR | deferred to tower merge gate | pending merge gate |
| AC-3 | failure artifact config (7-day, unique names) | config review | covered |
| AC-4 | Linux baseline, tolerance, negative token check | phase-2 evidence | covered locally; Ubuntu CI at merge gate |
| AC-5 | `dist/_redirects` test + production deep link/assets | deploy-artifact E2E; production checks | covered |
| AC-6 | P3.T1/T2 docs + links | phase-3 evidence; link check | covered |
| AC-7 | public repo/default branch/origin; branch push | live repo check; push at PR open | partial — push at PR open |
| AC-8 | production URL 200/start-screen; preview/console | production checks; preview deferred | partial — production covered |
| AC-9 | branch protection applied with approval | runbook; application deferred | pending merge gate |
| AC-10 | production baseline + checklist; preview record | phase-3 evidence; preview deferred | partial — production covered |
| AC-11 | `pnpm verify` and `verify:full` pass; no secrets/artifacts | integrated evidence + scans | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none

### Low

- **F1 — Prerequisites wording conflates CI Node line with pinned version** — **fixed in Round 1** (`docs/deployment.md:9` reworded; see `verification/phase-R1.md`).
  - **File:** `docs/deployment.md:9`
  - **What:** "Local and CI baselines use Node `24.22.2`" while CI uses `node-version-file: .nvmrc` (`24`, latest 24.x); `24.22.2` is observed and pinned only in Cloudflare `NODE_VERSION`.
  - **Why:** Minor docs imprecision could mislead readers about CI patch pinning.
  - **Fix:** Reword to "Node 24 line via `.nvmrc` (observed 24.22.2); Cloudflare pins `NODE_VERSION=24.22.2`".
  - **Requirement:** NFR-5, NFR-3
  - **Test gap:** none (documentation accuracy)

- **F2 — Deep-link preview assertion comment lacks `_redirects` caveat** — **fixed in Round 1** (`tests/e2e/deploy-artifacts.spec.ts:41` comment added; see `verification/phase-R1.md`).
  - **File:** `tests/e2e/deploy-artifacts.spec.ts:40-43`
  - **What:** Deep-link 200 assertion runs against `vite preview`, which has its own SPA fallback; it does not exercise Cloudflare `_redirects` rewrite semantics (the file-content assertion above is the `_redirects` check).
  - **Why:** Test name/message could imply local proof of Cloudflare rewrite behavior.
  - **Fix:** Add a brief comment noting the deep-link check confirms built app HTML is served for unknown paths under preview, while `_redirects` rewrite semantics are verified on Cloudflare (production evidence / merge gate).
  - **Requirement:** FR-6, AC-5
  - **Test gap:** non-blocking; live production deep-link covered and preview check deferred

## Overrides

- none

## Plan compliance

All three phases have `verified` results with existing checkpoints (`9404588`, `f46d2b6`, `fd16a76`) and evidence files; all 7 tasks are `[x]` and implemented; final diff stays within the union of Touches plus Conductor state/evidence; no deviations; working tree clean; conventional commits.

## Out of scope

No opportunistic refactors, dependency changes, `wrangler` config, Pages Functions, headers/CSP, application UI/story/audio work, or new runtime dependencies.

## Debt

Deferred to the tower merge gate (documented in `verification/integrated.md` and `docs/deployment.md`): push/PR checks, Ubuntu CI visual leg and warm-cache wall-clock, Cloudflare-reported PR preview verification, branch protection with approval, merge, and post-merge production checklist. Optional temporary red-run artifact demonstration not run (AC-3 allows config review). No unresolved code findings.

## Doc sync

`updated` — review fix F1 reworded Node prerequisite wording in `docs/deployment.md`; no product or guideline changes. Post-review verification rerun: `pnpm verify:full` exit 0 at `b57fb1e` (recorded in `verification/integrated.md`).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 2 | 0 |
| 2 | PASS | 0 | 0 | 0 | 0 | 2 |
