# Little Library — Product Definition

**Vision:** Little Library is an interactive children's digital storybook that brings picture books to life with painted/hybrid illustration, gentle motion, depth, read-along narration and tap-to-discover moments. It is a portfolio showcase: a small, polished web/PWA experience that demonstrates production-grade picture-book art and calm, story-first interaction. Every asset is agent-generated under human art direction, refined to a high-fidelity standard, and built on reusable design tokens, manifests and tooling for future Little Library stories.

**Problem:** Most children's screen content competes for attention with noise, ads and reward loops. Little Library offers calm, story-first screen time for young children and their grown-ups, where every animation and interaction deepens the story instead of distracting from it.

## Target Users

- **Children aged 3–6** — pre-readers and emerging readers who look, listen, tap and follow along.
- **Grown-ups** — parents, carers and teachers who read alongside the child and choose what screen time looks like.
- **Showcase visitors** — portfolio viewers, peers and potential collaborators evaluating the craft.

## Core Use Cases

1. Share one short story in a calm sitting, with narration reading each page aloud.
2. Let the child tap clear, story-serving surprises that respond with visuals, sound and a little text.
3. Let a grown-up pause, replay or mute narration and move between pages at a comfortable pace.
4. Open the public showcase URL, install the PWA (quiet `Install app` control when the browser offers it), and revisit offline after the first load — all 11 painted views and all 45 narration/ambience/music audio clips are precached. A waiting service-worker update surfaces one calm `App update` notice with Refresh/Dismiss.

## Goals & Success Metrics

- **Primary goal:** a public, polished showcase piece that shows what gentle painted storybook storytelling can be.
- **Success criteria:** a complete story playable from cover to end on the public URL, with all 11 painted views approved by a human art director; smooth motion (target 60 fps on a current tablet) with clean console and working offline PWA replay including painted art; visible craft in illustration, depth, voice and motion; a recorded walkthrough suitable for a portfolio.
- **Quality validation:** a few children aged 3–6 can complete the story calmly, use the tap moments and want to read it again.

## Core Flows

1. **Arrival:** Library-first painted reading nook (`/`) lists every valid story on the shelf; opening a story shows the painted cover with title, tagline, credit, `Start story` (plus conditional `Continue reading`). Nothing auto-plays before a user gesture. Narration unlocks on the first gesture (`Start story` or Listen) and exposes a persistent Sound toggle; cover and end offer explicit-only Listen, while story pages auto-play after unlock when Sound is on. The cover also carries the calm-mode toggle and painted stage motion.
2. **Read (delivered shell; painted art across all views):** The delivered story pages show HTML read-aloud text over a painted full-bleed stage with large Back/Next controls, keyboard arrows and stage swipe; pages are child-led with no auto-advance. Painted stages provide gentle overscan drift, fine-pointer parallax and decorative overlay presets, token-driven page transitions and a per-view Calm mode toggle (persisted in-app and forced by the OS reduced-motion setting) that freezes all painted/overlay motion. Narration delivers gesture-unlocked sentence playback with read-along word highlighting, Pause/Resume/Replay and Sound controls, persistent Sound preference (`little-library.reader.sound`, mute stops playback and unmute never auto-starts), pause on hidden tab, stop/reset on navigation/history/`Read again`, calm retryable status for missing/blocked clips, and no auto-advance when a clip ends. Gentle ambience/music beds play under the same Sound control, ducking under narration, with richer soft tap sounds; human listening approval is pending at the merge gate. Tap-to-discover hotspots are delivered on pages 1–8 with painted tap objects and manifest anchors, discoverable cues, repeatable responses, visual plus optional synthesized sound/text feedback, accessible equivalents and no fail states. All eleven _Sunny Meadow Race_ views — library, cover, Story Pages 1–8 and end — render painted/hybrid spreads from `stories/tortoise-and-hare/art.json` via `PaintedStage.svelte`; the legacy modular SVG production kit, scene recipes, rigs and inline production-scene templates were retired in `20261220-painted-book-art-rework`. The not-found view remains a simple HTML fallback, and stories/views without painted art keep the token fallback stages.
3. **Finish:** End page with a gentle derived closing line, separate moral callout, credits, `Read again` (clears this story's saved progress and returns to the cover) and `Back to library`.
4. **Offline return:** After first load, the precached reader shell, the 11 painted WebPs and all 45 audio MP3s (32 narration clips plus 13 ambience/music beds) open, navigate and play the story (including deep links) offline — 70 precache entries, 5,250,006 bytes within the 5.5 MiB budget (RM-16 delivered). Painted masters, static reference plates and the committed painted review pack are not shipped in `dist/` or precached; final art approval was granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md), RM-13 closed).

