# Review: Connect the GitHub remote and Cloudflare Workers Builds with PR previews and production deploys

- **Track:** `20261215-github-remote-cloudflare-pages`
- **Type:** `chore`
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Range:** `9466ed3cc6542802a3977bab07acd3fba440504e..5b31173` (rework range `cc90b8d..5b31173`; code/docs verified at `6a4e01b`)
- **Date:** `2026-12-16`
- **Verdict:** `PASS`

## Summary

The branch implements the original three phases, the tower/user-authorized Phase 4 platform correction from Cloudflare Pages to **Cloudflare Workers Builds** for the static-assets Worker `little-library`, and the Worker Previews follow-up (P4.T4) after build-log finding. `wrangler.jsonc` is strict JSON with top-level `name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}`, and no `main`. `wrangler@4.173.1` is exact-pinned, `public/_redirects` is removed, tests assert config (including the empty previews block) and required `dist/` artifacts, docs/README/Conductor docs describe Workers Builds and the previews-block requirement, and archived spec/plan/ACs/evidence are refreshed. Build `8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at `19b69e3` succeeded install, `pnpm run build`, and `dist` but failed `npx wrangler preview` because the `previews` block was missing; fixed in `6a4e01b` and covered by the deploy-artifact test. Local `pnpm verify:full` and offline `wrangler deploy --dry-run` pass; production checks pass against the authoritative custom domain `https://little-library.ansyar.dev/`. No Critical, High, or Medium findings. Two Low stale-artifact findings from the Worker Previews follow-up review were resolved mechanically by the primary. Dashboard settings, the next Workers Build/preview verification from Cloudflare's report, branch protection, merge, and post-merge smoke are explicitly deferred to the tower/user merge gate.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format | `pnpm format:check` | pass (33 files; `wrangler.jsonc` excluded from oxfmt to stay strict JSON) | `verification/integrated.md`; primary and reviewer check at `6a4e01b` |
| lint | `pnpm lint` | pass | `verification/integrated.md` |
| typecheck | `pnpm check` | pass (0 errors / 0 warnings) | `verification/integrated.md` |
| coverage | `pnpm test:coverage` | pass (22/22; 98.36% stmts / 94.95% branches) | `verification/integrated.md` |
| assets/build | `pnpm validate:assets`, `pnpm build` | pass (5/5; Vite + PWA build) | `verification/integrated.md` |
| offline Worker config | `pnpm exec wrangler deploy --dry-run` | pass at `6a4e01b` (Wrangler 4.173.1 accepts `wrangler.jsonc` including `previews: {}`, reads 20 files from `dist`; no upload) | `verification/phase-4.md`; `verification/integrated.md` |
| build-log finding | Workers Builds build `8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at `19b69e3` + Cloudflare Worker Previews docs + Wrangler 4.173.1 source | pass after `6a4e01b` fix: install/build/dist succeeded; `npx wrangler preview` failure traced to missing `previews` block; empty block required/valid; fixed and test asserted | `verification/phase-4.md` |
| e2e + a11y | `pnpm test:e2e` | pass (20 passed / 2 skipped, Chromium + WebKit; deploy-artifact config test asserts `previews: {}`, no `main`, required `dist/` artifacts) | `verification/integrated.md` |
| visual | `pnpm test:visual` | pass (Windows + Linux container; negative check failed 0.28% then restored) | `verification/phase-2.md` |
| full gate | `pnpm verify:full` | pass at `6a4e01b` | `verification/phase-4.md`; `verification/integrated.md` |
| markdown links | relative link/anchor check | pass (37 links across reviewed non-PR docs, 0 broken; primary check of updated docs: 15 links across 6 files, 0 broken) | `verification/integrated.md`; reviewer notes |
| live repo/PR | `gh repo view mansyar/little-library`, PR #1 status, remote checks | pass (public, default `main`, origin matches; PR #1 open; pre-rework Actions green and first Workers Build failed recorded; latest head push/checks/build at merge gate) | `verification/phase-4.md` |
| live production | HTTP checks against `https://little-library.ansyar.dev/` | pass (200 HTML, assets, manifest, deep link, bundle copy) | `verification/integrated.md` |
| secrets/artifacts | secret pattern + tracked artifact scan | pass (including `.wrangler/`; no default Pages hostname matches) | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 `.github/workflows/ci.yml` | workflow review; AC-1 evidence | covered |
| FR-2 | P1.T1 `ci.yml` verify job | local `verify:full`; PR leg merge gate | covered |
| FR-3 | P1.T1 `ci.yml` e2e job | local E2E Chromium+WebKit; PR leg merge gate | covered |
| FR-4 | P1.T1 visual job; P2.T1/T2 config + baseline | `verification/phase-2.md`; Ubuntu CI leg merge gate | covered |
| FR-5 | P1.T1 failure artifact uploads | config review | covered |
| FR-6 | P4.T1/P4.T4 `wrangler.jsonc` (including top-level `previews: {}`), removed `public/_redirects`, rewritten deploy-artifact spec | deploy-artifact E2E Chromium+WebKit (asserts `previews: {}`); offline dry-run; production deep-link check | covered |
| FR-7 | P3/P4/P4.T4 `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, `conductor/workflow.md` | link check; phase-3/4 evidence; reviewer docs review | covered |
| FR-8 | live repo `mansyar/little-library` + remote; branch pushed | phase-4 live repo check; latest rework head push/PR update | covered (push at PR update) |
| FR-9 | Cloudflare Workers Builds worker `little-library` settings/preview flow; Worker Previews `previews` block fix | production checks; build-log finding at `19b69e3` recorded and fixed in `6a4e01b`; dashboard settings owned by user/tower; next build/preview check at merge gate | partial — production/policy covered, next live build/preview deferred |
| FR-10 | P3/P4 branch protection runbook/script | docs review; application at merge gate with approval | partial — deferred |
| FR-11 | production baseline, preview record, post-merge checklist | production checks; preview/smoke deferred to merge gate | partial — production covered |
| NFR-1 | P1.T1 parallel jobs, pnpm cache, concurrency cancellation, 15-min timeouts | workflow review; PR wall-clock at merge gate | covered |
| NFR-2 | P1.T1 read-only permissions, no secrets, no PR input in `run:` | workflow review + scan | covered |
| NFR-3 | `.nvmrc` Node 24 / Workers Builds image default 24.22.1 / pnpm 12.21.0 / no build vars | phase-2 provenance; runbook/docs review | covered |
| NFR-4 | no changes to local verify scripts; axe across engines | `verify:full` exit 0 | covered |
| NFR-5 | docs synced, links resolve, authoritative URL only, preview URLs only from Cloudflare report | link check; forbidden-host check | covered |
| NFR-6 | generated outputs ignored/untracked (including `.wrangler/`) | artifact check | covered |
| NFR-7 | root `wrangler.jsonc` static-assets Worker config, no Worker script, no `_redirects`, required top-level `previews: {}` block, no runtime env vars, exact-pinned Wrangler | config/test/docs review; offline dry-run; E2E assertion | covered |
| AC-1 | P1.T1 workflow config | phase-1 evidence + review | covered |
| AC-2 | PR checks green on track PR | PR #1 Checks green at pre-rework head; latest head checks at merge gate | pending merge gate |
| AC-3 | failure artifact config (7-day, unique names) | config review | covered |
| AC-4 | Linux baseline, tolerance, negative token check | phase-2 evidence | covered locally; Ubuntu CI at merge gate |
| AC-5 | `wrangler.jsonc` (including `previews: {}`) + required dist artifacts assertions; production deep link/assets | deploy-artifact E2E; offline dry-run; production checks | covered (preview deep link at merge gate) |
| AC-6 | P3/P4/P4.T4 docs + links | phase-4 evidence; link check; reviewer docs review | covered |
| AC-7 | public repo/default branch/origin; branch push | live repo check; rework + fix head pushed to PR #1 | covered |
| AC-8 | Workers Builds production URL 200/start screen; build/preview/console | production checks; build `8a06...` finding recorded and fixed; next Workers Build/preview at merge gate | partial — production/fix covered |
| AC-9 | branch protection applied with approval; Workers build/preview manual | runbook/script; application deferred | pending merge gate |
| AC-10 | production baseline + checklist; preview record | phase-3/4 evidence; preview deferred | partial — production covered |
| AC-11 | `pnpm verify`, `verify:full`, `build`, `wrangler deploy --dry-run` pass; no secrets/artifacts | integrated evidence + scans | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none

### Low

- **F1 — Pre-rework `review.md` stale after platform correction** — **fixed in Round 3** (rewritten for Workers Builds range, requirements, findings, and verification).
  - **File:** `conductor/archive/20261215-github-remote-cloudflare-pages/review.md`
  - **What:** Prior review still described Pages/`_redirects`, three phases, old range and old verdict.
  - **Why:** Archive review artifact must match the current Workers Builds tree.
  - **Fix:** Primary refreshed this review after the rework review.
  - **Requirement:** NFR-5
  - **Test gap:** none (documentation artifact)

- **F2 — Pre-rework `pr.md` stale after platform correction** — **fixed in Round 3** (PR body rewritten for Workers Builds, Phase 4 row, FR-6/FR-9/NFR-7/AC-5 and rollback).
  - **File:** `conductor/archive/20261215-github-remote-cloudflare-pages/pr.md`
  - **What:** PR body still described Pages/`_redirects`, lacked Phase 4, and had pre-rework rollback/verification rows.
  - **Why:** PR body must describe the rework platform and evidence.
  - **Fix:** Primary refreshed `pr.md` and updated the GitHub PR body.
  - **Requirement:** NFR-5
  - **Test gap:** none (PR documentation)

- **F3 — Forbidden-host evidence rows over-stated grep result** — **fixed in Round 4** (rows reworded to distinguish fixed-string Pages-suffix check and URL-scoped pattern; no default Pages host exists in tracked files).
  - **File:** `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-3.md`, `phase-4.md`, `integrated.md`
  - **What:** Rows reported "no matches" for a literal suffix pattern that appeared in the evidence prose itself.
  - **Why:** Evidence command/result should be reproducible.
  - **Fix:** Reworded rows to record fixed-string suffix check and URL-scoped regex check, both with no matches; the only documented production URL remains `https://little-library.ansyar.dev/`.
  - **Requirement:** NFR-5
  - **Test gap:** none (evidence accuracy; live host checks unchanged)

