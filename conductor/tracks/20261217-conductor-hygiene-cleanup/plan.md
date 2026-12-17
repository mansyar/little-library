# Restore Conductor host agent files and reconcile archived review/status documentation - Implementation Plan

> **Branch:** `chore/20261217-conductor-hygiene-cleanup`
> **Base:** `main` @ `47fa5fb964844fe8de8a0df47d9bb86555098548`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Conductor Hygiene Cleanup

- **Goal:** Restore the missing OpenCode host agent files, clear the reader-shell verdict parsing warning, and document the accepted legacy scaffold no-PR drift.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, NFR-1, NFR-2, AC-1, AC-2, AC-3, AC-4
- **Touches:** `.opencode/agents/**`, `conductor/archive/20261216-reader-shell/review.md`, `conductor/archive/20261215-scaffold-pwa-foundation/pr.md`
- **Verification:** `pnpm verify`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 6d9c334
- **Evidence:** conductor/tracks/20261217-conductor-hygiene-cleanup/verification/phase-1.md

- [x] **P1.T1: Restore the OpenCode Conductor agent definitions** - covers: FR-1
  - [x] **P1.T1.1:** Create `.opencode/agents/` and copy the canonical `conductor-phase.md` and `conductor-reviewer.md` templates from the `conductor-setup` skill assets.
  - [x] **P1.T1.2:** Ensure the copied files preserve the canonical Conductor v2 OpenCode frontmatter/permission content and contain no local secret or machine-specific path leakage.
- [x] **P1.T2: Reconcile archived review formatting and scaffold legacy no-PR documentation** - covers: FR-2, FR-3
  - [x] **P1.T2.1:** Edit the reader-shell review's verdict line to exact `- **Verdict:** PASS` and move the round-1 history to a separate bullet while preserving the historical wording.
  - [x] **P1.T2.2:** Add the pre-remote/no-PR exception note to the scaffold archive `pr.md` without changing metadata or fabricating `pr_url`.
