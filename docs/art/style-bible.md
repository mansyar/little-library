# Little Library Visual Style Bible

**Status:** Approved art-direction foundation for v1
**Owner:** Little Library art direction (RM-4)
**Applies to:** every story and every downstream art track (RM-5, RM-7, RM-10, RM-12, RM-13, RM-16)

This document is the visual source of truth for Little Library. The first part defines the **global, story-agnostic house style** that future stories can reuse. The second part is the **story-scoped chapter for _The Sunny Meadow Race_**, aligned to the approved [manuscript](../../stories/tortoise-and-hare/manuscript.md) and [story brief](../../stories/tortoise-and-hare/story-brief.md).

Companion documents:

- [Fidelity checklist](./fidelity-checklist.md) — the observable, reviewable definition of "production grade".
- [Asset conventions](./asset-conventions.md) — painted master/manifest conventions, stage geometry, safe zones, naming, token fallbacks and validation rules.
- [Painted art pipeline](./painted-art.md) — masters → `pnpm optimize:art` → WebPs, manifest schema/provenance/anchors/overlays, validator, review-pack regeneration and build-time AI provenance.
- [Art tokens](../../src/styles/art-tokens.css) — the single source of truth for every art colour and UI/fallback token value.

> **Creative permission.** This bible is a production quality bar, not a cage. A story may deliberately break any guideline when the result is safer, kinder, clearer, more accessible, or simply more beautiful. Document every deliberate deviation in the story's art notes with the reason and the affected pages or assets. Undocumented drift is the only thing this bible treats as a defect.

---

## 1. Global Visual System

### 1.1 House style: warm gouache picture-book + paper-cut depth

Little Library looks like a favorite picture book that has been carefully cut out and layered on a light table:

- **Warm gouache picture-book surface.** Broad, opaque, hand-painted color shapes with soft internal variation, gentle edge wobble and visible paper tooth. Nothing looks like sterile flat vector clip art, glossy 3D plastic or a generic icon pack.
- **Paper-cut depth.** Each depth plane reads as a matte card cut from painted paper, with a subtle lifted edge, soft cast shadow and atmospheric color shift as it recedes. Overlaps are clean and intentional; there is no muddy airbrushing between layers.
- **Calm density.** Every spread has one clear focal subject, generous breathing space and a quiet value structure. Detail is concentrated where the story wants the eye to pause — never sprinkled evenly everywhere.
- **Optimistic, safe, unhurried.** Rounded forms, open gestures, soft predictable light. No sharp menace, no cluttered backgrounds, no fake urgency.

**Medium keywords:** gouache, cut paper, matte, warm paper tooth, soft edge, layered depth, sunlit, hand-made.

**Never:** pure black outlines or shadows (`#000000` is forbidden), neon saturation, glossy bevel/gradient chrome, photographic textures, harsh drop shadows, thin web-weight strokes, clip-art symmetry, or text baked into illustration outlines.

### 1.2 Palette and light direction

The default house palette is **sunlit meadow**: warm cream paper, buttercup and sunflower yellows, fresh leaf and olive greens, clear sky blues and terracotta/tan path tones. Colors live in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css) as `--art-*` custom properties.

**Light rules**

- **One warm key light per scene.** Decide the time of day in the art beat map before drawing. Highlights are warm cream and gold (`--art-light-highlight`, `--art-light-sunbeam`, `--art-light-rim`); sunbeams are soft translucent wedges, never hard laser beams.
- **Shadows are cool violet/indigo, never pure black.** Use `--art-light-shadow` (`#5b4a80`) and `--art-light-shadow-soft` (`#7d6b9e`) for core and soft shadows. In paint terms, shift shadows toward indigo-violet and slightly desaturate the local color instead of darkening toward gray.
- **Dapple is a shape, not noise.** Shade under trees is built from soft leaf-shaped patches of dappled light and violet-green shadow (`--art-light-dapple`, `--art-light-shadow-soft`), not blurry radial smudges.
- **Atmosphere recedes toward light and cool.** Far layers are cooler, lighter and lower contrast. Foreground layers are warmer, richer and more saturated. The `--art-depth-*` group names this ramp explicitly.
- **Palette proportion.** Roughly 60% warm paper/light midtones, 30% greens/sky/path supporting tones, 10% accent (terracotta, blossom, bright bird blue, buttercup pop). Accents are reserved for focal subjects, tap cues and small delights.
- **Text-safe surfaces stay quiet.** Behind story text or controls, use the paper/cream/surface tokens (`--art-meadow-paper`, `--art-meadow-cream`, `--art-ui-surface`) or a calm translucent panel so text contrast stays predictable.

**Tokens are the source of truth for UI, overlays and fallback art.** Painted masters follow this palette and light direction in paint; app UI, hotspot overlays, token fallback stages and static reference plates refer to `--art-*` tokens instead of copying raw hex values. Where a standalone SVG needs a fallback, use `var(--art-…, #hex)` with the exact value from `art-tokens.css`; `pnpm validate:assets` rejects drift.

### 1.3 Line, shape and texture language

- **Shapes are rounded and generous.** Characters are built from circles, ovals, rounded wedges and bean shapes with a clear gesture line. Avoid needle points, aggressive triangles and rigid rectangles on living things.
- **Outlines are selective, warm and slightly irregular.** Not every shape needs a stroke. When an outline helps readability (usually on characters and key props), use a rounded warm-brown or deep local color (for example `--art-ui-ink-soft` or `--art-char-tortoise-shell-deep`) at a confident weight — roughly 4–8 px at the 1600×1000 stage — with `stroke-linecap="round"` and `stroke-linejoin="round"`. Never use thin hairlines under 3 px for silhouette-defining strokes.
- **Line quality is hand-cut, not geometric-perfect.** Slight edge wobble, asymmetric tusks/ears/petals and varied leaf shapes make the art feel drawn. Reuse `<symbol>` shapes with small rotations, scales and color swaps rather than stamping identical clones.
- **Faces carry the emotion.** Eyes are simple dark ovals or soft closed arcs (`--art-char-eye`) with a tiny highlight; brows are short rounded strokes; mouths are gentle curves. Keep expressions readable at tablet size and from two meters away.
- **Texture is baked, not live.** Paper grain, gouache brush patches and subtle speckle are pre-baked as lightweight `<pattern>` / vector shapes or grouped paths on static layers. Do not run heavy live SVG filters on animated groups (see performance budgets in the [fidelity checklist](./fidelity-checklist.md)).
- **Silhouette first.** Every character, prop and tap cue must read as a distinct dark shape against the background before color or detail is added.