- **F4 — Previews follow-up stale `review.md`** — **fixed in Round 4** (refreshed range, verified head `6a4e01b`, Worker Previews finding/fix, 11 tasks, checkpoints, and history).
  - **File:** `conductor/archive/20261215-github-remote-cloudflare-pages/review.md`
  - **What:** Review ended at `48e8047`, verified head `58a54c0`, omitted `6a4e01b` and P4.T4.
  - **Why:** Archive review artifact must reflect the final Worker Previews fix.
  - **Fix:** Primary refreshed this review after the follow-up review; no code/config/test/docs defect was found.
  - **Requirement:** NFR-5
  - **Test gap:** none (documentation artifact)

- **F5 — Previews follow-up stale `pr.md`** — **fixed in Round 4** (added P4.T4 checkpoint/notes, previews-block assertions/finding, updated verification and review rounds; GitHub PR body updated).
  - **File:** `conductor/archive/20261215-github-remote-cloudflare-pages/pr.md`
  - **What:** PR body lacked the `previews: {}` fix, build-log finding, and new verification rows.
  - **Why:** PR body must describe the final fix and evidence.
  - **Fix:** Primary refreshed `pr.md` and updated the GitHub PR body after review.
  - **Requirement:** NFR-5
  - **Test gap:** none (PR documentation)

