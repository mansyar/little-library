# Phase 3 Verification — Deployment Runbook, Docs Sync, and Live Production Baseline

- **Track:** 20261215-github-remote-cloudflare-pages — Connect the GitHub Remote and Cloudflare Workers Builds with PR Previews and Production Deploys
- **Phase:** 3 — Deployment Runbook, Docs Sync, and Live Production Baseline
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `61019de9301c96f9be4dfc29cdb47723cc30b871`
- **Head commit (tested, after Phase 4 rework):** `58a54c0` (original checkpoint `fd16a76` documented the initial runbook; Workers Builds rewrite finalized in Phase 4)
- **Result:** verified (merge-gate items deferred; see Notes)

## Platform Correction Note

Tower decision `action=rework` (user-approved, 2026-12-15) corrected the live platform from Cloudflare Pages to **Cloudflare Workers Builds** for the static-assets Worker `little-library`. Phase 4 rewrote `docs/deployment.md`, `README.md`, `conductor/tech-stack.md`, and `conductor/workflow.md` for Workers Builds: dashboard settings (production branch `main`, root blank, build `pnpm build`, deploy `pnpm exec wrangler deploy`, preview `pnpm exec wrangler preview`, preview builds enabled), Workers Builds image defaults (Node `24.22.1` reading `.nvmrc` `24`; pnpm `12.21.0` from `packageManager`; no `NODE_VERSION`/`PNPM_VERSION`), SPA fallback via `assets.not_found_handling: "single-page-application"`, rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`, and post-merge smoke at the only authoritative production URL `https://little-library.ansyar.dev/`. No default Pages hostname or guessed project hostname is mentioned, guessed, or tested.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| format | `pnpm format:check` | 0 | Clean (33 files); `.oxfmtrc.json` excludes `wrangler.jsonc` so it stays strict JSON. |
| full | `pnpm verify:full` | 0 | `pnpm verify` (oxfmt, oxlint, svelte-check 0/0, Vitest 22/22 coverage 98.36%/94.95%, assets 5/5, Vite build) + E2E 20 passed / 2 skipped (Chromium + WebKit) + visual 1 passed (Chromium). |
| offline Worker validation | `pnpm build && pnpm exec wrangler deploy --dry-run` | 0 | Wrangler `4.173.1` reads `wrangler.jsonc` and 20 files from `dist`; no upload/deploy. |
| links | one-off read-only Node Markdown link/anchor checker over changed and archived docs | 0 | All relative links resolve; count recorded in `verification/integrated.md`. |
| live repo | `gh repo view mansyar/little-library --json nameWithOwner,visibility,defaultBranchRef,url`; `git ls-remote origin refs/heads/main` | 0 | Public repo, default branch `main` at `9466ed3cc6542802a3977bab07acd3fba440504e`, `origin` matches. |
| live production | `curl.exe` against `https://little-library.ansyar.dev/` and assets/deep link | 0 | Root `200 text/html` title `Little Library`; hashed JS `200 text/javascript` containing `Little Library` and `A quiet corner for stories.`; manifest `200 application/manifest+json`; deep link `200 text/html`. |
| live PR status | `gh pr view 1 --repo mansyar/little-library --json state,headRefOid,statusCheckRollup` | 0 | PR #1 OPEN at pre-rework head `cc90b8d`; `verify`, `e2e`, `visual` succeeded; `Workers Builds: little-library` failed (build `5f924340-e66d-497f-9a49-f5c7b7b42728`) before this rework; next push triggers a new build. |
| forbidden host | `git grep -n -i -F` for the Pages domain suffix (exact pattern recorded in command history) and URL-scoped `git grep -n -i -E 'https?://[^ ]*pages\.dev'` over tracked files | 1 (no matches) | No default Pages hostname or guessed project hostname/URL is mentioned as a host anywhere; the only production URL is `https://little-library.ansyar.dev/`. |
| artifacts/secrets | `git status --short`; tracked artifact scan; pattern scan | 0 | Working tree clean at verification; no tracked `dist/`, `.wrangler/`, `test-results/`, `playwright-report/`, `coverage/`, or `.env*`; no secrets. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-6 | Runbook and docs cover Workers Builds settings/toolchain, SPA fallback config, Worker Preview flow with Cloudflare-reported URLs only, branch protection script (`verify`, `e2e`, `visual`; Workers build/preview manual at merge gate), rollback via Version History/Deployments and `wrangler deployments`/`versions`, post-merge checklist, and platform history (manual upload before Git connection; first PR #1 Workers Build failed). README caveat removed; tech-stack/workflow synced; links resolve. | `docs/deployment.md`; `README.md`; `conductor/tech-stack.md`; `conductor/workflow.md`; link check. | pass |
| AC-7 (public repo / origin portion) | Public repo `mansyar/little-library`, default branch `main`, `origin` matches. | Live output above. | pass; branch push/PR head updated at merge gate |
| AC-8 (production portion) | Authoritative production URL `https://little-library.ansyar.dev/` returns 200 with start-screen content; production URL recorded. | HTTP checks above; URL recorded in runbook and docs. Console-error check, Workers build/preview verification at merge gate. | production HTTP/content pass; build/preview at merge gate |
| AC-10 (runbook/production portion) | Runbook has post-merge checklist; evidence records production baseline; preview record at merge gate. | `docs/deployment.md`; this evidence; live production checks. | pass for production baseline; preview deferred |
| AC-11 | `pnpm verify` and `pnpm verify:full` pass; no secrets/artifacts committed. | Both exit 0; artifact/secret scan clean. | pass |
| NFR-5 | Docs complete and consistent; only authoritative production URL; no guessed hostnames. | Four docs updated; link check; forbidden-host grep. | pass |
| NFR-6 | No generated artifacts committed. | Artifact scan clean; `.wrangler/` ignored. | pass |

## Live Check Output

```text
gh repo view: {"defaultBranchRef":{"name":"main"},"nameWithOwner":"mansyar/little-library","url":"https://github.com/mansyar/little-library","visibility":"PUBLIC"}
origin: https://github.com/mansyar/little-library.git
origin/main: 9466ed3cc6542802a3977bab07acd3fba440504e refs/heads/main
PR #1: OPEN, head cc90b8d7dde215c83cd9ffed584645ece733c38f
checks: verify=SUCCESS, e2e=SUCCESS, visual=SUCCESS, Workers Builds: little-library=FAILURE (build 5f924340-e66d-497f-9a49-f5c7b7b42728)
production root: 200 text/html, title Little Library
production js: /assets/index-C5cE-dI4.js -> 200 text/javascript; bundle has 'Little Library' and 'A quiet corner for stories.'
production manifest: 200 application/manifest+json
production deep link: /some/unknown/deep-link -> 200 text/html
```

## Evidence Paths

- `docs/deployment.md`
- `README.md`
- `conductor/tech-stack.md`
- `conductor/workflow.md`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-3.md`

## Deviations

None for this phase. The initial Pages runbook was superseded by the authorized Phase 4 Workers Builds rewrite.

## Notes

- Deferred to the tower/user merge gate: dashboard setting changes, Workers Builds check and Worker Preview verification (real preview URL only from Cloudflare-reported sources), branch protection with approval, merge, and post-merge production smoke. Branch protection was not applied and no deploy was run from this thread.
- `conductor/product.md` and the older scaffold archive still mention historical Cloudflare Pages wording; product/guideline edits require approval and were not made.

## Primary verification

- **Command:** `pnpm verify:full`; `pnpm build && pnpm exec wrangler deploy --dry-run`
- **Exit code:** 0
- **Result:** pass — all local gates and offline Worker config validation passed on the rework tree; see `verification/phase-4.md` and `verification/integrated.md`.
- **Reviewed:** the four docs, archived spec/plan/evidence, and runbook links; only `https://little-library.ansyar.dev/` is documented as production.
