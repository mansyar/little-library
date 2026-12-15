## Summary

Establishes the story foundation for Little Library's first interactive storybook: a verified, public-domain-safe story brief and a complete, original 10-page manuscript for *The Sunny Meadow Race — A Tortoise and Hare Story*, a warm and gentle retelling of Aesop's *The Tortoise and the Hare* for ages 3–6. It delivers read-aloud text, illustration briefs, one optional repeatable no-fail tap moment per story page, narration/sound notes, and syncs the chosen fable, original title, and 10-page format into the product docs. No application code, tests, assets, or configuration change.

## Track

- **ID:** `20261216-fable-selection-manuscript`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261216-fable-selection-manuscript/spec.md`](conductor/archive/20261216-fable-selection-manuscript/spec.md)
- **Plan:** [`conductor/archive/20261216-fable-selection-manuscript/plan.md`](conductor/archive/20261216-fable-selection-manuscript/plan.md)
- **Review:** [`conductor/archive/20261216-fable-selection-manuscript/review.md`](conductor/archive/20261216-fable-selection-manuscript/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Source Research and Story Brief | Public-domain provenance, checked references, originality statement, cast/setting/tone/reading-level/structure/interaction foundation in `story-brief.md` | verified | `efeb2a2` | Gibbs 2002 explicitly excluded; Townsend 1867, Jacobs 1894, Vernon Jones 1912, and Aesopica Perry 226 checked |
| 2: Manuscript Draft and Production Notes | Original title and complete 10-page draft with read-aloud text and page-level production notes | verified | `c0f19f4` | Story-page word counts 12–24; one optional tap moment per story page; accessible alternatives and on-screen text |
| 3: Final Polish, Validation, and Docs Sync | Deterministic checks, copy edit, product open-questions sync, creative QA and provenance audit | verified | `638725e` | `conductor/product.md` records *The Tortoise and the Hare* / *The Sunny Meadow Race* / 10-page format; review fixes polished Story Page 3 (light friendly boast) and Story Page 6 tap caption |

## Requirements

- [x] `FR-1` — `story-brief.md` identifies Aesop's *The Tortoise and the Hare* (Perry Index 226), public-domain status, checked references, and original-retelling statement (`verification/phase-1.md`, `phase-3.md`)
- [x] `FR-2` — `story-brief.md` records cast, sunny woodland meadow, warm-and-gentle tone, US English, ages 3–6, reading principles, 10-page structure, interaction philosophy (`verification/phase-1.md`, `phase-3.md`)
- [x] `FR-3` — `manuscript.md` presents original title *The Sunny Meadow Race*, credits Aesop, and is original wording (`verification/phase-2.md`, `phase-3.md`)
- [x] `FR-4` — Exactly 10 ordered page sections: Cover, Story Pages 1–8, End Page; cover establishes title/world, end page closes with a gentle moral line (`check-manuscript.mjs`, `verification/phase-3.md`)
- [x] `FR-5` — Each story page's read-aloud body is 12–24 words (18/16/23/18/22/22/21/21), rhythmic, concrete, US English, no shaming/scary beats (`check-manuscript.mjs`, `verification/phase-3.md`, `phase-R1.md`)
- [x] `FR-6` — Each story page has `Illustration brief`, `Tap moment`, and `Narration & sound`; cover and end page include relevant notes (`check-manuscript.mjs`, `verification/phase-3.md`)
- [x] `FR-7` — Each story page has exactly one optional tap-to-discover beat with clear visual cue, repeatable no-fail multi-sensory response, and story complete without taps (`check-manuscript.mjs`, `verification/phase-3.md`, `phase-R1.md`)
- [x] `FR-8` — Hare is lightly boastful and bouncy but never mean; Tortoise is steady and kind; friendly race ends with mutual celebration and no humiliation (`verification/phase-2.md`, `phase-3.md`, `phase-R1.md`)
- [x] `FR-9` — `conductor/product.md` Open Questions & Assumptions records chosen fable, original title, and 10-page format; no other product behaviour claims change (`verification/phase-3.md`)
- [x] `NFR-1` — Child-safe and calm for ages 3–6; no manufactured urgency, fail states, scary beats, shame, ads, or dark patterns (`verification/phase-2.md`, `phase-3.md`)
- [x] `NFR-2` — Public-domain sources only; no copied modern retellings, copyrighted lyrics, or unlicensed text; provenance documented (`verification/phase-1.md`, `phase-3.md`)
- [x] `NFR-3` — Plain Markdown with consistent page headings and field labels for downstream RM-4/RM-6/RM-8 reuse (`check-manuscript.mjs`, `verification/phase-3.md`)
- [x] `NFR-4` — Read-aloud-friendly syntax; cues not conveyed by colour alone; accessible alternatives and short on-screen text equivalent for every tap (`verification/phase-3.md`, `phase-R1.md`)
- [x] `NFR-5` — No app dependencies, build, test, or deployment changes; `pnpm verify` passes unchanged (`verification/integrated.md`)
- [x] `NFR-6` — References are real and checkable; no fabricated citations or unverifiable provenance claims (`verification/phase-1.md`, `phase-3.md`)
- [x] `AC-1` — `story-brief.md` covers provenance, public-domain status, checked references, originality, cast, setting, tone, US English, reading-level, structure, interaction (`verification/phase-1.md`, `phase-3.md`)
- [x] `AC-2` — `manuscript.md` has exactly 10 page sections in order plus title/credit and end-page moral (`check-manuscript.mjs`, `verification/phase-3.md`)
- [x] `AC-3` — Deterministic count confirms every story-page read-aloud block is 12–24 words (`check-manuscript.mjs`, `verification/phase-3.md`, `phase-R1.md`)
- [x] `AC-4` — Every story page has non-empty `Illustration brief`, exactly one `Tap moment`, non-empty `Narration & sound`; cover/end notes present (`check-manuscript.mjs`, `verification/phase-3.md`)
- [x] `AC-5` — Recorded creative review confirms warm gentle tone, friendly-rivals-to-friends arc, no shaming/scary beats, consistent US English, age-appropriate vocabulary (`verification/phase-2.md`, `phase-3.md`, `phase-R1.md`)
- [x] `AC-6` — Every tap moment states visual cue, optional/repeatable/no-fail response, accessible alternative; no page requires a tap (`check-manuscript.mjs`, `verification/phase-3.md`)
- [x] `AC-7` — `conductor/product.md` records choice; no app/runtime files changed; `pnpm verify` passes (`verification/phase-3.md`, `integrated.md`)
- [x] `AC-8` — References are real and checkable; manuscript is original wording with Aesop credited (`verification/phase-1.md`, `phase-3.md`)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| deterministic content | `node .conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` | pass — 0 failed checks, word counts 18/16/23/18/22/22/21/21 | `conductor/archive/20261216-fable-selection-manuscript/verification/integrated.md`, `phase-R1.md` |
| format / lint / typecheck | `pnpm verify` (`format:check`, `lint`, `check`) | pass — 35 files formatted, oxlint clean, svelte-check 0 errors / 0 warnings | `conductor/archive/20261216-fable-selection-manuscript/verification/integrated.md` |
| unit / coverage | `pnpm verify` (`test:coverage`) | pass — 2 files / 22 tests, 98.36% statements / 94.95% branches / 100% functions / 98.32% lines | `conductor/archive/20261216-fable-selection-manuscript/verification/integrated.md` |
| asset / build | `pnpm verify` (`validate:assets`, `build`) | pass — 5/5 asset checks, Vite production build OK | `conductor/archive/20261216-fable-selection-manuscript/verification/integrated.md` |
| e2e / a11y | `pnpm verify:full` → `pnpm test:e2e` | pass — 20 passed, 2 WebKit-only skips, 0 failed | `conductor/archive/20261216-fable-selection-manuscript/verification/integrated.md` |
| visual | `pnpm verify:full` → `pnpm test:visual` | pass — 1 passed | `conductor/archive/20261216-fable-selection-manuscript/verification/integrated.md` |

## Review

- **Verdict:** `PASS` (initial round: `PASS WITH FINDINGS`, two Low findings fixed)
- **Rounds:** 1
- **Fixed:** 2 findings (L-1 Hare's light friendly boast on Story Page 3; L-2 singular bell-flower tap caption on Story Page 6)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- None. The track changes only story authoring files, the approved product open-questions bullet, and Conductor track/archive artifacts.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migration, feature flag, or data rollback notes; revert removes the authoring docs and product-notes sync.
