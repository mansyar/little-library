# Painted/Hybrid Book Art Rework - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Replace the inline SVG kit-composed production art with a painted gouache and
layered paper-cut illustration pipeline across all 11 reader views (library
nook, cover, Story Pages 1-8, and end page). Painted backdrops render with
hybrid gentle motion (overscan drift, pointer parallax, lightweight decorative
overlays, and the existing SVG hotspot responses) while preserving narration,
read-along, Calm mode, hotspot semantics, accessibility, and offline behavior.
The legacy modular SVG production kit/scene pipeline is fully retired in the
same track.

## Problem / Motivation

The shipped SVG production art is technically compliant but reads as flat
clip-art and falls below the warm picture-book fidelity the product promises to
children and families. A visual art-direction spike compared the current SVG
scenes with painted/hybrid concepts and a refined paper-cut vector target in the
live reader shell at 1280x800 and 1024x768. Painted/hybrid illustration was
chosen because it delivers markedly higher warmth, depth, character appeal, and
hand-crafted storybook quality; hand-authoring equivalent layered vector art in
inline SVG remains high-effort and visually flatter. Without this rework, the
core visual promise of the interactive storybook remains unmet.

## Goals & Success Metrics

- **Goal:** All 11 reader views present human-approved painted/hybrid
  illustrations with gentle hybrid motion and no regression to reader,
  hotspot, accessibility, or offline behavior.
- **Metric:** Human final-art approval is recorded for all 11 views at
  1280x800 and 1024x768; `pnpm verify:full` passes (unit coverage >= 80% on
  new/changed code, E2E, axe, visual); each runtime WebP is <= 450 KB and all
  11 total <= 4.5 MB.

## Scope

### In Scope

- 11 painted spreads (library, cover, Story Pages 1-8, end) with committed
  1600x1000 PNG masters (docs-only) and optimized WebP runtime derivatives.
- Versioned art manifest per story with scene entries, dimensions, master
  paths, hotspot anchors, overlay motion presets, and provenance metadata.
- Painted stage runtime with full-bleed cover mapping, eager loading without
  fallback flicker, graceful failure fallback, overscan drift and pointer
  parallax, and lightweight decorative overlay presets.
- Existing tap-to-discover hotspot cue/response visuals preserved and anchored
  to painted artwork for all 8 story pages.
- Cover art safe zone plus cover panel refinement so Tortoise and Hare are fully
  visible at both tablet sizes.
- Library nook painted spread and painted book-cover card artwork.
- Deterministic asset optimizer (`pnpm optimize:art`) and validator
  (`pnpm validate:assets`), plus painted review-render tooling and contact
  sheet.
- Full retirement of the legacy SVG production kit, scene recipes, rig wiring,
  inline scene builder, related tools/scripts/tests/docs, and removal of inline
  production-scene blocks from `index.html`.
- PWA precache of the 11 painted runtime images and updated offline tests.
- Docs, `/grown-ups` licence/provenance ledger, and product/tech-stack notes
  recording the deviation from the modular SVG kit assumption.

### Out of Scope

- Offline narration, ambience, and music precaching (owned by RM-16).
- The WCAG 2.2 AA audit/remediation track (RM-17).
- Manuscript, narration, audio, title, palette, or hotspot interaction semantic
  changes.
