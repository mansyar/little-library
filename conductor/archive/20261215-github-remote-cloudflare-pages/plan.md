# Connect the GitHub Remote and Cloudflare Workers Builds with PR Previews and Production Deploys - Implementation Plan

> **Branch:** `chore/20261215-github-remote-cloudflare-pages`
> **Base:** `main` @ `9466ed3cc6542802a3977bab07acd3fba440504e`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: CI Workflow and Workers Static-Assets Deploy Configuration

- **Goal:** Pull requests, pushes to `main`, and manual runs execute three parallel GitHub Actions jobs (`verify`, `e2e`, `visual`), and the repository carries a Workers static-assets config and automated deploy-artifact tests.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-5, FR-6, NFR-1, NFR-2, NFR-6, AC-1, AC-3, AC-5 (build-artifact portion)
- **Touches:** `.github/workflows/ci.yml`, `wrangler.jsonc`, `public/_redirects` (removed), `tests/e2e/deploy-artifacts.spec.ts`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `docs/dependency-licenses.md`, `.gitignore`
- **Verification:** `pnpm build`, `pnpm exec wrangler deploy --dry-run`, `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 9404588 (initial CI/_redirects work; Workers config finalized in Phase 4)
- **Evidence:** conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-1.md

- [x] **P1.T1: Add the parallel GitHub Actions CI workflow** - covers: FR-1, FR-2, FR-3, FR-5, NFR-1, NFR-2
  - `.github/workflows/ci.yml` triggered by `pull_request` targeting `main`, `push` to `main`, and `workflow_dispatch`; concurrency group cancels superseded runs; top-level `permissions: contents: read`.
  - `verify` job: `ubuntu-latest`, Node from `.nvmrc`, pnpm from `packageManager`, pnpm store cache, `pnpm install --frozen-lockfile`, `pnpm verify`, timeout 15 minutes.
  - `e2e` job: same setup, installs Chromium + WebKit with OS dependencies, runs `pnpm test:e2e`, timeout 15 minutes, uploads `test-results/` with `if: failure()` (7-day retention, unique artifact name).
  - `visual` job: same setup, installs Chromium only with OS dependencies, runs `pnpm test:visual`, timeout 15 minutes, uploads `test-results/` on failure (7-day retention, unique artifact name).
- [x] **P1.T2: Add Workers static-assets config and deploy-artifact tests** - covers: FR-6, NFR-6, NFR-7
  - Add root `wrangler.jsonc` (valid JSON): `name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, no Worker script (`main`).
  - Remove `public/_redirects` and all redirects-based fallback assumptions; rely on Workers `assets.not_found_handling`.
  - Add a Playwright E2E spec that parses `wrangler.jsonc` and asserts name, compatibility date, no Worker script, assets directory and SPA fallback, and verifies built `dist/` artifacts (`index.html`, manifest/icons, service worker, hashed asset paths) and preview responses.
  - Pin exact `wrangler` devDependency `4.173.1` (`>=4.135.0` required for `wrangler preview`), allow esbuild/workerd build scripts in `pnpm-workspace.yaml`, update `pnpm-lock.yaml`, `docs/dependency-licenses.md`, and ignore `.wrangler/`.
  - Validate offline with `pnpm build && pnpm exec wrangler deploy --dry-run` (no deploy).

## Phase 2: Cross-OS Visual Regression Portability

