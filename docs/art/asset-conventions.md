# Little Library Art Asset Conventions

**Status:** v1 convention for modular SVG art
**Companions:** [Style bible](./style-bible.md) · [Fidelity checklist](./fidelity-checklist.md) · [Art tokens](../../src/styles/art-tokens.css)

These conventions keep art modular, deterministic, accessible and cheap to render. They define the **global** mechanical contract; story-specific designs live in that story's style-bible chapter (see [the _Sunny Meadow Race_ chapter](./style-bible.md#2-story-chapter-the-sunny-meadow-race)).

---

## 1. Stage, safe zone and bleed

### 1.1 Master stage

- **Master viewBox:** `0 0 1600 1000` (16:10 landscape stage). Every reference plate, scene and story spread uses this master stage.
- **Orientation:** tablet landscape first. The stage scales uniformly; the 4:3 inner safe zone guarantees the story survives a 4:3 tablet/letterbox crop and mild parallax.
- **All five reference plates** use the `1600 1000` viewBox, including the diagram/sheet plate (plate 5), so previews, validation and embedding stay consistent. Diagram panels live inside the same 1600×1000 page grid rather than a different aspect ratio.

### 1.2 Centered 4:3 safe zone

The centered 4:3 safe area at full stage height is:

| Bound          | Value                 | Notes                                           |
| -------------- | --------------------- | ----------------------------------------------- |
| x              | `133.33` to `1466.67` | `(1600 - 1000 × 4/3) / 2` margins on left/right |
| y              | `0` to `1000`         | Full stage height                               |
| width × height | `1333.33 × 1000`      | 4:3 aspect                                      |

Place all focal action, faces, critical story details and safe-zone-dependent props inside this area. Edge framing, foreground leaves/flowers and soft sky may extend beyond it.

### 1.3 10% overdraw bleed

Parallax layers are authored with **10% bleed on every side** beyond the master stage, in the same coordinate system:

| Bound          | Value            |
| -------------- | ---------------- |
| x              | `-160` to `1760` |
| y              | `-100` to `1100` |
| width × height | `1920 × 1200`    |

A layer group that moves under parallax must paint artwork out to these bleed bounds (or use a layer viewBox of `-160 -100 1920 1200`) so shifting never reveals empty canvas. Non-parallax foreground overlays may also use bleed for edge framing. `sky` and `light-atmosphere` layers typically fill the whole bleed rectangle.

### 1.4 Reference plates

Reference plates are **docs-only masters** under `docs/art/reference/`. They use the 1600×1000 stage, often with sheet-style border framing and annotation labels. They are never imported by `src/`, never enter `dist/`, and never enter the PWA precache. Their PNG previews under `docs/art/reference/previews/` are derived from the SVG masters by `tools/assets/render-art-plates.ts`.

### 1.5 Production kit hybrid coordinates

The production kit (`src/lib/art/kits/<kit-id>/`) applies the stage model in two coordinate modes:

- **Layers (`layers/layer-*.svg`):** authored in master-stage coordinates with the full bleed viewBox `-160 -100 1920 1200` so they cover the stage under parallax shift.
- **Characters and props (`characters/char-*.svg`, `props/prop-*.svg`):** authored in tight local numeric viewBoxes (`viewBox="0 0 w h"`, origin at local top-left). They are placed and composited by scene code using the kit catalog's ground point and pivots, not by assuming they span the stage.
- **Rig geometry:** a character/prop root declares `data-ground="x y"` in its local coordinate system when it has a catalog `ground` (required for characters); animatable groups declare `<g data-part="<name>" data-pivot="x y">` in local coordinates, matching the catalog's `pivots[]`. Lead characters add `<g data-expression="<id>">` groups: the catalog's single default expression is visible in the rest pose, and every non-default expression carries `display="none"` so it can be shown without motion.
- **Catalog coupling:** `kit.json` is the single source of truth for inventory, files, kinds, layers, pivots, ground points, expressions, lighting and parallax; validation cross-checks the catalog against each SVG.

---

## 2. Depth layers and parallax

### 2.1 Global layer names and order

Every scene uses these exact layer names (back to front). The names are **global** and story-agnostic; content inside them is story-scoped.

