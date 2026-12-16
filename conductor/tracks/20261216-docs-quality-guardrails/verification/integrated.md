# Integrated Verification

- **Track:** `20261216-docs-quality-guardrails`
- **Date:** `2026-12-16`
- **Branch:** `t3/harden-docs-link-guardrails`
- **Base commit:** `88cd31d2d3dc2eafe20a45900fff609bcc47d9cb`
- **Final phase code checkpoint:** `7f43e61`
- **Result:** `pass`

## Freshness reuse

- Command: `git diff --name-only 7f43e61..HEAD -- . ':!conductor'`
- Output: empty (exit `0`).
- The final phase's primary verification (`verification/phase-3.md`) ran `pnpm verify:full` on this exact non-Conductor code tree. No non-Conductor file changed after the final phase checkpoint, so every configured verification layer below is reused from that run.
- Remaining layers to run: none. The configured `[static, unit, asset, content, e2e, a11y, visual]` layer set is covered by `pnpm verify` and `pnpm verify:full`.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| static | `pnpm format:check` / `pnpm lint` / `pnpm check` (within `pnpm verify:full`) | 0 | 123 files formatted; oxlint clean; svelte-check 0 errors / 0 warnings |
| unit / coverage | `pnpm test:coverage` (within `pnpm verify:full`) | 0 | 195 passed; global 94.19% statements / 87.65% branches / 98.71% functions / 94.25% lines; `tools/docs` 95.03% / 86.44% / 100% / 94.97% |
| asset | `pnpm validate:assets` (within `pnpm verify:full`) | 0 | 8/8 checks OK |
| content | `pnpm validate:content` (within `pnpm verify:full`) | 0 | 1 story manifest validated |
| docs | `pnpm check:docs` (within `pnpm verify:full`, after `validate:content` and before `build`) | 0 | 26 files checked, 170 links checked, 0 issues |
| build | `pnpm build` (within `pnpm verify:full`) | 0 | production build completed; app bundle asset names/sizes unchanged from base |
| e2e / a11y | `pnpm test:e2e` (within `pnpm verify:full`) | 0 | Chromium + WebKit: 102 passed, 2 skipped |
| visual | `pnpm test:visual` (within `pnpm verify:full`) | 0 | 1 Chromium baseline passed |

## Reused evidence

- `conductor/tracks/20261216-docs-quality-guardrails/verification/phase-3.md` — `## Primary verification`, checkpoint `7f43e61`.

## Scope audit

- No app runtime source, styles, assets, dependency manifests/lockfile, dependency-license ledger, archive, roadmap, doctor metadata, or deploy/branch-protection configuration changed versus base `88cd31d`.
- `docs/dependency-licenses.md` unchanged because no new runtime or dev dependency was added.
- PR CI run, `Workers Builds: little-library`, and absence of the Node 20 deprecation annotation remain to be verified by the primary after pushing and opening the PR; local workflow contract and action-runtime changes are verified in `verification/phase-2.md`.
