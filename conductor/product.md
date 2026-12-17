# Little Library — Product Definition

**Vision:** Little Library is an interactive children's digital storybook that brings picture books to life with live SVG illustration, gentle motion, parallax depth, read-along narration and tap-to-discover moments. It is a portfolio showcase: a small, polished web/PWA experience that demonstrates production-grade SVG art and calm, story-first interaction. Every asset is agent-generated, refined to a high-fidelity standard, and built as a modular piece that future Little Library stories can reuse.

**Problem:** Most children's screen content competes for attention with noise, ads and reward loops. Little Library offers calm, story-first screen time for young children and their grown-ups, where every animation and interaction deepens the story instead of distracting from it.

## Target Users

- **Children aged 3–6** — pre-readers and emerging readers who look, listen, tap and follow along.
- **Grown-ups** — parents, carers and teachers who read alongside the child and choose what screen time looks like.
- **Showcase visitors** — portfolio viewers, peers and potential collaborators evaluating the craft.

## Core Use Cases

1. Share one short story in a calm sitting, with narration reading each page aloud.
2. Let the child tap clear, story-serving surprises that respond with visuals, sound and a little text.
3. Let a grown-up pause, replay or mute narration and move between pages at a comfortable pace.
4. Open the public showcase URL, install the PWA, and revisit offline after the first load.

## Goals & Success Metrics

- **Primary goal:** a public, polished showcase piece that shows what gentle SVG storytelling can be.
- **Success criteria:** a complete story playable from cover to end on the public URL; smooth motion (target 60 fps on a current tablet) with clean console and working offline PWA replay; visible craft in illustration, depth, voice and motion; a recorded walkthrough suitable for a portfolio.
- **Quality validation:** a few children aged 3–6 can complete the story calmly, use the tap moments and want to read it again.

## Core Flows

