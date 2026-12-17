# Phase 1 Verification Evidence — Conductor Setup Allowlists & Product Documentation Sync

- Track: 20261218-conductor-debt-cleanup — Clean up Conductor agent allowlists and synchronize product documentation with the delivered reader
- Phase: 1 — Conductor Setup Allowlists & Product Documentation Sync
- Date: 2026-12-18
- Branch: chore/20261218-conductor-debt-cleanup
- Base commit: 1c0781e47408b6a59c949b3c534aa4a883242f04
- Head commit: 419906226c2a67205c5fb76c64ed6cbad63c5738 (this evidence file is committed immediately after, so the final head advances by that evidence commit)
- Result: verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| marker check | grep `PROJECT (COMMANDS\|CHECKS)` in `.opencode/agents/**` | 0 | No matches in `conductor-phase.md` or `conductor-reviewer.md`; both marker blocks replaced. |
| stale-facts check | grep for `32-part`, `placeholder-only`, `no production kit imports`, `hotspots remain future/planned` in `conductor/product.md` and `conductor/product-guidelines.md` | 0 | No matches; delivered RM-9–RM-12 state and 36-part kit stated, RM-13/RM-16/voice approval left open. |
| docs | `pnpm check:docs` (run separately) | 0 | Docs check passed: 29 files checked, 203 links checked, 0 issues. |
| full verification (attempt 1) | `pnpm verify` | 1 | Format/lint/typecheck passed; `test:coverage` failed: 507/508 tests passed, one test (`validate-assets` malformed-XML-shapes) hit the 5s `TestTimeoutError` (ran 8865ms) under load. Unrelated to this phase's changes. |
| full verification (attempt 2, retry) | `pnpm verify` | 0 | All layers passed: `format:check` (201 files OK), `lint` (warnings only, no errors), `check` (svelte-check 0 errors / 0 warnings), `test:coverage` (33 files, 508/508 tests passed; statements 94.38%), `validate:assets` (8/8 checks OK), `check:production-scene` (inline production scene fresh: 27 placements, 36 rig groups), `validate:content` (1 story validated), `check:docs` (29 files, 203 links, 0 issues), `build` (Vite build OK, PWA precache 14 entries). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `conductor-phase.md` marker block replaced with explicit per-command allow rules (incl. `pnpm verify`, `pnpm verify:full`), default-deny and template comment preserved; doctor emits no marker error | 20 explicit `shell` allow rules inserted (20 configured non-long-running pnpm commands; no `pnpm dev`/`preview`/`test:watch`, no blanket allow); denies and `Conductor agent template: v2.3` comment kept; marker grep returns nothing. Commit `3e421fa`. Doctor run itself is performed by the primary agent after the phase (per brief P1.T1.3). | met (doctor check pending primary) |
| AC-2 | `conductor-reviewer.md` marker block replaced with explicit read-only check rules, read-only posture and template comment preserved; doctor emits no marker error | Exactly 6 read-only check rules inserted (`pnpm test`, `pnpm test:coverage`, `pnpm lint`, `pnpm format:check`, `pnpm check`, `pnpm build`); no edit/write allowances; denies and template comment kept; marker grep returns nothing. Commit `3e421fa`. Doctor run pending primary. | met (doctor check pending primary) |
| AC-3 | Both product docs state the 36-part kit and delivered RM-9–RM-12 (incl. production Page 3), keep RM-13/RM-16/voice approval open, no stale contradictions | `conductor/product.md` and `conductor/product-guidelines.md` updated to 36-part kit (9 characters, 16 props/landmarks incl. the four Page 3 props, 11 layer/lighting primitives) and delivered RM-9/RM-10/RM-11/RM-12; RM-13, RM-16 and voice approval remain open; stale-phrase greps return no matches. Commit `4199062`. | met |
| AC-4 | `pnpm verify` passes; diff limited to agent files, product docs, and track artifacts | `pnpm verify` exit 0 on retry (see Commands). `git diff --stat 1c0781e..4199062`: only `.opencode/agents/conductor-phase.md`, `.opencode/agents/conductor-reviewer.md`, `conductor/product.md`, `conductor/product-guidelines.md` (4 files). No app/runtime/content/dependency changes. | met |

## Evidence paths

- `conductor/tracks/20261218-conductor-debt-cleanup/verification/phase-1.md` (this file)
- Commits: `3e421fae3488ba0707f9b7c8661424ffdf63559b` (P1.T1), `419906226c2a67205c5fb76c64ed6cbad63c5738` (P1.T2)

## Deviations

- None. The first `pnpm verify` attempt failed on a single unrelated 5s test timeout in `tests/unit/validate-assets.test.ts`; no fix was applied (outside phase touches) and the synchronous retry passed fully (508/508). Recorded here rather than treated as a code deviation.

## Notes

- `conductor-status --doctor` marker-block validation is run by the primary agent after the phase, per brief P1.T1.3; this sub-agent verified the marker blocks are gone and frontmatter structure is otherwise unchanged.
- `.oxfmtrc.json` ignores `.opencode/agents/**`; agent frontmatter formatting was kept manually consistent. `pnpm verify` format check passed on the edited product Markdown without needing `pnpm format`.
- Head cited above is the P1.T2 commit; this evidence file is committed in the immediately following commit.

## Primary verification (orchestrator)

- Date: 2026-12-17 (UTC)
- Scope guard (`phase_guard.py --track 20261218-conductor-debt-cleanup --phase 1 --phase-base 1c0781e`): working tree clean; changed files exactly `.opencode/agents/conductor-phase.md`, `.opencode/agents/conductor-reviewer.md`, `conductor/product.md`, `conductor/product-guidelines.md`, plus this evidence file; no secret violations; all reported commits accounted for, `can_squash: true`. The guard's generic "forbidden conductor state" flag on `product.md`/`product-guidelines.md` is the briefed exception for this phase: both files are in the plan Phase 1 `Touches` with explicit user approval for the sync edits.
- Independent `pnpm verify` rerun by the primary agent: exit 0 (format:check 201 files OK; svelte-check 0 errors; 508/508 tests; validate:assets 8/8; check:production-scene fresh; validate:content OK; check:docs 29 files / 203 links / 0 issues; Vite build OK).
- Marker blocks: diff confirms both `PROJECT COMMANDS` / `PROJECT CHECKS` blocks replaced by explicit rules; default-deny rules and template comments preserved; no blanket shell allow.
- `conductor-status --doctor`: both agent files reported "installed and configured"; no marker-block errors. The sole doctor error is the pre-existing, unrelated `20261215-scaffold-pwa-foundation` no-PR drift (accepted exception, untouched by this track).
