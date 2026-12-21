# Little Library Art Fidelity Checklist

**Purpose:** define what "production grade" means for Little Library art as **observable, reviewable checks** — not taste and not a vague feeling. Use this checklist on every painted master, review render, static reference plate, fallback stage, cover, end page and tap cue.

**Direction:** a _guide and quality bar_, not permission to sand off delight. The house style is defined in the [style bible](./style-bible.md); the painted pipeline, structure and tooling are in the [painted art guide](./painted-art.md) and [asset conventions](./asset-conventions.md).

---

## 1. How to review and record a verdict

1. **Generate** the painted 1600×1000 master (or retained token-SVG hotspot/fallback asset) following the [style bible](./style-bible.md), [asset conventions](./asset-conventions.md) and [painted art guide](./painted-art.md).
2. **Render/capture** it in **Chromium** at the target tablet-landscape stage (1280×800 reference, plus 1024×768 check) and in **WebKit** and **Firefox**. For motion, capture rest, active and **calm-mode** states (`prefers-reduced-motion: reduce` or in-app calm). Static reference plates are rendered by `tests/e2e/art-plates.spec.ts`; painted story views are captured by `pnpm build && pnpm review:art` into the producing track's committed verification evidence (outside `dist/`/precache).
3. **Critique** every dimension below. Write concrete gaps with the observed location and what must change — never "feels off".
4. **Revise** the smallest set of changes that closes the gaps. Update the master, regenerate WebPs with `pnpm optimize:art`, and update `stories/<story-id>/art.json` anchors/provenance as needed. Do not rewrite approved areas.
5. **Re-test** every affected dimension, including all three engines (Chromium, WebKit and Firefox) and the automated gates (`pnpm verify`, and `pnpm verify:full` for visual tracks).
6. **Approve / Revise / Reject** using the verdict rubric. Record evidence paths for each required category. Final approval is a human merge-gate decision.

### Verdicts

| Verdict     | Meaning                                                                                                                                                       | Required next action                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Approve** | Every required check passes in Chromium, WebKit and Firefox; evidence is attached; no unresolved blocker or unrecorded deviation.                             | Move on.                                              |
| **Revise**  | Direction and structure are sound, but one or more checks fail with a fixable gap (contrast, consistency, occlusion, cue visibility, motion, budget, naming). | Fix the named gaps, re-capture and re-review.         |
| **Reject**  | The piece breaks the story promise, house style, safety/accessibility baseline or provenance rules; requires a structural redraw or re-concept, not a patch.  | Stop, document why, and rebuild from the right brief. |

A single failed **must-pass** check (contrast, accessible cue, calm-mode equivalence, missing evidence, color-only meaning) blocks **Approve** regardless of how many other checks pass.

### Required evidence

| Evidence                   | What it must show                                                                                                                                                                                   | Where it lives                                                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rendered captures          | Full-stage Chromium capture at 1280×800 and WebKit + Firefox captures; optional 1024×768 check for crowded scenes. Reference plates: static committed PNG previews plus Playwright review captures. | `.conductor/evidence/` (gitignored) or committed `docs/art/reference/previews/`; Playwright art-plate captures under `.conductor/evidence/art-plates/` or `test-results/art-plates/` |
| Calm-mode capture          | Rest/active state replaced with its still calm-mode equivalent; cues remain visible and captions readable.                                                                                          | `.conductor/evidence/` or the committed painted review pack                                                                                                                          |
| Page/size legibility check | State the view, viewport size and cue target size (CSS px); confirm body text ≥ 4.5:1, large text/UI cues ≥ 3:1, hit target ≥ 64×64 px.                                                             | Review record                                                                                                                                                                        |
| Automated output           | Exit code and summary from `pnpm verify` (and `pnpm verify:full`), plus painted review-pack regeneration, plate render/console/external-request result.                                             | Phase evidence file                                                                                                                                                                  |

**Current painted review record:** the committed painted review pack for the human final-art approval gate lives under [`conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`](../../conductor/archive/20261220-painted-book-art-rework/verification/review-renders/) (76 WebP renders, `contact-sheet.html`/`.png`, `manifest.json`; regenerate with `pnpm build && pnpm review:art`; never in `dist/`/precache). The upstream generation method, master hashes and reproducibility limits are recorded in the [painted art generation method record](./painted-art-generation.md). The earlier archived RM-13 production book art record lives at [`conductor/archive/20261218-production-book-art/verification/fidelity-review.md`](../../conductor/archive/20261218-production-book-art/verification/fidelity-review.md) as historical evidence. Whole-book final art approval was **approved on 2026-12-21** at the human merge gate for all 11 views (see [`final-art-approval.md`](../../conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)); passing automation does not merge or approve the track.