| Order | Layer name         | Required ID pattern      | Typical parallax depth | Contents                                      |
| ----- | ------------------ | ------------------------ | ---------------------- | --------------------------------------------- |
| 1     | `sky`              | `layer-sky`              | 0–0.15×                | Sky, sun glow, soft clouds                    |
| 2     | `far`              | `layer-far`              | 0.2–0.35×              | Distant tree line, hills, haze                |
| 3     | `mid`              | `layer-mid`              | 0.45–0.65×             | Path, oak, main setting landmarks             |
| 4     | `cast`             | `layer-cast`             | 0.75–0.9×              | Tortoise, Hare and friends in scene           |
| 5     | `interactive`      | `layer-interactive`      | matches parent plane   | Tap cues, hotspots, cue highlights            |
| 6     | `foreground`       | `layer-foreground`       | 1.05–1.2×              | Close framing foliage/flowers                 |
| 7     | `light-atmosphere` | `layer-light-atmosphere` | 0.1–0.3× or fixed      | Sunbeams, dapple, warm/evening wash, vignette |

Mark each layer group with `data-layer="<name>"` as well as its ID so runtime and validation can find it without parsing titles. Sub-groups inside a layer use semantic IDs (for example `layer-mid-path`, `cast-tortoise`, `cue-butterfly`).

### 2.2 Parallax depth guidance

- Store the intended parallax multiplier on the layer: `data-parallax="0.5"` (unitless, 0 = fixed, 1 = moves with the stage). Keep values within the ranges above unless a documented scene note explains the exception.
- **Mid** is the visual anchor. Focal action inside the 4:3 safe zone tolerates mild shift.
- **Cast** anchors to the path/ground and usually tracks the `mid` plane (around 0.6–0.75×) or sits slightly in front. Do not let feet slide across the path under small parallax.
- **Interactive** cues follow the plane they sit on; keep their hit target stable and large enough.
- **Foreground** moves faster than the stage and may leave the safe zone, but must never cover faces, cues, captions or primary action during the allowed shift.
- **Light-atmosphere** overlays can be fixed or drift very slowly. Keep them below HTML text/controls in the DOM stack.
- Calm mode stops layer travel; layers rest at their neutral `0 0` position.

### 2.3 Nesting and duplication rules

- Nest content inside its layer group; never scatter a layer's shapes across unrelated top-level groups.
- A character that appears multiple times uses one `<symbol>`/shared part definition per character or body part, then `<use>` instances with transforms. Record each instance's pivot/ground origin in `data-pivot`.
- Interactive cue visuals belong in `interactive`; their semantic button/hit area is supplied by the component layer (HTML/SVG with role, label and ≥ 64×64 px target), not by a raw decorative path.
- Do not nest an entire scene inside another scene's layer for convenience; share via `<symbol>`/`<defs>` instead.

### 2.4 Motion runtime hooks and calm contract (RM-10)

- **Layer hooks.** Production kit SVG layers already carry `data-layer="<name>"` and a numeric `data-parallax` multiplier (for example `data-parallax="0.26"`), validated by `pnpm validate:assets`. The fallback reader stages (`ReaderStage.svelte`, `LibraryNook.svelte`, used only when a view has no production recipe) use the same `data-layer` attribute and expose the semantic layer name in `data-parallax` (`sky`, `far`, `mid`, `cast`, `foreground`, `light-atmosphere`); `createStageParallax` in `src/components/reader/motion-runtime.ts` resolves those names to token depth factors and animates only `[data-parallax]` SVG layer groups plus `[data-ambient-drift]` inner groups (the `light-atmosphere` beam group) with transform-only WAAPI animations. **Production delivery (all eleven scenes):** each composed scene is adapted by `src/lib/reader/production-scene.ts`, which rewrites numeric layer multipliers to the same semantic `data-parallax` hooks, marks the ambient-drift group and scopes per-scene SVG ids with the `${sceneKey}--` prefix; rig groups carry `data-rig-group="<placement>:<part>"` plus transform-origin metadata, `will-change: transform` applies only while `data-rig-active="true"` marks the one active group (cleared on settle/calm/hide/teardown), and `src/lib/reader/production-rig.ts` drives one token-derived ambient gesture at a time (`src/lib/motion/rig.ts`), holds a stable calm pose and exposes the scene's single hotspot response gesture (Page 3: the daisy response).
- **Never move UI.** Only decorative stage layers/drift groups are eligible. `.reader-overlay`, links, buttons, form controls, `[role="button"]`, editable elements and all text/panels are excluded by the selector contract and must stay untransformed during parallax or page transitions.
- **Enabled only for fine pointers.** Pointer parallax runs only when `(hover: hover) and (pointer: fine)` matches; pointer coordinates are clamped to the viewport normalized `[-1, 1]` range and translation is capped by `--motion-parallax-max-x` (14 px) / `--motion-parallax-max-y` (9 px). Coarse/no-hover/touch devices get no pointer parallax; pointer leave, blur, resize, orientation change and hidden-document suspends settle layers to neutral rest.
- **Calm mode.** Effective calm is the OS `prefers-reduced-motion: reduce` media query or the in-app preference stored in `localStorage` under `little-library.motion.calm.v1` (`{"version":1,"calm":boolean}`, default off, rich/invalid/unavailable values resolve off). `:root[data-calm='true']` and the reduced-motion media query remap `--motion-*` tokens; pointer parallax and ambient drift stop and layer transforms clear, page transitions become opacity-only (`--motion-calm-fade-duration` 140 ms) or immediate with zero travel, and CSS decorative loops/control transitions are disabled. The toggle exposes `aria-pressed`, a state-bearing accessible label and visible forced-by-OS copy when the OS setting forces calm.
- **Tokens.** All motion durations, eases, distances, depth factors and ambient drift values live in `src/styles/tokens.css` as `--motion-*` and are mirrored in `src/lib/motion/tokens.ts`; components must not hard-code motion literals. WAAPI keyframes are restricted to `transform` and `opacity`; no additional animation library is added beyond the exact-pinned `motion` `15.0.3` (MIT) dependency imported via `motion/mini`.