- **Goal:** `pnpm test:visual` passes on both Windows development and Ubuntu CI using a committed Linux-canonical baseline with an explicit, minimal, documented tolerance - and still fails on an intentional visual change.
- **Depends on:** Phase 1
- **Covers:** FR-4, NFR-3, NFR-4, AC-4
- **Touches:** `playwright.config.visual.ts`, `tests/visual/start-screen.spec.ts`, `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** f46d2b6
- **Evidence:** conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md

- [x] **P2.T1: Produce and commit the Linux-canonical visual baseline** - covers: FR-4, NFR-3
  - Generate the start-screen screenshot in a Linux environment matching CI (pinned official Playwright container matching `@playwright/test` 1.66.0, starting/using Docker Desktop if needed) and replace the Windows-captured baseline.
  - Record provenance in phase evidence: container image/platform, Playwright/Node/pnpm versions, and exact regeneration command for the docs.
  - If a Linux environment cannot be obtained, report blocked with evidence rather than committing an unverified baseline.
- [x] **P2.T2: Calibrate and verify the cross-OS comparison tolerance** - covers: FR-4, NFR-4, AC-4
  - Configure an explicit `threshold` and/or `maxDiffPixelRatio` in `playwright.config.visual.ts` (with a short rationale comment) using the smallest values that reliably pass Windows against the Linux baseline; keep exact matching if outputs are identical.
  - Ensure the spec waits for fonts and animations deterministically before capture.
  - Negative check: temporarily change a visible design token, confirm the visual test fails, then restore; record both passes and the negative check in evidence.
  - Do not exceed a small tolerance (target <= 0.5% differing pixels); any larger value needs recorded justification in the evidence and the Phase 3 runbook.

## Phase 3: Deployment Runbook, Docs Sync, and Live Production Baseline

- **Goal:** The deployment/CI/rollback knowledge is documented against the real live setup, stale caveats are removed, Conductor docs are synced, local gates pass, and the public repo plus production URL are verified.
- **Depends on:** Phase 1, Phase 2; live GitHub repository and Cloudflare Workers Builds production setup owned by user/tower
- **Covers:** FR-7, FR-8, FR-9, FR-10 (runbook), FR-11, NFR-5, NFR-6, AC-6, AC-7, AC-8 (production portion), AC-9 (runbook), AC-10, AC-11
- **Touches:** `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, `conductor/workflow.md`
- **Verification:** `pnpm verify:full`, `pnpm build && pnpm exec wrangler deploy --dry-run`, markdown link check, and read-only live checks (`gh repo view`, production URL HTTP 200 + start-screen content)
- **Status:** verified
- **Result:** verified
- **Checkpoint:** fd16a76 (initial runbook; Workers Builds rewrite finalized in Phase 4)
- **Evidence:** conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-3.md

- [x] **P3.T1: Write the deployment and operations runbook** - covers: FR-7, FR-9, FR-10, FR-11, NFR-5
  - Create `docs/deployment.md` with: prerequisites; GitHub repo + remote setup; CI workflow overview, triggers, jobs, failure artifacts, and local equivalents; Workers Builds dashboard settings table (Worker `little-library` static-assets, production branch `main`, root directory blank, build `pnpm build`, deploy `pnpm exec wrangler deploy`, preview `pnpm exec wrangler preview`, preview builds enabled, Workers Builds image defaults Node `24.22.1` / `.nvmrc` `24` / pnpm `12.21.0` from `packageManager`, no `NODE_VERSION`/`PNPM_VERSION` build vars, authoritative production URL `https://little-library.ansyar.dev/`); local offline `wrangler deploy --dry-run` validation; visual-baseline regeneration command and tolerance policy; PR preview flow via Worker Previews and Cloudflare-reported preview URLs only; SPA fallback via `assets.not_found_handling`; branch protection settings and `gh api` commands (Workers build/preview verified manually at merge gate); rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`; post-merge production verification checklist; troubleshooting including production manually uploaded before Git connection and first Workers Build for PR #1 failed.
- [x] **P3.T2: Update README and sync Conductor documentation** - covers: FR-7, NFR-5, AC-6
  - README: add a short CI/deployment section linking `docs/deployment.md`; replace the "no CI workflow, deployment configuration or remote setup" caveat with current state; mention the visual baseline policy/regeneration docs location and Workers Builds config; keep existing pre-alpha scope honest.
  - `conductor/tech-stack.md`: hosting/testing section reflects live GitHub + Cloudflare Workers Builds setup, CI commands, and the authoritative production URL `https://little-library.ansyar.dev/`.
  - `conductor/workflow.md` `Deployment` section: reflects CI workflow, branch protection, preview deploy verification, post-merge production smoke, and rollback runbook pointer.
  - Check all relative Markdown links resolve.
- [x] **P3.T3: Run integrated verification and record live baseline evidence** - covers: FR-8, FR-9, FR-11, NFR-4, NFR-5, NFR-6, AC-7, AC-8 (production), AC-11
  - Run `pnpm verify` and `pnpm verify:full`; confirm coverage gate and visual negative check remain valid.
  - Read-only live checks: `gh repo view mansyar/little-library` (public, default branch `main`, origin matches); request the authoritative production URL `https://little-library.ansyar.dev/` and confirm HTTP 200 plus Little Library start-screen content and successful asset responses.
  - Confirm no secrets, `dist/`, `.wrangler/`, `test-results/`, or Playwright reports are staged/committed; link check passes; record all outputs in phase evidence.

