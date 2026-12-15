# Phase 3 Verification — Final Polish, Validation, and Docs Sync

- **Title:** The Sunny Meadow Race — _A Tortoise and Hare Story_
- **Track:** 20261216-fable-selection-manuscript
- **Phase:** 3 — Final Polish, Validation, and Docs Sync
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-fable-selection-manuscript`
- **Base commit:** `8f7bfcc`
- **Task commits:** `01cceb9` (P3.T1), `1ffbea2` (P3.T2)
- **Head commit:** `1ffbea2` at task-commit time; this evidence file is committed separately as the P3.T3 commit
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| deterministic manuscript check (baseline before copy edit) | `node .conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` | 1 | All structure/word-count/tap/notes checks passed; only dash hygiene failed: 5 unspaced em dashes on lines 65, 71, 75, 81, 99. |
| deterministic manuscript check (after copy edit) | `node .conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` | 0 | 10 page headings in exact order; word counts 18, 16, 18, 18, 22, 22, 21, 21 (all within 12–24); required notes non-empty; exactly one `Tap moment` per story page with all sub-parts and optional/repeatable/no-fail flags; cover/end notes present with no tap field; title/subtitle/credit and end-page moral present; dash hygiene PASS; 0 failed checks. Output saved to `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-output.txt`. |
| static / unit / asset / build | `pnpm verify` | 0 | `format:check` (35 files OK), oxlint clean, svelte-check 0 errors / 0 warnings, Vitest 2 files / 22 tests passed, coverage 98.36% statements / 94.95% branches / 100% functions / 98.32% lines, `validate:assets` 5/5 checks OK, Vite production build succeeded with PWA precache 14 entries (114.23 KiB). |
| housekeeping scans | Node inline scan of `stories/tortoise-and-hare/manuscript.md` | 0 | 0 UK-spelling hits, 0 URLs, 0 unspaced dashes, all `Tortoise's` possessives intact; keyword scan found no non-negated shaming/scary/urgency terms. |
| file-touch audit | `git diff --name-only 8f7bfcc..HEAD` | 0 | Only `stories/tortoise-and-hare/manuscript.md` and `conductor/product.md` changed in task commits, plus this evidence file in its own commit. |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | `stories/tortoise-and-hare/story-brief.md` covers Aesop/Perry 226 provenance, public-domain status, checked references, original-retelling statement, cast, setting, tone, US English, reading-level principles, 10-page structure and interaction philosophy. | Re-audited unchanged `story-brief.md` in full: sections 1–4 and 6 cover every required element; no inconsistency with the approved manuscript found. | pass |
| AC-2 | `stories/tortoise-and-hare/manuscript.md` has exactly 10 page sections in order — cover, story pages 1–8, end page — with a title/credit and the end page's gentle moral line. | Deterministic check: 10 headings `["Cover","Story Page 1"…"Story Page 8","End Page"]`, exact order match = true; `# The Sunny Meadow Race`, `### A Tortoise and Hare Story`, Aesop credit; `**Moral:** Move at your own pace, and cheer for your friends along the way.` | pass |
| AC-3 | Every story page's read-aloud block contains 12–24 words inclusive, confirmed by a deterministic count script recorded in evidence. | Check script output (below): Story Pages 1–8 = 18, 16, 18, 18, 22, 22, 21, 21 — all within 12–24. Script and saved output under `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/`. | pass |
| AC-4 | Every story page has non-empty `Illustration brief`, exactly one `Tap moment`, and non-empty `Narration & sound`; cover and end page include relevant notes. | Check script: all 8 story pages `illustration=true`, `narration=true`, `tapLabels=1`, `tapPhrase=1`, `tapParts=true`; cover has title, tagline, illustration, narration and no tap field; end page has read-aloud, moral, illustration, narration and no tap field. | pass |
| AC-5 | A recorded creative review against the product guidelines confirms warm gentle tone, friendly-rivals-to-friends arc, no shaming or scary beats, consistent US English and age-appropriate vocabulary. | Creative QA checklist below; keyword/UK-spelling scan clean (only negated guardrail phrasing such as "not smug", "no alarm, ticking, or tension sounds", "no sound that suggests anyone lost"). | pass |
| AC-6 | Every tap moment states a clear visual cue, an optional/repeatable/no-fail response, and an accessible alternative; no page requires a tap to complete the story. | Check script confirms `Cue:`, `Tap response:`, `On-screen text:`, `Accessible alternative:` plus optional/repeatable/no-fail wording on all 8 story-page taps; QA review confirms keyboard/switch-focusable button, screen-reader name, visible caption without tapping, reduced-motion variant, and complete read-aloud plot. | pass |
| AC-7 | `conductor/product.md` records the chosen fable, original title and 10-page format; the track changes no app/runtime files, and `pnpm verify` passes. | `conductor/product.md` Open Questions & Assumptions bullet now records Aesop's _The Tortoise and the Hare_ (Perry Index 226), original title _The Sunny Meadow Race_ (subtitle _A Tortoise and Hare Story_), 10-page format (cover + Story Pages 1–8 + end page); only that line changed; `pnpm verify` exit 0; diff touches only allowed story/product files plus evidence. | pass |
| AC-8 | All listed references are real and checkable; the manuscript is demonstrably original wording with Aesop credited. | Provenance audit below: brief cites Townsend 1867 (Gutenberg #21; Aesopica Townsend 18), Jacobs 1894 (Gutenberg #28; Aesopica Jacobs 68), Vernon Jones 1912 (Gutenberg #11339) and Aesopica Perry 226; no new references invented; originality statement covers wording, characterization, art direction and interaction ideas; manuscript credits Aesop's fable; no URLs or copied modern translation text in child-facing copy. | pass |

### Covered Requirement Traceability

- **FR-1, FR-2:** Verified by re-audit of unchanged `stories/tortoise-and-hare/story-brief.md` (AC-1).
- **FR-3, FR-4:** Original title/subtitle and Aesop credit plus exact 10-page order confirmed by check script (AC-2, AC-8).
- **FR-5:** Word counts and read-aloud quality confirmed by check script and creative QA (AC-3, AC-5).
- **FR-6:** Required labels and notes confirmed by check script (AC-4).
- **FR-7, NFR-4:** Tap structure, cue/response/text/accessibility parts and optional/repeatable/no-fail flags confirmed by check script and QA review (AC-4, AC-6).
- **FR-8, NFR-1:** Arc, tone, no-shame/no-scare review recorded below (AC-5).
- **FR-9:** `conductor/product.md` single-bullet sync confirmed by diff (AC-7).
- **NFR-2, NFR-6:** Provenance/originality audit recorded below (AC-8).
- **NFR-3:** Stable Markdown headings and exact bold labels validated by check script (AC-2, AC-4).
- **NFR-5:** `pnpm verify` passes; diff limited to allowed doc files plus evidence (AC-7).

## Deterministic Check Output Summary

- **Script:** `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` (Node ESM, gitignored evidence artifact).
- **Saved stdout:** `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-output.txt`.
- **Checks covered:** single `#` title, `###` subtitle, Aesop credit line; exact 10 `##` headings in order (no extras); per story page `Read-aloud`/`Illustration brief`/`Tap moment`/`Narration & sound` exactly once and non-empty; 12–24 word `Read-aloud` count; exactly one literal `Tap moment` per story page; tap sub-parts and optional/repeatable/no-fail wording; no `Moral` or extra tap on story pages; cover title/tagline/illustration/narration and no tap field; end-page read-aloud/moral/illustration/narration and no tap field; dash hygiene (no unspaced em/en dash and no hyphen used as a dash separator).
- **Result after copy edit:** 0 failed checks, exit 0.
- **Baseline before copy edit:** 1 failed check (5 unspaced em dashes on lines 65, 71, 75, 81, 99); all structural checks already passed.

### Per-page word counts (Story Pages 1–8 `Read-aloud` bodies)

| Page | Words | Within 12–24 |
| --- | --- | --- |
| Story Page 1 | 18 | yes |
| Story Page 2 | 16 | yes |
| Story Page 3 | 18 | yes |
| Story Page 4 | 18 | yes |
| Story Page 5 | 22 | yes |
| Story Page 6 | 22 | yes |
| Story Page 7 | 21 | yes |
| Story Page 8 | 21 | yes |

Counts are whitespace-delimited tokens of each `**Read-aloud:**` body only; headings, labels and production notes excluded; contractions and onomatopoeia count as written. Cover and end page are not subject to the 12–24 rule.

## Copy Edit Log (P3.T1)

Five unspaced em dashes in prose notes/closing line were cleaned to read better aloud; no headings, labels, word counts, tap moments or story beats were changed:

1. Story Page 5 `Narration & sound` (line 65): `very quiet—a light breeze` → `very quiet: a light breeze`.
2. Story Page 6 `Illustration brief` (line 71): `eager and light—no panic or worry—and` → `eager and light (no panic or worry), and`.
3. Story Page 6 `Narration & sound` (line 75): `unhurried—never a ticking clock` → `unhurried: never a ticking clock`.
4. Story Page 7 `Illustration brief` (line 81): `Meadow friends—squirrel, rabbits, robin, bluebird, and butterflies—cheer` → `Meadow friends — squirrel, rabbits, robin, bluebird, and butterflies — cheer`.
5. End Page `Read-aloud` (line 99): `together—one steady step, one happy hop.` → `together: one steady step, one happy hop.`

A whole-manuscript scan confirmed no other dash misuse; genuine compounds (`mid-hop`, `wing-flick`, `On-screen`, `no-fail`, `keyboard- and switch-focusable`, `screen-reader`, `leaf-and-vine`, `three-note`, `reduced-motion`, `hum-along`, `leaf-rustle`, `split-moment`, `breeze-swirl`, `bell-shaped`, `finish-line`, `four-leaf`, `heart-shaped`, `bell-like`, `late-afternoon`) remain intact.

**Craft pass:** All 8 story-page read-aloud bodies and the end-page closing line were re-read for rhythm, warmth and ages 3–6 vocabulary. No line-level rewrite was clearly better than the approved Phase 2 wording, so the read-aloud story text was left unchanged apart from the End Page punctuation cleanup above; all word counts remain within 12–24.

## Creative QA Checklist (against `conductor/product-guidelines.md`)

- [x] **Story first / every note serves the story:** Illustration, tap and narration notes all deepen the meadow-race world; no extraneous features.
- [x] **Calm is the canvas:** No countdowns, timers, scores, streaks or manufactured urgency. Story Page 4 yawn and Story Page 5 stillness are restful; narration notes explicitly ask for hushed, sleepy pacing and "No alarm, ticking, or tension sounds"; Story Page 6 music stays "airy and unhurried: never a ticking clock or racing beat"; Story Page 7 has "No fanfare that drowns the voice and no sound that suggests anyone lost."
- [x] **Warmth, wonder and wit:** Sunny meadow tone, gentle humor in Hare's bouncy yawn and Tortoise's humming, warm ending sharing sweet clover; nothing condescending or sarcastic.
- [x] **Gentle agency / no fail states:** Every tap is explicitly optional, repeatable and no-fail; cover waits for Start ("Silence until the child taps Start"); story is complete with sound off and with no taps.
- [x] **Friendly-rivals-to-friends arc (FR-8):** Page 1 Hare suggests a friendly race; Page 2 Tortoise happily accepts and meadow friends cheer; Page 3 Hare zooms, Tortoise steps steadily; Pages 4–5 Hare rests cozily under the oak while Tortoise passes calmly; Page 6 Hare wakes eager and light (no panic or worry); Page 7 Tortoise crosses with a smile and Hare arrives clapping, "Hooray for steady steps!"; Page 8 mutual praise ("You're steady and true." / "And you hop like sunshine!") and shared clover.
- [x] **No shaming, mocking or scary beats:** Hare is bouncy and lightly boastful through enthusiastic invitation, never mean; Tortoise is steady and kind; illustration notes specify "no hint of teasing or bravado that could feel unkind," "joyful, not smug," "happy rather than proud"; Hare is never called lazy, slow, or a loser; keyword scan shows only negated guardrail phrasing.
- [x] **No character humiliated:** Both celebrate each other's strengths; Hare's cheering is "genuine delight"; the end page shows them walking home side by side as friends.
- [x] **US English consistency:** No UK spellings found (scan for colour/favourite/grey/towards/centre/behaviour/realise/organise/neighbour/travelling/practise/whilst/amongst/learnt/mum/cosy/sceptic returned 0 hits); uses `cozy` and `toward`; natural US idiom throughout.
- [x] **Age-appropriate vocabulary (ages 3–6):** Short rhythmic sentences, concrete meadow words, repetition ("Step by step"), gentle onomatopoeia ("Whoosh!", "Tweet, tweet!", "Ding!"), no abstract or scary vocabulary.
- [x] **Read-aloud text alone tells the complete story:** Reading only the `Read-aloud` blocks from Cover/Pages 1–8/End Page gives the full invitation, race, rest, passing, finish, mutual praise and walk home; no tap, caption or sound is required.
- [x] **Accessible tap cues (AC-6, NFR-4):** Each of the 8 story pages has exactly one tap with a visible `Cue:` (shape, position and descriptive detail — never color alone), optional/repeatable/no-fail `Tap response:` with visual feedback plus optional sound, a short `On-screen text:` equivalent, and an `Accessible alternative:` naming a keyboard- and switch-focusable button, screen-reader name, Enter/Space/switch activation, reduced-motion behavior and a caption visible without tapping.
- [x] **No external links or citations in child-facing copy:** Manuscript contains 0 URLs/links; references live only in `story-brief.md`.
- [x] **Cover and end page:** Cover has original title, subtitle/tagline, illustration brief and narration/sound notes with silence before Start; End Page has closing read-aloud, one `**Moral:**` line ("Move at your own pace, and cheer for your friends along the way."), illustration brief and narration/sound notes.
- [x] **Format/parse conventions (NFR-3):** Exact 10 `##` headings in order, exact bold field labels (`Read-aloud`, `Illustration brief`, `Tap moment`, `Narration & sound`, plus `Moral` on End Page), no stray sub-headings.

## Provenance / Originality Audit (AC-8)

- **`story-brief.md` left unchanged:** Re-read in full against the approved manuscript and editor notes; no factual inconsistency or error found. Provenance, public-domain status, checked references, original-retelling statement, cast/arc, setting, tone, reading-level principles, 10-page structure, Markdown conventions and interaction philosophy all still match the manuscript. Process-handoff lines that mention "Phase 2"/"Phase 3" (e.g., distraction choice "to be chosen in Phase 2") are historical authoring notes, not contradictions; the manuscript resolves the distraction as Hare's cozy rest under the oak plus a drifting butterfly, consistent with the brief's allowed options. No edit made.
- **Real, checkable references (NFR-6):** Brief cites Aesop's *The Tortoise and the Hare*, Perry Index 226 (Chambry 352; Townsend 18; Jacobs 68; L'Estrange 132); public-domain translations Townsend 1867 (Project Gutenberg #21, Aesopica Townsend 18), Jacobs 1894 (Project Gutenberg #28, Aesopica Jacobs 68), Vernon Jones 1912 (Project Gutenberg #11339); and Aesopica Perry 226. These are the verified external inputs carried from Phase 1; no new URLs, editions, page numbers or quotations were introduced in Phase 3, and no web access was used.
- **Public-domain compliance (NFR-2):** Source tradition is ancient public domain; consulted translations pre-date 1929; modern copyrighted translations (including Laura Gibbs's 2002 Oxford translation) are explicitly excluded as source text and not copied.
- **Original wording and attribution (FR-3):** Manuscript opens with original title *The Sunny Meadow Race*, subtitle *A Tortoise and Hare Story*, and credit "An original retelling of Aesop's fable _The Tortoise and the Hare_." Every read-aloud line, title, moral and production note is original to Little Library; nothing is copied or lightly modernized from any translation. Brief's originality statement covers wording, characterization, art direction and interaction ideas.
- **Child-facing copy:** No external links or references in child-facing text.

## Docs Sync (P3.T2)

- `conductor/product.md`: only the first Open Questions & Assumptions bullet was replaced — from "Exact fable and final page count to be chosen at track planning; a short fable is preferred." to "Chosen fable and format (recorded at track planning): Aesop's _The Tortoise and the Hare_ (Perry Index 226), original title _The Sunny Meadow Race_ (subtitle _A Tortoise and Hare Story_), 10-page format (cover + Story Pages 1–8 + end page)."
- **No stale claims:** Scope v1 "roughly 8–12 pages including cover and end page" and Risks "start at ~8–10" are consistent with the 10-page format; "Story selection and adaptation" risk remains accurate; no other section changed.

## File-Touch Confirmation

- Task commits (`8f7bfcc..1ffbea2`) touch only:
  - `stories/tortoise-and-hare/manuscript.md` (P3.T1, within Touches)
  - `conductor/product.md` (P3.T2, within Touches; single bullet)
- `stories/tortoise-and-hare/story-brief.md` (within Touches) — **unchanged**, as permitted by the brief when no inconsistency/error is found.
- Evidence commit adds only `conductor/tracks/20261216-fable-selection-manuscript/verification/phase-3.md`.
- Gitignored artifacts under `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/`: `check-manuscript.mjs`, `check-output.txt`.
- No plan/spec/metadata/tracks/index/product-guidelines/review/pr edits; no app/runtime/code/test/package changes.

## Evidence Paths

- `stories/tortoise-and-hare/manuscript.md` — polished final manuscript.
- `stories/tortoise-and-hare/story-brief.md` — audited, unchanged.
- `conductor/product.md` — synced Open Questions & Assumptions bullet.
- `conductor/tracks/20261216-fable-selection-manuscript/verification/phase-3.md` — this report.
- `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` — deterministic checker script (gitignored).
- `.conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-output.txt` — saved checker stdout (gitignored).

## Deviations

- None.

## Notes

- **Task tracking:** P3.T1 committed as `01cceb9` (`docs(story): polish tortoise-and-hare manuscript`); P3.T2 committed as `1ffbea2` (`docs(conductor): record fable and page-count decision`); P3.T3 evidence committed separately; squashing/review is the primary agent's responsibility.
- **Verification:** `pnpm verify` ran synchronously in the foreground after the final edits and exited 0 on the first attempt; no formatting retry was needed.
- **No product/design decisions required:** All Phase 3 work followed the approved title, arc, characters, production notes and tap moments; no blockers.
- **Constraints respected:** No web use, no subagents, no user questions, no push/merge/rebase/reset/clean/switch/checkout/tag/stash, no Conductor state file edits.

## Primary verification

- **Verifier:** primary agent (independent re-run after subagent report)
- **Command:** `node .conductor/evidence/20261216-fable-selection-manuscript/phase-3/check-manuscript.mjs` — exit 0, `Checks failed: 0`, `Result: PASS`; 10 ordered page headings, story-page word counts 18/16/18/18/22/22/21/21, one `Tap moment` per story page with all sub-parts and optional/repeatable/no-fail flags, cover and end-page notes present, dash hygiene PASS, end-page moral present.
- **Command:** `pnpm verify` — exit 0; format:check 35 files OK, oxlint clean, svelte-check 0 errors / 0 warnings, Vitest 2 files / 22 tests passed, coverage 98.36% statements / 94.95% branches / 100% functions / 98.32% lines, validate:assets 5/5 checks OK, Vite production build succeeded (PWA precache 14 entries).
- **Reviewed diff:** `8f7bfcc..HEAD` touches only `stories/tortoise-and-hare/manuscript.md` (5 prose dash-cleanup edits), `conductor/product.md` (single Open Questions & Assumptions bullet), and this evidence file. No app/runtime/test/config files changed.
- **Guard note:** `phase_guard.py` reported `outside_touches: []`, `in_touches` includes `conductor/product.md`, clean working tree, `can_squash: true`, `unreported_commits: []`; its single blocker labels `conductor/product.md` a "forbidden conductor state file", which is a false positive — `conductor/product.md` is explicitly listed in Phase 3 `Touches` and P3.T2 is the user-approved FR-9 product open-questions sync. No conductor state file (plan, spec, metadata, tracks, index, review, pr) was modified by the subagent.
