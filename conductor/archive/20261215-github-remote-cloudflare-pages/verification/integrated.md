# Integrated Verification — 20261215-github-remote-cloudflare-pages

- **Track:** Connect the GitHub Remote and Cloudflare Workers Builds with PR Previews and Production Deploys
- **Date:** 2026-12-16
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `9466ed3cc6542802a3977bab07acd3fba440504e` (`main`)
- **Verified code/docs head:** `6a4e01b` (Workers Builds correction at `58a54c0` plus required Worker Previews block fix after build-log finding at `19b69e3`; rework started from archived completion `cc90b8d`)
- **Result:** pass for local gates, offline Worker validation, Worker Previews config assertion, and live production; dashboard settings, Workers Builds PR check/preview verification, branch protection, merge, and post-merge production smoke are deferred to the tower/user merge gate.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| dependency/toolchain | `pnpm add -D --save-exact wrangler@4.173.1`; `pnpm approve-builds --all`; `pnpm install --frozen-lockfile` | 0 | Exact-pinned Wrangler `4.173.1` (`>=4.135.0` for `wrangler preview`); `esbuild` and `workerd` build scripts allowed in `pnpm-workspace.yaml`; frozen lockfile install passes; licence recorded (`MIT OR Apache-2.0`). |
| format | `pnpm format:check` (via `pnpm verify:full`) | 0 | All matched files formatted (33 files); `wrangler.jsonc` excluded from oxfmt so it remains strict JSON. |
| lint/types | `pnpm lint`, `pnpm check` (via `pnpm verify:full`) | 0 | oxlint clean; svelte-check 0 errors / 0 warnings. |
| unit/coverage | `pnpm test:coverage` (via `pnpm verify:full`) | 0 | 22/22 tests; 98.36% statements, 94.95% branches, 100% functions, 98.32% lines. |
| assets/build | `pnpm validate:assets`, `pnpm build` (via `pnpm verify:full`) | 0 | Asset validation 5/5; Vite build + PWA 14 precache entries; emits `index.html`, manifest, `registerSW.js`, `sw.js`, icons and hashed assets; no `_redirects`. |
| offline Worker config | `pnpm exec wrangler deploy --dry-run` | 0 | Wrangler `4.173.1` accepts `wrangler.jsonc` including top-level `"previews": {}`, reads 20 files from `dist` (0.37 KiB), and prints dry-run exit without uploading or deploying. It does not run `wrangler preview`, so the E2E deploy-artifact test asserts the block. |
| build-log finding | tower-supplied Workers Builds log for build `8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at head `19b69e3`; Cloudflare Worker Previews configuration docs fetch; local Wrangler `4.173.1` source check | — | Install, `pnpm run build` and `dist` succeeded; `npx wrangler preview` failed with missing `previews` block. Docs confirm top-level `"previews": {}` is required and may be empty while `assets`/`compatibility_date` stay top-level; Wrangler bundle contains matching error. Fixed in `6a4e01b` and covered by test assertion. |
| E2E/a11y | `pnpm test:e2e` (via `pnpm verify:full`) | 0 | 20 passed / 2 skipped (Chromium-only service-worker checks skipped on WebKit); `deploy-artifacts` passes on Chromium + WebKit, asserting `wrangler.jsonc` fields including `previews: {}`/no `main`, required `dist/` artifacts, built asset paths and preview deep-link response. |
| visual | `pnpm test:visual` (via `pnpm verify:full`) | 0 | 1 passed (Chromium against Linux-canonical baseline; tolerance 0.2%, negative token check 0.28% failed then restored). |
| markdown links | read-only Node link/anchor checker over changed and archive docs | 0 | 23 relative links across 12 files, 0 broken. |
| forbidden host | `git grep -n -i -F` for the Pages domain suffix (exact pattern recorded in command history) and URL-scoped `git grep -n -i -E 'https?://[^ ]*pages\.dev'` over tracked files | 1 (no matches) | No default Pages hostname or guessed project hostname/URL is mentioned as a host in tracked files; the only production URL is `https://little-library.ansyar.dev/`. |
| live repo/PR | `gh repo view mansyar/little-library`; `git ls-remote origin refs/heads/main`; `gh pr view 1 --json state,headRefOid,statusCheckRollup` | 0 | Public repo, default branch `main` at `9466ed3cc6542802a3977bab07acd3fba440504e`, `origin` matches. PR #1 OPEN at pre-rework head `cc90b8d`: Actions `verify`, `e2e`, `visual` succeeded; `Workers Builds: little-library` failed (build `5f924340-e66d-497f-9a49-f5c7b7b42728`), matching the tower correction. |
| live production | `curl.exe` against `https://little-library.ansyar.dev/` | 0 | Root `200 text/html` title `Little Library`; `/assets/index-C5cE-dI4.js` `200 text/javascript` containing `Little Library` and `A quiet corner for stories.`; `/manifest.webmanifest` `200 application/manifest+json`; `/some/unknown/deep-link` `200 text/html`. |
| artifacts/secrets | `git ls-files` generated-artifact scan; `git status --short`; diff secret scan | 0 | No tracked `dist/`, `.wrangler/`, `test-results/`, `playwright-report/`, `coverage/`, or `.env*`; no secrets. |

