# Review: Select the public-domain fable and write the original page-by-page manuscript

- **Track:** `20261216-fable-selection-manuscript`
- **Type:** `feature`
- **Branch:** `feat/20261216-fable-selection-manuscript`
- **Range:** `ee8a32620ef2997bbcd96ba7c06b5a099a4e7252..afc788d`
- **Date:** `2026-12-16`
- **Verdict:** `PASS`

## Summary

The track delivers its full stated scope as original prose. `stories/tortoise-and-hare/story-brief.md` covers verified public-domain provenance, checked references, an explicit Gibbs exclusion, an originality statement, and the full creative foundation (cast/arc, setting, tone, US English, ages 3–6, reading-level principles, 10-page structure and interaction philosophy). `stories/tortoise-and-hare/manuscript.md` provides an original title and credit, exactly 10 ordered page sections, eight story-page read-aloud blocks all within 12–24 words (18/16/18/18/22/22/21/21), complete `Illustration brief` / one `Tap moment` / `Narration & sound` notes per story page, accessible optional no-fail tap beats with on-screen text and reduced-motion alternatives, and a warm, gentle friends-at-the-end arc with a single gentle moral line. `conductor/product.md` records only the approved choice in Open Questions & Assumptions. The diff stays within the union of phase `Touches`; no app, runtime, test, package, or config files changed. Integrated verification (`pnpm verify:full` exit 0, deterministic manuscript check exit 0) is reusable because `git diff 638725e..HEAD -- . ':!conductor'` is empty. Two Low editorial nits were found, neither blocking; both are fixed in the review-fix pass recorded below.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| deterministic content | `node .conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` | pass | `verification/phase-3.md`, `verification/integrated.md` |
| static / lint / typecheck | `pnpm verify:full` → `pnpm verify` (`format:check`, `lint`, `check`) | pass | `verification/integrated.md` |
| test / coverage | `pnpm verify:full` → `pnpm verify` (`test:coverage`) | pass — 2 files / 22 tests, 98.36% statements / 94.95% branches | `verification/integrated.md` |
| asset / build | `pnpm verify:full` → `pnpm verify` (`validate:assets`, `build`) | pass — 5/5 asset checks, Vite build OK | `verification/integrated.md` |
| e2e / a11y | `pnpm verify:full` → `pnpm test:e2e` | pass — 20 passed, 2 WebKit-only skips, 0 failed | `verification/integrated.md` |
| visual | `pnpm verify:full` → `pnpm test:visual` | pass — 1 passed | `verification/integrated.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1 — `story-brief.md:9-44` | `verification/phase-1.md` AC-1/AC-8; `phase-3.md` provenance audit | covered |
| FR-2 | P1.T2 — `story-brief.md:46-153` | `phase-1.md` AC-1; `phase-3.md` re-audit | covered |
| FR-3 | P2.T1, P3.T3 — `manuscript.md:1-5` | `phase-2.md`; `phase-3.md` AC-2/AC-8 | covered |
| FR-4 | P2.T1, P3.T1 — `manuscript.md` 10 page headings and moral line | deterministic check exit 0; `phase-3.md` AC-2 | covered |
| FR-5 | P2.T1/P2.T3, P3.T1 — story-page `Read-aloud` blocks | deterministic word counts; `phase-3.md` AC-3/AC-5 | covered |
| FR-6 | P2.T2, P3.T1 — per-page production notes | deterministic check; `phase-2.md`; `phase-3.md` AC-4 | covered |
| FR-7 | P2.T2/P2.T3, P3.T1 — one tap moment per story page with cue/response/text/accessible alternative | deterministic check; `phase-3.md` AC-6 | covered |
| FR-8 | P1.T2, P2.T1 — cast/arc brief and pages 1–8 + end page | `phase-2.md` creative review; `phase-3.md` AC-5 (L-1 fixed in review fixes) | covered |
| FR-9 | P3.T2 — `conductor/product.md:86` single open-questions bullet | diff audit; `phase-3.md` AC-7 | covered |
| NFR-1 | `story-brief.md`; `manuscript.md` all pages | `phase-2.md` AC-5; `phase-3.md` AC-5 QA + keyword scan | covered |
| NFR-2 | `story-brief.md:9-44` | `phase-1.md` AC-8; `phase-3.md` provenance audit | covered |
| NFR-3 | `story-brief.md` conventions; `manuscript.md` exact headings/labels | deterministic check; `phase-3.md` AC-2/AC-4 | covered |
| NFR-4 | `story-brief.md`; each `Tap moment` cue, text equivalent and accessible alternative | deterministic check; `phase-3.md` QA AC-6 | covered |
| NFR-5 | No app/runtime/test/config changes | `integrated.md` `pnpm verify:full` exit 0; diff audit | covered |
| NFR-6 | `story-brief.md:25-34` checked references | `phase-1.md` AC-8; `phase-3.md` provenance audit | covered |
| AC-1 | `story-brief.md` full content | `phase-1.md` AC-1; `phase-3.md` AC-1 | covered |
| AC-2 | `manuscript.md` title/credit, 10 headings, moral | deterministic check; `phase-3.md` AC-2 | covered |
| AC-3 | `manuscript.md` story-page read-aloud blocks | deterministic word counts; `phase-3.md` AC-3 | covered |
| AC-4 | `manuscript.md` notes fields across all pages | deterministic check; `phase-3.md` AC-4 | covered |
| AC-5 | Creative QA against `product-guidelines.md` | `phase-2.md`; `phase-3.md` AC-5 | covered |
| AC-6 | Tap cue/response/on-screen text/accessible alternative, story complete without taps | deterministic check; `phase-3.md` AC-6 | covered |
| AC-7 | `conductor/product.md`; no runtime files; verification pass | diff audit; `phase-3.md` AC-7; `integrated.md` | covered |
| AC-8 | Provenance references + originality statement; Aesop credit/original wording | `phase-1.md` AC-8; `phase-3.md` AC-8 | covered |

## Findings

### Critical

- none

### High

- none

### Medium

- none

### Low

- **L-1 — Hare's "little boastful" trait is only implied, not shown in read-aloud text** (fixed)
  - **File:** `stories/tortoise-and-hare/manuscript.md:39`
  - **What:** FR-8 and the brief describe Hare as "a little boastful and bouncy but never mean". In the read-aloud text Hare's lines did not show mild boastfulness; the mid-race nap was the only overconfident action, and illustration notes suppressed smugness.
  - **Why:** The characterization read as bouncy, friendly and confident, satisfying "never mean" but weakening the approved "a little boastful" nuance in child-facing text.
  - **Fix:** Added one light, friendly boastful line within the word budget: on Story Page 3, `"I'm super speedy!" he called.` (Page 3 read-aloud 18 -> 23 words, still within 12–24), and noted its bright friendly pride in the Page 3 narration note. Re-ran the deterministic manuscript check.
  - **Requirement:** FR-8
  - **Test gap:** Tone is verified by creative QA, not automated tests; no automated test applies.

- **L-2 — Page 6 tap cue is one flower but on-screen text said "meadow bells" plural** (fixed)
  - **File:** `stories/tortoise-and-hare/manuscript.md:73`
  - **What:** The Story Page 6 cue described one bell-shaped blue wildflower, while on-screen text read "Ding! The meadow bells ring hello!".
  - **Why:** Minor cue/text number mismatch; not an accessibility failure, since shape/location and caption still matched the tapped object.
  - **Fix:** Changed the on-screen text to singular: `Ding! The meadow bell rings hello!` (tap moment text excluded from read-aloud word count).
  - **Requirement:** FR-7, NFR-4
  - **Test gap:** Deterministic check verifies presence/sub-parts, not singular/plural consistency; no automated test applies.

## Overrides

- none

## Plan compliance

- **Phases verified:** Phase 1 `verified`, checkpoint `efeb2a2`, evidence `verification/phase-1.md`; Phase 2 `verified`, checkpoint `c0f19f4`, evidence `verification/phase-2.md`; Phase 3 `verified`, checkpoint `638725e`, evidence `verification/phase-3.md`. All three checkpoint commits exist on the branch.
- **Tasks:** All 8 tasks (`P1.T1–T2`, `P2.T1–T3`, `P3.T1–T3`) are marked `[x]` with corresponding content and evidence. No dropped tasks.
- **Touches union:** Phase 1 `stories/tortoise-and-hare/story-brief.md`; Phase 2 `stories/tortoise-and-hare/manuscript.md`; Phase 3 `stories/tortoise-and-hare/story-brief.md`, `stories/tortoise-and-hare/manuscript.md`, `conductor/product.md`. Final diff (`ee8a326..HEAD`) changes only those three content/doc files plus Conductor track artifacts — within the union, no unreported deviations.
- **No app/runtime impact:** Non-conductor diff is only `stories/tortoise-and-hare/story-brief.md` and `stories/tortoise-and-hare/manuscript.md` (2 files, 290 insertions before review fixes). No source, test, config, package, lockfile, or asset changes.
- **Freshness/verification:** `verification/integrated.md` records `pnpm verify:full` exit 0; only `conductor/` files changed after `638725e`, so results apply to `afc788d`. Deterministic `check-manuscript.mjs` exists under `.conductor/evidence/.../phase-3/` and recorded output matched 0 failed checks.

## Out of scope

- Downstream work remains intentionally out of scope per spec: style bible (RM-4), typed schema (RM-6), narration pipeline (RM-8), art/reader shell, hotspots and FX. `story-brief.md` handoff notes cover RM-4/RM-6/RM-8.

## Debt

- none

## Doc sync

`none` — product docs were already synchronized in Phase 3 (`conductor/product.md` chosen-fable bullet); the review-fix pass changed only manuscript editorial wording, with no behavior or contract change requiring further doc updates.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 2 | 0 |
| 1 (review fixes) | PASS | 0 | 0 | 0 | 0 | 2 |