### 1.4 Typography and HTML-overlay composition

- **Fonts are fixed for v1.** Display: **Fredoka** (500/600, `--type-display-family`). Body and read-aloud text: **Andika** (400/700, `--type-body-family`). Both are self-hosted OFL fonts; do not introduce new fonts or web-font requests.
- **Production copy lives in HTML, not illustration.** Story text, captions, labels, buttons and UI microcopy are rendered as HTML overlays above the painted stage (and above the token fallback stage for stories without painted art). Painted masters contain no baked story text; retained SVG hotspot/fallback scenes contain no `<text>` except documentation reference-sheet annotations (see [asset conventions](./asset-conventions.md#31-docs-annotation-text-exception)).
- **Composition reserves real space for type.** In a page layout, the art beat map names where the open, quiet region for text sits (usually sky, paper or a calm blurred/toned grass area). The illustration does not place important faces or tap cues underneath where copy will sit.
- **Title and display treatment.** Story titles use Fredoka 600, tight leading and balanced lines over open sky/paper. Subtitles and read-aloud lines use Andika with comfortable leading (1.6) and a generous measure. Avoid placing text directly over busy high-contrast detail.
- **UI overlays are calm and legible.** Controls sit above the stage on quiet surfaces with clear labels, visible focus rings and 64 px+ tap targets. Read-aloud captions and tap-response captions use text-safe pairs from `--art-ui-*` (ink on paper/surface, or on-accent on accent) and never rely on color alone.
- **Reference-sheet annotations** (docs only) use Fredoka/Andika with a declared sans-serif fallback (`Fredoka, Andika, 'Segoe UI', sans-serif`) and always sit on calm paper panels.

### 1.5 Depth-layer model

Every scene is composed as a stack of named depth planes. The layer names are global and story-agnostic; the artwork inside them is story-scoped. Painted masters bake this depth stack into the illustration; the fallback token stages and hotspot overlays keep the named layer hooks for their restrained motion. Order from back to front:

| Order | Layer name         | Contents                                               | Parallax depth guidance  | Nesting / compositing notes                                                                                 |
| ----- | ------------------ | ------------------------------------------------------ | ------------------------ | ----------------------------------------------------------------------------------------------------------- |
| 1     | `sky`              | Sky gradient, sun/glow, soft clouds                    | 0–0.15×                  | Deepest plane; may stay fixed or drift very slightly.                                                       |
| 2     | `far`              | Distant tree line, hills, far meadow haze              | 0.2–0.35×                | Lower contrast, cooler `--art-depth-far` + `--art-depth-haze`.                                              |
| 3     | `mid`              | Main setting: path, big tree, middle-ground field      | 0.45–0.65×               | Carries the story's landmarks and most contrast.                                                            |
| 4     | `cast`             | Tortoise, Hare and meadow friends in the scene         | 0.75–0.9×                | Characters usually move with the mid plane or slightly in front of it; their feet/props anchor to the path. |
| 5     | `interactive`      | Tap cues, hotspot hit areas, cue highlights            | Matches its parent plane | Sits just above the plane it belongs to; accessible hit target is at least 64×64 px in CSS pixels.          |
| 6     | `foreground`       | Near grasses, blossoms, leaves framing edges           | 1.05–1.2×                | Darker/warmer, can exit the safe zone into bleed; never cover important faces or cues.                      |
| 7     | `light-atmosphere` | Sunbeams, dapple, vignette, warm overlay, evening wash | 0.1–0.3× or fixed        | Blend-mode/opacity layer above the art, below HTML text; keeps text surfaces intact.                        |

**Parallax and nesting guidance**

- The **mid** layer is the visual anchor. Keep the focal action inside the centered 4:3 safe zone so a slight parallax shift never crops it.
- Each layer is authored with the bleed margin described in [asset conventions](./asset-conventions.md#1-stage-safe-zone-and-composition) so edges never reveal empty canvas when layers slide.
- Interactive cues live in the `interactive` layer with a small visual glow or gentle idle hint; they are not buried inside a flat background.
- Do not parallax text or UI controls with the art. Text overlays remain readable as layers move.
- In calm mode, layers hold still at their neutral `0 0` position with no pointer parallax or ambient drift (see §1.6).

### 1.6 Motion and interaction visual language

Motion is part of the illustration, not an afterthought. It should feel like paper puppets moved by a calm hand: slow, weighty, soft and predictable.

- **Moving holds.** Characters and scenes breathe with small sustained holds — a gentle 2–4 px float, a slow ear twitch, a leaf sway — rather than constant busy loops. Every hold has a quiet rest point.
- **Delayed follow-through.** Secondary elements (ears, tails, petals, leaves, butterfly wings, garland) trail the main motion by a short beat. Nothing snaps to a stop; settle with soft ease-out curves (`--motion-ease-calm`).
- **One gesture at a time.** Avoid simultaneous large motions. If Hare hops, the flowers respond softly while the background stays calm.
- **Interaction language.** A tappable element carries a visible cue (gentle glow, soft ring, slight lift or idle shimmer) plus an optional quiet hint. On tap, respond with friendly visual feedback and, when Sound is on, optional audio. Responses are repeatable, no-fail and never timed.
- **Calm-mode equivalents are artful, not stripped.** Under `prefers-reduced-motion: reduce` or the in-app calm mode, replace travel/spin/bounce with a still, beautiful state: a steady glow, a single gentle fade, or a held pose. The cue remains discoverable and the caption still conveys the moment. Each page beat map below names its calm-mode visual.
- **Painted-stage hybrid motion:** painted views use the token-derived gentle overscan drift (`--motion-ambient-drift-*`), clamped mid-depth pointer parallax (fine-pointer devices only) and lightweight decorative CSS overlay presets (`sunbeams`, `petals`, `butterflies`) from the manifest. Motion is transform/opacity only, hidden tabs suspend it, route changes dispose it and calm mode freezes it immediately. Legacy scene rigs, kit pivots and inline production-scene motion were retired in the painted art rework; the fallback token stages keep their restrained layer parallax/ambient hooks for no-art stories.
- **Calm-mode contract (RM-10).** Effective calm is the OS `prefers-reduced-motion: reduce` setting **or** the persisted in-app preference under versioned key `little-library.motion.calm.v1` (`{"version":1,"calm":boolean}`, default off; corrupt/unavailable storage resolves off); live OS media changes apply immediately. Pointer parallax is enabled only on `(hover: hover) and (pointer: fine)` devices, is clamped to viewport/travel bounds and never transforms HTML text, panels or controls. Painted drift, pointer parallax and decorative overlays stop/clear under calm, and the fallback stage stops its layer parallax/ambient drift; decorative CSS loops and control/card transitions stop via `:root[data-calm='true']` and `prefers-reduced-motion: reduce`, and route changes fade opacity-only or swap immediately. Each view renders a `ReaderCalmToggle` with `aria-pressed`, state-bearing accessible label and visible "Reduced motion from device settings" text when the OS forces calm. Hidden documents suspend motion loops and restore them safely on visibility. Motion uses transform/opacity-only keyframes; `motion` is exact-pinned `15.0.3` (MIT) and imported through `motion/mini`.
- **No color-only meaning.** Cues combine shape, position, label/caption and motion; color is reinforcement only.

### 1.7 Accessibility in art

- Body/read-aloud text contrast: at least **4.5:1** on its surface.
- Large display text (≥ 24 px regular or ≥ 18.66 px bold) and non-text UI cues: at least **3:1**.
- Interactive art cues: at least **64×64 px** CSS hit area, visible focus outline, keyboard/switch operability and a screen-reader name supplied by the component layer.
- Every tap response has a visible text caption available when the page opens; the story is complete with no taps and with Sound off.
- Motion respects reduced-motion through both the OS setting and the in-app Calm mode toggle; no flashing, strobing, rapid zooms or camera shake. No fear-based imagery, no shame, no time pressure.

The declared contrast pairs and their thresholds are enforced by `tools/assets/validate-assets.ts` against `src/styles/art-tokens.css`; the checklist defines how to review contrast inside artwork.

### 1.8 Asset refinement loop

Every asset moves through this loop before approval:

1. **Generate:** generate or paint the 1600×1000 master (or a token-SVG docs sheet/hotspot/fallback asset) following this bible and the [fidelity checklist](./fidelity-checklist.md), then encode runtime WebPs with `pnpm optimize:art`.
2. **Render/capture:** render in Chromium, WebKit and Firefox at the target tablet-landscape stage; capture rest, active and calm-mode states. Static reference plates are rendered in E2E by `tests/e2e/art-plates.spec.ts`; painted story views are captured for human review by `pnpm build && pnpm review:art` into the current track's committed verification evidence (never in `dist/`/precache).
3. **Critique:** review against the [fidelity checklist](./fidelity-checklist.md) and the story's chapter notes. Name concrete gaps, not vibes.
4. **Revise:** make the smallest change that closes the gaps; for painted views update the master, regenerate WebPs and update the manifest/provenance as needed.
5. **Re-test:** re-render all three engines, re-run `pnpm verify` (and `pnpm verify:full` for visual tracks), check console and external requests.
6. **Approve:** record the verdict and evidence path. Approve only when every required check passes or a documented override exists. Final art approval remains a human merge-gate decision.

The loop applies to static reference plates, painted masters and retained hotspot/fallback art. First-pass output is always treated as a draft.

### 1.9 Reference plates

The five reference plates under `docs/art/reference/` are static, docs-only visual anchors for this bible. They are token-based, self-contained SVGs with committed PNG previews; they are never imported into the app bundle or PWA precache, and there is no regeneration script for these static docs plates in the current toolchain (`pnpm validate:assets` validates their structure/token fallbacks and `tests/e2e/art-plates.spec.ts` renders them).

| Plate | Subject                                   | Master SVG                                                                                       |
| ----- | ----------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1     | Palette, light and type swatch sheet      | [`reference/plate-01-palette-light-type.svg`](./reference/plate-01-palette-light-type.svg)       |
| 2     | Lead cast model sheet — Tortoise and Hare | [`reference/plate-02-tortoise-hare-models.svg`](./reference/plate-02-tortoise-hare-models.svg)   |
| 3     | Meadow friends, props and landmarks       | [`reference/plate-03-meadow-friends-props.svg`](./reference/plate-03-meadow-friends-props.svg)   |
| 4     | Sunny Meadow world style frame            | [`reference/plate-04-sunny-meadow-world.svg`](./reference/plate-04-sunny-meadow-world.svg)       |
| 5     | Parallax depth-layer and motion-cue study | [`reference/plate-05-parallax-motion-study.svg`](./reference/plate-05-parallax-motion-study.svg) |

Each plate has a matching PNG preview under `docs/art/reference/previews/` embedded in the story chapter below with descriptive alt text.

---

## 2. Story Chapter: _The Sunny Meadow Race_

### 2.1 Story snapshot and visual thesis

_The Sunny Meadow Race_ is a warm, gentle retelling of Aesop's _The Tortoise and the Hare_ for ages 3–6: a friendly race in a sunny woodland meadow between steady, kind **Tortoise** and bouncy, big-hearted **Hare**, cheered by wordless meadow friends. Nobody is mocked or shamed; both celebrate each other's strengths.

**Visual thesis:** "A sunlit storybook meadow painted in warm gouache and cut-paper layers, where every page feels like a safe place to pause — morning light for the start, dappled shade for the rest, and golden afternoon light for the shared ending."

The story uses the global house style with a specific **morning-to-golden-hour light arc**:

| Story moment       | Pages                      | Light key                                                 | Dominant tokens                                                                    | Feeling                 |
| ------------------ | -------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------------------- |
| Bright morning     | Cover, Story Pages 1–2     | Clear high sun, short soft shadows                        | `--art-depth-sky-top`, `--art-meadow-buttercup`, `--art-meadow-leaf`               | Open, airy, welcoming   |
| Sunny action       | Story Page 3               | Warm mid-morning sun, long sunbeams                       | `--art-light-sunbeam`, `--art-meadow-sunflower`, `--art-meadow-path`               | Playful, airy energy    |
| Dappled rest       | Story Pages 4–5            | Filtered light through oak leaves, cool violet shade      | `--art-light-dapple`, `--art-light-shadow-soft`, `--art-meadow-olive`              | Hushed, cozy, still     |
| Returning breeze   | Story Page 6               | Brightening early afternoon, dapple lifting               | `--art-meadow-sky`, `--art-meadow-leaf`, `--art-light-rim`                         | Fresh, light, unhurried |
| Joyful finish      | Story Page 7               | Warm afternoon glow, confetti petals                      | `--art-meadow-sunflower`, `--art-meadow-terracotta`, `--art-meadow-blossom`        | Celebratory, warm       |
| Shared golden hour | Story Pages 8 and End Page | Low golden light, long gentle shadows, peach evening wash | `--art-depth-overlay`, `--art-depth-evening`, `--art-light-rim`, `--art-depth-far` | Tender, grateful, quiet |

### 2.2 Cast

Character designs are original to Little Library and shared across all pages. Model consistency checks live in the [fidelity checklist](./fidelity-checklist.md#22-character-model-consistency).

**Lead cast**

- **Tortoise (she/her)** — steady, unhurried, kind. Round domed shell in terracotta/shell browns (`--art-char-tortoise-shell`, `--art-char-tortoise-shell-deep`) with a lighter cream-ochre plastron (`--art-char-tortoise-belly`) and a simple repeating plate pattern. Her skin is soft leaf green (`--art-char-tortoise-skin`, `--art-char-tortoise-skin-deep`) with a rounded head, gentle dark eyes and rosy cheek dots. Short, sturdy legs; a small smile; never a punchline. Expressions: calm smile, warm nod, peaceful closed-eye hum, grateful grin.
- **Hare (he/him)** — bouncy, enthusiastic, a little boastful but never mean. Warm sand fur (`--art-char-hare-fur`, `--art-char-hare-fur-deep`) with a cream belly and muzzle (`--art-char-hare-belly`), long upright ears with pink inner ears (`--art-char-hare-inner-ear`), pink nose (`--art-char-hare-nose`) and big bright eyes. Long springy feet; a fluffy round tail. Expressions: joyful open-mouth grin, cheerful pride with lifted chin, contented yawn with droopy ears, sleepy half-closed eyes, admiring beam. Never smug or teasing.

**Recurring meadow friends (wordless)**

- **Squirrel** — small russet body (`--art-char-squirrel`) with a big curled tail (`--art-char-squirrel-deep`), cream belly, tiny paws raised when cheering.
- **Rabbits (two)** — soft cream/oatmeal rabbits (`--art-char-rabbit`, `--art-char-rabbit-deep`) with long ears, one slightly taller than the other, gathered side by side.
- **Robin** — plump brown bird (`--art-char-robin`) with a warm orange breast (`--art-char-robin-breast`), round eye, friendly tilt.
- **Bluebird** — round bright sky-blue bird (`--art-char-bluebird`, `--art-char-bluebird-deep`) with a cream belly, bright eye, tiny beak and a cheerful three-note pose. Perches on the wooden signpost on Story Page 2 and joins the finish-line cheer.
- **Butterflies** — yellow wings (`--art-char-butterfly`, `--art-char-butterfly-deep`) with soft rounded wing lobes and tiny dark bodies; the cue butterfly on Story Page 1 is the largest and clearest.
- **Snail** — tiny gentle snail with a spiral shell (`--art-char-snail-shell`) and soft cream body (`--art-char-snail-body`), feelers and a calm eye; the Story Page 5 tap cue.

### 2.3 Landmarks and props

- **Big friendly oak** — the story's landmark tree: broad rounded canopy in layered leaf and olive greens, warm brown trunk (`--art-meadow-shell-deep`) with soft bark strokes and a welcoming hollow shape. It sits midground-left in wide establishing views and becomes the cozy rest spot on Story Pages 4–5 and the warm framing canopy on Story Pages 7–8 and the End Page.
- **Winding path** — soft tan ribbon (`--art-meadow-path`, edged with `--art-meadow-path-deep`) curving from lower foreground toward the oak and finish line. It anchors characters' feet and leads the eye through the scene; keep it clear of text surfaces.
- **Wildflowers** — white daisies with round sunflower-yellow centers, buttercup clusters, small bluebell/bell-shaped flowers, and soft grass tufts. They frame edges and line the path without cluttering the focal area.
- **Wooden signpost** — simple warm wooden post with a rounded blank arrow board (no baked words) beside the leaf-and-vine start line; Bluebird's perch on Story Page 2.
- **Leaf-and-vine start line** — two low posts joined by a soft leafy vine swag at the path start; clear but not competitive-looking.
- **Finish line and leafy garland** — two simple wooden posts with a leafy garland swag and a few buttercup dots; friendly and celebratory, never a harsh tape or banner.
- **Daisy basket** — small woven tan basket filled with white daisies and green leaves, sitting by the finish-line post on Story Page 7.
- **Four-leaf clover** — rounded heart-shaped leaves in fresh clover green (`--art-meadow-clover`) with a subtle golden glow cue, nestled in grass between Tortoise and Hare on Story Page 8.
- **Meadow bell flower** — bell-shaped blue wildflower with a round open blossom on a curved stem near the finish line on Story Page 6; swings like a tiny bell.

### 2.4 Reusable scene system

Every _Sunny Meadow Race_ spread composes from the same global layer stack (see §1.5), with story-specific content:

1. **Sky and weather (`sky`, `light-atmosphere`)** — morning-to-golden-hour sky ramp, soft cloud lobes, optional sun glow and sunbeams.
2. **Distance (`far`)** — rolling meadow line, soft distant tree clumps, pale haze band.
3. **Meadow stage (`mid`)** — winding path, big friendly oak, wildflower drifts, start/finish structures as needed by the page.
4. **Cast (`cast`)** — Tortoise, Hare and meadow friends composed on clear sightlines; each character sits on a named pivot/ground line.
5. **Interactive (`interactive`)** — exactly one primary tap cue per story page (plus optional quiet idle hint), placed on a wildflower/prop with a 64 px+ hit target and a visible glow/shape cue.
6. **Foreground frame (`foreground`)** — soft grass blades, daisies/leaves at lower corners and edges, kept out of the safe-zone text pocket.
7. **HTML overlay** — title/subtitle on the Cover, read-aloud/caption text and controls above the art; production copy never enters the SVG.

**Reusable scene recipes**

- **Establishing wide** (Cover, Pages 1, 6, End): sky occupies the upper 35–40%, oak midground, path curves through center-right, foreground flowers frame the lower corners.
- **Action spread** (Pages 2–3): path runs diagonally or in a sweeping S-curve; Hare's arc and Tortoise's steady line create two clear silhouettes; keep the top/side calm for copy.
- **Quiet intimate** (Pages 4–5, 8): closer framing under the oak canopy; dapple and violet shade frame the cast; foreground leaf shadows add depth; leave a calm pocket for caption text.

### 2.5 Ten-page art beat maps

Each map names framing/camera, lighting, depth-layer usage, key props/friends, tap-cue highlight and calm-mode visual. The tap cue is always a discoverable, repeatable, no-fail enhancement with a visible caption; the page is complete without it.

#### Cover — _The Sunny Meadow Race: A Tortoise and Hare Story_

- **Framing/camera:** Wide, airy establishing view. The winding path enters at lower center and leads toward the big friendly oak at midground right. Tortoise stands calmly at the path start on the left; Hare balances beside her on the right. Generous open sky fills the top 35% for the display title and subtitle, with generous space around both characters.
- **Lighting:** Bright morning sunshine; warm highlights on the path and oak crown; soft violet shadow pools under the characters; a few soft cloud lobes.
- **Depth layers:** `sky` (open sky + clouds), `far` (pale tree line), `mid` (oak + winding path + flower drifts), `cast` (Tortoise, Hare, one resting butterfly on a nearby wildflower, two small birds on a branch), `foreground` (daisy/buttercup frame at lower corners), `light-atmosphere` (gentle sun glow).
- **Key props/friends:** Big friendly oak, winding path, white daisies, yellow buttercups, one butterfly on a wildflower, two small birds on a branch.
- **Tap-cue highlight:** No required tap beat on the Cover; the resting butterfly may carry a very subtle static shimmer as a quiet welcome, with no hidden interaction required.
- **Calm-mode visual:** Static airy morning frame with all breathing loops paused; the butterfly's wings rest open.

#### Story Page 1 — _In a sunny meadow, Tortoise walked slowly and Hare hopped high._

- **Framing/camera:** Wide establishing view, slightly lower horizon than the Cover. Tortoise strolls along the winding path left of center, noticing grass and wildflowers; Hare bounces in mid-hop beside her, one paw lifted in friendly invitation. Oak stands midground with dappled shade beneath it.
- **Lighting:** Clear sunny morning; dappled shade under the oak; warm highlights on the path; tiny birds and butterflies add gentle life.
- **Depth layers:** `sky` (pale blue sky, soft clouds), `far` (distant meadow/tree line), `mid` (winding path, oak, wildflowers), `cast` (Tortoise, Hare, resting yellow butterfly, tiny birds), `interactive` (butterfly on the tall wildflower beside the path), `foreground` (grass tufts and daisies at lower edges), `light-atmosphere` (soft sunbeams).
- **Key props/friends:** Big friendly oak, winding path, tall wildflower beside the path, yellow butterfly, two tiny birds.
- **Tap-cue highlight:** A yellow butterfly with wide, gently shimmering wings rests on a tall wildflower near Tortoise, with a soft static glow ring and open-wing shape cue. Caption: "A butterfly flutters by!"
- **Calm-mode visual:** The butterfly keeps a gentle static glow and soft wing lift; no loop flight; caption remains visible.

#### Story Page 2 — _Tortoise smiled. "I would love to race." The meadow friends lined the winding path and cheered._

- **Framing/camera:** Medium-wide view at the start of the winding path. Tortoise and Hare face each other with warm smiles — Tortoise nodding kindly on the left, Hare bouncing on his toes on the right. Meadow friends gather in a loose line along the path behind/beside them. A wooden signpost with a blank rounded arrow board and a simple leaf-and-vine start line sit beside the path.
- **Lighting:** Fresh morning sun with gentle patches across the grass; bright rim light on the signpost and friends' faces.
- **Depth layers:** `sky` (clear morning sky), `far` (soft tree line), `mid` (path start, leaf-and-vine start line, signpost, oak framing), `cast` (Tortoise, Hare, squirrel, two rabbits, robin, butterfly cluster, bluebird), `interactive` (bluebird on the signpost), `foreground` (wildflower/grass frame), `light-atmosphere` (soft warm wash).
- **Key props/friends:** Wooden signpost, leaf-and-vine start line, oak framing, wildflowers, squirrel, two rabbits, robin, butterfly cluster, bluebird.
- **Tap-cue highlight:** A round bluebird with a bright eye sits atop the wooden signpost, with a soft circular cue halo and cheerful upright posture. Caption: "Tweet, tweet! Ready, set, go!"
- **Calm-mode visual:** Bluebird holds a gentle wing lift with three static floating music notes; no bob loop; caption visible.

#### Story Page 3 — _Off they went! Hare zoomed ahead, zipping past flowers. Tortoise took one steady step, then another, humming softly._

- **Framing/camera:** Lively but airy action spread along an S-curved path. Hare streaks ahead in a high bouncy arc in the upper-right midground, leaving a soft curved trail of motion lines and a few drifting petals; chest puffed with cheerful pride, face joyful and never smug. Tortoise walks steadily in the lower-left foreground with a peaceful smile, one foot firmly forward; tiny soft music notes drift near her.
- **Lighting:** Warm mid-morning sun with long soft sunbeams; flowers lean gently; oak appears ahead in the distance inviting rest.
- **Depth layers:** `sky` (bright sky + sunbeam source), `far` (distant meadow), `mid` (S-curved path, oak ahead, leaning wildflower drifts), `cast` (Hare with motion trail, Tortoise with hum notes, butterflies), `interactive` (daisy patch beside the path where Hare zips past), `foreground` (leaning grass and petals at lower corners), `light-atmosphere` (sunbeams and drifting petals).
- **Key props/friends:** Winding path, leaning wildflowers, three-daisy tap patch, big oak ahead, butterflies, motion lines.
- **Tap-cue highlight:** Three daisies with round yellow centers and white petals lean gently beside the path, grouped inside one soft glow patch with a slight petal-lift cue. Caption: "The daisies wave hello!"
- **Calm-mode visual:** Petals sway only a tiny amount once and settle; no drifting confetti loop; the static glow stays; caption visible.
- **Production status (2026-12-20):** all eleven _Sunny Meadow Race_ views (library, cover, Story Pages 1–8, end) now render painted gouache/paper-cut spreads from `stories/tortoise-and-hare/art.json` and `public/art/tortoise-and-hare/*.webp` through `PaintedStage.svelte`, with token-driven drift/parallax, manifest hotspot anchors on all eight story pages and calm freeze. The legacy modular SVG production kit/scenes and inline production-scene templates were retired in `20261220-painted-book-art-rework` Phase 3; the earlier RM-13 fidelity review record remains archived at `conductor/archive/20261218-production-book-art/verification/fidelity-review.md`. The current painted review pack lives at `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/` (regenerate with `pnpm build && pnpm review:art`); whole-book final art approval was **approved on 2026-12-21** at the human merge gate (all 11 views approved; see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`).

#### Story Page 4 — _Whoosh! Hare spotted a cozy spot beneath the big oak tree. "I'll rest just a minute," he yawned._

- **Framing/camera:** Closer cozy midground shot at the base of the big friendly oak. Hare sits leaning against the trunk, stretching his arms in a big yawn beneath the leafy canopy; long ears droop comfortably, eyes half closed, contented smile. A soft patch of dappled shade and a little bed of clover make the spot inviting. Far down the path, Tortoise appears small and calm, still stepping steadily. Warm sunlight filters through leaves; a butterfly drifts nearby.
- **Lighting:** Hushed dappled shade with warm light pockets and cool violet shadows; softer, lower contrast than Page 3.
- **Depth layers:** `sky` (small sky pocket through canopy), `far` (distant meadow + tiny Tortoise on path), `mid` (large oak trunk/canopy, path, clover bed), `cast` (yawning Hare, drifting butterfly), `interactive` (oak leaf cluster above Hare), `foreground` (soft leaf shadows and grass), `light-atmosphere` (dapple patches and gentle sun shafts).
- **Key props/friends:** Big friendly oak, clover bed, dappled shade, distant Tortoise, drifting butterfly.
- **Tap-cue highlight:** A cluster of broad oak leaves above Hare beside a warm patch of sunlight, outlined by a soft glow and gentle leaf-tip highlight. Caption: "Shh... the big oak tree keeps the shade cool and cozy."
- **Calm-mode visual:** A single leaf drifts slowly down on a simple path and rests; branches hold still; caption visible.

#### Story Page 5 — _A butterfly floated by. Hare's eyes grew sleepy in the dappled shade. Step by step, Tortoise passed the oak, calm and steady._

- **Framing/camera:** Split-moment composition inside one meadow scene. Lower-right foreground: Tortoise walks quietly past the oak with a serene smile, shell catching soft dappled light. Slightly behind and left: Hare sleeps curled under the tree with a peaceful face and one ear draped over his nose. A butterfly drifts lazily above the clover near Tortoise; a little snail with a spiral shell rests on a broad leaf by the path. Clear visual separation between sleeping Hare and steady Tortoise; long gentle shadows.
- **Lighting:** Soft dappled shade with long gentle shadows; calm open light pockets; very quiet contrast.
- **Depth layers:** `sky` (soft canopy gaps), `far` (meadow haze), `mid` (oak, path, clover and broad leaf), `cast` (passing Tortoise, sleeping Hare, drifting butterfly, snail), `interactive` (snail on broad leaf beside Tortoise's path), `foreground` (broad leaf and grass blades at lower edge), `light-atmosphere` (dapple patches + long shadows).
- **Key props/friends:** Big friendly oak, clover, broad leaf, lazy butterfly, sleeping Hare, steady Tortoise, snail.
- **Tap-cue highlight:** A small snail with a curly spiral shell sits on a broad leaf beside the path, inside a gentle rounded glow with a peek-out silhouette. Caption: "Hello, little snail!"
- **Calm-mode visual:** Snail stays still with feelers gently lifted and a static sparkle beside the shell; no trail animation; caption visible.

#### Story Page 6 — _Hare woke with a stretch. The meadow was quiet, and Tortoise was near the finish line. Hare hopped quick as a breeze!_

- **Framing/camera:** Medium-wide view under the oak (left) looking along the winding path toward the finish line (middle distance right). Hare stands up under the oak in a big easy stretch, eyes wide and bright, looking ahead — eager and light, never panicked; small breeze-swirl lines follow his hopping feet. In the middle distance Tortoise walks calmly toward the finish line made of two wooden posts with a leafy garland, where a few meadow friends wait and wave. Same sunny meadow with plenty of open space.
- **Lighting:** Brightening early-afternoon sun; dapple lifting; fresh airy highlights; soft warm rim on the finish posts.
- **Depth layers:** `sky` (bright sky + soft clouds), `far` (meadow and distant trees), `mid` (oak edge, winding path, finish-line posts + leafy garland, bell flower), `cast` (stretching/hopping Hare, Tortoise near finish, waving squirrel/rabbits/robin/bluebird), `interactive` (bell flower near finish line), `foreground` (grass tufts and wildflowers), `light-atmosphere` (fresh sunbeams + breeze swirls).
- **Key props/friends:** Big oak, winding path, finish-line posts with leafy garland, bell flower, meadow friends waiting and waving.
- **Tap-cue highlight:** A bell-shaped blue wildflower with a round open blossom swings gently on a stem near the finish line, with a soft bell-shaped glow cue. Caption: "Ding! The meadow bell rings hello!"
- **Calm-mode visual:** Bell flower holds still while three soft sparkle rings sit around it (no swing or pulsing); caption visible.

#### Story Page 7 — _Tortoise crossed the finish line with a smile. The meadow friends cheered! Hare arrived, clapping. "Hooray for steady steps!" he called._

- **Framing/camera:** Joyful finishing scene at the leaf-garland finish line. Tortoise steps calmly across the line left-of-center, smiling warmly and looking happy rather than proud. Meadow friends — squirrel, two rabbits, robin, bluebird and butterflies — cheer from the grassy sidelines with raised paws, lifted wings and happy faces. Hare hops up beside the line on the right, clapping his paws and beaming with genuine delight; motion lines and a few floating petals show his cheerful arrival. The big oak rises behind them in soft dappled light, balancing the composition.
- **Lighting:** Warm afternoon glow; bright dappled light through the oak; soft celebratory rim light; floating petals.
- **Depth layers:** `sky` (warm clear sky), `far` (soft tree line), `mid` (finish-line posts + garland, path, oak behind), `cast` (Tortoise, cheering friends, clapping Hare, butterflies), `interactive` (daisy basket beside finish-line post), `foreground` (petals and grass at lower corners), `light-atmosphere` (warm wash + floating petals).
- **Key props/friends:** Finish-line posts + leafy garland, big oak, daisy basket, squirrel, two rabbits, robin, bluebird, butterflies, drifting petals.
- **Tap-cue highlight:** A small basket of daisies sitting beside the finish-line post, petals peeking over the rim, with a soft warm glow and lifted-petal cue. Caption: "Hooray for Tortoise!"
- **Calm-mode visual:** Daisies and soft green leaves appear gently in place around the basket with a static glow; friends hold their cheerful poses; no bounce or floating loop; caption visible.

#### Story Page 8 — _Hare beamed. "You kept going! You're steady and true." Tortoise smiled. "And you hop like sunshine!" They shared sweet clover together._

- **Framing/camera:** Warm intimate two-shot beneath the big friendly oak. Tortoise and Hare sit side by side in soft grass sharing a little patch of clover. Hare leans in with a bright, admiring smile, one paw resting near Tortoise's shell; Tortoise looks back with a warm, grateful grin. Meadow friends relax in a loose circle around them, sharing the quiet afternoon. A four-leaf clover glows softly in the grass between the two friends; butterflies flutter, wildflowers scatter, long golden sunbeams cross the scene. The composition feels like a warm hug.
- **Lighting:** Late-afternoon golden light, long warm sunbeams, soft violet shadows, gentle glow on the clover.
- **Depth layers:** `sky` (golden sky glimpses through canopy), `far` (soft meadow glow), `mid` (oak trunk/canopy, clover patch, grass), `cast` (Tortoise, Hare, relaxed squirrel/rabbits/robin/bluebird, butterflies), `interactive` (four-leaf clover between Tortoise and Hare), `foreground` (soft grass and wildflowers framing lower corners), `light-atmosphere` (golden sunbeams + soft glow).
- **Key props/friends:** Big friendly oak, clover patch, four-leaf clover, wildflowers, butterflies, all meadow friends relaxing.
- **Tap-cue highlight:** A four-leaf clover with rounded heart-shaped leaves nestled in the grass between Tortoise and Hare, with a soft golden halo and tiny sparkle cue. Caption: "Sweet clover and a new friend."
- **Calm-mode visual:** Clover holds a steady soft glow with sparkles held still; butterflies rest with open wings; caption visible.

#### End Page — _The sun dipped low over the meadow, and two friends walked home together: one steady step, one happy hop._

- **Framing/camera:** Gentle closing wide view in warm late-afternoon light. Tortoise and Hare walk side by side along the winding path toward the big friendly oak, Tortoise taking a steady step and Hare making one small happy hop. Meadow friends wave from the grass and branches; butterflies drift over the wildflowers. Keep a quiet open pocket at the bottom of the stage for the moral line and the "Read again" control.
- **Lighting:** Golden-hour low sun, long soft shadows, peach/amber overlay (`--art-depth-overlay`, `--art-depth-evening`), calm amber-violet sky transitions.
- **Depth layers:** `sky` (warm evening sky ramp), `far` (hazy tree line), `mid` (winding path, big oak, wildflower drifts), `cast` (Tortoise and Hare walking together, waving friends, butterflies), `foreground` (soft grasses and daisies at edges), `light-atmosphere` (golden hour wash + long sunbeams).
- **Key props/friends:** Big friendly oak, winding path, wildflowers, waving squirrel/rabbits/robin/bluebird, butterflies.
- **Tap-cue highlight:** No required tap beat; optional quiet glow may rest on the oak canopy, never required.
- **Calm-mode visual:** All gentle sway loops settle to a still golden-hour frame; butterflies rest open-winged; caption and moral remain readable.

### 2.6 Story art notes

- **Documented deviations:** Record any intentional departure from palette, layer order, cue placement or character design in the story's `art-notes.md` (or the relevant track evidence) with page, change and reason. For example, a page may move the oak left or right to keep the text pocket open — that is an allowed composition choice, not a defect.
- **Consistency anchors:** Keep the same shell pattern and skin/shadow relationship for Tortoise, the same ear length and fur palette for Hare, and the same silhouettes for recurring friends across every page.
- **Downstream hand-off:** RM-5 and RM-12 originally built the modular SVG kit and inline production scenes; RM-7 built the reader stage and HTML overlay; RM-10 implemented stage parallax/motion and calm mode; RM-11 built tap cues and captions; `20261218-production-book-art` delivered the kit-composed inline book art with a fidelity review record. In `20261220-painted-book-art-rework` those legacy SVG production assets were retired and replaced by the painted/hybrid pipeline: committed 1600×1000 PNG masters under [`docs/art/masters/`](./masters/), runtime WebPs under `public/art/tortoise-and-hare/`, the versioned manifest `stories/tortoise-and-hare/art.json`, `PaintedStage.svelte` painted stages with gentle hybrid motion and manifest hotspot anchors, and the committed painted review pack. Whole-book final art approval was the human merge-gate decision and was approved on 2026-12-21 for all 11 views (see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`). The [fidelity checklist](./fidelity-checklist.md) is the review bar for each of those tracks.
- **Painted pipeline documentation:** The current pipeline is documented in the [painted art pipeline guide](./painted-art.md) and [asset conventions](./asset-conventions.md): masters → `pnpm optimize:art` → WebPs, manifest schema/provenance/anchors/overlays, `pnpm validate:assets` checks, review pack regeneration with `pnpm build && pnpm review:art`, and offline precache of the 11 WebPs. Legacy kit assets, scene recipes, inline production-scene templates, gallery and production rigs no longer exist; the not-found view remains a simple HTML fallback, and token fallback stages remain only for stories without painted art.

### 2.7 Reference plate gallery

The five reference plates are authored as static, token-based SVG docs masters under [`reference/`](./reference/) with committed PNG previews. Each preview is embedded below for visual review; they are never imported into the app bundle or PWA precache and have no regeneration script in the current toolchain (`pnpm validate:assets` validates their structure and token fallbacks).

### Plate 1 — Palette, light and type swatch sheet

![Reference sheet of the sunlit meadow palette, light and shadow swatches, character colors, depth and atmosphere tones, accessible UI pairs, and Fredoka and Andika typography samples.](./reference/previews/plate-01-palette-light-type.png)

- **Master:** [`reference/plate-01-palette-light-type.svg`](./reference/plate-01-palette-light-type.svg)
- **Use it for:** choosing token-backed colors, checking the warm-highlight / cool-violet-shadow rule, and keeping type overlays in HTML.

### Plate 2 — Lead cast model sheet: Tortoise and Hare

![Model sheet of Tortoise, a gentle green tortoise with a domed terracotta shell, and Hare, a warm sand-colored hare with long upright ears, shown with calm, joyful, sleepy and admiring expressions.](./reference/previews/plate-02-tortoise-hare-models.png)

- **Master:** [`reference/plate-02-tortoise-hare-models.svg`](./reference/plate-02-tortoise-hare-models.svg)
- **Use it for:** silhouette, proportion, color placement and expression range. Hare's ears are a little shorter in this compact sheet than in a full-page bounce pose; keep the same shape language and never make either character smug, teasing or ashamed.

### Plate 3 — Meadow friends, props and landmarks

![Reference sheet of the wordless meadow friends (squirrel, rabbits, robin, bluebird, butterflies and snail) and the key story props and landmarks: big friendly oak, winding path, wooden signpost, leaf-and-vine start line, wildflowers, finish posts with leafy garland, daisy basket, four-leaf clover, bell flower and broad leaf.](./reference/previews/plate-03-meadow-friends-props.png)

- **Master:** [`reference/plate-03-meadow-friends-props.svg`](./reference/plate-03-meadow-friends-props.svg)
- **Use it for:** supporting-cast color cues, prop silhouettes and tap-cue anchors. The friends stay wordless, friendly and never mocking.

### Plate 4 — Sunny Meadow world style frame

![Wide storybook world frame with layered blue sky, hills, green meadow, a winding tan path to a big friendly oak, Tortoise and Hare beside wildflowers, foreground leaves and warm sunbeams, with a morning-to-golden-hour lighting strip below.](./reference/previews/plate-04-sunny-meadow-world.png)

- **Master:** [`reference/plate-04-sunny-meadow-world.svg`](./reference/plate-04-sunny-meadow-world.svg)
- **Use it for:** depth-layer color separation, landmark placement, calm text-safe sky space and the morning-to-golden-hour arc.

### Plate 5 — Parallax depth-layer and motion-cue study

![Diagram sheet showing seven depth layers in back-to-front order with parallax factors, beside motion examples for a butterfly moving hold, Hare ear follow-through, drifting oak leaves and a bell-flower tap response with calm-mode equivalents.](./reference/previews/plate-05-parallax-motion-study.png)

- **Master:** [`reference/plate-05-parallax-motion-study.svg`](./reference/plate-05-parallax-motion-study.svg)
- **Use it for:** layer order and depth guidance, moving-hold timing language, follow-through, and reduced-motion equivalents.

All five masters use a consistent `1600×1000` viewBox (the diagram/sheet plates are deliberately laid out as reference sheets, not story scenes). They are static docs-only references: never import them into the app bundle or PWA precache, and do not treat them as production spreads. Validate them with `pnpm validate:assets` and the static render check in `tests/e2e/art-plates.spec.ts`.

Painted story views (library, cover, Story Pages 1–8 and end, in normal and calm rest plus activated hotspot states) are captured for human review — with a contact sheet and manifest — from the built app by:

```bash
pnpm build && pnpm review:art
```

The captures are committed under the producing track's `verification/review-renders/` (currently `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`) and never enter `dist/` or the PWA precache. Final-art approval was **approved on 2026-12-21** at the human merge gate for all 11 views (all noted crops accepted; see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`).
