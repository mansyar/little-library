# Little Library Art Fidelity Checklist

**Purpose:** define what "production grade" means for Little Library art as **observable, reviewable checks** — not taste and not a vague feeling. Use this checklist on every reference plate, kit part, story spread, cover, end page, tap cue and motion study.

**Direction:** a _guide and quality bar_, not permission to sand off delight. The house style is defined in the [style bible](./style-bible.md); structure, naming and authoring mechanics are in [asset conventions](./asset-conventions.md).

---

## 1. How to review and record a verdict

1. **Generate** the asset or spread from approved kit parts and tokens at 1600×1000 (see [asset conventions](./asset-conventions.md)).
2. **Render/capture** it in **Chromium** at the target tablet-landscape stage (1280×800 viewport reference, plus 1024×768 tablet check) and in **WebKit**. For motion, capture the rest state, the active state and the **calm-mode** state (`prefers-reduced-motion: reduce` or in-app calm mode). Reference plates are rendered by `pnpm exec node tools/assets/render-art-plates.ts`; production story views are captured by `pnpm build && node tools/assets/render-art-plates.ts --review-renders` into the producing track's committed verification evidence (outside `dist/`/precache).
3. **Critique** every dimension below. Write concrete gaps with the observed location and what must change ("Tortoise's shell pattern flattens at 1280 px; restore plate contrast") — never "feels off".
4. **Revise** the smallest set of changes that closes the gaps. Do not rewrite approved areas.
5. **Re-test** every affected dimension, including both engines and the automated gates (`pnpm verify`, and `pnpm verify:full` for visual tracks).
6. **Approve / Revise / Reject** using the verdict rubric. Record evidence paths for each required category.

### Verdicts

| Verdict     | Meaning                                                                                                                                                       | Required next action                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **Approve** | Every required check passes in Chromium and WebKit; evidence is attached; no unresolved blocker or unrecorded deviation.                                      | Move on.                                              |
| **Revise**  | Direction and structure are sound, but one or more checks fail with a fixable gap (contrast, consistency, occlusion, cue visibility, motion, budget, naming). | Fix the named gaps, re-capture and re-review.         |
| **Reject**  | The piece breaks the story promise, house style, safety/accessibility baseline or provenance rules; requires a structural redraw or re-concept, not a patch.  | Stop, document why, and rebuild from the right parts. |

A single failed **must-pass** check (contrast, accessible cue, calm-mode equivalence, scripts/external resources, missing evidence, color-only meaning) blocks **Approve** regardless of how many other checks pass.

### Required evidence

| Evidence                   | What it must show                                                                                                                                                                   | Where it lives                                                                                                                                                                       |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rendered captures          | Full-stage Chromium capture at 1280×800 and a WebKit capture; optional 1024×768 check for crowded scenes. Reference plates: committed PNG previews plus Playwright review captures. | `.conductor/evidence/` (gitignored) or committed `docs/art/reference/previews/`; Playwright art-plate captures under `.conductor/evidence/art-plates/` or `test-results/art-plates/` |
| Calm-mode capture          | Rest/active state replaced with its still calm-mode equivalent; cues remain visible and captions readable.                                                                          | `.conductor/evidence/`                                                                                                                                                               |
| Page/size legibility check | State the page, viewport size and cue target size (CSS px); confirm body text ≥ 4.5:1, large text/UI cues ≥ 3:1, hit target ≥ 64×64 px.                                             | Review record                                                                                                                                                                        |
| Automated output           | Exit code and summary from `pnpm verify` (and `pnpm verify:full`), plus plate render/console/external-request result.                                                               | Phase evidence file                                                                                                                                                                  |

**Production review records:** the whole-book per-view fidelity record for production book art lives in `conductor/archive/20261218-production-book-art/verification/fidelity-review.md`, with deterministic review renders and a contact sheet committed beside it under `verification/review-renders/` (regenerate with `pnpm build && node tools/assets/render-art-plates.ts --review-renders`; never in `dist/`/precache). The earlier Story Page 3 slice review record lives in `conductor/tracks/20261217-vertical-slice-production-spread/verification/phase-4.md` (with review captures under gitignored `.conductor/evidence/phase-4/` and committed Chromium baselines under `tests/visual/__screenshots__/reader-shell.spec.ts/`). Whole-book final art approval is **pending human approval at the merge gate** (RM-13); neither record merges the track by itself.