- Painted backdrops for not-found or grown-ups views (both stay HTML/CSS).
- Per-character skeletal rigs or multi-layer cutout parallax.
- Human-commissioned or externally sourced artwork.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | All 11 reader views render painted art from the story art manifest instead of inline SVG production scenes; not-found and grown-ups remain HTML/CSS views. | must |
| FR-2 | A versioned typed art manifest (per scene: image path, 1600x1000 dimensions, master path, hotspot anchor for Story Pages 1-8, optional overlay preset, provenance) is loaded/validated fail-closed. | must |
| FR-3 | A deterministic optimizer builds WebP derivatives from committed PNG masters; a check mode verifies parity during verification. | must |
| FR-4 | The painted stage fills the frame with `xMidYMid slice`-equivalent cover mapping at 1280x800 and 1024x768, avoids letterboxing and fallback flicker, and degrades calmly on real image failure. | must |
| FR-5 | Hybrid gentle motion provides slow overscan drift, pointer parallax using existing motion tokens, and optional lightweight decorative overlay presets (sunbeams/petals/butterflies); Calm mode and prefers-reduced-motion freeze all painted and overlay motion; no skeletal character rig is required. | must |
| FR-6 | Every Story Page 1-8 tap object is visibly depicted in painted art with a manifest anchor; existing cue/response visuals, labels, captions, keyboard and touch activation, no-fail repeatability, and panel-avoidance behavior are preserved. | must |
| FR-7 | The painted cover reserves a left safe zone and the cover panel treatment is refined so Tortoise and Hare are fully visible and title, tagline, credit, and controls remain WCAG AA-legible at 1280x800 and 1024x768. | must |
| FR-8 | The Library view renders painted nook art and its book card uses the painted cover artwork. | must |
| FR-9 | The legacy SVG production pipeline is fully retired: inline scene templates/metadata are removed from `index.html`; kit/scenes/schemas/rig/tools/scripts/tests/docs are removed; the lightweight token fallback stage remains only for no-art fallback cases. | must |
| FR-10 | All 11 runtime WebPs are included in the production build and Workbox precache so painted views render offline; existing PWA install/update behavior is preserved and audio precache is untouched. | must |
| FR-11 | Art provenance and licensing are documented in the manifest, docs, and `/grown-ups` structured ledger (AI-generated via Antigravity image-generator; no external links), and product docs record the deviation from modular SVG kit art. | must |
| FR-12 | A review-render tool produces a contact sheet plus 1280x800 and 1024x768 renders of all 11 views (including calm and hotspot-active states) for the human final-art approval gate. | must |
| FR-13 | Unit, integration, E2E, accessibility, visual, and PWA tests plus documentation are updated; new/changed code maintains >= 80% coverage. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Each runtime WebP is <= 450 KB and all 11 total <= 4.5 MB; explicit dimensions/aspect prevent layout shift; image loading never blocks interactive controls. |
| NFR-2 | Accessibility is preserved: decorative art is hidden from assistive tech, axe reports zero critical/serious violations, Calm/reduced-motion freeze all painted and overlay motion, and panel text/controls retain AA contrast. |
| NFR-3 | Works on modern Chromium and WebKit/iPad Safari with WebP support; 1280x800 and 1024x768 are primary tablet layouts, phone portrait remains a best-effort scrollable fallback with no clipped overlays. |
| NFR-4 | Optimizer and validator are deterministic and fail closed; AI image generation is a build-time workflow only with briefs/provenance recorded; no runtime calls to AI services. |
| NFR-5 | `pnpm verify:full` passes; no dead legacy SVG pipeline imports, assets, scripts, or docs remain. |
| NFR-6 | No analytics are added; the grown-ups licence ledger contains no external links; AI provenance disclosure is accurate. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | All 11 reader views render their painted art in a production build. | FR-1, FR-2 |
| AC-2 | Manifest validation rejects missing images, wrong dimensions, over-budget sizes, duplicate/missing scene entries, and missing Story Page 1-8 hotspot anchors, with unit tests. | FR-2 |
| AC-3 | `pnpm optimize:art` reproduces byte-identical WebPs from masters and `pnpm optimize:art:check` passes inside verification. | FR-3 |
| AC-4 | Painted stages render full-bleed at 1280x800 and 1024x768 without letterboxing or fallback flicker; tests cover slice-equivalent mapping and calm failure fallback. | FR-4 |
| AC-5 | Calm mode and prefers-reduced-motion tests confirm zero painted-stage drift, pointer parallax, or overlay animation. | FR-5 |
| AC-6 | All 8 hotspots are visibly painted, project to their anchors at both tablet sizes (respecting panel avoidance), activate by pointer and keyboard, and preserve captions, labels, responses, and calm behavior. | FR-6 |
| AC-7 | Cover review renders at both sizes show Tortoise and Hare unobscured beside the panel, controls not overlapping artwork focal points, and axe/contrast checks passing. | FR-7 |
| AC-8 | Library view renders the painted nook and the library card displays the painted cover. | FR-8 |
| AC-9 | `index.html` contains no inline production-scene blocks and legacy SVG kit/scene/rig/tools/scripts/tests are removed with no dead references. | FR-9 |
| AC-10 | With network disabled after install, deep links for all 11 views render painted artwork from precache; E2E verifies precache contents. | FR-10 |
| AC-11 | Provenance appears in the art manifest, docs, and `/grown-ups` ledger with no external links; grown-ups axe/E2E pass. | FR-11 |
| AC-12 | Contact sheet and tablet review renders for all 11 views are generated under track verification, and human final-art approval is recorded before merge. | FR-12 |
| AC-13 | `pnpm verify:full` passes with >= 80% coverage on new/changed code, lint/format/typecheck, validators, build, E2E, visual, and axe suites. | FR-13, NFR-1..5 |

