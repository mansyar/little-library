# Painted Art Pipeline, Masters and Regeneration Guide

**Status:** current production art pipeline for Little Library (delivered in `20261220-painted-book-art-rework`; the legacy modular SVG production kit, scene recipes, inline-scene generator and docs-only kit gallery were retired in Phase 3).
**Companions:** [Style bible](./style-bible.md) · [Asset conventions](./asset-conventions.md) · [Fidelity checklist](./fidelity-checklist.md) · [Art tokens](../../src/styles/art-tokens.css) · [Generation method record](./painted-art-generation.md)

This guide is the source of truth for how the eleven painted _Sunny Meadow Race_ reader views are stored, validated, optimised, precached and regenerated. It replaces the retired art-kit guide; there is no production SVG kit, scene-composer runtime or inline production-scene template anymore.

---

## 1. What ships where

| Layer                           | Path                                                                                                       | Notes                                                                                                                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Painted PNG masters (docs-only) | `docs/art/masters/<story-id>-<suffix>.png`                                                                 | 1600×1000 PNGs and the source of truth for derivatives; never shipped in `dist/` or precached.                                                                                                              |
| Runtime WebPs                   | `public/art/<story-id>/<suffix>.webp`                                                                      | Vite copies these to `dist/art/<story-id>/`; the 11 _Sunny Meadow Race_ files total **1,819,264 bytes** (largest 189,494 bytes, each ≤ 450 KB).                                                             |
| Typed art manifest              | `stories/<story-id>/art.json`                                                                              | Versioned (`schemaVersion: 1`) scene entries, dimensions, masters, hotspot anchors, overlay presets and provenance.                                                                                         |
| Schema and loader               | `src/lib/art/painted-art-schema.ts`, `src/lib/reader/painted-art.ts`                                       | Strict Zod schema; fail-closed build-time loader (`import.meta.glob('../../../stories/*/art.json')`).                                                                                                       |
| Stage and motion                | `src/components/reader/PaintedStage.svelte`, `painted-stage-motion.ts`, `src/lib/reader/painted-motion.ts` | Full-bleed stage, token-derived gentle motion, calm/reduced-motion freeze and graceful image-error fallback.                                                                                                |
| Optimizer                       | `tools/assets/optimize-painted-art.ts`                                                                     | Deterministic `sharp` WebP encoder (`pnpm optimize:art`, non-writing check `pnpm optimize:art:check`).                                                                                                      |
| Validator                       | `tools/assets/validate-assets.ts`                                                                          | `painted-art` check (and `art-tokens`, static reference plates, manifest, icons, fonts, licenses).                                                                                                          |
| Review tool                     | `tools/assets/render-painted-review.ts`                                                                    | Painted review pack generator (`pnpm review:art` after `pnpm build`).                                                                                                                                       |
| Precache                        | `vite.config.ts`                                                                                           | Workbox precaches `**/*.{js,css,html,woff2,txt}`, `art/**/*.webp` and `audio/**/*.mp3` (70 entries total: 14 shell/font/license/manifest/icon entries + 11 painted WebPs + 45 audio MP3s, 5,250,006 bytes). |
| Fallback token-SVG stages       | `src/components/reader/ReaderStage.svelte`, `LibraryNook.svelte`, `BookCoverArt.svelte`                    | Lightweight fallback only for stories or views without a valid painted manifest scene; not production art.                                                                                                  |

The not-found view and `/grown-ups` remain HTML/CSS views with no painted stage.

## 2. Manifest schema

`stories/<story-id>/art.json` is validated fail-closed before any WebP is requested. Every manifest must declare `schemaVersion: 1`, `storyId` (kebab-case), manifest-level `provenance` and a non-empty `scenes` array. Each scene declares:

```json
{
  "sceneKey": "tortoise-and-hare-page-3",
  "image": "/art/tortoise-and-hare/page-3.webp",
  "width": 1600,
  "height": 1000,
  "master": "docs/art/masters/tortoise-and-hare-page-3.png",
  "overlay": "petals",
  "hotspot": {
    "placementId": "daisy-patch",
    "label": "Three-daisy patch",
    "x": 1240,
    "y": 655
  },
  "provenance": {
    "generator": "Antigravity image-generator (Nano Banana Gemini image model)",
    "generatedAt": "2026-12-20",
    "source": "AI-generated for Little Library as an approved spike anchor; no external links"
  }
}
```

Rules enforced by `src/lib/art/painted-art-schema.ts` and the loader:

- **Scene keys:** every `sceneKey` starts with `<storyId>-` and uses one of the canonical suffixes `library`, `cover`, `page-1` … `page-8`, `end`. Duplicate keys are rejected.
- **Runtime image path:** must be a root-relative `.webp` path under `/art/<storyId>/` with no `..`, empty or backslash segments.
- **Master path:** docs-only `.png` path under `docs/art/masters/<storyId>-`.
- **Dimensions:** exactly `1600×1000`; the loader requires all 11 canonical scenes and a hotspot anchor for every Story Page 1–8 (`requireComplete: true` in the committed loader and validator).
- **Hotspot anchors:** Story Pages 1–8 require a `hotspot` with a kebab-case `placementId`, non-empty label, finite `x` inside the `120..1480` horizontal safe inset, and `y` inside `0..1000`. Anchors are projected through the existing `TapHotspot` slice mapping and panel-avoidance logic.
- **Overlay presets:** optional `sunbeams`, `petals` or `butterflies` decorative overlay (CSS/DOM only, `aria-hidden="true"`, `pointer-events: none`, frozen under Calm/reduced motion).
- **Provenance:** every manifest and every scene carries `generator`, `generatedAt` (valid `YYYY-MM-DD` date) and `source`. External URLs are rejected by `pnpm validate:assets`.
- **Fail-closed loader:** malformed or incomplete manifests are excluded without throwing, so views without a valid painted scene fall back to the token stage.

## 3. Provenance

The painted illustrations are **AI-generated at build time** under human art direction:

- **Antigravity image-generator** (Nano Banana Gemini image model) produced the approved Story Page 3 and Story Page 7 spike anchors.
- **Qwen-Image 2.1** (GGUF, local ComfyUI build-time) produced the recomposed Cover without a style reference (to keep a clean left safe zone) and the remaining eight views using the approved Story Page 3 painting as visual style reference.
- Generation happened before the app was built. The app only loads static WebP derivatives: **there are no runtime AI calls**, no model weights ship, and the build does not contact an AI service.
- The manifest records the build-time provenance per manifest and per scene; `/grown-ups` renders the structured ledger disclosure (with no external links) and [Dependency licences](../dependency-licenses.md) records the build-time tools.
- The committed [art-generation method record](./painted-art-generation.md) inventories all 11 masters (path, dimensions, byte size, SHA-256), per-scene generator/model/date/style-reference usage, known settings and exact captured prompts (`painted-art-generation-prompts.json`), the ComfyUI workflow examples, unknown/not-captured items, a manual runbook for future masters and the upstream non-reproducibility vs downstream determinism statement.
- **Final-art approval was approved on 2026-12-21** at the human merge gate (all 11 views approved, with the noted Story Page 2/6 4:3 right-edge crops and library card portrait crop accepted; see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`). Automation and agent review do not self-approve the finished art.

## 4. Optimiser and validator

`sharp` **0.35.6** (Apache-2.0, exact-pinned devDependency) powers the deterministic optimiser. It is build tooling only and is not imported by the app bundle.

```bash
pnpm optimize:art         # encode all runtime WebPs from docs/art/masters/**
pnpm optimize:art:check   # non-writing parity check used by pnpm verify
pnpm validate:assets      # full asset validation
```

- **Encoder settings:** `quality: 82`, `effort: 6`, `smartSubsample: false`, alpha removed; fixed options and metadata stripping make repeated runs byte-identical.
- **All-or-nothing:** every derivative is encoded in memory before any file is written. Missing masters, non-PNG masters, dimension mismatches and encoder errors fail with an actionable message.
- **Masters are never modified.** Runtime WebPs are overwritten deterministically under `public/art/<story-id>/`.
- **Check mode** reports missing or byte-mismatched WebPs without writing, and is wired into `pnpm verify` through `pnpm optimize:art:check`.
- **Budgets:** every runtime WebP must be ≤ **450 KB** and the 11 scenes together ≤ **4.5 MB**. Current total: 1,819,264 bytes.
- **`pnpm validate:assets`** runs 8 checks: app tokens, art tokens/contrast pairs, static reference plates, `painted-art` (complete manifest, masters, WebP existence/dimensions, provenance links and budgets), PWA manifest, icons, fonts and OFL licenses. There is no `art-kit` or gallery freshness check anymore.

## 5. Stage, motion and fallback

- **Full-bleed stage:** `PaintedStage.svelte` renders one decorative `<img class="painted-stage__image">` with `width="1600"`, `height="1000"`, `alt=""`, `aria-hidden="true"`, `loading="eager"`, `decoding="async"`, `fetchpriority="high"`, `draggable="false"` and `object-fit: cover; object-position: center` (slice-equivalent mapping at 1280×800 and 1024×768).
- **Graceful failure:** an actual image error swaps the image for the token/paper `.painted-stage__fallback` with no broken-image icon or layout jump. There is no fallback flicker on normal loads.
- **Hybrid gentle motion:** `src/lib/reader/painted-motion.ts` drives slow overscan drift (`--motion-ambient-drift-*`) and clamped pointer parallax (mid depth, `(hover: hover) and (pointer: fine)` only) with transform/opacity-only WAAPI animations. Hidden tabs suspend motion and route/page changes dispose listeners and animations.
- **Overlays and calm:** decorative overlay presets animate with opacity/transform only and are `aria-hidden`; Calm mode, `prefers-reduced-motion: reduce` and `[data-painted-calm='true']` freeze drift, parallax and overlays immediately with no interactive-control jump.
- **Library card:** uses the painted `cover` scene (`calm={true}`) as the book-card artwork.
- **Fallback stage:** `ReaderStage.svelte` and `LibraryNook.svelte` provide a quiet token-paper fallback (with their existing `data-layer`/`data-parallax`/`data-ambient-drift` motion hooks) only when no valid painted scene exists for a story/view. `NotFoundView` and `/grown-ups` stay HTML/CSS. `LibraryNook`, `BookCoverArt` and `ReaderStage` are not production art and contain no `<text>` or rasters.

## 6. Review pack

The deterministic painted review pack for the human final-art approval gate lives under [`conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`](../../conductor/archive/20261220-painted-book-art-rework/verification/review-renders/):

- **76 WebP renders:** all 11 scenes × 2 viewports (`1280x800`, `1024x768`) × normal/calm rest, plus hotspot-activated normal/calm states for Story Pages 1–8.
- **Contact sheet:** `contact-sheet.html` and `contact-sheet.png`.
- **Manifest:** `manifest.json` documenting deterministic ordering, routes, viewports, state, hotspot flag and totals.
- **Ordering:** manifest scene order (`library`, `cover`, `page-1`..`page-8`, `end`) → viewport (`1280x800` then `1024x768`) → state (`normal` then `calm`) → hotspot (inactive then activated for Story Pages 1–8 only).
- **Regenerate:** `pnpm build && pnpm review:art` (`pnpm review:art` invokes `node tools/assets/render-painted-review.ts`). Review artifacts never enter `dist/` or the PWA precache.
- **Approval status:** approved on 2026-12-21 at the human merge gate for all 11 views (approved head `371d54a9`, PR #18; noted Story Page 2/6 4:3 right-edge crops and library card portrait crop accepted; Page 7 anchor rework `8816f48` accepted). The approval record is archived at `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`; requested revisions for any future view would be recorded in track verification evidence and regenerated before merge.

Legacy SVG review renders from the earlier RM-13 track remain archived under `conductor/archive/20261218-production-book-art/verification/review-renders/` as historical evidence only; they are not part of the current pipeline and are never shipped or precached.

## 7. Regeneration workflow

1. **Update or add a master:** place the approved 1600×1000 PNG under `docs/art/masters/<story-id>-<suffix>.png`. Keep focal subjects, faces and Story Page tap objects inside the 4:3 centre safe zone, reserve quiet areas for HTML text panels, and avoid baked text.
2. **Update the manifest:** edit `stories/<story-id>/art.json` — `sceneKey`, `image`, `master`, optional `overlay`, Story Page `hotspot` anchor inside the safe inset, and per-scene `provenance`.
3. **Regenerate derivatives:** run `pnpm optimize:art`; confirm parity with `pnpm optimize:art:check`.
4. **Validate:** run `pnpm validate:assets` — it fails closed on missing files, wrong dimensions, invalid schema, missing Story Page anchors, provenance external links and per-file/total size budgets.
5. **Review and verify:** run `pnpm build && pnpm review:art` to refresh the review pack, then run `pnpm verify:full` (unit/coverage, validators, docs, build, runtime performance budgets via `pnpm test:perf`, Chromium + WebKit + Firefox E2E/axe and Chromium visual baselines). Final art approval was granted by a human at the merge gate on 2026-12-21 (see `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`).

## 8. Tests and offline behaviour

- `tests/unit/painted-art-manifest.test.ts` covers valid/invalid manifests, missing scenes/anchors and loader behaviour.
- `tests/unit/painted-art-assets.test.ts` covers deterministic encoding, check mode, missing/corrupt files, dimensions, provenance links and budgets.
- `tests/unit/painted-stage.test.ts`, `tests/unit/painted-hotspot.test.ts`, `tests/unit/painted-views.test.ts` and `tests/unit/painted-review-plan.test.ts` cover staging, motion, anchors, SSR of all 11 views and review-plan determinism.
- `tests/e2e/reader-painted-views.spec.ts` covers all 11 painted views, hotspot activation, calm freeze, image-error fallback, layout/focus and absence of legacy SVG production markup; `tests/e2e/pwa.spec.ts` verifies all 11 deep links render painted art offline from precache; `tests/e2e/deploy-artifacts.spec.ts` verifies the 70-entry precache (including all 45 audio MP3s), WebP budgets and bundle gzip caps; `tests/e2e/csp.spec.ts` verifies the production build under the emitted enforcing CSP/security headers with zero violations in Chromium, WebKit and Firefox (8 service-worker/offline/update tests skip on WebKit and Firefox and run on Chromium); runtime performance budgets live in [docs/performance.md](../performance.md).
- `tests/unit/reader-shell-discipline.test.ts` forbids legacy kit/scene/gallery references and inline production-scene templates/metadata in `index.html`.