## Overrides

- none

## Plan compliance

All four phases have `verified` results with checkpoints (`9404588`, `f46d2b6`, `fd16a76`, `6a4e01b`) and evidence files; all 11 tasks are `[x]` and implemented (including P4.T4 Worker Previews fix); final diff stays within the union of Touches plus Conductor state/evidence; `wrangler.jsonc` exclusion from oxfmt is recorded as the sole implementation deviation; working tree clean; conventional commits. Rework and previews follow-up were user/tower authorized (`action=rework`); no merge, branch protection, dashboard setting change, or real deploy was performed by the implementation.

## Out of scope

No opportunistic refactors, application UI/story/audio work, runtime dependencies beyond exact-pinned Wrangler deploy tooling, Worker script/runtime code, Pages Functions, custom headers/CSP, or manual production deploys. Historical Pages wording in `conductor/product.md` and the older `20261215-scaffold-pwa-foundation` archive was intentionally not edited because product/guideline changes require separate approval.

## Debt

Deferred to the tower/user merge gate (documented in `verification/integrated.md` and `docs/deployment.md`): dashboard settings confirmation, next Workers Build/Worker Preview verification from Cloudflare-reported status/URL after the `previews: {}` fix (build logs may be API 403), PR checks on the latest head, branch protection with approval, merge, and post-merge production checklist against `https://little-library.ansyar.dev/`. Optional temporary red-run artifact demonstration not run (AC-3 allows config review). No unresolved code findings.

## Doc sync

`updated` — Phase 4 and P4.T4 updated `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, and `conductor/workflow.md` for Workers Builds and the required `wrangler.jsonc` previews block; post-review updates refreshed archived review/PR artifacts and evidence wording. Non-conductor code/docs diff since verified head `6a4e01b` is empty; `pnpm verify:full` exit 0 at `6a4e01b` (recorded in `verification/phase-4.md` and `integrated.md`).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 2 | 0 |
| 2 | PASS | 0 | 0 | 0 | 0 | 2 |
| 3 (rework) | PASS WITH FINDINGS -> PASS after mechanical fixes | 0 | 0 | 0 | 3 | 3 |
| 4 (Worker Previews follow-up) | PASS WITH FINDINGS -> PASS after mechanical fixes | 0 | 0 | 0 | 2 | 2 |
