# Phase 1 Verification — CI Workflow and SPA Fallback Artifact

- **Track:** 20261215-github-remote-cloudflare-pages
- **Phase:** 1 — CI Workflow and SPA Fallback Artifact
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `7811a02714db8ce3ebe917972a763c2fea45ab7b`
- **Head commit (tested):** `c20a27a64487223b80cb9b80ec4e04484e2d3373` (task commits `3d60ff3`, `c20a27a`)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| static | `pnpm verify:full` (first run) | 1 | `oxfmt --check .` flagged formatting in `tests/e2e/deploy-artifacts.spec.ts`; fixed with `pnpm exec oxfmt tests/e2e/deploy-artifacts.spec.ts`. |
| static | `pnpm verify:full` (retry 1) | 0 | `pnpm verify` passed: format check, oxlint, svelte-check (0 errors/warnings), Vitest 22/22 with coverage 98.36% statements / 94.95% branches, asset validation 5/5, Vite build. |
| e2e | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 20 passed, 2 skipped (Chromium-only service-worker checks skipped on WebKit), including both new deploy-artifact tests on Chromium and WebKit. |
| a11y | `pnpm test:e2e` axe assertions (inside `pnpm verify:full`) | 0 | Existing axe checks passed on Chromium and WebKit. |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 1 passed (Chromium start-screen baseline). |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Workflow triggers on PRs to `main`, pushes to `main`, and `workflow_dispatch`; cancels superseded runs; read-only permissions; defines `verify`, `e2e`, and `visual` jobs with 15-minute timeouts. | `.github/workflows/ci.yml`: `pull_request`/`push` on `main`, `workflow_dispatch`, `permissions: contents: read`, concurrency group with `cancel-in-progress: true`, three jobs on `ubuntu-latest` with `timeout-minutes: 15`. | pass |
| AC-3 | Failing browser jobs upload Playwright diagnostics with 7-day retention and unique artifact names. | `.github/workflows/ci.yml`: `if: failure()` steps use `actions/upload-artifact@v5` with `path: test-results/`, `retention-days: 7`, unique names `playwright-e2e-${{ github.run_id }}-${{ github.run_attempt }}` and `playwright-visual-${{ github.run_id }}-${{ github.run_attempt }}`. Live red-run verification deferred to CI execution. | pass (configuration review) |
| AC-5 (build-artifact portion) | `dist/_redirects` exists after `pnpm build` containing `/* /index.html 200`, asserted by an automated test; built asset paths preserved. | `public/_redirects`; `dist/_redirects` contained `/* /index.html 200` after build; `tests/e2e/deploy-artifacts.spec.ts` passed on Chromium and WebKit, asserting the rule, manifest icons, `sw.js`, built asset existence and HTTP 200s, and a 200 deep-link response. | pass |
| NFR-6 | No generated artifacts committed. | `git status -s` showed only the intended new files; `dist/`, `test-results/` remain ignored. | pass |

## Evidence Paths

- `.github/workflows/ci.yml`
- `public/_redirects`
- `tests/e2e/deploy-artifacts.spec.ts`

## Deviations

None.

## Notes

- `pnpm/action-setup@v4` picks up the pnpm version from `packageManager`; `actions/setup-node@v5` uses `node-version-file: .nvmrc` with `cache: pnpm`.
- No repository secrets, write permissions, or untrusted PR input in `run:` commands.
- Workflow uses only `actions/*` and `pnpm/action-setup`.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass — format check, oxlint, svelte-check (0 errors/warnings), Vitest 22/22 (98.36% statements / 94.95% branches), asset validation 5/5, Vite build (including `dist/_redirects`), E2E 20 passed / 2 skipped (Chromium + WebKit), visual 1 passed (Chromium).
- **Reviewed:** `.github/workflows/ci.yml` (triggers, read-only permissions, concurrency cancel, 15-minute timeouts, three parallel jobs, failure artifact upload), `public/_redirects` (`/* /index.html 200`), `tests/e2e/deploy-artifacts.spec.ts` (fallback rule, PWA artifacts, built asset paths, deep-link response). No files outside Touches; tree clean after verification.
