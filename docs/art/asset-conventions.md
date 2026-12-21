# Little Library Art Asset Conventions

**Status:** v1 convention for the painted/hybrid art pipeline (updated 2026-12-20 when the legacy modular SVG production kit was retired)
**Companions:** [Style bible](./style-bible.md) · [Fidelity checklist](./fidelity-checklist.md) · [Painted art pipeline](./painted-art.md) · [Generation method record](./painted-art-generation.md) · [Art tokens](../../src/styles/art-tokens.css)

These conventions keep art consistent, deterministic, accessible and cheap to render. They define the **global** mechanical contract; story-specific designs live in that story's style-bible chapter (see [the _Sunny Meadow Race_ chapter](./style-bible.md#2-story-chapter-the-sunny-meadow-race)).

---

## 1. Stage, safe zone and composition

### 1.1 Master stage

- **Painted master size:** `1600×1000` (16:10 landscape), committed as docs-only PNGs under `docs/art/masters/`. Runtime derivatives are deterministic `1600×1000` WebPs under `public/art/<story-id>/`.
- **Orientation:** tablet landscape first. At 1280×800 the WebP renders full-bleed; at 1024×768 (4:3) it uses slice-equivalent `object-fit: cover; object-position: center` mapping.
- **All five docs-only reference plates** also use the `1600×1000` viewBox, including the diagram/sheet plate (plate 5), so previews and embedding stay consistent. Diagram panels live inside the same 1600×1000 page grid rather than a different aspect ratio.

### 1.2 Centered 4:3 safe zone

Keep focal action, faces, critical story details and tap objects inside the centred 4:3 safe area at full stage height:

| Bound          | Value                 | Notes                                           |
| -------------- | --------------------- | ----------------------------------------------- |
| x              | `133.33` to `1466.67` | `(1600 - 1000 × 4/3) / 2` margins on left/right |
| y              | `0` to `1000`         | Full stage height                               |
| width × height | `1333.33 × 1000`      | 4:3 aspect                                      |

Edge framing, foreground flowers and soft sky may extend beyond it, but anything a child must see or tap should survive the 4:3 centre crop and the gentle painted-stage drift/parallax. Use the manifest hotspot anchor for every Story Page 1–8 tap object inside the `120..1480` horizontal inset.

### 1.3 Painted overscan and motion safety

- Painted masters are composed full-bleed over the stage; the stage applies a small CSS scale and slow drift over 14 s plus clamped pointer parallax (mid depth, `≤ 7.7 px` x / `≤ 4.95 px` y from the token policy). Keep characters and tap objects away from the outer ~15 px edge so drift never crops a focal subject.
- The Cover reserves a quiet left safe region for the cover panel while Tortoise and Hare occupy the right safe zone; keep that composition stable when regenerating the master.
- Tap cues/response visuals are HTML/SVG overlays above the painted image, positioned from the manifest hotspot anchor with safe-zone projection and panel avoidance.

### 1.4 Static docs-only reference plates

Reference plates are **static docs-only sheets** under `docs/art/reference/` with committed PNG previews under `docs/art/reference/previews/`. They are never imported by `src/`, never enter `dist/`, and never enter the PWA precache. They are checked by `pnpm validate:assets` (`art-plates`) and rendered by `tests/e2e/art-plates.spec.ts`; there is no regeneration script for these static plates in the current toolchain.

---

## 2. Painted art conventions

### 2.1 Global visual language

Painted masters follow the [style bible](./style-bible.md): warm gouache picture-book surface, paper-cut depth, calm density, one warm key light with cool violet/indigo shadows and rounded generous shapes. The morning-to-golden-hour light arc and per-page beat maps are the composition brief.

### 2.2 Naming and layout

| Level  | Kind                | Naming                                     | Examples                                                                                               |
| ------ | ------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Global | Art token           | `--art-<group>-<name>`                     | `--art-meadow-paper`, `--art-light-shadow`, `--art-char-hare-fur`, `--art-depth-far`, `--art-ui-focus` |
| Global | Reference plate     | `plate-<nn>-<slug>.svg`                    | `plate-04-sunny-meadow-world.svg`                                                                      |
| Story  | Story folder/prefix | `<story-id>`                               | `tortoise-and-hare`                                                                                    |
| Story  | Master PNG          | `docs/art/masters/<story-id>-<suffix>.png` | `tortoise-and-hare-page-3.png`                                                                         |
| Story  | Runtime WebP        | `public/art/<story-id>/<suffix>.webp`      | `page-3.webp`                                                                                          |
| Story  | Manifest scene key  | `<story-id>-<suffix>`                      | `tortoise-and-hare-page-3`                                                                             |
| Story  | Hotspot placement   | kebab-case                                 | `daisy-patch`, `bluebird-on-signpost`                                                                  |

