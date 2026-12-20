# Little Library — Product Guidelines

**Purpose:** These are north stars, not a rulebook. They protect the experience we want for children and grown-ups without dictating how a story should look, sound or behave. Everything here is a default unless it touches child safety, accessibility, honesty or calm — and even then, the solution should expand creativity, not flatten it. If a rule and the story disagree, the story can win when the result still feels safe, kind, accessible and unhurried. Document deliberate deviations in the story's notes.

## Creative Principles

- **Story first, always.** Every illustration, motion, sound and interaction should deepen the story or the child's place inside it. If it doesn't, change it or cut it. Experiment freely when it serves the story.
- **Calm is the canvas.** Designed for ages 3–6 and their grown-ups. Leave room for quiet, pauses and slow looking. No manufactured urgency, reward loops, ads, tracking or dark patterns.
- **Warmth, wonder and wit.** Children are never talked down to. The emotional register — gentle, playful, mysterious, lyrical — is chosen per story, with room for surprise, humour and beauty.
- **Craft over volume.** Every asset is agent-generated (including build-time AI-generated painted illustrations with recorded provenance) and then refined to a production-grade bar. Each page, word, note and frame earns its place; quality of composition, light, typography, motion and sound matters more than quantity.
- **Painted illustrations, shared tokens.** The shipped story art is painted/hybrid gouache and paper-cut illustration delivered through versioned masters, WebP derivatives, a validated manifest and gentle stage motion; this deliberately deviates from the original modular SVG production kit assumption, which was retired in Phase 3. Reusable tokens, schemas, motion presets and tooling create coherence and speed, while each spread or story may break the system when an idea calls for it. Modules are starting points, not cages.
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
- **Art:** painted/hybrid illustration on every _Sunny Meadow Race_ view — library, cover, end page and Story Pages 1–8 — from the validated art manifest (`stories/tortoise-and-hare/art.json`) and `PaintedStage.svelte`: committed 1600×1000 PNG masters (docs-only) are deterministically encoded to runtime WebPs with dev-only `sharp` and precached offline, with gentle overscan drift, fine-pointer parallax, decorative overlays, painted manifest hotspot anchors, calm freeze, and a committed deterministic review pack (`pnpm build && pnpm review:art`). The illustrations are AI-generated at build time (Antigravity image-generator / Nano Banana Gemini for approved Story Page 3 and Story Page 7 anchors; local Qwen-Image 2.1 GGUF via ComfyUI for the recomposed Cover and remaining views; no runtime AI calls), with provenance recorded in the manifest, docs and grown-ups ledger. The legacy SVG production kit/scenes/rigs/inline templates were retired in Phase 3; lightweight token fallback stages inside `src/components/reader/**` remain only for no-art stories/views, and the not-found view is a simple HTML fallback. RM-13 final art approval is pending human approval at the merge gate.
- **Sound and narration (RM-9, delivered):** `Start story` or the first Listen tap unlocks audio synchronously within the user gesture; story pages then auto-play sentence narration when Sound is on, while cover and end narration require an explicit Listen tap. The read-along text highlights the current word with a non-color-only cue; Pause/Resume, Replay and one clear `Sound` control (`Sound On`/`Sound Off`, `aria-pressed`) are available with 64 px+ targets and accessible names. Sound preference persists locally at `little-library.reader.sound` (default on, safe fallbacks); Sound off mutes/stops active narration and unmute/reload never auto-starts. Hidden tabs pause and stay paused on return; navigation/history/`Read again` stop/reset playback; missing or blocked clips show a calm retryable status. No auto-advance on clip end. RM-14 adds gentle ambience/music beds under the same Sound control that duck under narration and restore afterwards, with richer per-page tap sounds that never interrupt a sentence; final listening approval remains pending the merge gate. Final narration voice selection remains pending human listening (default `af_heart` clips are generated).
- **Hotspots (RM-11, delivered):** tap-to-discover hotspots on Story Pages 1–8 have discoverable visual cues (plus an optional gentle idle hint), are repeatable, and respond with visual feedback plus optional synthesized sound and/or a short line of text, with accessible equivalents and no fail states. No hidden-only or timed hotspots. All story-page hotspots are anchored to painted manifest placements through `getPaintedHotspotAnchor` and the existing `TapHotspot` projection/panel-avoidance contract.
- **Motion and calm (RM-10, delivered):** token-driven page transitions, calm mode forced by OS reduced-motion, painted-stage overscan drift and fine-pointer parallax, and fallback-stage layer parallax; all painted and overlay motion freezes under Calm/reduced motion.

