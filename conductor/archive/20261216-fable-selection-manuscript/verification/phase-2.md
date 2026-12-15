# Phase 2 Verification — Manuscript Draft and Production Notes

- **Title:** The Sunny Meadow Race — _A Tortoise and Hare Story_
- **Track:** 20261216-fable-selection-manuscript
- **Phase:** 2 — Manuscript Draft and Production Notes
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-fable-selection-manuscript`
- **Base commit:** `05b52b0`
- **Task commit:** `b3fdad2`
- **Head commit:** `b3fdad2` (task commit; this evidence file is committed separately)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| static / unit / asset / build | `pnpm verify` | 0 | format:check (35 files OK), oxlint clean, svelte-check 0 errors/0 warnings, Vitest 2 files / 22 tests passed with coverage 98.36% statements / 94.95% branches / 100% functions / 98.32% lines, `validate:assets` 5/5 checks OK, Vite production build succeeded with PWA precache 14 entries (114.23 KiB). |
| deterministic manuscript check | `node .conductor/evidence/20261216-fable-selection-manuscript/phase-2/check-manuscript.mjs` | 0 | Confirmed 10 page headings in exact order, all 8 story-page word counts within 12–24, non-empty `Illustration brief` and `Narration & sound` on every page, exactly one `Tap moment` per story page with all four sub-parts and optional/repeatable/no-fail flags, cover and end-page notes present with no tap field, and end-page moral line present. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-2 | `stories/tortoise-and-hare/manuscript.md` has exactly 10 page sections in order — cover, story pages 1–8, end page — with a title/credit and the end page's gentle moral line. | `# The Sunny Meadow Race` with `### A Tortoise and Hare Story` and Aesop credit; exact `## Cover`, `## Story Page 1`–`## Story Page 8`, `## End Page` headings (check script: heading order matches expected 10 = true); end page `**Moral:** Move at your own pace, and cheer for your friends along the way.` | pass |
| AC-3 | Every story page's read-aloud block contains 12–24 words inclusive (whitespace-delimited tokens; headings, labels and production notes excluded; onomatopoeia and contractions counted as written), confirmed by a deterministic count script recorded in evidence. | Deterministic check script output: Story Pages 1–8 word counts 18, 16, 18, 18, 22, 22, 21, 21 — all within 12–24. Script artifact: `.conductor/evidence/20261216-fable-selection-manuscript/phase-2/check-manuscript.mjs`. | pass |
| AC-4 | Every story page has non-empty `Illustration brief`, exactly one `Tap moment`, and non-empty `Narration & sound`; cover and end page include relevant notes. | Check script: every story page has non-empty `Illustration brief` and `Narration & sound`, exactly one `**Tap moment:**` label and one literal "Tap moment" occurrence; cover has non-empty `Illustration brief` and `Narration & sound` plus title/tagline; end page has `Read-aloud`, `Moral`, `Illustration brief`, and `Narration & sound`. | pass |
| AC-5 | A recorded creative review against the product guidelines confirms warm gentle tone, friendly-rivals-to-friends arc, no shaming or scary beats, consistent US English and age-appropriate vocabulary. | Creative review pass recorded below under Notes: warm sunny tone; Hare bouncy and lightly boastful but never mean; Tortoise steady and kind; friendly race; both praise each other on Story Page 8; no humiliation, shame, urgency, sarcasm, or scary beats; US spelling and idiom (`cozy`, `gray`-family avoided, no UK spellings, no external links); concrete ages 3–6 vocabulary. | pass |
| AC-6 | Every tap moment states a clear visual cue, an optional/repeatable/no-fail response, and an accessible alternative; no page requires a tap to complete the story. | Check script confirmed all 8 story-page tap moments contain `Cue:`, `Tap response:`, `On-screen text:`, `Accessible alternative:`, plus optional, repeatable, and no-fail wording. Each tap gives visual feedback, optional sound, a short on-screen text equivalent, keyboard/switch focusable control with screen-reader name, reduced-motion variant, and caption visible without tapping. Cover/end have no tap field; read-aloud text alone tells the complete story. | pass |

### Covered Requirement Traceability

- **FR-3:** Original title `The Sunny Meadow Race` (subtitle `A Tortoise and Hare Story`), Aesop credit line, original wording throughout.
- **FR-4:** Exactly 10 ordered pages; cover establishes title/world; end page closes with one gentle moral line.
- **FR-5:** All 8 story-page read-aloud bodies are 12–24 words with rhythmic, concrete, read-aloud-friendly US English; no condescension, sarcasm, scary beats, or shaming.
- **FR-6:** Every story page has non-empty `Illustration brief`, exactly one `Tap moment`, and non-empty `Narration & sound`; cover and end page have relevant illustration and narration/sound notes.
- **FR-7:** Each story page has exactly one optional tap-to-discover beat with a visible cue, repeatable no-fail response, visual plus optional sound/text response; story remains complete without tapping.
- **FR-8:** Hare is bouncy and a little boastful but kind; Tortoise is steady and kind; race is friendly; both celebrate each other's strengths on Story Page 8; no character is humiliated.
- **NFR-1:** Child-safe and calm; no manufactured urgency, fail states, scary beats, shame, ads, or dark patterns; restful pacing and quiet beats in narration notes.
- **NFR-3:** Plain Markdown with exact page headings and consistent bold field labels (`Read-aloud`, `Illustration brief`, `Tap moment`, `Narration & sound`, plus `Moral` on end page).
- **NFR-4:** Read-aloud-friendly syntax; no meaning relies on color or styling alone; every tap beat includes visible cue, accessible alternative, and short on-screen text equivalent.