## Scope (v1)

- One complete short Aesop's fable adaptation, roughly 8–12 pages including cover and end page.
- **Shelf-ready single-story library and complete reader shell (delivered):** a library-first entry that discovers valid `stories/*/book.json` manifests, plus cover, pages 1-8, end, friendly not-found and library-independent `/grown-ups` routes (story credits, synthetic-narration and AI-illustration disclosures, privacy note and licence ledger; linked only from library, cover and end) with history navigation, local last-page progress, accessible focus/titles, keyboard and swipe controls, and a calm, noise-free reading experience (no auto-advance, no reward loops). Delivered features include gesture-unlocked narration playback/read-along and persistent Sound preference, token-driven page transitions and calm mode, tap-to-discover hotspots on pages 1-8 with painted anchors and accessible equivalents, painted/hybrid illustration on all eleven _Sunny Meadow Race_ views from a fail-closed typed manifest, a committed deterministic review pack, all 45 audio MP3s and 11 painted WebPs precached offline (70 entries, 5,250,006 bytes), quiet Install-app/App-update UX, and an enforcing self-only CSP with security headers. The not-found view remains a simple HTML fallback and no-art views keep token fallback stages. Accessibility is delivered as an audited WCAG 2.2 A/AA self-assessment with a docs-only conformance record at [docs/accessibility.md](../docs/accessibility.md) (not a certification; per-criterion `Supports`/`Partially Supports`/`Does Not Apply`, accepted design decisions F4/F5, and real-AT/hardware/device manual QA remaining pending — not yet executed in the unified [docs/manual-qa.md](../docs/manual-qa.md) runbook; no in-app accessibility section). Final art approval was granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md)); pending human narration voice approval and SFX/music listening approval remain open. RM-16 offline narration precaching and install/update UX are delivered.
- Original text and original painted/hybrid illustration; tablet landscape is the primary composition (roughly 4:3 to 16:10).
- All assets agent-generated under human direction, refined to a production-grade bar, with reusable manifests, tokens and build-time tooling for future stories.
- Read-to-me narration via pre-generated Kokoro TTS, with word/sentence highlighting and pause/replay/mute controls.
- Tap-to-discover interactions, painted-stage gentle motion and calm mode.
- Public web URL plus offline-capable PWA. English only.
- Free and open-source tooling; no recurring service costs.

## Non-Goals (v1)

- Accounts, cloud sync, backend services.
- Multi-book catalog management (search, filtering, per-book administration, accounts or multi-story browse beyond the simple shelf) — manifests and tokens are reusable for future stories, but catalog management is out of scope in v1.
- Native app-store builds.
- Analytics, ads or tracking.
- Branching story choices, mini-games or quizzes.
- Read-myself mode.
- Authoring CMS or editor.
- Localisation.
- Runtime AI image generation or other AI service calls.

## Production Approach: Agent-Generated, Refined Assets

- **All assets are agent-generated under human direction.** Story adaptation, painted illustration, motion presets, layout/UI, narration via Kokoro TTS, and audio/SFX are produced with AI tools under human direction. The human role is art director, editor and QA: judging output, asking for revisions and approving each painted master. No commissioned illustration or voice talent in v1.
- **Painted/hybrid art pipeline (deviation from the original modular SVG kit assumption).** The original plan assumed a reusable modular SVG kit composed into inline scenes. The shipped visual direction is painted/hybrid gouache and paper-cut illustration: committed 1600×1000 PNG masters (docs-only) are deterministically encoded to runtime WebPs with exact-pinned dev-only `sharp` `0.35.6`, mapped by the versioned manifest `stories/tortoise-and-hare/art.json`, rendered through `PaintedStage.svelte` with gentle motion and manifest hotspot anchors, and precached offline. The legacy SVG kit, scene recipes, rigs, inline scenes and gallery were retired in Phase 3; lightweight token fallback stages remain only for no-art views. See [Painted art pipeline](../docs/art/painted-art.md) and [Asset conventions](../docs/art/asset-conventions.md).
- **Refined to production grade.** First-pass output is treated as a draft. Every asset goes through a visible refinement loop: generate → render/capture → critique against the [visual style bible](../docs/art/style-bible.md) and [fidelity checklist](../docs/art/fidelity-checklist.md) → revise → re-test on target devices → approve. "Production grade" means a coherent palette, light and line style; clean silhouettes and typography; warmth and character appeal; no unintended artifacts; accessible contrast; smooth tablet performance; and conformance with the asset conventions.
- **Reusable bricks.** Tokenised palettes/lighting, typed content/art schemas, motion/easing presets, the painted manifest/optimizer/validator/review tooling, and generation/QA scripts give future stories a consistent path rather than disposable one-offs.

