# Conductor Roadmap

<!-- next-rm-id: 34 -->

> Planned and future work. The roadmap stores **intent** — ordering, priority,
> and dependencies — not live state. `conductor-status` joins every entry whose
> `track` column is filled to that track's real metadata and registry state, so
> this file never has to be kept in sync by hand. Reorder rows within a bucket
> to set sequence. The roadmap is forward-looking: when a track completes, the
> completion commit removes its row — there is no Done bucket. Abandoned tracks
> move to `Dropped` with an `abandoned after <track-id>` reason. Use
> `conductor-roadmap` to add, refine, promote, or drop items; do not hand-edit
> the `id` or `track` columns.

**V1 at a glance:** one complete interactive storybook (cover + 8–12 story pages
+ end page), shipped as a public PWA with production-grade modular SVG art,
read-aloud narration, tap-to-discover moments, parallax depth and a showcase
package. **Now** holds the first four foundational tracks; **Next** holds the
rest of the V1 build in intended sequence; **Later** holds optional V1 stretch
ideas. Explicit product non-goals (accounts, analytics, mini-games, native apps,
multi-book shell, read-myself, localisation) are intentionally not on this
roadmap.

## Now

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-1 | Scaffold the Vite + Svelte + TypeScript PWA foundation with pinned tooling, fonts, tokens, and verify scripts | chore | high | — | 20261215-scaffold-pwa-foundation | user |
| RM-2 | Connect the GitHub remote and Cloudflare Pages project with PR previews and production deploys | chore | high | RM-1 | — | user |
| RM-3 | Select the public-domain fable and write the original page-by-page manuscript | feature | high | — | — | user |
| RM-4 | Author the visual style bible, fidelity checklist, art tokens, and asset conventions | chore | high | RM-3 | — | user |

## Next

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-5 | Build the modular SVG art kit, asset validate/optimize tools, and kit gallery | feature | high | RM-1, RM-4 | — | user |
| RM-6 | Define the typed book.json story schema, content validation, and fixture story | feature | high | RM-1, RM-3 | — | user |
| RM-7 | Build the reader shell with SVG stage, self-hosted typography, routing, page navigation, and local state restore | feature | high | RM-1, RM-4 | — | user |
| RM-8 | Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata | feature | high | RM-1, RM-3 | — | user |
| RM-9 | Build the AudioController and read-along narration UI with word highlighting, pause/replay, and mute | feature | high | RM-6, RM-7, RM-8 | — | user |
| RM-10 | Build parallax depth, page transitions, and the reduced-motion calm-mode motion system | feature | high | RM-5, RM-7 | — | user |
| RM-11 | Build the tap-to-discover hotspot system with cues, idle hints, multi-sensory feedback, and accessibility | feature | high | RM-6, RM-7, RM-9 | — | user |
| RM-12 | Prove the vertical slice: one production-grade spread end-to-end on tablet | feature | high | RM-5, RM-6, RM-7, RM-8, RM-9, RM-10, RM-11 | — | user |
| RM-13 | Produce the remaining spreads, cover, and end page to production fidelity and approve the final art | feature | high | RM-12 | — | user |
| RM-14 | Produce and integrate SFX, ambience, and a gentle music bed with ducking and quiet handling | feature | high | RM-8, RM-9, RM-12, RM-13 | — | user |
| RM-15 | Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger | feature | high | RM-3, RM-7, RM-8, RM-13 | — | user |
| RM-16 | Complete the PWA: manifest, icons, precache budget, offline replay, install hint, quiet updates, and CSP headers | feature | high | RM-2, RM-7, RM-13, RM-14 | — | user |
| RM-17 | Audit and remediate accessibility to WCAG 2.2 AA across reader, calm mode, narration, and overlays | feature | high | RM-9, RM-10, RM-11, RM-13, RM-15 | — | user |
| RM-18 | Build E2E journeys, deterministic visual baselines, and axe coverage across pages and states | chore | high | RM-13, RM-15, RM-16, RM-17 | — | user |
| RM-19 | Enforce performance budgets, cross-browser checks, and real iPad/Android QA | chore | high | RM-13, RM-14, RM-16 | — | user |
| RM-20 | Harden reader edge cases: preloading, blocked audio, slow/offline network, orientation, 404, and error boundaries | feature | high | RM-9, RM-16, RM-19 | — | user |
| RM-21 | Run the child-and-family playtest and resolve calm-UX and comprehension findings | chore | high | RM-13, RM-17, RM-20 | — | user |
| RM-22 | Package the public showcase: portfolio narrative, walkthrough video, social/OG previews, release notes, and v1 tag | chore | high | RM-2, RM-13, RM-19, RM-21 | — | user |
| RM-23 | Complete final documentation and runbooks: README, art-kit guide, style bible, narration regeneration, and deploy/rollback | chore | medium | RM-13, RM-15, RM-16, RM-22 | — | user |

## Later

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-24 | Expand the kit gallery into an interactive story inspector with state deep links and accessibility annotations | feature | low | RM-5, RM-7 | — | user |
| RM-25 | Add optional grown-up auto-advance that turns the page after narration settles | feature | low | RM-9, RM-21 | — | user |
| RM-26 | Add tap-any-word pronunciation playback and an illustrated word-glossary overlay | feature | low | RM-6, RM-8, RM-9 | — | user |
| RM-27 | Add opt-in device-tilt parallax with iOS motion permission and a static fallback | feature | low | RM-10, RM-11 | — | user |
| RM-28 | Add hidden seek-and-find details, collectible endpaper stickers, and a gentle sticker book | feature | low | RM-13, RM-21 | — | user |
| RM-29 | Add alternative voice takes, or record a human narration upgrade using the same manifest | feature | low | RM-8, RM-21 | — | user |
| RM-30 | Add palette or time-of-day theme variants (for example dusk) to exercise tokens and mood | feature | low | RM-4, RM-7 | — | user |
| RM-31 | Add a printable activity sheet or colouring page generated from approved story art | feature | low | RM-13, RM-23 | — | user |
| RM-32 | Add a subtle idle "find it" hint layer and soft haptic taps where supported | feature | low | RM-10, RM-11 | — | user |
| RM-33 | Produce a print-ready storybook PDF export from the same SVG sources | feature | low | RM-13, RM-23 | — | user |

## Dropped

| id | title | reason |
| --- | --- | --- |