---

## 3. Naming conventions

### 3.1 Global vs story-scoped taxonomy

Keep global reusable primitives separate from story-specific content:

| Level  | Kind                  | Naming                                | Examples                                                                                               |
| ------ | --------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Global | Art token             | `--art-<group>-<name>`                | `--art-meadow-paper`, `--art-light-shadow`, `--art-char-hare-fur`, `--art-depth-far`, `--art-ui-focus` |
| Global | Depth layer           | `layer-<name>`                        | `layer-sky`, `layer-mid`, `layer-interactive`                                                          |
| Global | Reference plate       | `plate-<nn>-<slug>.svg`               | `plate-04-sunny-meadow-world.svg`                                                                      |
| Story  | Story folder/prefix   | `story-<slug>`                        | `story-tortoise-and-hare`                                                                              |
| Story  | Scene/page            | `story-<slug>-p<nn>-<descriptor>.svg` | `story-tortoise-and-hare-p03-action.svg` (Cover = `cover`, End Page = `end`)                           |
| Story  | Kit part              | Kit-relative path                     | `characters/char-tortoise.svg`, `props/prop-daisy-basket.svg`, `layers/layer-sky-morning.svg`          |
| Story  | Exported/global part  | `<slug>-<kind>-<subject>.svg`         | `tortoise-and-hare-char-tortoise.svg`, `tortoise-and-hare-prop-daisy-basket.svg`                       |
| Story  | Group/part inside SVG | `<kind>-<subject>` kebab-case         | `cast-hare`, `prop-signpost`, `cue-bluebird`                                                           |

Story-specific tokens are allowed only when a story genuinely extends the global palette; declare them in a story token section/file using `--art-<story-slug>-*` and document them in that story's chapter. Do not fork global tokens under a new name.

### 3.2 Files, IDs and classes

- **Files:** lowercase kebab-case, ASCII only, `.svg` extension. No spaces, underscores, timestamps or `final`/`v2` suffixes — change history lives in Git.
- **IDs:** lowercase kebab-case, semantic and stable across edits. Prefix IDs with the story slug when files may be inlined together to avoid collisions (for example `tortoise-and-hare-cast-tortoise` or scoped ID prefixes). Reference plates use `plate-<nn>-...` IDs. Never use auto-generated meaningless IDs (`path1234`) for anything a script or CSS targets.
- **Class and ID scope for kit parts:** kit part files use the folder/prefix convention above (`char-*`, `prop-*`, `layer-*`) with internal IDs prefixed by the part ID (for example `char-tortoise-head-group`, `char-tortoise-grain`, `char-tortoise-title`) so safely inlined parts never collide; catalog IDs are the stable part identifiers.
- **Classes:** sparingly, lowercase kebab-case, used only for runtime/CSS hooks; prefer IDs/data attributes for layers and parts.
- **Data attributes:** `data-layer`, `data-parallax`, `data-lighting`, `data-ground="x y"`, `data-pivot="x y"`, `data-part`, `data-expression`, `data-cue` as applicable. `data-ground`, pivots, expressions and layer metadata must match the catalog exactly.
- **CSS custom property names:** all lowercase, `--art-*`; group prefixes are fixed (`meadow`, `light`, `char`, `depth`, `ui`).

