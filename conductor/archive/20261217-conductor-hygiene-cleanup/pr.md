## Summary

Restores the missing OpenCode Conductor host agent definitions from the canonical `conductor-setup` templates, fixes the archived reader-shell verdict line so `conductor-status` parses `PASS` without a warning while preserving round-1 history, and documents the accepted legacy pre-remote/no-PR exception for the scaffold archive without altering its metadata. Also adds `.opencode/agents/**` to `.oxfmtrc.json` `ignorePatterns` so the verbatim canonical templates pass `pnpm format:check`. No app, runtime, content, dependency, storage, or precache changes.

## Track

- **ID:** `20261217-conductor-hygiene-cleanup`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261217-conductor-hygiene-cleanup/spec.md`](conductor/archive/20261217-conductor-hygiene-cleanup/spec.md)
- **Plan:** [`conductor/archive/20261217-conductor-hygiene-cleanup/plan.md`](conductor/archive/20261217-conductor-hygiene-cleanup/plan.md)
- **Review:** [`conductor/archive/20261217-conductor-hygiene-cleanup/review.md`](conductor/archive/20261217-conductor-hygiene-cleanup/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Conductor Hygiene Cleanup | Restore `.opencode/agents/` templates, clear reader-shell verdict warning, document scaffold legacy no-PR exception | verified | `6d9c334` | `.oxfmtrc.json` ignore deviation for verbatim canonical templates; two residual `host_opencode` marker-block doctor notices accepted and documented |
| R1: Review Fixes | Resolve review findings F1-F3 | verified | `a684366` | Documented accepted residual marker-block errors; narrowed format ignore to `.opencode/agents/**`; aligned track index branch |

## Requirements

- [x] `FR-1` - Add tracked `.opencode/agents/conductor-phase.md` and `conductor-reviewer.md` matching the canonical Conductor v2 OpenCode templates verbatim; host doctor no longer reports them missing
- [x] `FR-2` - Reformat archived reader-shell verdict line to exact `- **Verdict:** PASS` with round-1 history on a separate bullet; doctor emits no verdict warning
- [x] `FR-3` - Document the accepted legacy pre-remote/no-PR exception in archived scaffold `pr.md`; keep `metadata.json` `pr_url: null`
- [x] `NFR-1` - Minimal non-functional change; no app/runtime/content/storage/precache/dependency changes; archive history preserved
- [x] `NFR-2` - `pnpm verify` passes; change is portable and deterministic
- [x] `AC-1` - Both agent files exist, are tracked, match canonical setup assets (SHA-256), and doctor no longer reports them missing
- [x] `AC-2` - Reader-shell verdict parses as `PASS` with round-1 history documented
- [x] `AC-3` - Scaffold `pr.md` has the legacy no-PR note, metadata still has `pr_url: null`, and doctor reports only that documented legacy drift
- [x] `AC-4` - `pnpm verify` passes; diff limited to scoped files plus track artifacts and the recorded `.oxfmtrc.json` formatting-ignore deviation

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format/lint/typecheck/test+coverage/assets/content/docs/build | `pnpm verify` | pass (exit 0 at final code checkpoint and rerun after R1) | `conductor/archive/20261217-conductor-hygiene-cleanup/verification/phase-1.md`, `phase-R1.md` |
| e2e/a11y | `pnpm test:e2e --workers=4` | pass (229 passed / 3 skipped, Chromium + WebKit) | `conductor/archive/20261217-conductor-hygiene-cleanup/verification/integrated.md` |
| visual | `pnpm test:visual` | pass (26 passed / 40 baselines, Chromium) | `conductor/archive/20261217-conductor-hygiene-cleanup/verification/integrated.md` |
| doctor / canonical hash checks | `conductor-status --doctor`; SHA-256 compare | pass with recorded residual exceptions | `conductor/archive/20261217-conductor-hygiene-cleanup/verification/phase-1.md` |

## Review

- **Verdict:** `PASS WITH FINDINGS` (1 Medium, 2 Low; all resolved in R1; no Critical/High)
- **Rounds:** 1
- **Fixed:** 3 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- `.oxfmtrc.json` adds `.opencode/agents/**` to `ignorePatterns` so the verbatim canonical Markdown templates pass `pnpm format:check` without editing them; no runtime effect.
- The two canonical templates retain unfilled `PROJECT COMMANDS` / `PROJECT CHECKS` marker blocks, so `conductor-status --doctor` still emits two `host_opencode` notices; these are documented as accepted residual exceptions in `spec.md` and phase-1 evidence because filling them would diverge from the canonical assets.
- The scaffold archive's legacy drift (`pr_url: null`, `Open PR`) remains by design and is documented in its `pr.md`.
- No roadmap row existed for this track; `conductor/roadmap.md` was left untouched.
- `pnpm test:e2e` under default 10 Playwright workers exhibited WebKit flakes on unchanged app code; the same 7 tests passed targeted at `--workers=2` and the full E2E suite passed at `--workers=4`.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Pure documentation/config hygiene; rollback restores the prior archive docs and removes `.opencode/agents/` plus the `.oxfmtrc.json` ignore line.
