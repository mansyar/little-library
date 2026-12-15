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
| Story  | Kit part              | `<slug>-<kind>-<subject>.svg`         | `tortoise-and-hare-char-tortoise.svg`, `tortoise-and-hare-prop-daisy-basket.svg`                       |
| Story  | Group/part inside SVG | `<kind>-<subject>` kebab-case         | `cast-hare`, `prop-signpost`, `cue-bluebird`                                                           |

Story-specific tokens are allowed only when a story genuinely extends the global palette; declare them in a story token section/file using `--art-<story-slug>-*` and document them in that story's chapter. Do not fork global tokens under a new name.

### 3.2 Files, IDs and classes

- **Files:** lowercase kebab-case, ASCII only, `.svg` extension. No spaces, underscores, timestamps or `final`/`v2` suffixes — change history lives in Git.
- **IDs:** lowercase kebab-case, semantic and stable across edits. Prefix IDs with the story slug when files may be inlined together to avoid collisions (for example `tortoise-and-hare-cast-tortoise` or scoped ID prefixes). Reference plates use `plate-<nn>-...` IDs. Never use auto-generated meaningless IDs (`path1234`) for anything a script or CSS targets.
- **Classes:** sparingly, lowercase kebab-case, used only for runtime/CSS hooks; prefer IDs/data attributes for layers and parts.
- **Data attributes:** `data-layer`, `data-parallax`, `data-pivot="x y"`, `data-part`, `data-cue` as applicable.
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
- Budgets (production spread ≤ 600 KB raw SVG, ≤ 1,500 elements; combined reference plate SVG ≤ 1 MB; ≤ 6 animated groups) are enforced in review and tracked in the [fidelity checklist](./fidelity-checklist.md#210-performance-and-bake-vs-live-filter-budgets).

### 4.6 Accessibility hooks

- Add `role="img"` and a meaningful accessible name (`aria-label` or `<title>`/`<desc>`) to standalone illustrative SVGs when embedded directly in HTML. Decorative pieces use `aria-hidden="true"` and are excluded from focus.
- For interactive art, the component layer supplies a real `<button>`/role with an accessible name (for example "Butterfly on the wildflower"), ≥ 64×64 px target, visible focus ring and keyboard/switch handling. The SVG `interactive` layer provides the visual cue and `data-cue` hook; it does not replace semantics.
- Every cue's caption is real HTML text visible when the page opens. Do not rely on color, hover, motion or sound alone.
- Each visual has `aria-hidden`/decorative marking on purely ornamental layers so screen readers do not announce sky, grass and petals separately.

---

## 5. Tokens and standalone fallbacks

### 5.1 Single source of truth

Art colors live only in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css) as `--art-*` custom properties. App components consume them via `var(--art-…)`. Style-bible prose names tokens, not raw hex values, except when quoting an exact token value for explanation.

The existing `--color-*` tokens and dusk theme overrides remain separate and untouched in value; `src/styles/tokens.css` imports `art-tokens.css` so the built CSS includes the art layer.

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

- TypeScript tooling and tests use oxlint/oxfmt as configured. SVG files are documentation/reference art masters; keep them hand-formatted consistently (2-space indentation, lowercase tags/attributes, double-quoted attributes, one element per line where practical) and do not let an optimizer rewrite semantic IDs, `<title>`/`<desc>`, layer order, `data-*` hooks or token fallbacks.
- If an SVG optimizer is used in RM-5, configure it to preserve IDs, titles/descriptions, data attributes, `var()` fallbacks and `<use>` references, then re-run validation and render checks.
- No new runtime/dev dependencies are required by the art docs, tokens, renderer or validator; use the existing Playwright/Node toolchain.

### 6.2 Validation and render checks

`pnpm validate:assets` (wired into `pnpm verify`) enforces:

- Required app tokens/manifest/icons/fonts/licenses (existing checks).
- Required `--art-*` token groups and properties are present in `src/styles/art-tokens.css`.
- Declared WCAG contrast pairs meet their thresholds on the base palette.
- All five reference SVGs and their PNG previews exist with expected structure.
- Each plate is valid XML, has the expected `1600×1000` viewBox, `<title>` and `<desc>`, no `<script>`, no external URLs/resources, no embedded raster `<image>`, and uses art tokens.
- Every token fallback in a plate matches `src/styles/art-tokens.css` (errors name the token and file). Adding or renaming a token without updating usages fails clearly.
- Art-token usage and fallback consistency are covered by negative unit tests in `tests/unit/validate-assets.test.ts`.

`tests/e2e/art-plates.spec.ts` renders each reference plate in **Chromium and WebKit**, asserts no console errors and no external requests, checks the rendered plate has non-zero size, and writes review screenshots. It is part of `pnpm test:e2e` / `pnpm verify:full`.

Reproduce committed previews locally with:

```bash
pnpm exec node tools/assets/render-art-plates.ts
```

The renderer uses the existing Playwright Chromium install, renders each `docs/art/reference/*.svg` at 1600×1000 and writes the matching PNG under `docs/art/reference/previews/`. Do not commit screenshots from the test suite; only the deterministic previews are committed docs derivatives.

---

## 7. Proposed folder conventions for the future art kit and gallery

RM-5 will build the production art kit, optimization tooling and gallery. To avoid renames later, adopt this layout (or document an equivalent once RM-5 is planned):

```text
docs/art/
  style-bible.md              # global visual system + story chapters
  fidelity-checklist.md       # review bar and verdicts
  asset-conventions.md        # this file
  reference/
    plate-01-palette-light-type.svg
    plate-02-tortoise-hare-models.svg
    plate-03-meadow-friends-props.svg
    plate-04-sunny-meadow-world.svg
    plate-05-parallax-motion-study.svg
    previews/                 # committed PNG derivatives for docs only
  stories/                    # future story-specific art notes (optional)
    tortoise-and-hare/
      art-notes.md

src/lib/art/                 # future production kit (RM-5), imported by app
  kits/
    tortoise-and-hare/
      index.ts                # export manifest of kit parts/scenes
      characters/             # char-tortoise.svg, char-hare.svg, friends...
      props/                  # prop-oak.svg, prop-signpost.svg, ...
      scenes/                 # p01-cover.svg, p02-meadow.svg, ...
      layers/                 # reusable layer fragments if split for size
      tokens.css              # only if story extends global art tokens
  components/                 # stage/compositing helpers (RM-7+)
tools/assets/
  validate-assets.ts          # existing validator (extended for art tokens/plates)
  render-art-plates.ts        # docs reference plate preview renderer
  manifest.json               # existing PWA manifest source
```

Rules for the future kit:

- **Global vs story-scoped separation:** reusable staging, layer names, depth rules, tokens and UI pairs stay global; story characters/props/scenes/notes live under their story slug and are never imported by another story unless promoted to a shared kit with a documented design review.
- **Docs vs production:** `docs/art/reference/**` stays docs-only; production kit art lives under `src/lib/art/` (or `public/` only if truly runtime-fetched, which is not preferred) and is validated before build. Plates/previews must never enter `dist/` or the PWA precache.
- **Gallery:** a future kit gallery (RM-5/RM-24) reads kit manifests and shows parts/scenes with accessibility annotations; it reuses the token file and reference plates rather than copying hex values.
- **Source of truth:** SVG masters and token CSS are the sources; any gallery/preview/thumbnail is a generated derivative and clearly labeled.
