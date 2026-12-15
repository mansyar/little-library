# Connect the GitHub Remote and Cloudflare Pages Project with PR Previews and Production Deploys - Implementation Plan

> **Branch:** `chore/20261215-github-remote-cloudflare-pages`
> **Base:** `main` @ `9466ed3cc6542802a3977bab07acd3fba440504e`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: CI Workflow and SPA Fallback Artifact

- **Goal:** Pull requests, pushes to `main`, and manual runs execute three parallel GitHub Actions jobs (`verify`, `e2e`, `visual`), and the production build contains the SPA fallback rule with automated test coverage.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-5, FR-6, NFR-1, NFR-2, NFR-6, AC-1, AC-3, AC-5 (build-artifact portion)
- **Touches:** `.github/workflows/ci.yml`, `public/_redirects`, `tests/e2e/deploy-artifacts.spec.ts`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 9404588
- **Evidence:** conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-1.md

- [x] **P1.T1: Add the parallel GitHub Actions CI workflow** - covers: FR-1, FR-2, FR-3, FR-5, NFR-1, NFR-2
  - `.github/workflows/ci.yml` triggered by `pull_request` targeting `main`, `push` to `main`, and `workflow_dispatch`; concurrency group cancels superseded runs; top-level `permissions: contents: read`.
  - `verify` job: `ubuntu-latest`, Node from `.nvmrc`, pnpm from `packageManager`, pnpm store cache, `pnpm install --frozen-lockfile`, `pnpm verify`, timeout 15 minutes.
  - `e2e` job: same setup, installs Chromium + WebKit with OS dependencies, runs `pnpm test:e2e`, timeout 15 minutes, uploads `test-results/` with `if: failure()` (7-day retention, unique artifact name).
  - `visual` job: same setup, installs Chromium only with OS dependencies, runs `pnpm test:visual`, timeout 15 minutes, uploads `test-results/` on failure (7-day retention, unique artifact name).
- [x] **P1.T2: Add the SPA fallback file and deploy-artifact test** - covers: FR-6, NFR-6
  - Add `public/_redirects` containing `/* /index.html 200`.
  - Add a Playwright E2E spec that reads the built `dist/` output and asserts `_redirects` carries the fallback rule and still-present PWA artifacts (manifest, service worker, icons) were emitted by the build.
  - Confirm the rule does not break built asset paths.

## Phase 2: Cross-OS Visual Regression Portability

- **Goal:** `pnpm test:visual` passes on both Windows development and Ubuntu CI using a committed Linux-canonical baseline with an explicit, minimal, documented tolerance - and still fails on an intentional visual change.
- **Depends on:** Phase 1
- **Covers:** FR-4, NFR-3, NFR-4, AC-4
- **Touches:** `playwright.config.visual.ts`, `tests/visual/start-screen.spec.ts`, `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png`
- **Verification:** `pnpm verify:full`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** f46d2b6
- **Evidence:** conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-2.md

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
- **Depends on:** Phase 1, Phase 2; live GitHub repository and Cloudflare Pages production deployment completed during pre-launch setup (tower + human, before implementation starts)
- **Covers:** FR-7, FR-8, FR-9, FR-10 (runbook), FR-11, NFR-5, NFR-6, AC-6, AC-7, AC-8 (production portion), AC-9 (runbook), AC-10, AC-11
- **Touches:** `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, `conductor/workflow.md`
- **Verification:** `pnpm verify:full`, markdown link check, and read-only live checks (`gh repo view`, production URL HTTP 200 + start-screen content)
- **Status:** verified
- **Result:** verified
- **Checkpoint:** fd16a76
- **Evidence:** conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-3.md

- [x] **P3.T1: Write the deployment and operations runbook** - covers: FR-7, FR-9, FR-10, FR-11, NFR-5
  - Create `docs/deployment.md` with: prerequisites; GitHub repo + remote setup; CI workflow overview, triggers, jobs, failure artifacts, and local equivalents; Cloudflare Pages dashboard settings table (Git integration, authoritative production URL `https://little-library.ansyar.dev/`, production branch `main`, build `pnpm build`, output `dist`, root `/`, no framework preset, `NODE_VERSION` and `PNPM_VERSION=12.21.0` for **both** Production and Preview, preview deployments enabled; no default Pages hostname documented or guessed); visual-baseline regeneration command and tolerance policy; PR preview flow and how to locate preview URLs; `_redirects` SPA fallback rationale; branch protection settings and `gh api` commands; rollback via Cloudflare deployment history; post-merge production verification checklist; troubleshooting (v3 Node/pnpm defaults, per-environment variables, preview propagation delay, SPA rewrite vs assets, Git-integration cannot switch to Direct Upload, Workers Builds note).
- [x] **P3.T2: Update README and sync Conductor documentation** - covers: FR-7, NFR-5, AC-6
  - README: add a short CI/deployment section linking `docs/deployment.md`; replace the "no CI workflow, deployment configuration or remote setup" caveat with current state; mention the visual baseline policy/regeneration docs location; keep existing pre-alpha scope honest.
  - `conductor/tech-stack.md`: hosting/testing section reflects live GitHub + Cloudflare Pages setup, CI commands, and the authoritative production URL `https://little-library.ansyar.dev/`.
  - `conductor/workflow.md` `Deployment` section: reflects CI workflow, branch protection, preview deploy verification, post-merge production smoke, and rollback runbook pointer.
  - Check all relative Markdown links resolve.
- [x] **P3.T3: Run integrated verification and record live baseline evidence** - covers: FR-8, FR-9, FR-11, NFR-4, NFR-5, NFR-6, AC-7, AC-8 (production), AC-11
  - Run `pnpm verify` and `pnpm verify:full`; confirm coverage gate and visual negative check remain valid.
  - Read-only live checks: `gh repo view mansyar/little-library` (public, default branch `main`, origin matches); request the authoritative production URL `https://little-library.ansyar.dev/` and confirm HTTP 200 plus Little Library start-screen content and successful asset responses.
  - Confirm no secrets, `dist/`, `test-results/`, or Playwright reports are staged/committed; link check passes; record all outputs in phase evidence.