Canonical scene suffixes: `library`, `cover`, `page-1` … `page-8`, `end` (11 painted views per story).

### 2.3 Manifest, provenance and overlays

- `stories/<story-id>/art.json` is the single machine-readable source for each scene's image path, dimensions, master path, optional overlay preset (`sunbeams` / `petals` / `butterflies`), Story Page hotspot anchor and provenance. See [Painted art pipeline](./painted-art.md) for the schema and validation rules.
- Every manifest and scene records `provenance`: `generator`, `generatedAt` (`YYYY-MM-DD`) and `source`. AI generation is a build-time workflow only; record the generator and keep provenance free of external URLs. The app makes no runtime AI calls.
- Overlays are decorative DOM/CSS presets only (`aria-hidden="true"`, `pointer-events: none`), transform/opacity-only and frozen under Calm/reduced motion.

### 2.4 Painted stage art and fallback rules

- **All eleven _Sunny Meadow Race_ views** — library, cover, Story Pages 1–8 and end — render painted art from the manifest through `PaintedStage.svelte` (decorative `<img>` with `alt=""`, `aria-hidden="true"`, explicit 1600×1000 dimensions, eager loading, full-bleed cover mapping, calm token/paper fallback only on real image error).
- **Fallback stages:** `ReaderStage.svelte`, `LibraryNook.svelte` and `BookCoverArt.svelte` are lightweight token-SVG fallback compositions for stories/views that have no valid painted scene. They are not production art, are not validated as painted assets and must not be treated as approved final art.
- **Not found and grown-ups:** HTML/CSS views with no painted stage or production scene.
- **Legacy pipeline retired:** no production SVG kit parts, `kit.json`, scene recipes, scene composer/runtime, production rig wiring, inline production-scene templates/metadata in `index.html`, gallery pages or SVG optimiser remain. Runtime reader components must not reference them.

---

## 3. SVG authoring rules for retained UI, hotspot and fallback art

Retained SVGs (hotspot cue/response art, fallback token stages, docs reference plates) follow:

- **Structure:** clean SVG with `<title>`/`<desc>` where standalone; decorative app SVGs use `aria-hidden="true" focusable="false"`. Fallback stage SVGs keep `viewBox="0 0 1600 1000"` and `preserveAspectRatio="xMidYMid slice"`.
- **Self-contained and safe:** no `<script>`, inline event handlers, `javascript:` URLs, `foreignObject`, external URLs/resources, external fonts, remote images or embedded raster `<image>`/data URIs.
- **No pure black:** never `#000000`/`#000` or `rgb(0 0 0)`; shadows/outlines use art tokens such as `--art-light-shadow` or `--art-ui-ink-soft`.
- **Production copy stays in HTML:** no `<text>` in child-facing/production or fallback app art. Docs-only reference plates may use `<text>` labels/callouts on calm paper panels with Fredoka/Andika fallbacks; that exception never applies to app art.
- **Baked texture and light filters:** prefer static vector/pattern texture; no live heavy filters on animated groups (painted overlays are CSS opacity/transform only).
- **Accessibility hooks:** the component layer supplies real `<button>`/role semantics, accessible name, ≥ 64×64 px target, visible focus and keyboard handling for interactive hotspots. Every cue caption is real HTML text visible on page open; colour, motion and sound are never the only carrier of meaning.

### 3.1 Docs annotation text exception

Documentation-only reference plates (`docs/art/reference/*.svg`) may use `<text>` for labels, callouts and legends because they explain the art system to reviewers. Rules:

- Use `font-family="Fredoka, Andika, 'Segoe UI', sans-serif"` (or the body stack) with system fallback so standalone rendering needs no font download.
- Keep annotation text on calm paper panels with text-safe art token pairs (≥ 4.5:1 for body labels; ≥ 3:1 for large labels).
- Do not put essential illustration meaning only in tiny annotation text; the shapes themselves must carry the design.
- Never copy annotation text into production art as baked story copy.

---

## 4. Tokens and standalone fallbacks

### 4.1 Single source of truth

Art colors live in [`src/styles/art-tokens.css`](../../src/styles/art-tokens.css) as `--art-*` custom properties, imported by `src/styles/tokens.css`. UI components, hotspot art, fallback stages and reference plates consume them via `var(--art-…)`; style-bible prose names tokens rather than raw hex values except when quoting a token value. Painted masters follow the same palette/light direction as painted illustration; token values remain the shared reference palette for retheming and for the HTML overlays above painted art.

