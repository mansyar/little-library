## Summary

Fills the Conductor phase and reviewer agent shell allowlists with explicit per-command `pnpm` rules (replacing the empty setup marker blocks, keeping default-deny permissions and no blanket shell allow), and synchronizes `conductor/product.md` and `conductor/product-guidelines.md` with the delivered reader: the 36-part Sunny Meadow kit, delivered RM-9 narration/read-along, RM-10 motion/parallax/calm mode, RM-11 hotspots, and the RM-12 production Page 3 slice, with RM-13 whole-book art, RM-16 narration precaching, and human voice approval still open.

## Track

- **ID:** `20261218-conductor-debt-cleanup`
- **Type:** `chore`
- **Spec:** [`conductor/archive/20261218-conductor-debt-cleanup/spec.md`](conductor/archive/20261218-conductor-debt-cleanup/spec.md)
- **Plan:** [`conductor/archive/20261218-conductor-debt-cleanup/plan.md`](conductor/archive/20261218-conductor-debt-cleanup/plan.md)
- **Review:** [`conductor/archive/20261218-conductor-debt-cleanup/review.md`](conductor/archive/20261218-conductor-debt-cleanup/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Conductor Setup Allowlists & Product Documentation Sync | Fill agent allowlists; sync product docs to delivered RM-9–RM-12 state | verified | `f6266c0` | Product-doc edits by the phase subagent were in the plan `Touches` with explicit user approval; `pnpm verify` passed on synchronous retry after one unrelated test-timeout flake |

## Requirements

- [x] `FR-1` — Phase agent shell allowlist filled with explicit non-long-running `pnpm` rules; marker block removed (evidence: `verification/phase-1.md`, doctor check)
- [x] `FR-2` — Reviewer agent read-only shell allowlist filled; marker block removed (evidence: `verification/phase-1.md`)
- [x] `FR-3` — `product.md` and `product-guidelines.md` synchronized to the delivered 36-part kit and RM-9–RM-12 state (evidence: stale-term search, `pnpm check:docs`)
- [x] `AC-1` — Phase allowlist valid, no marker lines, default-deny preserved
- [x] `AC-2` — Reviewer allowlist valid, read-only, no marker lines
- [x] `AC-3` — No stale "32-part" / "placeholder-only" / "hotspots planned" claims remain
- [x] `AC-4` — `pnpm verify` passes (508/508 tests)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| format check | `pnpm format:check` | pass | `conductor/archive/20261218-conductor-debt-cleanup/verification/integrated.md` |
| lint | `pnpm lint` | pass | `conductor/archive/20261218-conductor-debt-cleanup/verification/phase-1.md` |
| typecheck | `pnpm check` | pass | `conductor/archive/20261218-conductor-debt-cleanup/verification/phase-1.md` |
| test + coverage | `pnpm test:coverage` | pass (508/508) | `conductor/archive/20261218-conductor-debt-cleanup/verification/phase-1.md` |
| assets/content/docs/scene | `pnpm validate:assets`, `pnpm validate:content`, `pnpm check:docs`, `pnpm check:production-scene` | pass | `conductor/archive/20261218-conductor-debt-cleanup/verification/integrated.md` |
| build | `pnpm build` | pass | `conductor/archive/20261218-conductor-debt-cleanup/verification/integrated.md` |

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 0 findings
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- The phase subagent edited `conductor/product.md` and `conductor/product-guidelines.md`, which the generic phase-agent instructions normally reserve; both files are in this phase's plan `Touches` and the edits had explicit user approval. No other deviations.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Configuration and documentation only; reverting restores the prior agent files and product docs. No data migration.
