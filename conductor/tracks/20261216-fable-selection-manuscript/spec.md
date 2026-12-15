# Select the public-domain fable and write the original page-by-page manuscript — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

This track establishes the story foundation for Little Library's first interactive storybook: an original, warm and gentle retelling of Aesop's *The Tortoise and the Hare* for ages 3–6. It delivers durable authoring artifacts under `stories/tortoise-and-hare/` — a story brief and a complete 10-page manuscript with read-aloud text and production notes for illustration, tap-to-discover beats and narration/sound — and records the story choice in the product docs. No application code, schema, art, audio or runtime feature is built in this track.

## Problem / Motivation

The foundation currently ships only a branded start screen. The next tracks — the visual style bible (RM-4), the typed book schema (RM-6), the narration pipeline (RM-8), and the art kit and reader shell (RM-5/RM-7) — all depend on a chosen fable, cast, setting and page-by-page story text. Without one approved manuscript, those tracks would invent story content in parallel and drift. A tight, reviewed manuscript gives every later track a single source of truth and keeps the first story small enough to reach production craft.

## Goals & Success Metrics

- **Goal:** Produce an approved story brief and complete 10-page manuscript for a warm, gentle, original retelling of *The Tortoise and the Hare*.
- **Metric:** All required files and sections exist; exactly 10 pages (cover + 8 story pages + end page); every story page has 12–24 words of read-aloud body text, an illustration brief, exactly one tap-to-discover beat, and a narration/sound cue; `pnpm verify` passes unchanged; the user approves the creative draft at the review gate.

## Scope

### In Scope

- Public-domain source research and provenance notes for Aesop's *The Tortoise and the Hare* (Perry Index 226).
- `stories/tortoise-and-hare/story-brief.md`: provenance, cast, setting, tone, reading-level principles, page structure and interaction philosophy.
- `stories/tortoise-and-hare/manuscript.md`: original title, 10 page sections (cover, 8 story pages, end page), read-aloud text and page-level production notes.
- Update `conductor/product.md` Open Questions & Assumptions to record the chosen fable, original title and 10-page format.
- Creative self-review evidence (read-aloud/tone/word-count/provenance checks) recorded in the track's verification files.

### Out of Scope