### Review record template

```markdown
### <asset / page>

- Reviewer:
- Commit / branch:
- Viewports and engines: Chromium 1280×800 (or render size), WebKit 1280×800 and Firefox 1280×800
- Captures: <paths>
- Calm-mode capture: <path>
- Token / contrast pairs checked: <pairs and ratios>
- Dimension checks: Pass / Fail (note gap) for each dimension 1–12
- Deviations / overrides: <none or documented reason + approver>
- Verdict: Approve | Revise | Reject
```

---

## 2. Review dimensions

### 2.1 Silhouette and readability

**Observable checks**

- [ ] Every character, prop and tap cue has a distinct silhouette that reads at tablet size.
- [ ] The focal subject is readable at a glance from two meters and at 1024 px wide without zooming.
- [ ] Figure-ground separation is clear: no character merges into the oak, path, grass or a friend behind them.
- [ ] No important object is cut by the centered 4:3 safe zone or hidden behind edge framing.
- [ ] Faces have a clear eye line and readable expression at story distance.

### 2.2 Character model consistency

**Observable checks**

- [ ] Tortoise matches the approved model: round domed terracotta/shell-brown shell with plate pattern, cream-ochre plastron, leaf-green skin, rounded head, short sturdy legs, gentle smile, kind expression.
- [ ] Hare matches the approved model: warm sand fur, cream belly/muzzle, long upright ears with pink inner ears, long springy feet, round fluffy tail, big bright eyes.
- [ ] Supporting friends (squirrel, rabbits, robin, bluebird, butterflies, snail) keep consistent silhouette, palette and proportions across pages where they appear.
- [ ] Expressions stay in character: Tortoise calm/kind/steady; Hare bouncy/enthusiastic/never smug or mean; no shaming, mockery or "loser" framing.
- [ ] Shell pattern, ear length, tail shape and eye style do not drift between pages.
- [ ] Any intentional design change is recorded in the story art notes with the reason.

### 2.3 Line, shape and texture language

**Observable checks**

- [ ] Forms are rounded, generous and hand-made; no sharp aggressive geometry on living things or generic clip-art symmetry.
- [ ] Outlines, where used, are warm/deep-local-color (never pure black), rounded caps/joins and confident weight; no hairline silhouette strokes.
- [ ] Shadows and outlines contain no pure black (`#000000`) anywhere; darkest values are violet/indigo or warm deep brown.
- [ ] Texture reads as baked gouache/paper tooth, not noisy grunge or photographic overlay.
- [ ] Repeated shapes (leaves, daisies, clouds) vary subtly rather than stamping identical clones.
- [ ] Detail is concentrated on the focal subject; background detail stays calm and readable.

### 2.4 Palette, light and color contrast

**Observable checks**

- [ ] UI, overlays, hotspot art and fallback stages use `--art-*` tokens in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css); painted masters follow the same palette and light direction. No arbitrary raw hex values in token-driven SVG/CSS.
- [ ] Palette proportion supports the 60/30/10 calm balance; accents mark focal subjects and cues rather than covering everything.
- [ ] Lighting matches the page's time-of-day beat (morning → dappled rest → golden hour) and has one consistent warm key light with cool violet shadows.
- [ ] Shadow color reads violet/indigo, not gray/black; dapple reads as intentional leaf-shaped light and shade.
- [ ] **Text contrast:** body/read-aloud text and captions measure at least **4.5:1** against their actual rendered surface (including artwork behind translucent panels).
- [ ] **Large text and UI cues:** large display text (≥ 24 px regular or ≥ 18.66 px bold) and non-text UI/cue boundaries measure at least **3:1** against adjacent colors.
- [ ] Declared token pairs in the validator pass; any on-art text surface is calm enough that contrast does not depend on a busy background pixel.
- [ ] Color is never the only carrier of meaning (friend identity, tap cues, moods, wins/losses).
- [ ] **Must-pass:** contrast failures block approval; automated token-pair checks plus rendered checks both pass.

### 2.5 Depth, occlusion and composition

**Observable checks**