### Review record template

```markdown
### <asset / page>

- Reviewer:
- Commit / branch:
- Viewports and engines: Chromium 1280×800 (or render size), WebKit 1280×800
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

- [ ] Every character, prop and tap cue has a distinct **black-fill silhouette test** pass: fill all shapes with one dark tone and the subject is still identifiable at tablet size.
- [ ] The focal subject is readable at a glance from two meters and at 1024 px wide without zooming.
- [ ] Figure-ground separation is clear: no character merges into the oak, path, grass or a friend behind them.
- [ ] No important object is cut by the edge of the centered 4:3 safe zone or hidden behind foreground framing.
- [ ] Faces have a clear eye line and readable expression at story distance.

### 2.2 Character model consistency

**Observable checks**

- [ ] Tortoise matches the approved model: round domed terracotta/shell-brown shell with plate pattern, cream-ochre plastron, leaf-green skin, rounded head, short sturdy legs, gentle smile, kind expression.
- [ ] Hare matches the approved model: warm sand fur, cream belly/muzzle, long upright ears with pink inner ears, long springy feet, round fluffy tail, big bright eyes.
- [ ] Supporting friends (squirrel, rabbits, robin, bluebird, butterflies, snail) keep consistent silhouette, palette and proportions across pages where they appear.
- [ ] Expressions stay in character: Tortoise calm/kind/steady; Hare bouncy/enthusiastic/never smug or mean; no shaming, mockery or "loser" framing.
- [ ] Shell pattern, ear length, tail shape and eye style do not drift between pages or between kit parts.
- [ ] Any intentional design change is recorded in the story art notes with the reason.

### 2.3 Line, shape and texture language

**Observable checks**

- [ ] Forms are rounded, generous and hand-made; no sharp aggressive geometry on living things or generic clip-art symmetry.
- [ ] Outlines, where used, are warm/deep-local-color (never pure black), rounded caps/joins, and confident weight (roughly 4–8 px at stage scale; never hairline < 3 px for silhouette-defining strokes).
- [ ] Shadows and outlines contain no pure black (`#000000`) anywhere; darkest values are violet/indigo or warm deep brown.
- [ ] Texture reads as baked gouache/paper tooth, not noisy grunge or photographic overlay.
- [ ] Repeated shapes (leaves, daisies, clouds) vary subtly rather than stamping identical clones.
- [ ] Detail is concentrated on the focal subject; background detail stays calm and readable.

### 2.4 Palette, light and color contrast

**Observable checks**

- [ ] Colors come from `--art-*` tokens in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css) (or an approved story extension declared as tokens); no arbitrary raw hex values.
- [ ] Palette proportion supports the 60/30/10 calm balance; accents mark focal subjects and cues rather than covering everything.
- [ ] Lighting matches the page's time-of-day beat (morning → dappled rest → golden hour) and has one consistent warm key light with cool violet shadows.
- [ ] Shadow color reads violet/indigo, not gray/black; dapple reads as intentional leaf-shaped light and shade.
- [ ] **Text contrast:** body/read-aloud text and captions measure at least **4.5:1** against their actual rendered surface (including artwork behind translucent panels).
- [ ] **Large text and UI cues:** large display text (≥ 24 px regular or ≥ 18.66 px bold) and non-text UI/cue boundaries measure at least **3:1** against adjacent colors.
- [ ] Declared token pairs in the validator pass; any on-art text surface is calm enough that contrast does not depend on a busy background pixel.
- [ ] Color is never the only carrier of meaning (friend identity, tap cues, moods, wins/losses).
- [ ] **Must-pass:** contrast failures block approval; automated token-pair checks plus rendered checks both pass.

### 2.5 Depth, occlusion and bleed

**Observable checks**