The existing `--color-*` tokens and dusk theme overrides remain separate and untouched in value. Motion values live in `src/styles/tokens.css` as `--motion-*` tokens (mirrored by `src/lib/motion/tokens.ts`), with calm remaps in `src/styles/global.css` and calm loop/transition overrides in `src/styles/reader.css`.

### 4.2 Standalone SVG fallback syntax

A standalone SVG file does not load the app stylesheet, so every token use in a reference plate (or standalone SVG) includes a fallback value matching `art-tokens.css` exactly:

```xml
<rect fill="var(--art-meadow-paper, #fbf3e4)" />
```

- The token name must exist in `src/styles/art-tokens.css`; the fallback value must equal the token declaration exactly (case-insensitive for hex, normalised whitespace). Drift fails validation naming the token and file.
- Use `var()` + fallback for every colour in a self-contained SVG. Raw literal colours outside the declared fallback fail validation.
- Plates must use art tokens (not only declare fallbacks in comments); validation requires token usage in each plate.

### 4.3 Declared contrast pairs

`tools/assets/validate-assets.ts` declares the WCAG text/UI pairs checked on the light/default art palette. These are used by captions, labels, text-safe panels, focus and cue indicators:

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

The validator fails with the token pair, measured ratio and threshold when a pair drops below its minimum, and negative tests cover that failure. Do not lower thresholds to make a colour pass — change the token value or use a different safe pair.

---

## 5. Tooling, validation and render checks

### 5.1 Commands

```bash
pnpm optimize:art         # encode runtime WebPs from docs/art/masters/** (sharp 0.35.6, dev-only)
pnpm optimize:art:check   # non-writing byte-parity check, wired into pnpm verify
pnpm validate:assets      # validate tokens, plates, painted manifest/assets/provenance/budgets, manifest, icons, fonts, licenses
pnpm build && pnpm review:art  # regenerate painted review pack (76 WebPs + contact sheet + manifest)
pnpm verify:full          # verify + test:perf + E2E/axe (Chromium/WebKit/Firefox) + visual baselines (Chromium)
```

- **Formatting and lint:** TypeScript tooling and tests use `oxlint`/`oxfmt`. SVG reference plates and previews are static docs; do not hand-edit generated review pack files. `docs/art/reference/**` stays untouched by tooling.
- **No runtime dependency added:** the dst pipeline uses dev-only `sharp`; the app imports only its runtime dependencies and never invokes Python/TTS/AI at runtime.

### 5.2 `pnpm validate:assets`

`pnpm validate:assets` (wired into `pnpm verify`) runs 8 checks:

- Required app tokens and manifest/icons/fonts/licenses.
- Required `--art-*` token groups and properties in `src/styles/art-tokens.css`, plus declared WCAG contrast pairs.
- Static reference plates (`art-plates`): all five SVG masters and PNG previews exist, valid XML, expected `1600×1000` viewBox, `<title>`/`<desc>`, no scripts/external resources/embedded rasters, art-token usage and exact fallback values.
- `painted-art`: manifests valid and complete (all 11 scenes + Story Page 1–8 anchors), masters exist and are 1600×1000 PNGs, runtime WebPs exist/valid 1600×1000, per-scene ≤ 450 KB and total ≤ 4.5 MB budgets, and manifest/scene provenance contains no external links.
- Web app manifest fields/token colours/icons, icon PNG dimensions, bundled WOFF2 fonts and OFL license texts.

Negative/edge cases live in `tests/unit/validate-assets.test.ts` and `tests/unit/painted-art-assets.test.ts`. `tests/e2e/art-plates.spec.ts` renders each static reference plate in Chromium, WebKit and Firefox, asserts clean console/no external requests and non-zero bounds, and proves plates/previews stay out of `dist/` and the service worker. `tests/e2e/deploy-artifacts.spec.ts` proves all 11 painted WebPs ship in `dist/art/tortoise-and-hare/`, are precached, and stay within the per-file/total budgets alongside the shell JS/CSS gzip caps (100 KB / 30 KB).

---

## 6. Repository layout