**Planned for later tracks (not yet shipped):**

- **Final art (RM-13):** painted production art is delivered for library, cover, end and Story Pages 1–8 from the validated manifest (not-found remains a simple HTML fallback; no-art views keep token fallback stages); final art approval is pending human approval at the merge gate, with the deterministic painted review pack and per-view agent review record in the track verification evidence.
- **Offline narration precaching (RM-16):** narration MP3s are intentionally not precached (shell-only precache); production offline audio caching/precache scope remains deferred.
- **Narration voice approval:** default `af_heart` story clips are generated; final voice selection requires human listening and remains pending.

## Accessibility

- **Baseline:** WCAG 2.2 AA plus child-friendly rules — 64 px+ tap targets, visible focus, full keyboard operation, screen-reader names and roles, 4.5:1 contrast for body text, no color-only cues, on-screen text for all narration, reduced-motion honored at OS and in-app level, no time limits.
- **Creative accessibility:** "calm mode" is its own artful cut, not a stripped version. Alt text is written with care.
- **Verification:** automated axe checks in Playwright plus manual real-device QA on an iPad in Safari.

## Design System & Component Conventions

- **Painted pipeline and tokens:** CSS custom properties for color, type, spacing, radius, shadow, and motion duration/easing. The global art token layer (`--art-*` groups for palette, light/shadow, characters, depth/atmosphere and UI pairs) lives in `src/styles/art-tokens.css`, imported by `src/styles/tokens.css`, and is documented with fallback rules in [the visual style bible](../docs/art/style-bible.md) and [asset conventions](../docs/art/asset-conventions.md). Painted masters follow the palette/light direction; UI, hotspot overlays, token fallback stages and static reference plates reference these tokens. Tokens are a shared language and are always overridable.
- **Manifests, schemas and reusable pieces:** strict typed story/narration/art manifests, reusable Svelte shell views and motion presets, token fallback stages, and deterministic asset tools with stable kebab-case scene keys and semantic anchor IDs, following [asset conventions](../docs/art/asset-conventions.md), the [painted art guide](../docs/art/painted-art.md) and reviewed against [the fidelity checklist](../docs/art/fidelity-checklist.md).
- **Separation:** body copy lives in HTML, not baked into painted art or illustration SVG; UI overlays sit above the painted stage; painted masters/WebPs and the review pack are documented and reproducible through `pnpm optimize:art`, `pnpm review:art`, `pnpm validate:assets` and `pnpm verify:full`.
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
- Source text is public-domain; assets are agent-generated/painted under human direction and refined; licences and provenance are documented (OFL fonts, Apache-2.0 Kokoro weights, Apache-2.0 dev-only `sharp`, permissive dependencies, AI-generated illustration provenance with no runtime AI calls). Credits, the synthetic-narration disclosure, AI-illustration provenance, a plain-language privacy note and the structured licence ledger appear in the "For grown-ups" panel at `/grown-ups` (linked only from library, cover and end), with no external links.
- Child-facing content follows children's digital-book guidance: enhancements serve the narrative, narration is optional and controllable, hotspots have clear cues, and quiet space is preserved. No external links in the child-facing flow.

## Open Questions & Assumptions

- The house visual system and *The Sunny Meadow Race* palette, light, typography (Fredoka display + Andika body), character designs and motion cues are defined in [the visual style bible](../docs/art/style-bible.md); painted illustration is the shipped production medium (deviation from the earlier modular SVG kit assumption, retired in Phase 3). Tone, sound palette and story-specific interaction ideas remain intentionally decided per story and art direction, not fixed here.
- English only in v1; spelling variant follows the chosen narration voice.
- WCAG 2.2 AA is the target; AAA is a nice-to-have where it does not compromise the art.
- The grown-up panel (`/grown-ups`) final content and placement are settled (RM-15 delivered): story credits, narration disclosure, privacy note and licence ledger, with entry links only on library, cover and end.
- Calm-mode visual equivalents and motion rules are defined in [the visual style bible](../docs/art/style-bible.md) and [fidelity checklist](../docs/art/fidelity-checklist.md); concrete timings are calibrated alongside the first scene prototype.
