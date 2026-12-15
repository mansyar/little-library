# Select the public-domain fable and write the original page-by-page manuscript — Implementation Plan

> **Branch:** `feat/20261216-fable-selection-manuscript`
> **Base:** `main` @ `ee8a32620ef2997bbcd96ba7c06b5a099a4e7252`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: Source Research and Story Brief

- **Goal:** `stories/tortoise-and-hare/story-brief.md` documents verified public-domain provenance and the complete creative foundation for the retelling.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-8, NFR-1, NFR-2, NFR-3, NFR-6, AC-1, AC-8
- **Touches:** `stories/tortoise-and-hare/story-brief.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P1.T1: Research and record public-domain provenance** — covers: FR-1, NFR-2, NFR-6
  - Confirm Aesop attribution and Perry Index 226, public-domain status, and a short list of real, checkable public-domain references.
  - Record the original-retelling statement covering wording, characterization, art direction and interaction ideas.
- [x] **P1.T2: Write the story brief** — covers: FR-2, FR-8, NFR-1, NFR-3, AC-1
  - Record cast and friendly-rivals-to-friends arc, sunny woodland meadow setting, warm gentle tone, US English, ages 3–6 reading-level/vocabulary principles, 10-page structure and interaction philosophy.
  - Document stable Markdown conventions for the manuscript (page headings, `Read-aloud`, `Illustration brief`, `Tap moment`, `Narration & sound`, word-count rules).
- **Result:** verified
- **Checkpoint:** efeb2a2
- **Evidence:** conductor/tracks/20261216-fable-selection-manuscript/verification/phase-1.md

## Phase 2: Manuscript Draft and Production Notes

- **Goal:** `stories/tortoise-and-hare/manuscript.md` contains an original title and a complete 10-page draft (cover + 8 story pages + end page) with read-aloud text and all page production notes.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, NFR-1, NFR-3, NFR-4, AC-2, AC-3, AC-4, AC-5, AC-6
- **Touches:** `stories/tortoise-and-hare/manuscript.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P2.T1: Draft the original title and the read-aloud story** - covers: FR-3, FR-4, FR-5, FR-8
  - Write the original title/credit, cover, 8 story pages and end page in order with short, concrete, read-aloud-friendly US English text.
  - Keep the Hare bouncy but never mean, the Tortoise steady and kind, and the ending warm with a gentle moral line.
- [x] **P2.T2: Add page-level production notes** - covers: FR-6, FR-7, NFR-3, NFR-4
  - For each story page, add `Illustration brief`, exactly one `Tap moment` (visual cue, optional/repeatable/no-fail response, multi-sensory and accessible alternative), and `Narration & sound`.
  - Add relevant illustration and narration/sound notes for the cover and end page.
- [x] **P2.T3: Read-aloud draft review and revision pass** - covers: FR-5, FR-7, FR-8, NFR-1, NFR-4, AC-3, AC-4, AC-5, AC-6
  - Check every story page's body is 12-24 words, adjust rhythm and vocabulary for ages 3-6, and remove any hurry, shame, scary beats or unclear cues.
  - Confirm the read-aloud text alone tells the complete story with no tap or sound required.
- **Result:** verified
- **Checkpoint:** c0f19f4
- **Evidence:** conductor/tracks/20261216-fable-selection-manuscript/verification/phase-2.md

## Phase 3: Final Polish, Validation, and Docs Sync

- **Goal:** The manuscript passes deterministic structure/word-count checks and a recorded creative QA pass, `conductor/product.md` records the choice, and `pnpm verify` passes with only the allowed files changed.
- **Depends on:** Phase 2
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8
- **Touches:** `stories/tortoise-and-hare/story-brief.md`, `stories/tortoise-and-hare/manuscript.md`, `conductor/product.md`
- **Verification:** `pnpm verify`
- **Status:** verified

- [x] **P3.T1: Run deterministic manuscript checks and final copy edit** - covers: FR-4, FR-5, FR-6, FR-7, AC-2, AC-3, AC-4
  - Run a deterministic check for exactly 10 ordered page sections, 12-24 words in every story-page `Read-aloud` block, non-empty required notes, and exactly one `Tap moment` per story page.
  - Fix any failures and record the check output in phase evidence.
- [x] **P3.T2: Sync product open questions** - covers: FR-9, AC-7
  - Update only `conductor/product.md` Open Questions & Assumptions with the chosen fable, original title and 10-page format.
  - Confirm no stale claims contradict the approved manuscript.
- [x] **P3.T3: Final creative QA and provenance audit** - covers: FR-1, FR-2, FR-3, FR-8, NFR-1, NFR-2, NFR-3, NFR-4, NFR-5, NFR-6, AC-1, AC-5, AC-6, AC-7, AC-8
  - Re-read the brief and manuscript against `conductor/product-guidelines.md`: tone, friendly-rivals-to-friends arc, no shaming/scary beats, US English consistency, accessible tap cues, real checkable references and originality statement.
  - Record the QA checklist and confirm the diff touches only allowed story/product files and `pnpm verify` passes.
- **Result:** verified
- **Checkpoint:** 638725e
- **Evidence:** conductor/tracks/20261216-fable-selection-manuscript/verification/phase-3.md