## Acceptance criteria status

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | CI workflow triggers PRs to `main`, pushes to `main`, manual dispatch; concurrency cancel; read-only permissions; parallel `verify`, `e2e`, `visual` jobs with timeouts. | `.github/workflows/ci.yml`; `verification/phase-1.md` | pass |
| AC-2 | PR checks show `verify`, `e2e`, `visual` green with expected commands on Chromium + WebKit. | Local `pnpm verify:full` passes; PR #1 checks green at old head; new head checks at tower merge gate. | local pass; PR head at merge gate |
| AC-3 | Failing browser jobs upload Playwright diagnostics (7-day retention, unique names); final state green. | `.github/workflows/ci.yml` upload steps; `verification/phase-1.md` | pass (configuration review) |
| AC-4 | Linux-canonical baseline; visual passes Windows and Ubuntu CI; explicit tolerance; token-change negative check fails. | `playwright.config.visual.ts`; `verification/phase-2.md` | pass locally; Ubuntu CI at merge gate |
| AC-5 | Root `wrangler.jsonc` is valid JSON with `name: "little-library"`, `compatibility_date: "2026-12-15"`, `assets.directory: "./dist"`, `assets.not_found_handling: "single-page-application"`, top-level `"previews": {}`, no `main`; `public/_redirects` removed; tests assert config (including `previews: {}`) and required `dist/` artifacts; deep link 200. | `wrangler.jsonc`; `tests/e2e/deploy-artifacts.spec.ts`; production deep-link check above; preview deep-link at merge gate | pass locally/production; preview at merge gate |
| AC-6 | `docs/deployment.md` covers Workers Builds settings/toolchain, SPA fallback via `assets.not_found_handling`, required top-level `wrangler.jsonc` `previews` block, preview flow via Worker Previews and Cloudflare-reported URLs only, rollback via Version History/Deployments and `wrangler deployments`/`versions`, branch protection script (`verify`, `e2e`, `visual`; Workers build/preview manual at merge gate), post-merge production smoke at `https://little-library.ansyar.dev/`, and platform history; README/Conductor docs synced; links resolve. | `docs/deployment.md`; `README.md`; `conductor/tech-stack.md`; `conductor/workflow.md`; link check above | pass |
| AC-7 | Public repo `mansyar/little-library`, default branch `main`, `origin` matches; branch pushed/tracked. | Live repo check above; rework commits pushed before reporting awaiting-merge | pass for repo; new head push at PR update |
| AC-8 | Workers Builds Git-connected with production branch `main`, root blank, build/deploy/preview commands, preview builds enabled, toolchain defaults (Node `24.22.1` reading `.nvmrc` `24`, pnpm `12.21.0` from `packageManager`, no `NODE_VERSION`/`PNPM_VERSION`); required `wrangler.jsonc` `previews` block present; authoritative production URL 200 start screen; PR preview URL from Cloudflare report verified. | Live production checks above; dashboard settings documented and owned by user/tower; first PR #1 Workers Build failed; later build `8a06a81d-f7cd-4ccf-95bc-fc94f3c7d4ae` at `19b69e3` succeeded build/dist but failed preview on missing `previews` block, fixed in `6a4e01b`; next push triggers new build; PR preview/console/check deferred to merge gate | production pass; build/preview at merge gate |
| AC-9 | Branch protection on `main` requires `verify`, `e2e`, `visual`; no force pushes/deletions; no required approving review; applied with user approval; Workers build/preview verified manually at merge gate. | `docs/deployment.md` branch protection script; not applied by implementation | deferred to merge gate |
| AC-10 | Production deployment baseline recorded; post-merge checklist in runbook; PR preview record at merge gate. | `verification/phase-3.md` / `phase-4.md`; `docs/deployment.md` checklist and rollback | production pass; preview/merge gate pending |
| AC-11 | Local `pnpm verify`, `pnpm verify:full`, `pnpm build` and offline `wrangler deploy --dry-run` pass; no secrets, `dist/`, `.wrangler/`, or `test-results/` committed. | Commands above; artifact/secret scan clean | pass |
| NFR-1 | Parallel CI jobs, pnpm cache, concurrency cancellation, 15-minute timeouts. | `.github/workflows/ci.yml` | pass |
| NFR-2 | Read-only CI permissions, no secrets, no untrusted PR input in `run:`. | `.github/workflows/ci.yml` | pass |
| NFR-3 | Node 24 / pnpm 12.21.0 toolchain consistency; Workers Builds image defaults and `.nvmrc`/`packageManager` documented without build variables. | `docs/deployment.md`; `README.md`; `conductor/tech-stack.md` | pass |
| NFR-4 | Local verify scripts unchanged; axe across both engines. | `pnpm verify:full` exit 0 | pass |
| NFR-5 | Docs synced, links resolve, only authoritative production URL, no guessed hostnames. | link check; forbidden-host grep | pass |
| NFR-6 | Generated outputs ignored and untracked (including `.wrangler/`). | `.gitignore`; artifact scan | pass |
| NFR-7 | Root `wrangler.jsonc` static-assets Worker config, no Worker script, no `_redirects`, required top-level `previews: {}` block for `wrangler preview`, no runtime env vars; exact-pinned Wrangler `>=4.135.0`. | `wrangler.jsonc`; `package.json`; `docs/deployment.md`; deploy-artifact test assertion | pass |

## Evidence index

- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-1.md`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-3.md`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-R1.md`

## Deferred to the tower/user merge gate

- Confirm Workers Builds dashboard settings match the runbook and trigger a new Workers Build by pushing the rework + `previews`-block fix commits; verify the production deploy/build and Worker Preview build from Cloudflare-reported status (logs may be inaccessible via API 403). The build at `19b69e3` reached preview and failed only on the missing `previews` block; `6a4e01b` adds `"previews": {}` and test coverage.
- Verify the Cloudflare-reported Worker Preview URL for PR #1 (start screen, assets, deep-link 200, no console errors); never guess a preview hostname.
- Push the rework head to PR #1, verify `verify`, `e2e`, `visual` checks on the PR head, and verify the Workers Build/preview manually.
- Apply `main` branch protection after first green PR CI with user approval.
- Merge, then run the post-merge production verification checklist against `https://little-library.ansyar.dev/`.