---

## 4. SVG authoring rules

### 4.1 Structure and shapes

- Hand-author clean SVG with `<title>`, `<desc>` and ordered layer groups. Include `xmlns="http://www.w3.org/2000/svg"` and `viewBox="0 0 1600 1000"` (plus `width`/`height` optional for docs previews).
- Build characters and props from **modular named parts** (body, shell, head, limb, accessory) grouped clearly so rigs can pivot, swap expressions or reuse parts.
- Use rounded geometry (`<circle>`, `<ellipse>`, `<rect rx>`, smooth `<path>` with rounded caps/joins). Avoid unnecessary point accuracy; keep path data readable.
- Use `<symbol>` in `<defs>` for reused motifs (daisy, butterfly, leaf, cloud, character parts) and `<use>` with transforms. Keep symbol content styled via inherited fill/stroke or CSS custom properties where practical.
- Keep edits readable: indent consistently, one layer per block, meaningful IDs, comments only where they explain structure or intent.

### 4.2 Pivots and origins for rigs

- Every animatable part declares its pivot in stage coordinates: `data-pivot="x y"` on the part group (for example an ear base, shell center, tail root, butterfly wing hinge, leaf stem base).
- Set the matching SVG/CSS transform origin in the motion implementation (or wrap the part so rotation/scale occurs around the declared pivot). Do not animate around the stage origin by accident.
- For characters, the ground-contact point is the character group's origin; store it on the cast group as `data-ground="x y"` when it matters for placement.
- Rig parts must work at the rest pose without transforms; transforms are layered on top.

### 4.3 Self-contained, safe SVG

Reference plates and production story art must be self-contained:

- **No `<script>`** elements, inline event handlers (`onclick`, `onload`, ...), `javascript:` URLs or `foreignObject`.
- **No external URLs or resources:** no `http(s)://` links, external stylesheets, external fonts, remote images or `<image href="...">`.
- **No embedded raster images:** no `<image>` of any kind, no data-URI PNG/JPEG/WebP/GIF. Everything is vector.
- **No pure black:** never `#000000`/`#000` or `rgb(0 0 0)`; shadows/outlines use art tokens such as `--art-light-shadow` or `--art-ui-ink-soft`.
- **Production story copy stays in HTML:** SVG scenes contain no `<text>` elements for story copy. No `<text>` in production/child-facing art at all except the docs-rendered annotation exception below.
- **No network or timing dependency:** SVG renders deterministically on first paint; no `@import`, no external CSS, no live fetch.

### 4.4 Annotation text exception

Documentation-only reference plates (`docs/art/reference/*.svg`) may use `<text>` for labels, callouts and legends because they explain the art system to reviewers. This exception does not apply to production story art or child-facing scenes.

Rules for docs annotation text:

- Use `font-family="Fredoka, Andika, 'Segoe UI', sans-serif"` (or the body stack) with system fallback so standalone rendering needs no font download.
- Keep annotation text on calm paper panels with text-safe art token pairs (≥ 4.5:1 for body-size labels; ≥ 3:1 for large labels).
- Do not put essential illustration meaning only in tiny annotation text; the shapes themselves must carry the design.
- Never copy annotation text into production scenes as baked story copy.

### 4.5 Filters, texture and performance