## Constraints

- Solo builder, no hard deadline; quality over speed; free/OSS tools only.
- Audience aged 3–6: large tap targets (64 px+), no time pressure, reduced-motion support, clear audio controls, no dark patterns.
- Tablet landscape is the primary design and testing target; phone portrait is a best-effort fallback, not a separately art-directed layout in v1.
- Public-domain source text only; no modern copyrighted retellings.
- Agent-generated assets must use tools/models that permit the intended public showcase use, with provenance recorded (e.g. Kokoro Apache-2.0 weights, OFL fonts, build-time AI-generated illustrations disclosed in the manifest/docs/grown-ups ledger, no runtime AI calls).
- Check licences of any redistributed dependencies; bundle only owned/OFL fonts and original or properly generated art.

## Integrations & External Dependencies

- **Kokoro TTS** — build-time narration generation only; audio clips and timing manifest are committed; not shipped as a runtime dependency.
- **Build-time illustration tools** — Antigravity image-generator (Nano Banana Gemini image model) for the approved Story Page 3 and Story Page 7 anchors; local Qwen-Image 2.1 GGUF via ComfyUI for the recomposed Cover and remaining views; `sharp` `0.35.6` (dev-only) for WebP encoding. Model weights stay on the build machine; no runtime AI calls or services.
- **Cloudflare Workers Builds (static-assets Worker) + service worker** — static hosting from the Git repo (`pnpm build` → `dist/`), automatic HTTPS and Worker Preview deployments; `public/_headers` is emitted as `dist/_headers` with an enforcing self-only CSP (no `'unsafe-eval'`, no inline scripts, minimal documented `style-src 'unsafe-inline'` allowance) plus nosniff, Referrer-Policy, Permissions-Policy and `X-Frame-Options: DENY`; no server runtime.
- **Local web fonts** (OFL) and self-contained assets — no third-party runtime calls.

## Risks & Unknowns

- **Agent-generated asset quality (primary):** first-pass art, animation, text and TTS can feel generic or contain artifacts. Mitigate with an explicit style bible, iterative visual critique, reference quality bars, human final-art approval and real-device QA; keep human narration as an approved fallback for audio.
- **Painted-art provenance and approval:** AI-generated illustrations require accurate disclosure and human art-direction approval before merge; provenance is recorded in the manifest, docs and `/grown-ups` ledger, and all 11 views received final-art approval on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md)).
- **Art volume and rework cost:** 11 painted spreads plus motion and polish is substantial; a manifest-driven pipeline and deterministic optimizer/validator keep regeneration safe and repeatable.
- **Tablet performance and offline weight:** painted WebPs must stay within per-scene/total budgets and precache size; budget checks run in E2E and real-device testing is required.
- **Narration quality:** Kokoro voices vary in quality and may mispronounce story words; sentence-by-sentence generation, auditioning, and a human-record fallback path limit the risk.
- **Story selection and adaptation:** Aesop's _The Tortoise and the Hare_ is adapted into the original manuscript _The Sunny Meadow Race_ under `stories/tortoise-and-hare/`. All eleven views now render painted/hybrid illustration with gentle motion, painted hotspot anchors and calm freeze; the legacy SVG production kit is retired. Final art approval was granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md), RM-13 closed). All 45 audio MP3s are precached for offline playback (RM-16 delivered), with final voice selection pending human listening and SFX/music listening approval pending (see [docs/audio/narration.md](../docs/audio/narration.md) and [docs/audio/listening-review.md](../docs/audio/listening-review.md)).

## Open Questions & Assumptions

