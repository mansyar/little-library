# Phase 1 Verification — CI Workflow and Workers Static-Assets Deploy Configuration

- **Track:** 20261215-github-remote-cloudflare-pages
- **Phase:** 1 — CI Workflow and Workers Static-Assets Deploy Configuration
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `7811a02714db8ce3ebe917972a763c2fea45ab7b`
- **Head commit (tested, after Phase 4 rework):** `58a54c0` (original checkpoint `9404588` contained the early `_redirects` artifact, superseded by Workers Builds config in Phase 4)
- **Result:** verified

## Platform Correction Note

The initial Phase 1 implementation added `public/_redirects` for Cloudflare Pages. Tower decision `action=rework` (user-approved, 2026-12-15) corrected the live platform to Cloudflare Workers Builds; Phase 4 removed `public/_redirects`, added strict `wrangler.jsonc` and exact-pinned Wrangler, and rewrote the deploy-artifact tests. Current command results and evidence are in `verification/phase-4.md` and `verification/integrated.md`.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| static | `pnpm verify:full` (original run retry 1) | 0 | Format, oxlint, svelte-check 0/0, Vitest 22/22, assets 5/5, Vite build. |
| e2e | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 20 passed / 2 skipped (Chromium + WebKit; Chromium-only service-worker checks skipped on WebKit). |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 1 passed (Chromium start-screen baseline). |
| final rework | `pnpm verify:full`; `pnpm build && pnpm exec wrangler deploy --dry-run` | 0 | Final Workers Builds state verified; see `verification/phase-4.md`. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Workflow triggers on PRs to `main`, pushes to `main`, and `workflow_dispatch`; cancels superseded runs; read-only permissions; defines `verify`, `e2e`, and `visual` jobs with 15-minute timeouts. | `.github/workflows/ci.yml`. | pass |
| AC-3 | Failing browser jobs upload Playwright diagnostics with 7-day retention and unique artifact names. | `.github/workflows/ci.yml` `if: failure()` upload steps with `retention-days: 7` and run/attempt-unique names. | pass (configuration review) |
| AC-5 (build-artifact portion) | Root `wrangler.jsonc` is valid JSON with name, compatibility date, static-assets directory and SPA fallback, no Worker script; `public/_redirects` removed; automated tests assert config and required `dist/` artifacts; deep link 200. | `wrangler.jsonc`; `tests/e2e/deploy-artifacts.spec.ts` (passes Chromium + WebKit); production deep link 200; see `verification/phase-4.md`. | pass |
| NFR-6 | No generated artifacts committed. | `git status` clean; `dist/`, `.wrangler/`, `test-results/` ignored. | pass |

## Evidence Paths

- `.github/workflows/ci.yml`
- `wrangler.jsonc`
- `tests/e2e/deploy-artifacts.spec.ts`
- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-4.md`

## Deviations

None (the initial Pages fallback was superseded by the authorized Phase 4 platform correction).

## Notes

- `pnpm/action-setup@v4` reads the pnpm version from `packageManager`; `actions/setup-node@v5` uses `node-version-file: .nvmrc` with `cache: pnpm`.
- No repository secrets, write permissions, or untrusted PR input in `run:` commands.

## Primary verification

- **Command:** `pnpm verify:full` (final rework tree; see `verification/phase-4.md`)
- **Exit code:** 0
- **Result:** pass — format check, oxlint, svelte-check, Vitest 22/22, assets 5/5, Vite build, E2E 20 passed / 2 skipped (Chromium + WebKit), visual 1 passed (Chromium); `wrangler deploy --dry-run` exit 0.
- **Reviewed:** `.github/workflows/ci.yml`, `wrangler.jsonc`, `tests/e2e/deploy-artifacts.spec.ts`.