## Phase 4: Cloudflare Workers Builds Platform Correction (Rework)

- **Goal:** Replace all earlier Cloudflare Pages assumptions with the live Cloudflare Workers Builds static-assets Worker setup: root `wrangler.jsonc` (including the required top-level `previews: {}` block for Worker Previews), exact-pinned Wrangler, updated deploy-artifact tests, rewritten deployment docs/README/Conductor docs, refreshed spec/plan/ACs/evidence, and local validation including offline `wrangler deploy --dry-run`.
- **Depends on:** Phase 1, Phase 2, Phase 3; user/tower-approved platform correction on 2026-12-15
- **Covers:** FR-6, FR-7, FR-9, FR-11, NFR-3, NFR-5, NFR-6, NFR-7, AC-5, AC-6, AC-8, AC-10, AC-11
- **Touches:** `wrangler.jsonc`, `public/_redirects` (removed), `tests/e2e/deploy-artifacts.spec.ts`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `docs/dependency-licenses.md`, `.gitignore`, `.oxfmtrc.json`, `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `conductor/archive/20261215-github-remote-cloudflare-pages/**`, `conductor/tracks.md`
- **Verification:** `pnpm build`, `pnpm exec wrangler deploy --dry-run`, `pnpm verify:full`, markdown link check, read-only live repo/production checks, forbidden-host grep
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 6a4e01b (initial correction `58a54c0`; Worker Previews follow-up P4.T4 after build-log finding)
- **Evidence:** conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md

- [x] **P4.T1: Add Workers Builds static-assets config and remove redirect fallback** - covers: FR-6, NFR-6, NFR-7
  - Add valid root `wrangler.jsonc` with Worker `little-library`, compatibility date `2026-12-15`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}` required by `wrangler preview` (assets and compatibility settings stay top-level), and no Worker script.
  - Pin exact `wrangler` devDependency `>=4.135.0` (4.173.1), update lockfile, allow required build scripts, update dependency licences, ignore `.wrangler/`.
  - Remove `public/_redirects`; rewrite `tests/e2e/deploy-artifacts.spec.ts` to assert the Workers config and required `dist/` artifacts without Pages-only assumptions.
- [x] **P4.T2: Rewrite deployment docs and project docs for Workers Builds** - covers: FR-7, NFR-5, AC-6
  - Rewrite `docs/deployment.md` for Workers Builds dashboard settings, toolchain defaults, local `wrangler deploy --dry-run`, Worker Preview flow including the required top-level `wrangler.jsonc` `previews` block, `assets.not_found_handling` SPA fallback, Version History/Deployments rollback and `wrangler deployments`/`versions`, branch protection script, post-merge production smoke at `https://little-library.ansyar.dev/`, and platform history (manual upload before Git connection; first PR #1 Workers Build failed; next push triggers new build).
  - Rewrite `README.md`, `conductor/tech-stack.md`, and `conductor/workflow.md` for Workers Builds; never mention any default Pages hostname or guessed project/hostname.
- [x] **P4.T3: Validate locally, refresh evidence, review, and push rework** - covers: FR-9, FR-11, NFR-3, NFR-4, AC-5, AC-8, AC-10, AC-11
  - Run `pnpm build`, `pnpm exec wrangler deploy --dry-run` (offline validation; do not deploy), and `pnpm verify:full`; check markdown links, forbidden hosts, and read-only live production/repo checks.
  - Update spec/plan/ACs, phase evidence, integrated evidence, review artifact, metadata, and archived PR body; rerun `conductor-review` for changed code/docs; fix findings within allowed rounds.
  - Push commits and report awaiting-merge with the new head for PR https://github.com/mansyar/little-library/pull/1.
- [x] **P4.T4: Fix Worker Previews configuration after build-log finding** - covers: FR-6, FR-7, NFR-7, AC-5, AC-6, AC-8, AC-11
  - Build `8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at head `19b69e3` succeeded install, `pnpm run build` and `dist` output, but `npx wrangler preview` failed with a missing `previews` block. Add top-level `"previews": {}` to `wrangler.jsonc` (empty valid; keep `assets`/`compatibility_date` top-level), assert it in `tests/e2e/deploy-artifacts.spec.ts`, document it in `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, and `conductor/workflow.md`, and refresh phase-4/integrated evidence with the finding and fix.