- [ ] Layers follow the named order `sky → far → mid → cast → interactive → foreground → light-atmosphere`.
- [ ] Each parallax layer extends into the 10% bleed margin so horizontal/vertical movement never exposes blank canvas.
- [ ] Far layers are lighter, cooler and lower contrast than foreground layers; atmosphere reads clearly.
- [ ] Occlusion is intentional: foreground foliage frames edges without covering faces, tap cues, text pockets or the focal action.
- [ ] Cast feet/hands/props are anchored to a ground line or surface; no floating characters or ambiguous overlap.
- [ ] Tap cues sit in the `interactive` layer above the plane they belong to and remain readable against it.
- [ ] The centered 4:3 safe zone contains the focal action and any critical story detail.

### 2.6 Composition and safe zones

**Observable checks**

- [ ] One clear focal point per spread; secondary friends support without competing.
- [ ] Composition follows the page's art beat map (framing, camera height, subject placement).
- [ ] A quiet, low-detail pocket is reserved for read-aloud/caption text and controls; production text is overlaid in HTML, never baked into the SVG.
- [ ] The stage respects the 1600×1000 master, centered 4:3 safe zone and bleed rules from the asset conventions.
- [ ] Title/tagline/displays on Cover or End Page do not collide with faces, oak crown details or tap cues at tablet sizes.
- [ ] Bottom area of the End Page leaves room for the moral line and "Read again" control.
- [ ] Reading order and eye path are calm: sky → landmark → cast → cue, with no confusing tangents or accidental arrows.

### 2.7 Motion quality and calm-mode equivalence

**Observable checks**

- [ ] Motion uses moving holds, delayed follow-through and soft `--motion-ease-calm` settles; nothing snaps, jerks or loops frantically.
- [ ] One primary gesture at a time; secondary elements follow gently; all loops have a still rest point.
- [ ] Motion never carries essential story meaning alone; the static frame already tells the beat.
- [ ] **Calm mode (`prefers-reduced-motion: reduce` and in-app calm mode)** replaces travel/spin/bounce/pulse with the page's named calm visual: steady glow, single gentle fade, held pose or static sparkles.
- [ ] The tap cue remains visibly discoverable in calm mode; captions remain visible.
- [ ] No flashing/strobing/rapid zoom/camera shake; no motion that could cause discomfort.
- [ ] **Must-pass:** missing calm-mode equivalence blocks approval.

### 2.8 Tap-cue visibility and multi-sensory response

**Observable checks**

- [ ] Each story page has at most one primary optional tap beat (Cover and End Page have none required), aligned to the page's art beat map.
- [ ] The cue is visible in the opened page state through shape/position/soft glow/idle hint — not hidden, timed, hover-only or color-only.
- [ ] The cue's hit target is at least **64×64 CSS px** and does not overlap another interactive control or text.
- [ ] The component supplies an accessible name matching the cue (for example "Butterfly on the wildflower") and is operable by keyboard/switch.
- [ ] Visual response matches the approved beat (flutter, bob + notes, sway + petals, drifting leaves, snail greeting, bell rings, daisy shower, clover glow) and is repeatable with no fail state, score, timer or streak.
- [ ] Optional sound is gentle, only plays when Sound is on, never auto-plays before Cover Start and never required for comprehension.
- [ ] The short response caption is visible when the page opens (not tap-gated) and matches the approved text.
- [ ] **Must-pass:** hidden-only, color-only, < 64 px or non-accessible cues block approval.

### 2.9 Accessibility

**Observable checks**

- [ ] Body text ≥ 4.5:1; large text and UI/cue boundaries ≥ 3:1; focus indicators clearly visible against their surface.
- [ ] Meaning never depends on color, motion or sound alone; captions, labels and shape differences carry it.
- [ ] Interactive art meets 64×64 px targets, has visible focus, accessible name/role and logical keyboard order.
- [ ] Calm-mode and Sound-off states are complete and beautiful; the story works read-aloud alone with zero taps.
- [ ] No external links, ads, tracking, timers, pressure or dark patterns in child-facing art or overlays.
- [ ] Imagery is safe and welcoming for ages 3–6: no frightening shadows, menacing faces, harsh expressions or shame imagery.
- [ ] Annotation text (docs sheets only) remains legible at preview size and is excluded from production story scenes.

### 2.10 Performance and bake-vs-live-filter budgets

**Observable checks**