- [ ] Painted masters show clear depth planes (sky/sky pockets → far haze → mid setting/oak/path → cast → interactive tap object → foreground framing → light/atmosphere) baked into the painting; fallback/hotspot SVGs may keep the named layer order.
- [ ] Far areas are lighter, cooler and lower contrast than foreground areas; atmosphere reads clearly.
- [ ] Occlusion is intentional: foreground foliage frames edges without covering faces, tap cues, text pockets or focal action.
- [ ] Cast feet/hands/props are anchored to a ground line or surface; no floating characters or ambiguous overlap.
- [ ] Tap objects sit clearly above their supporting plane and remain readable against it.
- [ ] The centered 4:3 safe zone contains the focal action, critical story details and Story Page tap objects; drift/parallax allowances (~15 px edge) never crop them.

### 2.6 Composition and safe zones

**Observable checks**

- [ ] One clear focal point per spread; secondary friends support without competing.
- [ ] Composition follows the page's art beat map (framing, camera height, subject placement).
- [ ] A quiet, low-detail pocket is reserved for read-aloud/caption text and controls; production text is overlaid in HTML, never baked into the illustration.
- [ ] The stage respects the 1600×1000 master, centered 4:3 safe zone and full-bleed requirements from the asset conventions.
- [ ] Title/tagline/displays on Cover or End Page do not collide with faces, oak crown details or tap cues at tablet sizes.
- [ ] Bottom area of the End Page leaves room for the moral line and "Read again" control.
- [ ] Reading order and eye path are calm: sky → landmark → cast → cue, with no confusing tangents or accidental arrows.

### 2.7 Motion quality and calm-mode equivalence

**Observable checks**

- [ ] Painted-stage motion uses slow overscan drift (`--motion-ambient-drift-*`), clamped mid-depth pointer parallax on fine pointers only, and restrained overlay presets; nothing snaps, jerks or loops frantically.
- [ ] Fallback stages and hotspot responses use token-driven motion with soft `--motion-ease-calm` settles and a still rest point.
- [ ] Motion never carries essential story meaning alone; the static frame already tells the beat.
- [ ] **Calm mode (`prefers-reduced-motion: reduce` and in-app calm mode)** immediately freezes painted drift, pointer parallax and overlay animations with cleared transforms; hotspots use the page's named calm visual (steady glow, single gentle fade, held pose or static sparkles).
- [ ] The tap cue remains visibly discoverable in calm mode; captions remain visible.
- [ ] No flashing/strobing/rapid zoom/camera shake; no motion that could cause discomfort.
- [ ] **Must-pass:** missing calm-mode equivalence blocks approval.

### 2.8 Tap-cue visibility and multi-sensory response

**Observable checks**

- [ ] Each story page has at most one primary optional tap beat (Cover and End Page have none required), aligned to the page's art beat map.
- [ ] The tap object is painted and the manifest hotspot anchor projects onto it at 1280×800 and 1024×768; the cue is visible in the opened page state from page open (not hidden, timed, hover-only or color-only).
- [ ] The cue's hit target is at least **64×64 CSS px** and does not overlap another interactive control, the panel or the caption.
- [ ] The component supplies an accessible name matching the cue (for example "Daisies beside the path") and is operable by keyboard/switch.
- [ ] Visual response matches the approved beat (flutter, bob + notes, sway + petals, drifting leaves, snail greeting, bell rings, daisy shower, clover glow) and is repeatable with no fail state, score, timer or streak.
- [ ] Optional sound is gentle, only plays when Sound is on, never auto-plays before Cover Start and is never required for comprehension.
- [ ] The short response caption is visible when the page opens (not tap-gated) and matches the approved text.
- [ ] **Must-pass:** hidden-only, color-only, < 64 px or non-accessible cues block approval.

### 2.9 Accessibility

**Observable checks**

- [ ] Body text ≥ 4.5:1; large text and UI/cue boundaries ≥ 3:1; focus indicators clearly visible against their surface.
- [ ] Meaning never depends on color, motion or sound alone; captions, labels and shape differences carry it.
- [ ] Interactive art meets 64×64 px targets, has visible focus, accessible name/role and logical keyboard order.
- [ ] Painted stage `<img>` is decorative (`alt=""`, `aria-hidden="true"`), overlays are `aria-hidden` and `pointer-events: none`; calm-mode and Sound-off states are complete and beautiful; the story works read-aloud alone with zero taps.
- [ ] No external links, ads, tracking, timers, pressure or dark patterns in child-facing art or overlays.
- [ ] Imagery is safe and welcoming for ages 3–6: no frightening shadows, menacing faces, harsh expressions or shame imagery.
- [ ] Annotation text (docs sheets only) remains legible at preview size and is excluded from production art.

### 2.10 Performance and asset budgets

**Observable checks**