- Chosen fable and format (recorded at track planning): Aesop's _The Tortoise and the Hare_ (Perry Index 226), original title _The Sunny Meadow Race_ (subtitle _A Tortoise and Hare Story_), 10-page format (cover + Story Pages 1–8 + end page).
- English only in v1 (assumption); both content manifests use the BCP 47 tag `en-US`.
- Content contract resolved (2026-12-16; see [content schema](../docs/content-schema.md)): both `book.json` and `narration.json` use integer `schemaVersion: 1`; runtime `book.json` excludes authoring-only notes; cover read-aloud is composed from title, subtitle and plain-text credit with sentence punctuation, and end read-aloud is the closing line followed by the moral. The painted art manifest `stories/<story-id>/art.json` uses `schemaVersion: 1` and is documented in [Painted art pipeline](../docs/art/painted-art.md).
- Painted art pipeline resolved (2026-12-20, `20261220-painted-book-art-rework`; see [painted art pipeline](../docs/art/painted-art.md) and [asset conventions](../docs/art/asset-conventions.md)): 11 painted 1600×1000 PNG masters (docs-only) and WebPs (runtime), a typed/strict manifest with per-scene hotspot anchors, overlay presets and AI provenance, a fail-closed loader, deterministic `sharp` optimizer and asset validator, `PaintedStage` with gentle motion/calm/fallback, 11 painted WebPs precached for offline, and a committed review pack. This supersedes the earlier modular SVG kit assumption; the legacy kit/scenes/rigs/inline scenes/gallery were retired in Phase 3. Final art approval was granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md)).
- PWA completion resolved (2026-12-21, `20261221-pwa-completion`; see [reader shell](../docs/reader-shell.md) and [deployment](../docs/deployment.md)): RM-16 offline audio delivery precaches all 45 MP3s (32 narration + 13 ambience/music beds) with the 11 painted WebPs and app shell (70 entries, 5,250,006 bytes ≤5.5 MiB), prompt-mode module registration adds a calm `App update` notice and a quiet `Install app` control (no new storage key), and production `public/_headers` enforces a self-only CSP (no `'unsafe-eval'`, no inline scripts, minimal documented `style-src 'unsafe-inline'`) with nosniff, Referrer-Policy, Permissions-Policy and `X-Frame-Options: DENY`, verified with zero CSP violations in Chromium, WebKit and Firefox. Final art approval was granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md)); narration voice approval and SFX/music listening approval remain pending, and manual QA in [docs/manual-qa.md](../docs/manual-qa.md) is pending — not yet executed.
- Kokoro voice choice is audition-based: the local narration pipeline exists with the pinned Kokoro-82M v1.0 model and generated default `af_heart` story clips/manifest at `public/audio/tortoise-and-hare/*.mp3` and `stories/tortoise-and-hare/narration.json`, plus three docs-only audition samples (`af_heart`, `af_bella`, `af_nicole`) under `docs/audio/auditions/tortoise-and-hare/`. Final voice selection requires human listening and is **pending** (provisional `af_heart` in the shipped clips; the in-app disclosure states this); any chosen voice can be applied with `generate --story tortoise-and-hare --voice <voice> --speed 0.9` without format changes. Details: [docs/audio/narration.md](../docs/audio/narration.md).
- "All assets agent-generated" includes illustration, animation, UI, story text adaptation, narration and audio. No human-recorded narration or commissioned art unless a fallback is later approved.
- The visual style guide and "production grade" acceptance checklist are defined in [docs/art/style-bible.md](../docs/art/style-bible.md), [docs/art/fidelity-checklist.md](../docs/art/fidelity-checklist.md) and [docs/art/asset-conventions.md](../docs/art/asset-conventions.md); production art and motion work is reviewed against them. Review renders regenerate with `pnpm build && pnpm review:art`; final art approval was granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md)) and the noted Story Page 2/6 4:3 right-edge crops and library card portrait crop were accepted.
- Typefaces are resolved: Fredoka display and Andika body, recorded in [docs/art/style-bible.md](../docs/art/style-bible.md) and `src/styles/art-tokens.css`.
- Phone portrait is a best-effort fallback, not a separately art-directed layout in v1 (assumption).
- Cloudflare Workers Builds (static-assets Worker `little-library`) is the chosen static host (from tech stack); analytics are explicitly absent, so showcase success is judged by walkthrough and manual family feedback.