- [ ] Reference plates: each SVG is self-contained, valid XML and deterministic; combined SVG master size ≤ **1 MB** (target ~500 KB or less). Previews are committed derivatives; masters remain the source.
- [ ] Production spread source budget: **≤ 600 KB raw SVG per page**, **≤ 1,500 SVG elements/DOM nodes** in the scene and **≤ 6 animated placements** (or documented override with measured render cost). Every inline production scene is measured against these budgets by `tests/e2e/deploy-artifacts.spec.ts` alongside the shell JS/CSS gzip budgets and unchanged 14-entry precache; the largest scene, Page 3, measures 174,644 raw SVG bytes, 1,338 elements, 27 placements (6 animated placements composing 30 animated rig groups out of 36 total rig groups), and all 11 scenes together keep `dist/index.html` at or below the 2 MiB aggregate guard.
- [ ] Animated groups: **≤ 6 animated placements/pages and ≤ 1 concurrently animated rig group at a time** (every production scene; Page 3 is the largest at 6 animated placements and 30 animated rig groups, `maxConcurrentGestures: 1` so only one group receives `data-rig-active="true"` and `will-change: transform` while its gesture runs; inactive groups keep `will-change: auto`), and **no live `feGaussianBlur`, `feTurbulence`, `feDropShadow` or heavy CSS `filter`/`backdrop-filter` on any animated group**.
- [ ] Filters are allowed only on static layers: **≤ 2 lightweight filters per scene**, with tight filter regions; prefer pre-baked vector texture, patterns or layered shapes for grain/glow.
- [ ] Paper grain, gouache brush patches and static shadows are baked into static vector/markup once rather than recomputed per frame.
- [ ] No raster `<image>`, no data-URI bitmaps, no external fonts/resources or network requests in SVG; no `<script>` or inline event handlers.
- [ ] Adding art tokens changes production CSS only by the small token file; app JS/CSS bundle budgets and PWA precache set remain unchanged (plates and previews are docs-only and never imported into the app).
- [ ] Reader-shell visual baselines remain pixel-passing; dusk theme overrides remain intact.

### 2.11 Originality and provenance

**Observable checks**

- [ ] Art is original vector work made for Little Library from the approved story brief and tokens; no traced stock, copyrighted characters, AI-watermarked assets or unexplained third-party illustrations.
- [ ] Fonts are limited to the self-hosted OFL families (Fredoka, Andika) in docs annotations and app overlays; licenses remain bundled.
- [ ] Every asset has a clear source and author record in its track/notes; reference plates are labeled as art-direction references, not final story spreads.
- [ ] Reused shapes use `<symbol>`/`<use>` or shared kit parts rather than copied divergent duplicates.
- [ ] Any external reference or inspiration is credited in notes; no external URL is required for the asset to render.

### 2.12 Documentation and consistency

**Observable checks**

- [ ] Asset/file/layer/group/ID names follow [asset conventions](./asset-conventions.md) and the global vs story-scoped taxonomy.
- [ ] New or changed tokens are registered in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css); SVGs' fallback hex values match the token file (enforced by `pnpm validate:assets`).
- [ ] Internal Markdown links in art docs resolve; headings are skimmable and US English is used.
- [ ] Story art notes record any documented deviations from this bible.
- [ ] `pnpm verify` (and `pnpm verify:full` for visual tracks) passes with the latest changes; errors are fixed, never suppressed by weakening checks.

---

## 3. Quick gate before approving story art

Use this short list when time is tight; full review still covers §2.

1. [ ] Silhouette test passes; focal subject readable at tablet size.
2. [ ] Character models, expressions and friends match approved designs; no shame or menace.
3. [ ] Palette/light matches the page beat; no pure black; text ≥ 4.5:1 and UI/large ≥ 3:1.
4. [ ] Layers/bleed/safe zones obey conventions; text pocket is calm; no baked story copy in SVG.
5. [ ] Motion is calm with named calm-mode equivalent; tap cue is visible, optional, repeatable, ≥ 64×64 px, accessible and captioned.
6. [ ] Budgets pass; no scripts, external resources, embedded rasters or heavy live filters on animated groups.
7. [ ] Captures and review record attached; any deviation documented.
8. [ ] `pnpm verify` (and `pnpm verify:full` when applicable) green.