## Evidence Paths

- `stories/tortoise-and-hare/manuscript.md` — Phase 2 deliverable.
- `conductor/tracks/20261216-fable-selection-manuscript/verification/phase-2.md` — this report.
- `.conductor/evidence/20261216-fable-selection-manuscript/phase-2/check-manuscript.mjs` — deterministic manuscript check script (gitignored artifact).

## Deviations

- None. Only `stories/tortoise-and-hare/manuscript.md` (within Touches) and this evidence file were written, plus the gitignored check script under `.conductor/evidence/`. No plan/spec/state/product files were modified.

## Notes

### Word counts (Story Pages 1–8 read-aloud body)

| Page         | Words | Within 12–24 |
| ------------ | ----- | ------------ |
| Story Page 1 | 18    | yes          |
| Story Page 2 | 16    | yes          |
| Story Page 3 | 18    | yes          |
| Story Page 4 | 18    | yes          |
| Story Page 5 | 22    | yes          |
| Story Page 6 | 22    | yes          |
| Story Page 7 | 21    | yes          |
| Story Page 8 | 21    | yes          |

Counts are whitespace-delimited tokens of the `**Read-aloud:**` body only, excluding labels and notes; contractions and onomatopoeia count as written. Cover and end page are not subject to the 12–24 rule.

### Creative review pass (P2.T3)

- **Arc and cast:** Story Pages 1–2 introduce a friendly race invitation and Tortoise's happy yes; Page 3 shows Hare's bouncy speed and Tortoise's steady pace; Pages 4–5 show Hare's cozy rest under the oak and Tortoise's calm, observant passing; Page 6 wakes Hare gently with no panic or urgency; Page 7 has Tortoise finishing with a smile and Hare cheerfully arriving to applaud ("Hooray for steady steps!"); Page 8 has each friend praise the other's strength ("You're steady and true." / "And you hop like sunshine!") and share clover. No shaming, gloating, mockery, or humiliation.
- **Tone and safety:** All beats are sunny, calm, and warm; no scary imagery, no countdown/timer pressure, no fail states, no shouting or name-calling. Narration notes explicitly request gentle pacing, quiet beats, no alarm/ticking/tension sounds, and no fanfare suggesting a loser.
- **Vocabulary and US English:** Short sentences, concrete words, repetition, and gentle onomatopoeia (`Whoosh!`, `Ding!`, `Tweet, tweet!`); ages 3–6 appropriate. US spellings/idioms used (`cozy`); no UK spellings, no external links or citations in child-facing copy.
- **Read-aloud completeness:** Every page's `Read-aloud` text alone carries the full plot from invitation to shared clover and closing walk home; no tap, on-screen text, or sound is required to understand any beat.
- **Tap moments:** Each of Story Pages 1–8 has exactly one `Tap moment` field with one visible cue, an optional/repeatable/no-fail response offering visual feedback plus optional sound, a short on-screen text line, and an accessible alternative (keyboard/switch-focusable control, screen-reader name, reduced-motion behavior, caption visible without tapping). Cover and end page omit `Tap moment` entirely.
- **Cover and end page:** Cover carries title, subtitle/tagline, Aesop credit, illustration brief, and narration/sound notes with silence before Start. End page carries a closing read-aloud line, one clearly labeled `Moral` line, illustration brief, and narration/sound notes.
- **Task tracking:** P2.T1, P2.T2, and P2.T3 all produced content in the single Touches file and were committed together as `b3fdad2` (`docs(story): add tortoise-and-hare manuscript`).
- **Verification:** `pnpm verify` ran end to end synchronously and exited 0 on the first attempt after the final edit; no formatting fix or retry was needed.
- **No product/design blockers:** All creative choices stayed within the approved direction from the Phase 1 brief and story brief, including the original title `The Sunny Meadow Race`, the oak-tree nap distraction, and the explicit moral line.

## Primary verification

- **Verifier:** primary agent (independent re-run after subagent report)
- **Command:** `pnpm verify`
- **Exit code:** 0
- **Result:** format:check passed on 35 files; oxlint clean; svelte-check 0 errors / 0 warnings; Vitest 2 files / 22 tests passed; coverage 98.36% statements / 94.95% branches / 100% functions / 98.32% lines; validate:assets 5/5 checks OK; Vite production build succeeded (PWA precache 14 entries).
- **Reviewed diff:** `stories/tortoise-and-hare/manuscript.md` only (plus this evidence file). Exact 10 `##` page headings, story-page word counts within 12-24, one `Tap moment` per story page, accessible alternatives present, cover/end notes present, original title and gentle moral line present.
- **Editorial hand-off:** Typographic dash spacing and line-level polish opportunities noted during primary read are carried into Phase 3 (Final Polish and Creative Review) rather than altering the Phase 2 accepted draft.