- Prefer **baked texture**: static vector grain, soft paper blobs, pattern fills and layered translucent shapes. Paper grain should not require per-frame filtering.
- **No live heavy filters on animated groups** (`feGaussianBlur`, `feTurbulence`, `feDropShadow`, heavy CSS `filter`/`backdrop-filter`). Keep filters on static layers only, at most two lightweight filters per scene with tight bounds.
- Avoid thousands of tiny path fragments for texture. Use patterns, grouped shapes or repeated `<use>` symbols.
- Budgets (production spread ≤ 600 KB raw SVG, ≤ 1,500 elements, ≤ 6 animated placements with ≤ 1 concurrently animated rig group; **kit part tighter**: ≤ 200 KB raw and ≤ 800 elements per SVG, ≤ 2 MB combined source, ≤ 2 lightweight static filters per part; combined reference plate SVG ≤ 1 MB) are enforced for kit parts by `pnpm validate:assets`, for every inline production scene by `tests/e2e/deploy-artifacts.spec.ts` (the largest, Page 3, measures 174,644 raw SVG bytes, 1,338 elements, 27 placements with 6 animated placements, 36 rig groups with 30 animated rig groups and `maxConcurrentAnimatedGroups: 1`; all 11 scenes together keep `dist/index.html` ≤ 2 MiB), and tracked in the [fidelity checklist](./fidelity-checklist.md#210-performance-and-bake-vs-live-filter-budgets).

### 4.6 Accessibility hooks

- Add `role="img"` and a meaningful accessible name (`aria-label` or `<title>`/`<desc>`) to standalone illustrative SVGs when embedded directly in HTML. Decorative pieces use `aria-hidden="true"` and are excluded from focus.
- For interactive art, the component layer supplies a real `<button>`/role with an accessible name (for example "Butterfly on the wildflower"), ≥ 64×64 px target, visible focus ring and keyboard/switch handling. The SVG `interactive` layer provides the visual cue and `data-cue` hook; it does not replace semantics.
- Every cue's caption is real HTML text visible when the page opens. Do not rely on color, hover, motion or sound alone.
- Each visual has `aria-hidden`/decorative marking on purely ornamental layers so screen readers do not announce sky, grass and petals separately.

---

## 5. Tokens and standalone fallbacks

### 5.1 Single source of truth

Art colors live only in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css) as `--art-*` custom properties. App components consume them via `var(--art-…)`. Style-bible prose names tokens, not raw hex values, except when quoting an exact token value for explanation.

The existing `--color-*` tokens and dusk theme overrides remain separate and untouched in value; `src/styles/tokens.css` imports `art-tokens.css` so the built CSS includes the art layer. Motion values similarly live in `src/styles/tokens.css` as `--motion-*` tokens (mirrored by `src/lib/motion/tokens.ts`), with calm remaps in `src/styles/global.css` and calm loop/transition overrides in `src/styles/reader.css`; see §2.4 for the layer/parallax/calm contract.

### 5.2 Standalone SVG fallback syntax

A standalone SVG file does not load the app stylesheet, so every token use in a reference plate (or standalone production art) includes a fallback value:

```xml
<rect fill="var(--art-meadow-paper, #fbf3e4)" />
```

- The token name must exist in `src/styles/art-tokens.css`.
- The fallback value must equal that token's declaration value in `art-tokens.css` exactly (case-insensitive for hex, normalized whitespace). Drift is a validation failure naming the token and file.
- Use `var()` + fallback for every color in a self-contained SVG. Raw literal colors elsewhere in plates (outside the declared fallback) fail validation, so no orphan palette values sneak in.
- Plates must actually use art tokens (not just declare fallbacks in comments); validation requires token usage in each plate.
- Annotation line/shape colors that are intentionally neutral may still use art tokens (`--art-ui-ink`, `--art-meadow-paper-deep`, etc.); keep the palette closed.

### 5.3 Declared contrast pairs

`tools/assets/validate-assets.ts` declares the WCAG text/UI pairs checked on the light/default art palette. These are the pairs used by captions, labels, text-safe panels and focus/cue indicators:

| Pair                    | Foreground token         | Background token     | Minimum ratio | Size class                  |
| ----------------------- | ------------------------ | -------------------- | ------------- | --------------------------- |
| Primary text            | `--art-ui-ink`           | `--art-meadow-paper` | 4.5:1         | Normal text                 |
| Secondary text          | `--art-ui-ink-soft`      | `--art-meadow-paper` | 4.5:1         | Normal text                 |
| Accent label            | `--art-ui-accent`        | `--art-meadow-paper` | 4.5:1         | Normal text                 |
| Strong accent label     | `--art-ui-accent-strong` | `--art-meadow-paper` | 4.5:1         | Normal text                 |
| On-accent text          | `--art-ui-on-accent`     | `--art-ui-accent`    | 4.5:1         | Normal text/button          |
| Primary text on surface | `--art-ui-ink`           | `--art-ui-surface`   | 4.5:1         | Normal text                 |
| Focus indicator         | `--art-ui-focus`         | `--art-meadow-paper` | 3:1           | UI/large                    |
| Tap cue                 | `--art-ui-cue`           | `--art-meadow-paper` | 3:1           | UI/large                    |
| Shadow on paper         | `--art-light-shadow`     | `--art-meadow-paper` | 4.5:1         | Normal text-safe complement |

The validator fails with the token pair, measured ratio and threshold when a pair drops below its minimum, and negative tests cover that failure. Do not lower thresholds to make a color pass — change the token value or use a different safe pair.