1. **Arrival:** Library-first reading nook (`/`) lists every valid story on the shelf; opening a story shows the cover with title, tagline, credit, placeholder stage art and `Start story` (plus conditional `Continue reading`). Nothing auto-plays before a user gesture. Narration unlocks on the first gesture (`Start story` or Listen) and exposes a persistent Sound toggle; cover and end offer explicit-only Listen, while story pages auto-play after unlock when Sound is on. The cover also carries the calm-mode toggle and placeholder-stage motion hooks.
2. **Read (delivered shell, RM-9 narration/read-along, RM-10 motion/calm, RM-11 hotspots and RM-12 production Page 3):** The delivered story pages show HTML read-aloud text over a calm stage with large Back/Next controls, keyboard arrows and stage swipe; pages are child-led with no auto-advance. The placeholder stages provide gentle pointer parallax/ambient drift, token-driven page transitions and a per-view Calm mode toggle (persisted in-app and forced by the OS reduced-motion setting). Narration delivers gesture-unlocked sentence playback with read-along word highlighting, Pause/Resume/Replay and Sound controls, persistent Sound preference (`little-library.reader.sound`, mute stops playback and unmute never auto-starts), pause on hidden tab, stop/reset on navigation/history/`Read again`, calm retryable status for missing/blocked clips, and no auto-advance when a clip ends. RM-11 tap-to-discover hotspots are delivered on pages 1–8 with discoverable cues, repeatable responses, visual plus optional synthesized sound/text feedback, accessible equivalents and no fail states. RM-12 delivers the production vertical slice: only Story Page 3 renders production kit-composed inline art (deterministic inline SVG + metadata in `index.html` within the existing shell precache) with production rig/calm/hotspot wiring; the library, cover, end page and Story Pages 1–2 and 4–8 remain placeholder.
3. **Finish:** End page with a gentle derived closing line, separate moral callout, credits, `Read again` (clears this story's saved progress and returns to the cover) and `Back to library`.
4. **Offline return:** After first load, the precached reader shell opens and navigates the story (including deep links) offline; narration MP3 clips are intentionally not precached (shell-only precache) and RM-16 offline narration precaching remains deferred. The RM-12 production Page 3 inline SVG + metadata ship in `index.html` within the existing shell precache, while kit SVGs/`kit.json`/gallery are not shipped in `dist/` or precached and remaining pages remain placeholder pending RM-13 final art.

## Scope (v1)

- One complete short Aesop's fable adaptation, roughly 8–12 pages including cover and end page.
- **Shelf-ready single-story library and complete reader shell (delivered, RM-7; narration/read-along delivered, RM-9; motion/parallax/calm delivered, RM-10; tap-to-discover hotspots delivered, RM-11; production Page 3 vertical slice delivered, RM-12):** a library-first entry that discovers valid `stories/*/book.json` manifests, plus cover, pages 1-8, end and friendly not-found routes with history navigation, local last-page progress, accessible focus/titles, keyboard and swipe controls, and a calm, noise-free reading experience (no auto-advance, no reward loops). RM-9 delivers gesture-unlocked sentence playback, word highlighting, Pause/Resume/Replay, persistent Sound preference at `little-library.reader.sound`, calm retryable status, and no auto-advance on clip end. RM-10 delivers placeholder-stage pointer parallax/ambient drift, token-driven transitions, and persisted calm mode forced by OS reduced-motion. RM-11 delivers tap-to-discover hotspots on pages 1–8 with discoverable cues, repeatable visual plus optional synthesized sound/text feedback, accessible equivalents, and no fail states. RM-12 delivers production kit-composed art only on Story Page 3 (deterministic inline SVG + metadata in `index.html` within the existing shell precache, with production rig/calm/hotspot wiring); the runtime reader imports art types only and kit SVGs/`kit.json`/gallery are not shipped in `dist/` or precached. The library, cover, end page and Story Pages 1–2 and 4–8 remain placeholder token-SVG. Remaining open scope is RM-13 whole-book final art (final art approval is a human decision), RM-16 offline narration precaching (narration MP3s are intentionally not precached; shell-only precache), and pending human narration voice approval.
- Original text and original SVG illustration; tablet landscape is the primary composition (roughly 4:3 to 16:10).
- All assets agent-generated under human direction, refined to a production-grade bar, and built as modular, reusable pieces.
- Read-to-me narration via pre-generated Kokoro TTS, with word/sentence highlighting and pause/replay/mute controls.
- Tap-to-discover interactions, parallax depth, gentle secondary motion (delivered: RM-10 placeholder-stage pointer parallax/ambient drift, token-driven transitions and persisted calm mode forced by OS reduced-motion; RM-11 tap-to-discover hotspots on pages 1–8 with discoverable cues, repeatable visual plus optional synthesized sound/text feedback, accessible equivalents and no fail states; RM-12 production rig/calm/hotspot wiring on Story Page 3 only).
- Public web URL plus offline-capable PWA. English only.
- Free and open-source tooling; no recurring service costs.

## Non-Goals (v1)

- Accounts, cloud sync, backend services.
- Multi-book catalog management (search, filtering, per-book administration, accounts or multi-story browse beyond the simple shelf) — assets are built for reuse in future stories and the delivered library-first shelf lists any valid story manifest, but catalog management is out of scope in v1.
- Native app-store builds.
- Analytics, ads or tracking.
- Branching story choices, mini-games or quizzes.
- Read-myself mode.
- Authoring CMS or editor.
- Localisation.

## Production Approach: Agent-Generated, Refined, Modular Assets

- **All assets are agent-generated.** Story adaptation, SVG illustration (characters, props, backgrounds), animation and motion presets, layout/UI, narration via Kokoro TTS, and any audio/SFX are produced by AI agents under human direction. The human role is art director, editor and QA: judging output, asking for revisions and approving each asset. No commissioned illustration or voice talent in v1.
- **Refined to production grade.** First-pass agent output is treated as a draft. Every asset goes through a visible refinement loop: generate → render/capture → critique against the [visual style bible](../docs/art/style-bible.md) and [fidelity checklist](../docs/art/fidelity-checklist.md) → revise → re-test on target devices → approve. "Production grade" means a coherent palette, light and line style; clean silhouettes and typography; warmth and character appeal; no unintended artifacts; accessible contrast; smooth tablet performance; and conformance with [asset conventions](../docs/art/asset-conventions.md).
- **Modular and reusable.** Assets are built as reusable building blocks: tokenised palettes and lighting, layered background/depth kits, character rigs with expression/prop swaps, reusable UI controls, motion/easing presets, the narration manifest schema, and generation/QA scripts. v1 ships one story, but every asset should be reusable or extensible in later stories rather than a disposable one-off.

## Constraints

- Solo builder, no hard deadline; quality over speed; free/OSS tools only.
- Audience aged 3–6: large tap targets (64 px+), no time pressure, reduced-motion support, clear audio controls, no dark patterns.
- Tablet landscape is the primary design and testing target; phone portrait is a best-effort fallback, not a separately art-directed layout in v1.
- Public-domain source text only; no modern copyrighted retellings.
- Agent-generated assets must be produced with tools and models that permit the intended public showcase use (e.g. Kokoro Apache-2.0 weights, OFL fonts, no copied copyrighted inputs).
- Kokoro weights are Apache-2.0; check licenses of any redistributed dependencies and bundle only owned/OFL fonts and original art.

## Integrations & External Dependencies

- **Kokoro TTS** — build-time narration generation only; audio clips and timing manifest are committed; not shipped as a runtime dependency.
- **Cloudflare Workers Builds (static-assets Worker) + service worker** — static hosting from the Git repo (`pnpm build` → `dist/`), automatic HTTPS and Worker Preview deployments; no server runtime.
- **Local web fonts** (OFL) and self-contained assets — no third-party runtime calls.

## Risks & Unknowns

- **Agent-generated asset quality (primary):** first-pass art, animation, text and TTS can feel generic or contain artifacts. Mitigate with an explicit style bible, iterative visual critique, reference quality bars and real-device QA; keep human narration as an approved fallback for audio.
- **Art volume:** 8–12 illustrated pages plus layers and motion is large for one person. Mitigate with a compact page count (start at ~8–10), reusable depth/rig rules and a tight style guide.
- **Reuse vs. over-engineering:** design modules for reuse without accidentally building a multi-book platform in v1.
- **Tablet performance:** SVG filters and parallax can stutter on older iPads; budgets and real-device testing are required from the first prototype.
- **Narration quality:** Kokoro voices vary in quality and may mispronounce story words; sentence-by-sentence generation, auditioning, and a human-record fallback path limit the risk.
- **Story selection and adaptation:** Aesop's _The Tortoise and the Hare_ is adapted into the original manuscript _The Sunny Meadow Race_ under `stories/tortoise-and-hare/`; the 36-part modular production SVG art kit (9 characters, 16 props/landmarks including the four Page 3 props `prop-motion-trail`, `prop-music-notes`, `prop-petal-accent` and `prop-daisy-patch`, and 11 layer/lighting primitives), catalog, optimizer, validator and docs-only gallery are delivered under `src/lib/art/kits/tortoise-and-hare/` and `docs/art/gallery/`. The library-first single-story reader shell is delivered; narration playback/read-along is delivered (RM-9, gesture unlock, sentence playback, word highlighting, Pause/Resume/Replay, persistent Sound preference at `little-library.reader.sound`, calm retryable status, no auto-advance on clip end), RM-10 delivers placeholder-stage pointer parallax/ambient drift, token-driven transitions and persisted calm mode forced by OS reduced-motion, and RM-11 delivers tap-to-discover hotspots on pages 1–8 (discoverable cues, repeatable, visual plus optional synthesized sound/text feedback, accessible equivalents, no fail states). RM-12 production Page 3 vertical slice is delivered: only Story Page 3 renders production kit-composed inline art (deterministic inline SVG + metadata in `index.html` within the existing shell precache) with production rig/calm/hotspot wiring, while the runtime reader imports art types only and kit SVGs/`kit.json`/gallery are not shipped in `dist/` or precached; the library, cover, end page and Story Pages 1–2 and 4–8 remain placeholder, and final art approval remains a human decision under RM-13. The narration pipeline and default `af_heart` story clips/manifest are generated; narration MP3s are intentionally not precached (RM-16 deferral; shell-only precache), with final voice selection pending human listening (see [docs/audio/narration.md](../docs/audio/narration.md)).

## Open Questions & Assumptions

- Chosen fable and format (recorded at track planning): Aesop's _The Tortoise and the Hare_ (Perry Index 226), original title _The Sunny Meadow Race_ (subtitle _A Tortoise and Hare Story_), 10-page format (cover + Story Pages 1–8 + end page).
- English only in v1 (assumption); both content manifests use the BCP 47 tag `en-US`.
- Content contract resolved (2026-12-16; see [content schema](../docs/content-schema.md)): both `book.json` and `narration.json` use the integer `schemaVersion: 1`; runtime `book.json` excludes authoring-only notes (`Illustration brief`, `Narration & sound`), which stay in the manuscript; the real story omits the optional `book.json` narration reference and relies on sibling auto-detection of `narration.json`, which validation checks automatically when present; cover read-aloud is composed from title, subtitle, and plain-text credit with sentence punctuation, and the end page read-aloud is the closing line followed by the moral; `sceneKey` values are reserved strings for future scene components and are not checked against art assets yet. The delivered reader shell loads validated manifests; RM-9 narration playback/read-along consumes `narration.json` at runtime (gesture unlock, sentence playback, word highlighting, Pause/Resume/Replay, persistent Sound preference at `little-library.reader.sound`, calm retryable status, no auto-advance on clip end), RM-10 motion/calm mode provides placeholder-stage pointer parallax/ambient drift, token-driven transitions and persisted calm mode forced by OS reduced-motion, RM-11 provides tap-to-discover hotspots on pages 1–8, and RM-12 provides production kit-composed inline art only on Story Page 3 while the library, cover, end page and Story Pages 1–2 and 4–8 remain placeholder; narration MP3 precaching remains deferred to RM-16 (shell-only precache), and final narration voice selection remains pending human listening.
- Production art kit resolved (2026-12-16, RM-5; extended 2026-12-17 for the Page 3 slice; see [art kit guide](../docs/art/art-kit.md) and [asset conventions](../docs/art/asset-conventions.md)): the 36-part `tortoise-and-hare` Sunny Meadow kit (9 characters including Tortoise/Hare with lead expression groups, 16 props/landmarks — the original 12 plus the four Page 3 props `prop-motion-trail`, `prop-music-notes`, `prop-petal-accent` and `prop-daisy-patch` — and 11 layer/lighting primitives) lives at `src/lib/art/kits/tortoise-and-hare/` with strict `kit.json` catalog (`src/lib/art/kit-schema.ts`), canonical SVGs via `pnpm optimize:assets`/`pnpm optimize:assets:check` (`svgo` 4.1.0 dev-only), validator enforcement via `pnpm validate:assets` (`art-kit` check) and a generated offline docs-only gallery at `docs/art/gallery/index.html` via `pnpm gallery:assets`. RM-12 production Page 3 vertical slice is delivered: only Story Page 3 renders production kit-composed inline art (deterministic inline SVG + metadata in `index.html` within the existing shell precache) with production rig/calm/hotspot wiring; the runtime reader imports art types only and kit SVGs/`kit.json`/gallery are not shipped in `dist/` or precached. The library, cover, end page and Story Pages 1–2 and 4–8 remain placeholder token-SVG (with RM-10 placeholder motion hooks, RM-11 hotspots and RM-9 narration as delivered). RM-13 whole-book final art remains open and final art approval is a human decision; RM-16 offline narration precaching remains deferred (narration MP3s intentionally not precached; shell-only precache).
- Kokoro voice choice is audition-based: the local narration pipeline exists with the pinned Kokoro-82M v1.0 model and generated default `af_heart` story clips/manifest at `public/audio/tortoise-and-hare/*.mp3` and `stories/tortoise-and-hare/narration.json`, plus three docs-only audition samples (`af_heart`, `af_bella`, `af_nicole`) under `docs/audio/auditions/tortoise-and-hare/`. Final voice selection requires human listening and is **pending**; any chosen voice can be applied with `generate --story tortoise-and-hare --voice <voice> --speed 0.9` without format changes. Narration playback and read-along are delivered in RM-9; production offline audio precaching remains deferred to RM-16. Details: [docs/audio/narration.md](../docs/audio/narration.md).
- "All assets agent-generated" is assumed to include illustration, animation, UI, story text adaptation, narration and audio. No human-recorded narration or commissioned art unless a fallback is later approved.
- The visual style guide and "production grade" acceptance checklist are defined in [docs/art/style-bible.md](../docs/art/style-bible.md), [docs/art/fidelity-checklist.md](../docs/art/fidelity-checklist.md) and [docs/art/asset-conventions.md](../docs/art/asset-conventions.md); production art and motion work is reviewed against them.
- Typefaces are resolved: Fredoka display and Andika body, recorded in [docs/art/style-bible.md](../docs/art/style-bible.md) and `src/styles/art-tokens.css`.
- Phone portrait is a best-effort fallback, not a separately art-directed layout in v1 (assumption).
- Cloudflare Workers Builds (static-assets Worker `little-library`) is the chosen static host (from tech stack); analytics are explicitly absent, so showcase success is judged by walkthrough and manual family feedback.
