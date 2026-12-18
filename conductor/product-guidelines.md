# Little Library — Product Guidelines

**Purpose:** These are north stars, not a rulebook. They protect the experience we want for children and grown-ups without dictating how a story should look, sound or behave. Everything here is a default unless it touches child safety, accessibility, honesty or calm — and even then, the solution should expand creativity, not flatten it. If a rule and the story disagree, the story can win when the result still feels safe, kind, accessible and unhurried. Document deliberate deviations in the story's notes.

## Creative Principles

- **Story first, always.** Every illustration, motion, sound and interaction should deepen the story or the child's place inside it. If it doesn't, change it or cut it. Experiment freely when it serves the story.
- **Calm is the canvas.** Designed for ages 3–6 and their grown-ups. Leave room for quiet, pauses and slow looking. No manufactured urgency, reward loops, ads, tracking or dark patterns.
- **Warmth, wonder and wit.** Children are never talked down to. The emotional register — gentle, playful, mysterious, lyrical — is chosen per story, with room for surprise, humour and beauty.
- **Craft over volume.** Every asset is agent-generated and then refined to a production-grade bar. Each page, word, note and frame earns its place; quality of composition, light, typography, motion and sound matters more than quantity.
- **Modular, not monotonous.** Reusable kits, rigs and tokens create coherence and speed, but each spread or story may break the system when an idea calls for it. Modules are starting points, not cages.
- **Gentle agency.** Children can tap, pause, replay and explore at their own pace. Interactions give clear feedback, have no fail states, and grown-ups can control sound and pacing without friction.
- **Accessible by default.** Accessibility is part of the craft, never a retrofit. Where a creative choice needs an alternative (for example, reduced motion), design a version that is just as beautiful rather than a stripped-down fallback.
- **Private and honest.** No accounts, ads, tracking or third-party runtime calls. Credits, synthetic narration disclosure and a plain-language privacy note live in a quiet grown-up space.

## Permission to Create

Nothing in this document should reject an idea just because it isn't listed here. A direction may only be pushed back on when it harms a child, breaks accessibility, confuses core navigation, violates privacy or licenses, or captures attention instead of serving the story.

- **Art:** any medium or visual language is welcome, per story — paper-cut, gouache, collage, pencil, screen-print, ink, mixed media. Palette, line, texture, composition and type can change with each story. Tokens record the chosen language; they do not police it. The default house style lives in [the visual style bible](../docs/art/style-bible.md) as a starting point and quality bar, not a restriction; deliberate deviations are welcome when they serve the story and are documented in the story's art notes.
- **Story:** adapt freely from the public-domain source. Tone can bend gentle, funny, mysterious or lyrical. Pages can break the grid, be wordless, use oversized type, use silence or offer a gatefold-style reveal. Page count is flexible around the 8–12 page target.
- **Audio:** choose the voice, pace, ambience, music or sound effects — or deliberate silence — to suit the story. Kokoro TTS is the starting tool; a human-recorded voice remains an acceptable upgrade path. Sound may be playful, minimal or rich.
- **Product:** invent interactions beyond simple taps — holding, dragging, making sounds, seek-and-find, optional tilt or more — provided there is a clear cue, an accessible equivalent and no pressure or failure. Controls can be restyled freely; their behavior stays predictable.

## Voice & Tone

- **Story text:** read-aloud-friendly, concrete and rhythmic; chosen tone per story; no condescension, sarcasm or scary beats aimed at young children. English in v1.
- **UI microcopy:** short, plain and action-led — "Start story", "Next", "Read again", "Sound". Pair icons with labels, never blame the child, avoid jargon.
- **Grown-up info:** brief, clear and honest — credits, synthetic narration disclosure and "no data collected" privacy note.

## UX Principles & Interaction Patterns

**Implemented in the delivered reader shell (RM-7, RM-9, RM-10, RM-11, RM-12; see [reader shell reference](../docs/reader-shell.md)):**