```text
docs/art/
  style-bible.md              # global visual system + story chapter
  fidelity-checklist.md       # review bar and verdicts
  asset-conventions.md        # this file
  painted-art.md              # painted pipeline, masters, manifest, optimiser/validator, review pack
  painted-art-generation.md   # upstream generation method record, master hashes, prompts/settings, runbook, reproducibility
  painted-art-generation-prompts.json  # exact captured prompts/settings/model & master hashes
  qwen-image-2.1-painted-with-reference.api.json  # ComfyUI workflow example (reference-conditioned)
  qwen-image-2.1-painted-text-only.api.json       # ComfyUI workflow example (text-only)
  masters/                    # docs-only 1600x1000 PNG masters for all 11 views
  reference/                  # static docs-only reference plates and committed PNG previews
stories/<story-id>/
  art.json                    # versioned painted manifest (scene entries, anchors, overlays, provenance)

public/art/<story-id>/        # runtime WebPs (11 files; precached via art/**/*.webp)
src/lib/art/
  painted-art-schema.ts       # strict Zod painted manifest schema + completeness checks
  index.ts                    # painted schema exports
src/lib/reader/
  painted-art.ts              # fail-closed manifest loader + painted hotspot anchor derivation
  painted-motion.ts           # token-driven drift, pointer parallax, calm/lifecycle
src/components/reader/
  PaintedStage.svelte         # full-bleed painted stage + fallback + decorative overlays
  painted-stage-motion.ts     # Svelte action wiring painted motion
  ReaderStage.svelte, LibraryNook.svelte, BookCoverArt.svelte  # token fallbacks only (no-art stories)
tools/assets/
  validate-assets.ts          # asset validator CLI (8 checks including painted-art)
  optimize-painted-art.ts     # deterministic sharp WebP optimiser (+ --check)
  render-painted-review.ts    # painted review pack generator (pnpm review:art)
  manifest.json               # PWA manifest source
```

Rules:

- **Global vs story-scoped separation:** reusable tokens, motion policy, contrast pairs and stage conventions stay global; story masters, WebPs, manifest entries and provenance stay under the story's id/folder.
- **Docs vs production:** `docs/art/reference/**` and `docs/art/masters/**` are docs-only. Painted runtime art lives under `public/art/<story-id>/` and is validated before build. Masters, reference plates and review renders must never enter `dist/` or the PWA precache. Only the eleven runtime WebPs are precached alongside the shell.
- **Source of truth:** masters (`docs/art/masters/**`) are the source of truth for WebP derivatives; `stories/<story-id>/art.json` is the source of truth for scene entries, anchors, overlays and provenance; `src/styles/art-tokens.css` is the source of truth for tokens. Regenerate WebPs with `pnpm optimize:art`, check with `pnpm optimize:art:check`, refresh the review pack with `pnpm build && pnpm review:art`, validate with `pnpm validate:assets`, and run the full gate with `pnpm verify:full`. See [Painted art pipeline](./painted-art.md).
- **Review and approval:** every painted master goes through the visible render → critique → refine loop against the [style bible](./style-bible.md) and [fidelity checklist](./fidelity-checklist.md). Final art approval is a human merge-gate decision, separate from passing automation; the current 11 views were approved on 2026-12-21 (see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`).

---

## 7. Reader shell art: painted stages and fallback stages

The delivered reader shell (`src/components/reader/**` and `src/styles/reader.css`; see the [reader shell reference](../reader-shell.md)) renders **all eleven _Sunny Meadow Race_ views** — library, cover, Story Pages 1–8 and end — as painted spreads via `PaintedStage.svelte` from the validated manifest.

- **Painted stages:** each view resolves its manifest scene, renders the full-bleed decorative WebP with explicit dimensions and eager loading, applies drift/parallax/overlay motion under calm policy, and falls back to the token/paper fallback only on real image error. Library also renders the painted cover on its book card; the not-found view stays a simple HTML fallback.
- **Fallback compositions:** `ReaderStage`, `LibraryNook` and `BookCoverArt` are quiet token-SVG stages used only when a story/view has no valid painted scene. They are not painted masters and must not be treated as approved final art.
- **Import discipline:** reader components use `src/lib/reader/index.ts` exports; `painted-art.ts` imports the schema validator from `src/lib/art/painted-art-schema.ts`. Legacy kit/scene/gallery modules and production rig/scene modules are removed; `tests/unit/reader-shell-discipline.test.ts` enforces the painted-stage allowlist and forbids legacy references.
- **Token and safety discipline:** painted stages are decorative `<img alt="" aria-hidden="true">`; fallback/hotspot SVGs consume tokens only, contain no `<text>` and no rasters. All copy is accessible HTML above the stage.
- **Motion/calm hooks:** painted stages implement drift/parallax/overlay motion and freeze under Calm/reduced motion; fallback stages retain the `data-layer`/`data-parallax`/`data-ambient-drift` hooks described in §4.1 (motion tokens/policy). Whole-book final art approval was **approved on 2026-12-21** at the human merge gate for all 11 views (see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`).