## Edge Cases

- Image fails to load (corrupt/404/stale cache): show calm token/paper
  fallback without a broken-image icon or layout jump; log no unstyled flash.
- 4:3 crop at 1024x768 hides side art: compositions keep characters, tap
  objects, and focal points inside the safe zone; hotspot projection clamps
  into the viewport.
- Hotspot cue would overlap the text panel at narrow tablet widths: existing
  avoid-rect logic shifts the cue while the response remains anchored to the
  painted object.
- Calm toggled mid-drift or OS reduced-motion enabled: motion stops
  immediately with no snap/jump in interactive controls.
- Direct deep link and client-side route transitions between painted views:
  correct image displays without stale previous-stage artwork or flash.
- Phone portrait: panel scrolls, cover art remains visible enough, and no
  controls are clipped behind fixed stage art.
- Master/derivative mismatch, corrupt PNG, missing WebP, unexpected dimensions,
  or over-budget file: validator or check mode fails closed with actionable
  messages.
- Offline install/update: precache manifest includes all 11 WebPs; audio
  remains out of precache until RM-16.
- `/grown-ups` ledger must not introduce external links.

## Dependencies

- **Tracks:** `20261216-motion-parallax-calm-mode`,
  `20261217-tap-to-discover-hotspot-system`,
  `20261217-vertical-slice-production-spread`,
  `20261218-production-book-art`, `20261218-grown-ups-panel`
  (all complete and merged).
- **External:** Antigravity image-generator subagent for build-time painted
  concept/spread generation; pinned `sharp` devDependency for WebP encoding
  (registry install during implementation).

## Open Questions & Assumptions

- **Assumption:** The approved spike concepts (Cover recomposed, Story Page 3,
  Story Page 7) seed production art; all 11 views still pass the human
  final-art approval gate, and any view that fails approval is regenerated
  before merge.
- **Assumption:** `sharp` (exact-pinned dev-only dependency) is acceptable for
  deterministic WebP derivative generation; PNG masters remain the
  source-of-truth docs-only assets.
- **Assumption:** Painted runtime WebPs are precached in this track; narration,
  ambience, and music offline precaching stays with RM-16.
- **Assumption:** The existing cover overlay structure/semantics remain
  (same controls and text), with sizing/surface treatment refined visually to
  reveal both characters.
- **Assumption:** Existing shared hotspot response sprites remain SVG overlays
  over painted art; only the legacy scene/character kit pipeline is retired.
- **Assumption:** AI-generated illustration provenance is disclosed as
  produced with the Antigravity image-generator (Gemini image model), without
  external links in the grown-ups ledger.

## References

- RM-13 production book art archive:
  `conductor/archive/20261218-production-book-art/`
- RM-15 grown-ups panel archive:
  `conductor/archive/20261218-grown-ups-panel/`
- Art direction spike comparison sheets and painted concepts (session temp):
  Cover, Story Page 3, Story Page 7 at 1280x800 and 1024x768, plus refined
  paper-cut Page 3 style proxy.
- Style bible, asset conventions, fidelity checklist, and reader-shell docs:
  `docs/art/style-bible.md`, `docs/art/asset-conventions.md`,
  `docs/art/fidelity-checklist.md`, `docs/reader-shell.md`.
- Roadmap item: `RM-34`.