- **Library-first arrival:** `/` opens the calm reading nook showing every valid story on the shelf with large `Open` targets; selecting a story shows its cover with title, tagline, credit, production cover art, `Start story` and conditional `Continue reading`. `Start story` always begins at page 1; the cover waits for a tap and nothing auto-plays.
- **Page turn:** story pages present read-aloud text in an HTML panel over the stage with large `Back`/`Next` controls as the primary path; `ArrowLeft`/`ArrowRight` (modifiers and editable fields ignored) and a ~48 px horizontal stage swipe are alternate paths. Swipes never start from panels, read-aloud text, controls or interactive targets; browser Back/Forward and deep links work.
- **Pacing:** page turns are child-led with no auto-advance; no scores, timers, streaks, loot, ads or tracking. The experience stays noise-free and calm.
- **Finish and Read again:** the end page shows the closing line, a separate moral callout and credit. `Read again` clears only that story's saved progress and returns to the cover; `Back to library` returns to `/`.
- **Restoring:** last page per story is kept in local storage (`little-library.reader.progress`, schema version 1); cover/library visits never save or clear it, invalid/corrupt/quota/unavailable storage falls back safely without errors, and `Continue reading` appears only when a valid saved page exists in the manifest.
- **Focus, titles and motion:** client-side navigation moves focus to `#reader-main` and sets a per-view document title; focus outlines are always visible; targets meet 64 px+; Motion `15.0.3` drives token-based route transitions and fine-pointer-only stage parallax with restrained ambient drift (deep links skip entrance motion and hidden documents suspend motion); an accessible persisted calm-mode toggle honors system reduced motion, disables travel/parallax/ambient loops and uses immediate or short opacity-only transitions; the shell has zero serious/critical axe violations at 1280×800, 1024×768 and 390×844.
- **Art:** production inline kit-composed art on every _Sunny Meadow Race_ view — library, cover, end page and Story Pages 1–8 (RM-12 Page 3 slice, completed by production book art: deterministic inline SVG + metadata in `index.html` within the existing shell precache, with production rig/calm/hotspot wiring; no rasters, no `<text>`). The runtime reader imports art types only and kit SVGs/`kit.json`/gallery/review renders are not shipped in `dist/` or precached. Fallback token-SVG stages inside `src/components/reader/**` remain only for no-recipe views, and the not-found view is a simple HTML fallback. RM-13 final art approval is pending human approval at the merge gate.
- **Sound and narration (RM-9, delivered):** `Start story` or the first Listen tap unlocks audio synchronously within the user gesture; story pages then auto-play sentence narration when Sound is on, while cover and end narration require an explicit Listen tap. The read-along text highlights the current word with a non-color-only cue; Pause/Resume, Replay and one clear `Sound` control (`Sound On`/`Sound Off`, `aria-pressed`) are available with 64 px+ targets and accessible names. Sound preference persists locally at `little-library.reader.sound` (default on, safe fallbacks); Sound off mutes/stops active narration and unmute/reload never auto-starts. Hidden tabs pause and stay paused on return; navigation/history/`Read again` stop/reset playback; missing or blocked clips show a calm retryable status. No auto-advance on clip end. RM-14 adds gentle ambience/music beds under the same Sound control that duck under narration and restore afterwards, with richer per-page tap sounds that never interrupt a sentence; final listening approval remains pending the merge gate. Final narration voice selection remains pending human listening (default `af_heart` clips are generated).
- **Hotspots (RM-11, delivered):** tap-to-discover hotspots on Story Pages 1–8 have discoverable visual cues (plus an optional gentle idle hint), are repeatable, and respond with visual feedback plus optional synthesized sound and/or a short line of text, with accessible equivalents and no fail states. No hidden-only or timed hotspots. All story-page hotspots use production rig/calm/hotspot wiring anchored to their inline scene metadata (Story Page 3 first, via RM-12).
- **Motion and calm (RM-10, delivered; production rigs on every production scene):** stage pointer parallax/ambient drift, token-driven transitions, and persisted calm mode forced by OS reduced-motion; every production rig follows the same calm policy.

**Planned for later tracks (not yet shipped):**

- **Final art (RM-13):** whole-book production art is delivered for library, cover, end and Story Pages 1–8 (not-found remains a simple HTML fallback; no-recipe views keep fallback stages); final art approval is pending human approval at the merge gate, with deterministic review renders and the per-view fidelity record in the track verification evidence.
- **Offline narration precaching (RM-16):** narration MP3s are intentionally not precached (shell-only precache); production offline audio caching/precache scope remains deferred.
- **Narration voice approval:** default `af_heart` story clips are generated; final voice selection requires human listening and remains pending.

## Accessibility