- Application code, Svelte components, CSS, routing, tests or build changes.
- `book.json`/Zod schema (RM-6), SVG art or style bible (RM-4/RM-5), reader shell (RM-7), Kokoro narration generation/audio (RM-8/RM-9), tap-hotspot implementation (RM-11), SFX/music production (RM-14).
- Hosting, deployment, CI or package changes.
- Final art direction, palette, character design or voice selection (downstream tracks).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | `story-brief.md` identifies the source as Aesop's *The Tortoise and the Hare* (Perry Index 226), states its public-domain status, lists the public-domain references checked, and states that all wording, characterization, art direction and interaction ideas are original. | must |
| FR-2 | `story-brief.md` records the creative foundation: cast, sunny woodland meadow setting, warm-and-gentle tone, US English, target ages 3–6, reading-level/vocabulary principles, 10-page structure and interaction philosophy. | must |
| FR-3 | `manuscript.md` presents an original title (with optional subtitle), credits Aesop's fable, and is an original retelling — not a copy of a modern copyrighted version. | must |
| FR-4 | `manuscript.md` contains exactly 10 clearly labeled pages in order: cover, story pages 1–8, and end page. The cover establishes title and world; the end page closes with one gentle moral line. | must |
| FR-5 | Each of the 8 story pages contains a read-aloud body of 12–24 words: short, rhythmic, read-aloud-friendly sentences; concrete words; repetition and onomatopoeia welcome; US English spelling/idiom; no condescension, sarcasm, scary beats or shaming. | must |
| FR-6 | Each story page includes three labeled production notes: `Illustration brief`, `Tap moment`, and `Narration & sound`. Cover and end page include the relevant illustration and narration/sound notes (and a tap moment if suggested there). | must |
| FR-7 | Every story page specifies exactly one optional tap-to-discover beat with a clear visual cue, a repeatable, no-fail response, and a multi-sensory suggestion (visual plus optional sound/text); the story remains complete if no tap is used. | must |
| FR-8 | The Hare is a little boastful and bouncy but never mean; the Tortoise is steady and kind; the race is friendly, both celebrate each other's strengths at the end, and no character is humiliated. | must |
| FR-9 | `conductor/product.md` Open Questions & Assumptions records the chosen fable, original title and 10-page format; no other product behaviour claims change. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Child-safe and calm: the manuscript respects `conductor/product-guidelines.md` for ages 3–6 — no manufactured urgency, fail states, scary beats, shame, ads or dark patterns. |
| NFR-2 | Original and compliant: public-domain source only; no copied modern retellings, copyrighted lyrics or unlicensed text; attribution and provenance documented in the story brief. |
| NFR-3 | Reusable, parseable authoring format: plain Markdown under `stories/tortoise-and-hare/`; consistent page headings and field labels (`Read-aloud`, `Illustration brief`, `Tap moment`, `Narration & sound`) so RM-4, RM-6 and RM-8 can reference pages reliably. |
| NFR-4 | Accessibility-conscious language: read-aloud-friendly syntax; no meaning conveyed only by colour or styling in the text; tap suggestions include a visible cue and an accessible alternative; every tap response has a short on-screen text equivalent. |
| NFR-5 | No runtime impact: no app dependencies, build, test or deployment changes; `pnpm verify` passes unchanged. |
| NFR-6 | References are real and checkable; no fabricated citations or unverifiable provenance claims. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `stories/tortoise-and-hare/story-brief.md` exists and covers Aesop/Perry 226 provenance, public-domain status, checked references, original-retelling statement, cast, setting, tone, US English, reading-level principles, 10-page structure and interaction philosophy. | FR-1, FR-2 |
| AC-2 | `stories/tortoise-and-hare/manuscript.md` has exactly 10 page sections in order — cover, story pages 1–8, end page — with a title/credit and the end page's gentle moral line. | FR-3, FR-4 |
| AC-3 | Every story page's read-aloud block contains 12–24 words inclusive (whitespace-delimited tokens; headings, labels and production notes excluded; onomatopoeia and contractions counted as written), confirmed by a deterministic count script recorded in evidence. | FR-5 |
| AC-4 | Every story page has non-empty `Illustration brief`, exactly one `Tap moment`, and non-empty `Narration & sound`; cover and end page include relevant notes. | FR-6, FR-7 |
| AC-5 | A recorded creative review against the product guidelines confirms warm gentle tone, friendly-rivals-to-friends arc, no shaming or scary beats, consistent US English and age-appropriate vocabulary. | FR-5, FR-8, NFR-1 |
| AC-6 | Every tap moment states a clear visual cue, an optional/repeatable/no-fail response, and an accessible alternative; no page requires a tap to complete the story. | FR-7, NFR-4 |
| AC-7 | `conductor/product.md` records the chosen fable, original title and 10-page format; the track changes no app/runtime files, and `pnpm verify` passes. | FR-9, NFR-5 |
| AC-8 | All listed references are real and checkable; the manuscript is demonstrably original wording with Aesop credited. | FR-1, FR-3, NFR-2, NFR-6 |

## Edge Cases

- **Word-count boundaries:** 12 and 24 words are both valid. Page headings, labels and production notes never count. Hyphenated words and contractions count as one whitespace-delimited token; onomatopoeia counts because it is read aloud.
- **Cover and end page:** the 12–24 word budget applies only to the 8 story pages. The cover carries the title (and optional short tagline); the end page carries a short closing scene note and the gentle moral line.
- **Original title:** the display title may differ from the classic title while the stable slug stays `tortoise-and-hare`; the title is approved during review.
- **Taps and audio:** every tap and sound cue is an optional enhancement. The read-aloud text alone must tell the complete story, and sound suggestions must never be the only way to understand a beat.
- **US English:** use US spelling and idiom consistently (e.g., *color*, *gray*, *toward*); avoid idioms that stump early readers or English-language learners.
- **No external links in child-facing text:** references live only in the story brief, never in read-aloud copy.

## Dependencies

- **Tracks:** none
- **External:** none — research uses public-domain references only; no services, credentials or API access required.

## Open Questions & Assumptions

- **Assumption:** the original title and final wording are authored in this track and approved by the user at the review gate.
- **Assumption:** the stable directory slug `tortoise-and-hare` does not change even if the display title is original.
- **Assumption:** the manuscript is an authoring source, not runtime data; RM-6 will translate it into a typed `book.json`.
- **Assumption:** the 12–24 word budget applies to the 8 story pages only; cover and end page stay short and unconstrained.
- **Assumption:** the story brief cites Aesop/Perry 226 and only references the writer actually checks; no specific public-domain edition is mandated.

## References

- `conductor/product.md` — vision, target users, v1 scope, open questions.
- `conductor/product-guidelines.md` — creative principles, voice & tone, accessibility, permissions.
- `conductor/roadmap.md` — RM-3 (this track), RM-4, RM-6, RM-8 dependencies.
- Aesop's *The Tortoise and the Hare*, Perry Index 226 — public-domain fable tradition; checked references are listed in the story brief.