---

## 6. Lint, format, optimize and validation

### 6.1 Formatting and lint

- TypeScript tooling and tests use oxlint/oxfmt as configured. SVG files are documentation/reference art masters and kit sources; canonical production kit SVGs are emitted by the optimizer (single-line, sorted attributes) and must not be hand-formatted out of canonical form. Do not let an optimizer rewrite semantic IDs, `<title>`/`<desc>`, layer order, `data-*` hooks or token fallbacks.
- **SVG optimizer:** `svgo` `4.1.0` (MIT, exact-pinned devDependency) powers [`tools/assets/optimize-svg.ts`](../../tools/assets/optimize-svg.ts), exposed as `pnpm optimize:assets` (write) and `pnpm optimize:assets:check` (non-writing check). It preserves IDs, `<title>`/`<desc>`, `data-*`, exact `var(--art-*, fallback)` values, `<use>`/`href` references and XML safety, emits deterministic LF output, computes all results before writing (all-or-nothing), and refuses unsafe or malformed input. Only production kit SVGs under `src/lib/art/kits/**` are optimized; docs reference plates and previews are untouched. No app runtime dependency is added.
- No new runtime dependencies are required by the art docs, tokens, renderer, validator or gallery; the gallery generator and validator are Node/TypeScript tools using existing JS dependencies plus the dev-only `svgo`/`zod` stack.

### 6.2 Validation and render checks

`pnpm validate:assets` (wired into `pnpm verify`) enforces:

- Required app tokens/manifest/icons/fonts/licenses (existing checks).
- Required `--art-*` token groups and properties are present in `src/styles/art-tokens.css`.
- Declared WCAG contrast pairs meet their thresholds on the base palette.
- All five reference SVGs and their PNG previews exist with expected structure.
- Each plate is valid XML, has the expected `1600×1000` viewBox, `<title>` and `<desc>`, no `<script>`, no external URLs/resources, no embedded raster `<image>`, and uses art tokens.
- Every token fallback in a plate matches `src/styles/art-tokens.css` (errors name the token and file). Adding or renaming a token without updating usages fails clearly.
- Art-token usage and fallback consistency are covered by negative unit tests in `tests/unit/validate-assets.test.ts`.
- **Art kit (`art-kit` check, added in RM-5):** strict `kit.json` catalog schema (`src/lib/art/kit-schema.ts`), exact required 36-part inventory and naming/file-kind/layer consistency with no missing/extra/orphan SVGs, per-SVG XML safety and token fallback checks, no pure black/raw colors/scripts/external resources/images/`<text>`, kit budgets (≤200 KB raw, ≤800 elements, ≤2 MB combined, ≤2 filters, no heavy filter primitives), `data-ground`/pivot/expression cross-checks, layer bleed viewBox/`data-layer`/`data-parallax`/`data-lighting` checks, canonical optimizer comparison, and generated gallery freshness. Failures name the part ID and file and are aggregated. Wired into `pnpm validate:assets` and `pnpm verify`.
- **Gallery generator:** `tools/assets/build-kit-gallery.ts` (`pnpm gallery:assets`) deterministically generates committed docs-only `docs/art/gallery/index.html` and `docs/art/gallery/gallery.css` from `kit.json` and kit SVGs; `pnpm validate:assets` fails when committed gallery files are missing or stale.

`tests/e2e/art-plates.spec.ts` renders each reference plate in **Chromium and WebKit**, asserts no console errors and no external requests, checks the rendered plate has non-zero size, and writes review screenshots. [`tests/e2e/art-kit.spec.ts`](../../tests/e2e/art-kit.spec.ts) renders every catalog SVG and the offline `file://` kit gallery in **Chromium and WebKit**, asserts clean consoles/no external requests/no failed local loads, non-zero visible bounds, gallery coverage and accessible metadata, lead expression state toggles, keyboard-operable search/filters, and proves kit/gallery files and names stay out of `dist/` and `sw.js`. Both specs are part of `pnpm test:e2e` / `pnpm verify:full`.

Reproduce committed previews locally with:

```bash
pnpm exec node tools/assets/render-art-plates.ts
```

The renderer uses the existing Playwright Chromium install, renders each `docs/art/reference/*.svg` at 1600×1000 and writes the matching PNG under `docs/art/reference/previews/`. The same tool's `--review-renders` mode captures the built app's production views for human review:

```bash
pnpm build && node tools/assets/render-art-plates.ts --review-renders
```

It writes deterministic normal/calm/activated renders plus `contact-sheet.html`/`contact-sheet.png` in stable order under the producing track's `verification/review-renders/` (production book art: `conductor/archive/20261218-production-book-art/verification/review-renders/`) and never enters `dist/` or the PWA precache. Do not commit screenshots from the test suite; only the deterministic previews and review renders are committed derivatives.

---

## 7. Production kit, catalog and gallery layout

RM-5 delivered the production _Sunny Meadow_ kit, optimizer, validator and docs-only gallery with this layout:

```text
docs/art/
  style-bible.md              # global visual system + story chapter
  fidelity-checklist.md       # review bar and verdicts
  asset-conventions.md        # this file
  art-kit.md                  # kit inventory, adding parts, rig/expression and toolchain guide
  reference/                  # docs-only reference plates and committed PNG previews
  gallery/
    index.html                # generated docs-only kit gallery (never shipped/precached)
    gallery.css               # generated gallery styles using --art-* tokens
  stories/                    # story-specific art notes (optional; none yet)

src/lib/art/
  kit-schema.ts               # pure TypeScript strict Zod kit catalog schema + types
  scene-schema.ts             # strict Zod production scene recipe schema + types
  scene-runtime.ts            # composes scene recipes from kit SVG masters (validation/unit-test source)
  index.ts                    # schema/scene exports
  kits/
    tortoise-and-hare/
      kit.json                # single source of truth: 36 catalog parts + stage metadata
      characters/             # 9 char-*.svg masters (tight local coordinates)
      props/                  # 16 prop-*.svg masters (tight local coordinates; includes 4 Page 3 props)
      layers/                 # 11 layer-*.svg primitives (bleed viewBox -160 -100 1920 1200)
  scenes/
    tortoise-and-hare-*.ts       # typed recipes for all 11 production scenes (library, cover, page-1..8, end; Page 3 is the largest: 7 layers, 27 placements, 6 animated placements / 30 animated rig groups out of 36, hotspot metadata)

tools/assets/
  validate-assets.ts          # validator CLI (tokens, plates, art kit, manifest, icons, fonts, licenses)
  optimize-svg.ts             # svgo preservation-safe kit SVG optimizer CLI (+ --check)
  build-kit-gallery.ts        # deterministic docs-only gallery generator
  build-production-scene-inline.ts # deterministic inline production scene generator (+ --check)
  render-art-plates.ts        # docs reference plate preview renderer (+ --review-renders production review captures)
  manifest.json               # PWA manifest source
```

Rules:

- **Global vs story-scoped separation:** reusable staging, layer names, depth rules, tokens and UI pairs stay global; story characters/props/layers and future scenes/notes live under their kit folder under the story's slug and are never imported by another story unless promoted to a shared kit with a documented design review.
- **Docs vs production:** `docs/art/reference/**` and generated `docs/art/gallery/**` are docs-only. Production kit art lives under `src/lib/art/kits/<story-id>/` and is validated before build. All eleven _Sunny Meadow Race_ scenes (library, cover, Pages 1–8, end) are delivered production scenes: each composed SVG + metadata set is emitted inline in `index.html` inside the existing shell precache, the typed recipes/schema/composer remain the validation/unit-test source of truth, the runtime reader imports art types only (`import type`), and a unit freshness test prevents recipe/inline drift. Kit SVGs, `kit.json`, gallery files and committed review renders must never enter `dist/` or the PWA precache. The not-found view is a simple HTML fallback with no production scene, and stories/views without a recipe keep the fallback stages (§8).
- **Catalog fields:** `kit.json` (`schemaVersion: 1`) holds `id`, `title`, `storyId`, exact `stage` (`width`, `height`, 4:3 `safeZone`, 10% `bleed`), and `parts[]`. Each part has unique kebab-case `id`, `title`, non-empty `summary`, kit-relative `file`, `kind` (`character`/`prop`/`layer`), global `layer`, `tags`, positive-coordinate `pivots[]`, optional `ground`, optional character-only `expressions[]` (exactly one default, non-empty labels/ids), optional `lighting` (`morning`/`midday`/`golden-hour`), and `parallax` (required for layer parts, within `KIT_PARALLAX_RANGES`). Unknown fields are rejected.
- **Gallery:** `pnpm gallery:assets` regenerates `docs/art/gallery/` from `kit.json` and kit SVGs. The page is self-contained, works offline from `file://` with relative paths and no external resources/fonts/CDNs, groups all parts by kind/layer, uses HTML-escaped catalog strings, exposes accessible summary labels, metadata/pivot/ground annotations, lead expression radio controls and keyboard-operable search/kind/layer filters. Never hand-edit gallery output.
- **Source of truth and commands:** SVG masters, `kit.json` and `src/styles/art-tokens.css` are the sources. Canonicalize with `pnpm optimize:assets` (check with `pnpm optimize:assets:check`), regenerate the gallery with `pnpm gallery:assets`, regenerate the inline production scene blocks in `index.html` with `pnpm build:production-scene` (check without writing with `pnpm check:production-scene`, wired into `pnpm verify`), regenerate human review renders with `pnpm build && node tools/assets/render-art-plates.ts --review-renders`, validate with `pnpm validate:assets`, and run the full gate with `pnpm verify:full`. Usage guidance is in [the art kit guide](./art-kit.md); deterministic review renders are committed under the producing track's `verification/` evidence, while ad-hoc test screenshots stay under gitignored `.conductor/evidence/` and are never committed.
- **Review and approval:** every kit part goes through the visible render → critique → refine loop against the [style bible](./style-bible.md) and [fidelity checklist](./fidelity-checklist.md). Final art approval remains a human merge-gate decision, separate from passing automation.