- **Baseline:** WCAG 2.2 AA plus child-friendly rules — 64 px+ tap targets, visible focus, full keyboard operation, screen-reader names and roles, 4.5:1 contrast for body text, no color-only cues, on-screen text for all narration, reduced-motion honored at OS and in-app level, no time limits.
- **Creative accessibility:** "calm mode" is its own artful cut, not a stripped version. Alt text is written with care.
- **Verification:** automated axe checks in Playwright plus manual real-device QA on an iPad in Safari.

## Design System & Component Conventions

- **Tokens:** CSS custom properties for color, type, spacing, radius, shadow, and motion duration/easing. The global art token layer (`--art-*` groups for palette, light/shadow, characters, depth/atmosphere and UI pairs) lives in `src/styles/art-tokens.css`, imported by `src/styles/tokens.css`, and is documented with fallback rules in [the visual style bible](../docs/art/style-bible.md) and [asset conventions](../docs/art/asset-conventions.md). SVG fills and strokes reference these tokens so palettes can be rethemed; each story may extend them with its own art sheet tokens. Tokens are a shared language and are always overridable.
- **Modular kits:** SVG part fragments (characters, expressions, props, backgrounds, depth layers), reusable Svelte scene components, UI controls and motion presets, with stable kebab-case file names, semantic scene keys and preserved SVG IDs, following [asset conventions](../docs/art/asset-conventions.md) and reviewed against [the fidelity checklist](../docs/art/fidelity-checklist.md).
- **Separation:** body copy lives in HTML, not inside illustration SVG; UI overlays sit above the SVG stage; art kits are documented in a lightweight dev gallery route so future stories can browse and reuse them.
- **A living style guide:** [the visual style bible](../docs/art/style-bible.md) records the global visual system and the per-story chapter; it evolves with the work and stays a quality bar, not a cage. Producers iterate visibly against [the fidelity checklist](../docs/art/fidelity-checklist.md), and deviations that serve a story are documented rather than suppressed.

## Content Style & Terminology

- Short sentences, common concrete words, repetition and onomatopoeia welcome; avoid idioms that stump early readers or English-language learners.
- Use "story" (not "content"), "Sound" for the single audio toggle, "Next" / "Back" for page controls, "Read again" for restarting.
- English v1; US or UK spelling follows the chosen narration voice per story. UI strings stay centralised in the manifest/strings module and story text in the book manifest so future translations are easy. Text is never baked into illustration outlines.

## Platform & Book Conventions

- **Tablet landscape first** (roughly 4:3 to 16:10), with generous safe zones. Phone portrait is a functional fallback, not separately art-directed in v1. Desktop centers the same stage with the same controls.
- **PWA:** a gentle, dismissible install hint for grown-ups and a quiet offline-ready indicator; no nag modals. Updates apply on next launch or page turn. Browser Back returns to the previous page; Escape closes overlays; no scroll traps.
- **Reader state only:** no CLI or developer tooling is part of the reader experience.

## Legal, Privacy & Compliance

- No accounts, analytics, ads, tracking scripts, third-party runtime requests, personal data collection or cookies; preferences are local-only.
- Source text is public-domain; assets are agent-generated and refined; licenses are documented (OFL fonts, Apache-2.0 Kokoro weights, permissive dependencies). Credits, the synthetic-narration disclosure, a plain-language privacy note and the structured licence ledger appear in the "For grown-ups" panel at `/grown-ups` (linked only from library, cover and end).
- Child-facing content follows children's digital-book guidance: enhancements serve the narrative, narration is optional and controllable, hotspots have clear cues, and quiet space is preserved. No external links in the child-facing flow.

## Open Questions & Assumptions

- The house visual system and *The Sunny Meadow Race* palette, light, typography (Fredoka display + Andika body), character designs and motion cues are defined in [the visual style bible](../docs/art/style-bible.md); tone, sound palette and story-specific interaction ideas remain intentionally decided per story and art direction, not fixed here.
- English only in v1; spelling variant follows the chosen narration voice.
- WCAG 2.2 AA is the target; AAA is a nice-to-have where it does not compromise the art.
- The grown-up panel (`/grown-ups`) final content and placement are settled (RM-15 delivered): story credits, narration disclosure, privacy note and licence ledger, with entry links only on library, cover and end.
- Calm-mode visual equivalents and motion rules are defined in [the visual style bible](../docs/art/style-bible.md) and [fidelity checklist](../docs/art/fidelity-checklist.md); concrete timings are calibrated alongside the first scene prototype.
