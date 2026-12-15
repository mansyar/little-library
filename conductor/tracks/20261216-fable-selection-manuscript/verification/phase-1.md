# Phase 1 Verification — Source Research and Story Brief

- **Track:** 20261216-fable-selection-manuscript
- **Phase:** 1 — Source Research and Story Brief
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-fable-selection-manuscript`
- **Base commit:** `ad65267`
- **Task commit:** `d9d5b7b`
- **Head commit:** `d9d5b7b` (task commit; this evidence file is committed separately)
- **Result:** verified

## Commands

| Layer     | Command                 | Exit | Summary                                                                                                          |
| --------- | ----------------------- | ---- | ---------------------------------------------------------------------------------------------------------------- |
| static    | `pnpm verify`           | 0    | format:check (34 files OK), oxlint clean, svelte-check 0 errors/0 warnings                                       |
| unit      | `pnpm test:coverage`    | 0    | 2 test files, 22 tests passed; coverage 98.36% statements / 94.95% branches / 100% functions / 98.32% lines     |
| asset     | `pnpm validate:assets`  | 0    | 5/5 checks OK (tokens, manifest, icons, fonts, licenses)                                                         |
| build     | `pnpm build`            | 0    | Vite production build succeeded; PWA generateSW precache 14 entries (114.23 KiB)                                 |

`pnpm verify` ran all six sub-checks end to end and exited 0.

## Acceptance Criteria

| ID   | Criterion                                                                                                                                                                                                                                                                                               | Evidence                                                                                                                                                                                                                          | Status |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| AC-1 | `stories/tortoise-and-hare/story-brief.md` exists and covers Aesop/Perry 226 provenance, public-domain status, checked references, original-retelling statement, cast, setting, tone, US English, reading-level principles, 10-page structure and interaction philosophy.                                  | `stories/tortoise-and-hare/story-brief.md` sections 1–4 and 6: source/Perry 226/Chambry 352, public-domain status, four checked references, original-retelling statement, cast and arc, setting, tone/voice, ages 3–6 reading principles, 10-page structure, title/credit conventions, interaction philosophy. | pass   |
| AC-8 | All listed references are real and checkable; the manuscript is demonstrably original wording with Aesop credited. (Brief-side portion.)                                                                                                                                                                 | Real, checkable references supplied as verified external inputs (Townsend 1867 / Gutenberg #21 / Aesopica Townsend 18; Jacobs 1894 / Gutenberg #28 / Aesopica Jacobs 68; Vernon Jones 1912 / Gutenberg #11339; Aesopica Perry 226). No fabricated URLs/editions/pages/quotations; no wording copied from translations; modern Gibbs translation explicitly excluded; Aesop credit and originality statement recorded. | pass   |

### Covered Requirement Traceability

- **FR-1:** Source, Perry Index 226, public-domain status, checked references, original-retelling statement (wording, characterization, art direction, interaction ideas) are in section 1.
- **FR-2:** Cast and friendly-rivals-to-friends arc, sunny woodland meadow, warm gentle tone, US English, ages 3–6, reading-level/vocabulary principles, 10-page structure, title/credit/end-page conventions, and interaction philosophy are in sections 2–3.
- **FR-8:** Hare is a little boastful and bouncy but never mean; Tortoise is steady and kind; friendly race; both celebrate each other's strengths; no humiliation; friendly rivals to friends (section 2).
- **NFR-1:** Child-safe, calm, no urgency/fail states/scary beats/shame/ads/dark patterns (sections 2–3, 5).
- **NFR-2:** Public-domain source only, original wording, attribution and provenance documented; modern copyrighted translation excluded (section 1).
- **NFR-3:** Stable Markdown conventions documented: exact page headings (`## Cover`, `## Story Page 1`–`## Story Page 8`, `## End Page`), exact field labels (`Read-aloud`, `Illustration brief`, `Tap moment`, `Narration & sound`), word-count rules (section 4).
- **NFR-6:** References are real and checkable, no fabricated citations (section 1).

## Evidence Paths

- `stories/tortoise-and-hare/story-brief.md` — Phase 1 deliverable.
- `conductor/tracks/20261216-fable-selection-manuscript/verification/phase-1.md` — this report.

## Deviations

- None. Only `stories/tortoise-and-hare/story-brief.md` (within Touches) and this evidence file were written. No plan/spec/state/product files were modified.

## Notes

- **Task tracking:** P1.T1 and P1.T2 both produced content in the single Touches file, committed together as `d9d5b7b` (`docs(story): add tortoise-and-hare provenance and story brief`).
- **Formatting:** The initial `pnpm verify` failed only at `oxfmt --check .` for the newly added Markdown file (exit 1). Running `oxfmt` on `stories/tortoise-and-hare/story-brief.md` normalized emphasis/table alignment without changing meaning; the re-run of `pnpm verify` passed with exit 0.
- **Research constraint:** The web was not used; provenance facts were taken solely from the verified external inputs in the Phase 1 brief. No quotations from Townsend, Jacobs or Vernon Jones were included, and the copyrighted Laura Gibbs translation was explicitly noted as excluded.
- **No product/design decision blockers:** The approved creative direction (fable, slug, tone, US English, ages 3–6, 10-page format, interaction philosophy, character arc, setting, word-count rule, Markdown conventions) is fully reflected.

## Primary verification

- **Verifier:** primary agent (independent re-run on 2026-12-16)
- **Command:** `pnpm verify`
- **Exit code:** 0
- **Result:** format:check passed (34 files), oxlint clean, svelte-check 0 errors/0 warnings, Vitest 2 files / 22 tests passed with coverage 98.36% statements and 94.95% branches, `validate:assets` 5/5 checks OK, Vite production build succeeded.
- **Files diff (phase base `ad65267`..HEAD):** only `stories/tortoise-and-hare/story-brief.md` and `conductor/tracks/20261216-fable-selection-manuscript/verification/phase-1.md`.