- [ ] Painted runtime WebPs: **≤ 450 KB per scene**, **≤ 4.5 MB total** for all 11 views, explicit `1600×1000` dimensions/aspect in the manifest and image attributes; current total **1,819,264 bytes** (largest 189,494 bytes). Masters are docs-only PNGs and never shipped or precached.
- [ ] Static reference plates: each SVG is self-contained, valid XML and deterministic; combined SVG master size ≤ **1 MB** (target ~500 KB or less). Previews are committed static derivatives; masters remain docs source.
- [ ] `index.html` contains no inline scripts or production-scene templates/metadata (shell is ~0.74 kB); all 11 painted WebPs are emitted to `dist/art/tortoise-and-hare/` and included in the Workbox precache (70 entries total: 14 shell/font/license/manifest/icon entries + 11 WebPs + 45 audio MP3s, 5,250,006 bytes, ~5,126.96 KiB); all 45 narration and ambience/music MP3s are precached (RM-16 delivered).
- [ ] Shell production bundles stay within **100 KB gzip JS** and **30 KB gzip CSS**; current build measures 98,711 bytes gzip JS (≈99.34 KB) and 7,560 bytes gzip CSS (≈7.58 KB), and production `_headers` enforces a self-only CSP (no `'unsafe-eval'` or inline scripts) plus security headers with zero CSP violations in Chromium, WebKit and Firefox (8 service-worker/offline/update tests skip on WebKit and Firefox and run on Chromium).
- [ ] No external fonts/resources or network requests in app art; no `<script>` or inline event handlers; fallback/hotspot SVGs have no embedded raster `<image>` or data-URI bitmaps.
- [ ] Legacy kit SVGs/`kit.json`/gallery/scene scripts are absent from `dist/`, `sw.js` and the app bundle.
- [ ] Reader-shell visual baselines pass in Chromium; dusk theme overrides remain intact.

### 2.11 Originality and provenance

**Observable checks**

- [ ] Painted illustrations are original Little Library content generated with AI at build time under human art direction and recorded in the manifest, docs and grown-ups ledger: Antigravity image-generator (Nano Banana Gemini image model) for the approved Story Page 3 and Story Page 7 anchors; local Qwen-Image 2.1 GGUF via ComfyUI for the recomposed Cover and remaining views.
- [ ] No runtime AI calls, no model weights shipped, no external runtime URLs; no traced stock, copyrighted characters or unexplained third-party illustrations.
- [ ] Fonts are limited to the self-hosted OFL families (Fredoka, Andika) in docs annotations and app overlays; licenses remain bundled.
- [ ] Every asset has a clear source/provenance record in the manifest, track evidence and grown-ups ledger; reference plates are labeled as art-direction references, not final story spreads.
- [ ] Human final-art approval for all 11 views is recorded at the merge gate before merge — approved on 2026-12-21 (see [`final-art-approval.md`](../../conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)).

### 2.12 Documentation and consistency

**Observable checks**

- [ ] Asset/manifest/scene/anchor names follow [asset conventions](./asset-conventions.md) and the global vs story-scoped taxonomy.
- [ ] Token changes are registered in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css) and contrast pairs pass; reference-plate SVG fallbacks match the token file (enforced by `pnpm validate:assets`).
- [ ] Internal Markdown links in art docs resolve; headings are skimmable and US English is used.
- [ ] Story art notes and manifest provenance record documented deviations.
- [ ] `pnpm verify` (and `pnpm verify:full` for visual tracks) passes with the latest changes; errors are fixed, never suppressed by weakening checks.

---

## 3. Quick gate before approving story art

Use this short list when time is tight; full review still covers §2.

1. [ ] Silhouette/focal readability passes; characters and tap objects inside the 4:3 safe zone and drift allowance.
2. [ ] Character models, expressions and friends match approved designs; no shame or menace.
3. [ ] Palette/light matches the page beat; no pure black; text ≥ 4.5:1 and UI/large ≥ 3:1.
4. [ ] Composition preserves depth planes, safe zones and text pockets; no baked story copy.
5. [ ] Motion is calm with named calm-mode freeze; tap cue is visible, optional, repeatable, ≥ 64×64 px, accessible and captioned.
6. [ ] WebP/asset/bundle budgets and precache pass; no legacy production SVG markup, scripts, external resources or embedded rasters.
7. [ ] Captures and review record attached; provenance recorded; any deviation documented.
8. [ ] `pnpm verify` (and `pnpm verify:full` when applicable) green; final-art approval recorded by a human at the merge gate — approved on 2026-12-21 (see [`final-art-approval.md`](../../conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)).
