# Restore Conductor host agent files and reconcile archived review/status documentation - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

A small repository hygiene chore that restores the missing OpenCode Conductor subagent definitions, removes a machine-parsing warning from an archived review verdict, and documents the known legacy no-PR status exception for the first scaffold track without falsifying archive metadata.

## Problem / Motivation

`conductor-status --doctor` reports missing `.opencode/agents/conductor-phase.md` and `.opencode/agents/conductor-reviewer.md` in the OpenCode host checks, a verdict parsing warning on the archived reader-shell review, and a drift/`Open PR` flag on the scaffold archive because that early track merged before any git remote existed (`pr_url: null`). These are low-risk maintenance issues, but they create noise for operators and future planning sessions.

## Goals & Success Metrics

- **Goal:** Restore the OpenCode host agent files and clear resolvable status warnings. The two `host_opencode` marker-block doctor notices are accepted residual exceptions because the canonical templates are copied verbatim (filling the blocks with project-specific allowlists would diverge from the canonical assets).
- **Metric:** `conductor-status --doctor` no longer reports missing host agent files or the reader-shell verdict warning; the only remaining doctor errors are the documented legacy scaffold no-PR exception and the two accepted verbatim-template marker-block notices.
- **Goal:** Keep the change narrowly scoped and non-functional.
- **Metric:** `pnpm verify` passes; diff touches only `.opencode/agents/`, the two archive docs, and track state; no runtime dependency, app code, content or storage change.

## Scope

### In Scope

- Add `.opencode/agents/conductor-phase.md` and `.opencode/agents/conductor-reviewer.md` from the canonical Conductor v2 `conductor-setup` OpenCode templates, tracked in the repository.
- Correct the `Verdict:` line formatting in `conductor/archive/20261216-reader-shell/review.md` so the status parser reads `PASS` exactly while preserving the historical round-1 verdict note in separate text.
- Add a clear note in `conductor/archive/20261215-scaffold-pwa-foundation/pr.md` explaining that no remote existed when the scaffold track merged, so `pr_url: null` is intentional and the remaining `conductor-status` drift flag is an accepted legacy exception.
- Verify formatting, docs checks and status output; record evidence in the track verification folder.

### Out of Scope

- Pruning stale local `t3/*` branches or removing the untracked empty leftover directory at the project root (local operational cleanup handled separately).
- Changing `conductor/status` tooling, falsifying `pr_url` or any other archive metadata, or reopening merged tracks.
- App code, features, content, dependency, storage, precache or CI changes.
- Editing historical verdicts or review findings beyond line formatting and explanatory note text.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Add tracked `.opencode/agents/conductor-phase.md` and `.opencode/agents/conductor-reviewer.md` matching the canonical Conductor v2 OpenCode setup templates, so host doctor checks for missing OpenCode Conductor agents pass. | must |
| FR-2 | Reformat the verdict line in `conductor/archive/20261216-reader-shell/review.md` to the exact machine-readable form `- **Verdict:** PASS` and move the round-1 history (`PASS WITH FINDINGS`, findings resolved) to a separate bullet without changing the verdict or losing history; `conductor-status` no longer emits a verdict parsing warning for that track. | should |
| FR-3 | Document in `conductor/archive/20261215-scaffold-pwa-foundation/pr.md` that the track merged pre-remote with no PR and `pr_url: null` is intentional; do not fabricate a PR URL or alter archived metadata, and note that the residual drift is expected. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Minimal, non-functional change: no app/runtime/content/storage/precache/dependency changes; archive history remains intact except formatting and explanatory notes. |
| NFR-2 | Repository gates remain green: formatting, docs checks and `pnpm verify` pass; the change is portable and deterministic. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Both `.opencode/agents/conductor-*.md` files exist, are tracked on the branch, match the canonical setup templates, and host doctor checks no longer report them missing. | FR-1 |
| AC-2 | The reader-shell review's verdict line parses as `PASS` with no status warning while the round-1 history remains clearly documented. | FR-2 |
| AC-3 | The scaffold `pr.md` contains the legacy no-PR exception note; its metadata still has `pr_url: null`, and doctor reports only that documented legacy drift for the archive. | FR-3 |
| AC-4 | `pnpm verify` passes and the diff is limited to the scoped files plus track artifacts; no app/runtime/content/dependency changes. | NFR-1, NFR-2 |

## Edge Cases

- `.opencode` directory does not exist on the base branch; create it with the two agent files only.
- Markdown formatting/lint may reflow the edited verdict line; keep the exact parsed token on the `Verdict:` line.
- `conductor-status --doctor` run from a worktree may see different host detection; record both worktree and project-root checks if they differ.
- The residual scaffold drift can never clear without fabricating a PR URL; confirm the documented exception is reported instead of attempting to suppress it.

## Dependencies

- **Tracks:** none
- **External:** none (uses the locally installed `conductor-setup` templates; no network access).

## Open Questions & Assumptions

- **Assumption:** The canonical templates are `C:\Users\Ansyar\.config\opencode\skills\conductor-setup\assets\agents\conductor-phase.md` and `...\conductor-reviewer.md` and should be copied into `.opencode/agents/` without project-specific edits. Consequently the `PROJECT COMMANDS` / `PROJECT CHECKS` marker blocks remain unfilled and the two corresponding `host_opencode` doctor notices are accepted residual exceptions (documented in `verification/phase-1.md`).
- **Assumption:** The scaffold archive drift is accepted as a historical pre-remote exception and is documented rather than "fixed" by inventing metadata.
- **Assumption:** Local stale `t3/*` branches and the untracked root leftover directory are outside this track and handled separately.

## References

- `C:\Users\Ansyar\.config\opencode\skills\conductor-setup\assets\agents\`
- `conductor/archive/20261216-reader-shell/review.md`
- `conductor/archive/20261215-scaffold-pwa-foundation/{pr.md,metadata.json}`
- `conductor/status` doctor output from the `/next-track` analysis
