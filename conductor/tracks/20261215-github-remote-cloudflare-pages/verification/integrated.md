# Integrated Verification — 20261215-github-remote-cloudflare-pages

- **Track:** Connect the GitHub Remote and Cloudflare Pages Project with PR Previews and Production Deploys
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `9466ed3cc6542802a3977bab07acd3fba440504e` (`main`)
- **Verified head:** `6da78b0` (all three phases complete); re-verified after review fixes at `b57fb1e` (`pnpm verify:full` exit 0, same results)
- **Result:** pass (local and live-production checks); live PR preview, CI checks on the PR, branch protection, merge, and post-merge production smoke are deferred to the tower merge gate.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format | `pnpm format:check` (via `pnpm verify:full`) | 0 | All 33 matched files formatted |
| Lint | `pnpm lint` (via `pnpm verify:full`) | 0 | oxlint clean |
| Types | `pnpm check` (via `pnpm verify:full`) | 0 | svelte-check 0 errors, 0 warnings |
| Unit/coverage | `pnpm test:coverage` (via `pnpm verify:full`) | 0 | 22/22 tests; 98.36% statements, 94.95% branches, 100% functions, 98.32% lines |
| Assets | `pnpm validate:assets` (via `pnpm verify:full`) | 0 | 5/5 checks OK (tokens, manifest, icons, fonts, licenses) |
| Build | `pnpm build` (via `pnpm verify:full`) | 0 | Vite build + PWA 14 precache entries; `dist/_redirects` emitted |
| E2E | `pnpm test:e2e` (via `pnpm verify:full`) | 0 | 20 passed / 2 skipped (Chromium + WebKit); axe and deploy-artifact checks green |
| Visual | `pnpm test:visual` (via `pnpm verify:full`) | 0 | 1 passed (Chromium, Windows) against the Linux-canonical baseline |
| Markdown links | Node relative-link and heading-anchor check across `README.md`, `docs/deployment.md`, `conductor/tech-stack.md`, `conductor/workflow.md` | 0 | 14 relative links across 4 files, 0 broken |
| Live repo | `gh repo view mansyar/little-library --json ...`; `git remote get-url origin`; `git ls-remote origin refs/heads/main` | 0 | Public repo `mansyar/little-library`, default branch `main`, `origin` matches, remote `main` = `9466ed3cc6542802a3977bab07acd3fba440504e` |
| Live production | `curl.exe` against `https://little-library.ansyar.dev/` | 0 | Root HTTP 200 `text/html` with `<title>Little Library</title>`; `/assets/index-C5cE-dI4.js` 200, `/assets/index-6E8eGD72.css` 200, `/manifest.webmanifest` 200, `/some/unknown/deep-link` 200 HTML, JS bundle contains `Little Library` and `A quiet corner for stories.` |
| Forbidden host check | `git grep -n -i` for default Pages hostnames in tracked files | 1 | No default Pages hostname or guessed project name anywhere |
| Artifact/secret check | `git ls-files` generated-artifact pattern scan; `git status --short` | 0 | No tracked `dist/`, `test-results/`, `playwright-report/`, `blob-report/`, `coverage/`, or `.env*`; working tree clean |

## Acceptance criteria status

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Workflow triggers PRs to `main`, pushes to `main`, manual dispatch; concurrency cancel; read-only permissions; `verify`, `e2e`, `visual` jobs with timeouts. | `.github/workflows/ci.yml`; `verification/phase-1.md` | pass |
| AC-2 | PR checks show `verify`, `e2e`, `visual` green with expected commands on Chromium + WebKit. | Local `pnpm verify:full` passes; PR CI deferred to tower merge gate. | pending merge gate |
| AC-3 | Failing browser job uploads Playwright diagnostics (7-day retention, unique names); final state green. | `ci.yml` upload steps; `verification/phase-1.md` | pass (config reviewed; temporary red-run optional) |
| AC-4 | Linux-canonical baseline; visual passes on Windows and Ubuntu CI; explicit tolerance; token-change negative check fails. | `playwright.config.visual.ts` (`threshold: 0.2`, `maxDiffPixelRatio: 0.002`); `verification/phase-2.md` (Windows diff 0.157%, negative check 0.28% failed then restored) | pass locally; Ubuntu CI at merge gate |
| AC-5 | `dist/_redirects` contains `/* /index.html 200` and is tested; live deep link 200 and static assets 200. | `public/_redirects`; `tests/e2e/deploy-artifacts.spec.ts`; production deep-link check above | pass for production; preview URL deferred to merge gate |
| AC-6 | `docs/deployment.md` contains all FR-7 sections/settings; README linked and caveat removed; Conductor docs consistent; links resolve. | `docs/deployment.md`; `README.md`; `conductor/tech-stack.md`; `conductor/workflow.md`; link check above | pass |
| AC-7 | Public repo `mansyar/little-library`, default branch `main`, `origin` matches; `main` and track branch pushed/tracked. | Live repo check above; branch push/PR at merge gate | pass for repo setup; push pending PR creation |
| AC-8 | Cloudflare Pages connected to the repo, production branch `main`, previews enabled; authoritative production URL 200 with start screen and no console errors; PR preview URL same; both recorded. | Live production check above; `verification/phase-3.md`; `docs/deployment.md` records `https://little-library.ansyar.dev/`; PR preview/console check and preview URL recording deferred to merge gate | pass for production HTTP/content; browser console + preview at merge gate |
| AC-9 | Branch protection on `main` (required `verify`, `e2e`, `visual`; no force pushes/deletions; no required approving review), applied with user approval. | Runbook documents settings and `gh api` commands; not applied by implementation | deferred to tower merge gate |
| AC-10 | Evidence records production deploy on connection and PR preview before merge; runbook has post-merge checklist. | `verification/phase-3.md` production baseline; `docs/deployment.md` post-merge checklist; PR preview deferred to merge gate | production pass; preview/merge gate pending |
| AC-11 | Local `pnpm verify` and `pnpm verify:full` pass after all changes; no secrets, `dist/`, or `test-results/` committed. | `pnpm verify:full` exit 0 at `6da78b0`; artifact/secret check above | pass |

## Evidence index

- `conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-1.md`
- `conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-2.md`
- `conductor/tracks/20261215-github-remote-cloudflare-pages/verification/phase-3.md`

## Post-review verification rerun

After review fix Round 1 (`b57fb1e`: `docs/deployment.md` prerequisite wording and `tests/e2e/deploy-artifacts.spec.ts` clarifying comment), `pnpm verify:full` was rerun on the same code tree and exited 0 with identical results (format, lint, svelte-check, Vitest 22/22 coverage 98.36%/94.95%, assets 5/5, build, E2E 20 passed/2 skipped, visual 1 passed). Evidence: `verification/phase-R1.md`.

## Deferred to the tower merge gate

- Push the track branch and open the PR; verify `verify`, `e2e`, and `visual` CI checks on the PR.
- Verify the Cloudflare-reported PR preview URL (HTTP 200 start screen, deep-link 200, assets 200, no console errors).
- Apply `main` branch protection after the first green CI run with user approval.
- Merge, then run the post-merge production verification checklist against `https://little-library.ansyar.dev/`.
