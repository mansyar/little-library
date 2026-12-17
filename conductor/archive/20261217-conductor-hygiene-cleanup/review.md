# Review: Restore Conductor host agent files and reconcile archived review/status documentation

- **Track:** `20261217-conductor-hygiene-cleanup`
- **Type:** `chore`
- **Branch:** `t3/conductor-hygiene-cleanup`
- **Range:** `47fa5fb964844fe8de8a0df47d9bb86555098548..f1b8c02` (final code checkpoint `6d9c334`)
- **Date:** `2026-12-17T06:35:00Z`
- **Verdict:** `PASS WITH FINDINGS`

## Summary

Round 1 independent read-only review covered the full diff in one pass (3 non-conductor files, 382 lines: the two verbatim canonical `.opencode/agents/` templates and the `.oxfmtrc.json` formatting-ignore deviation; 2 authorized archive docs plus track artifacts under `conductor/`). It found no Critical or High issues and confirmed FR-1 through FR-3, NFR-1/NFR-2, and AC-1 through AC-4 covered. It raised one Medium finding (residual `host_opencode` marker-block doctor errors because the canonical templates were copied verbatim) and two Low findings (over-broad `.opencode/**` format ignore; stale branch in the track index). All three were resolved in the trivial-fix fast path (Phase R1): the residual marker-block doctor errors are explicitly recorded as accepted exceptions in the spec assumptions/metrics and phase-1 evidence; the format ignore was narrowed to `.opencode/agents/**`; and the track index branch was aligned to `t3/conductor-hygiene-cleanup`. No Critical/High findings remain.

## Verification

Freshness reuse applied: `pnpm verify` passed at final code checkpoint `6d9c334` (`verification/phase-1.md`), and E2E (`pnpm test:e2e --workers=4`, 229 passed / 3 skipped) plus visual (`pnpm test:visual`, 26 passed) passed on the same application tree (`verification/integrated.md`; `git diff --name-only 6d9c334..HEAD -- . ':!conductor'` was empty before review and only `.oxfmtrc.json` changed in R1). After the R1 format-ignore narrowing, `pnpm verify` was rerun and exited 0 (`verification/phase-R1.md`).

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format/lint/typecheck/test/coverage/assets/content/docs/build | `pnpm verify` | pass | `verification/phase-1.md`; `verification/phase-R1.md` |
| e2e/a11y | `pnpm test:e2e --workers=4` | pass (229 passed / 3 skipped) | `verification/integrated.md` |
| visual | `pnpm test:visual` | pass (26 passed) | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 | tracked `.opencode/agents/conductor-{phase,reviewer}.md` SHA-256 match canonical setup assets; doctor no longer reports them missing | covered |
| FR-2 | P1.T2.1 | `conductor/archive/20261216-reader-shell/review.md:8` exact `- **Verdict:** PASS`; round-1 history preserved on line 9; doctor reports `review_verdict: PASS` with no warning | covered |
| FR-3 | P1.T2.2 | `conductor/archive/20261215-scaffold-pwa-foundation/pr.md` accepted legacy no-PR exception note; `metadata.json` unchanged with `pr_url: null` | covered |
| NFR-1 | P1.T1, P1.T2 | non-conductor diff is `.opencode/agents/*` and `.oxfmtrc.json` only; no app/runtime/content/storage/dependency changes | covered |
| NFR-2 | P1 | `pnpm verify` exit 0; doctor and SHA-256 evidence recorded; E2E/visual pass | covered |
| AC-1 | P1.T1 | both agent files exist, tracked, match canonical templates; doctor no longer reports them missing (residual marker-block errors recorded as accepted in spec/evidence) | covered |
| AC-2 | P1.T2.1 | exact verdict line parses as PASS; round-1 history documented; no doctor warning | covered |
| AC-3 | P1.T2.2 | scaffold exception note present; `pr_url: null` intact; only documented legacy drift reported | covered |
| AC-4 | P1 | `pnpm verify` passes; diff limited to scoped files plus recorded `.oxfmtrc.json` deviation; no app/runtime/content/dependency changes | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- **F1 - Doctor still reports two `host_opencode` marker-block errors after restoring verbatim agent templates**
  - **File:** `.opencode/agents/conductor-phase.md:99-106` (and reviewer marker block at `.opencode/agents/conductor-reviewer.md:48-55`)
  - **What:** Both canonical templates retain unfilled `PROJECT COMMANDS` / `PROJECT CHECKS` marker blocks, so `conductor-status --doctor` emits two `host_opencode` errors even though the missing-file errors are gone; the spec Goal mentions clearing resolvable warnings while its assumption requires verbatim copies.
  - **Why:** On a standalone OpenCode host the phase executor's shell allowlist would lack project verification commands until filled; AC-1's literal clauses are still met, so it is a spec/template tension rather than an implementation defect.
  - **Fix:** Chose option (b): kept verbatim copies per spec assumption and explicitly recorded the two residual `host_opencode` marker-block doctor errors as accepted exceptions in `spec.md` (Goal/Metric + assumption) and phase-1 evidence (AC-1 row and Primary verification).
  - **Requirement:** FR-1, AC-1, spec Goal/Metric
  - **Test gap:** none (doctor output recorded in evidence; residual errors explicitly documented)

### Low

- **F2 - Formatting ignore covers the entire `.opencode` tree**
  - **File:** `.oxfmtrc.json:7`
  - **What:** `.opencode/**` excluded every future `.opencode/` file from `oxfmt --check`, not only the canonical agent templates.
  - **Why:** Broad glob would silently disable formatting checks for future OpenCode plugins/config under `.opencode/`.
  - **Fix:** Narrowed ignore pattern to `.opencode/agents/**`; reran `pnpm format:check` and `pnpm verify` (exit 0).
  - **Requirement:** NFR-1, AC-4
  - **Test gap:** none

- **F3 - Track index branch did not match metadata/actual branch**
  - **File:** `conductor/tracks/20261217-conductor-hygiene-cleanup/index.md:9`
  - **What:** Index listed `chore/20261217-conductor-hygiene-cleanup` while metadata/plan/HEAD branch is `t3/conductor-hygiene-cleanup`.
  - **Why:** Stale generated track documentation can mislead status/planning sessions.
  - **Fix:** Updated index Branch line to `t3/conductor-hygiene-cleanup`.
  - **Requirement:** none
  - **Test gap:** none

## Overrides

- none

## Plan compliance

All planned tasks P1.T1 through P1.T2.2 are checked complete and implemented; plan Result/Checkpoint/Evidence recorded (`verified`, `6d9c334`, `verification/phase-1.md`). The non-conductor diff matches the declared Touches plus the recorded `.oxfmtrc.json` format-ignore deviation (accepted). The two archive documentation edits are explicitly in Touches. Track branch metadata/plan/index aligned to the actual worktree branch `t3/conductor-hygiene-cleanup` per user direction. No task was dropped.

## Out of scope

- Pruning stale local `t3/*` branches or the untracked leftover directory at the project root.
- Modifying `conductor/status` tooling, archive metadata, or merged tracks.
- Filling the canonical OpenCode template marker blocks with project-specific shell allowlists (would diverge from canonical assets; residual doctor errors accepted and documented).
- App code, content, dependencies, storage, precache or CI changes.

## Debt

- none

## Doc sync

`updated` - post-review sync records the accepted verbatim-template marker-block doctor exceptions in `spec.md` (F1 resolution) and the post-review final-code verification note in `verification/integrated.md`; no product/guideline/tech-stack contract change.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 (F1) | 2 (F2, F3) | F1, F2, F3 (Phase R1) |