---

## 8. Reader shell art: production scenes and fallback stages

The delivered reader shell (`src/components/reader/**` and `src/styles/reader.css`; see the [reader shell reference](../reader-shell.md)) renders **all eleven _Sunny Meadow Race_ views** — library, cover, Story Pages 1–8 and end — as production kit-composed spreads via `ProductionStoryStage.svelte` and the inline `<template>` + metadata blocks in `index.html`. The **inline token-SVG fallback compositions** inside the reader components (`ReaderStage`, `LibraryNook`, `BookCoverArt`) are used only when a story/view has no production recipe; the not-found view is a simple HTML fallback with no production scene.

- **Production scenes:** composed from the 36-part kit (9 characters, 16 props, 11 layers; including the four added Page 3 props `prop-motion-trail`, `prop-music-notes`, `prop-petal-accent` and `prop-daisy-patch`), 7 ordered layers each, ≤ 6 animated placements with ≤ 1 concurrently animated group (active-only `will-change: transform` via `data-rig-active="true"`; Page 3 is the largest at 27 placements composing 30 animated rig groups out of 36), with the recipes/schema/composer under `src/lib/art/**` remaining the validation/unit-test source. Every composed SVG + metadata set ships inline in `index.html` within the existing 14-entry shell precache; regenerate with `pnpm build:production-scene` (check with `pnpm check:production-scene`), runtime reader modules import art types only (`import type`), kit SVGs/`kit.json`/gallery/review renders stay out of `dist/` and the precache, per-scene SVG ids are scoped with the `${sceneKey}--` prefix, and a freshness unit test prevents recipe/inline drift. Human review captures regenerate with `pnpm build && node tools/assets/render-art-plates.ts --review-renders`. Final art approval is pending human approval at the merge gate.
- **Fallback compositions:** the fallback stage compositions are **not production kit parts**: they do not live under `src/lib/art/`, are not listed in `kit.json`, are not optimized as kit SVGs and must not be treated as approved final art. They exist so a story/view without a production recipe still renders safely.
- **Import discipline:** runtime reader modules may import only art types from approved production modules (`src/lib/reader/production-scene.ts` imports types from `src/lib/art/index.ts`); value imports of kit SVGs/`kit.json`/gallery assets and imports of `src/styles/reader.css` from the kit remain forbidden. `tests/unit/reader-shell-discipline.test.ts` enforces the approved-module allowlist and type-only rule.
- **Token and safety discipline:** production and fallback SVGs consume `--art-*`/design tokens only, contain **no `<text>`** (all copy is accessible HTML overlays) and **no rasters** (`<img>`, data-URI images or raster files).
- **Motion/calm hooks:** fallback stages implement the RM-10 motion hooks (`data-layer`, `data-parallax`, `data-ambient-drift`) and calm-mode contract described in §2.4; every production scene adapts its layers to the same hooks and adds `data-rig-group` pivot hooks with a token-derived single-gesture rig and calm held pose. Whole-book final art approval is pending human approval at the merge gate (RM-13). Keep the stage/overlay separation, token discipline, motion/calm contract and ≥ 64 px accessible HTML controls when doing so.
