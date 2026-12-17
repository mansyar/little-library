# Produce the remaining spreads, cover, and end page to production fidelity and approve the final art — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Complete the production-art pass for the `tortoise-and-hare` storybook so every remaining reader view — the library nook and shelf cover art, the cover, Story Pages 1–2 and 4–8, and the end page — renders a validated, modular kit-composed inline SVG scene with production rig, parallax, calm-mode, and hotspot behavior. Story Page 3 remains the reference implementation; the delivery pipeline is generalized from one scene to the full production set, deterministic review renders are produced, and human final-art approval is obtained before merge.

## Problem / Motivation

RM-12 proved the production SVG kit and the inline vertical-slice pipeline on Story Page 3 only. The library, cover, end page, and seven of eight story pages still show placeholder token-SVG art, so the book is visually inconsistent and cannot be evaluated as a finished picture book. RM-13 is also the critical-path dependency for narration sound design, the grown-ups panel, PWA completion, the WCAG audit, full E2E/visual coverage, performance QA, playtesting, and the public showcase. Without a complete production-art pass, none of those tracks can validate the real reader experience, and the product cannot reach final-art approval.

## Goals & Success Metrics

- **Goal:** Replace every remaining placeholder reader-view art composition with validated production kit-composed inline art while preserving the reader shell, narration, hotspots, motion/calm, accessibility, and offline-shell contracts.
- **Metric:** All ten book scenes (`cover`, `page-1`…`page-8`, `end`) plus the production library scene are schema-valid, built deterministically into `index.html`, and rendered by the viewer with zero placeholder stage components on the production story path; `pnpm verify:full` passes.
- **Goal:** Every Story Page 1–8 has its tap-to-discover hotspot cue and visual response anchored inside the production interactive layer and mapped to the existing accessible HTML hotspot control, caption, and Sound/calm contract.
- **Metric:** Eight page hotspots resolve against validated scene placements inside the 4:3 safe zone and remain aligned at the target tablet/phone viewports, with repeatable no-fail responses and calm equivalents.
- **Goal:** Production scenes respect asset/performance/a11y budgets and the style bible's fidelity bar, and the final art is reviewable and approved by a human before merge.
- **Metric:** Per-scene budgets (≤600 KB raw SVG, ≤1,500 elements, ≤6 animated placements, ≤1 concurrent animated rig group), JS ≤100 KB gzip / CSS ≤30 KB gzip, 80% new-code coverage, zero serious/critical axe findings, deterministic review renders for normal and calm states, and recorded human final-art approval.

## Scope

### In Scope

- Production scene recipes for the library view, cover, Story Pages 1–2 and 4–8, and end page, with `sceneKey` values matching the nine reserved book manifest keys (`tortoise-and-hare-cover`, `tortoise-and-hare-page-1` … `tortoise-and-hare-page-8`, `tortoise-and-hare-end`) plus the production library key (`tortoise-and-hare-library`).
- Retaining and regression-protecting the delivered Story Page 3 production scene and behavior while generalizing shared scene/schema/runtime/inline/reader code as needed.
- Production art fidelity to the style bible's story beat maps (framing/lighting/layer depth/cast/props/calm visuals), house style, fidelity checklist, and token conventions; production coverage of library nook and shelf card cover artwork, cover, all story pages, and end page.
- Adding reusable kit parts only where needed, with full `kit.json`, schema/validator, optimizer, gallery, scene-recipe, and test updates.
- Generalizing the deterministic inline scene generation/check pipeline so all production scenes and their metadata are emitted in `index.html` within the existing shell precache, with freshness tests and type-only runtime reader imports.
- Reader integration for production library, cover, story-page, and end views; not-found remains a simple HTML/typographic fallback; future stories without production recipes retain a safe fallback.
- Production hotspot cue/response artwork and scene anchors for Story Pages 1–8, wired to the existing `TapHotspot` accessible button/caption/live-status/Sound/controller contract without changing hotspot behavior, persistence, or audio policy.
- Rig motion, layer parallax, ambient drift, and calm/reduced-motion equivalents for all production scenes using the existing Motion runtime/tokens and token-derived presets; transform/opacity-only motion, one ambient gesture at a time, hidden-tab suspend, and static calm states.
- Automated unit/asset/content/docs/E2E/axe/visual coverage updates and deterministic review renders/contact sheet plus PR preview supporting explicit human final-art approval before merge.
- Documentation synchronization for the production-art scope and status across `docs/art/**`, `docs/reader-shell.md`, `README.md`, and relevant conductor context after review.

### Out of Scope

- SFX, ambience, music bed, and audio ducking (RM-14).
- The “For grown-ups” panel, credits/licence UI, and synthetic-narration disclosure (RM-15).
- PWA manifest/icon/install/CSP work, narration MP3 precaching, offline audio replay, and quiet updates (RM-16).
- Full WCAG audit/remediation beyond this track's automated axe/a11y checks (RM-17) and full E2E/visual matrix expansion beyond the affected production views (RM-18).
- Real iPad/Android device QA, long-run performance certification, and edge-case/offline failure hardening (RM-19/RM-20).
- Child/family playtest and showcase/trailer/v1 packaging/final runbooks (RM-21/RM-22/RM-23).
- Device-tilt parallax (RM-27), haptics/extended idle hint layer (RM-32), seek-and-find stickers, alternate voices, themes, printable sheets, or PDF export.
- Narration voice selection/regeneration, new story content, new languages, new runtime dependencies, backend services, or illustrated not-found art.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The scene system defines, composes, and validates production recipes for the library scene (`tortoise-and-hare-library`), cover, Story Pages 1–2 and 4–8, and end page, with book `sceneKey` values matching the story manifest and the existing Page 3 recipe retained. | must |
| FR-2 | Every production scene follows the style bible's page beat map and global house style (framing, lighting, ordered depth layers, cast/props, interactive cue layer, calm visual), uses art/design tokens only, contains no `<text>` or raster/external/script content, and meets the production scene and kit budgets. | must |
| FR-3 | Any new kit part added for the remaining scenes is fully integrated into `kit.json`, schema/validator, optimizer, generated gallery, scene recipes, and tests; no unvalidated or uncatalogued art ships. | must |
| FR-4 | All production scenes and metadata are generated deterministically into `index.html` within the existing shell precache, with a build/check command and freshness tests; runtime reader modules import art types only and zero kit SVGs/`kit.json`/gallery assets are emitted into `dist/` or precached; the reader makes zero runtime requests for scene art. | must |
| FR-5 | The reader renders production inline art for the library view, cover, Story Pages 1–8, and end page behind the existing HTML overlays and controls, preserving navigation, focus, narration, progress, calm toggle, and not-found/future-story fallbacks without placeholder token-SVG stages remaining on the production story path. | must |
| FR-6 | Story Pages 1–8 each declare a production hotspot placement in the scene's `interactive` layer within the safe zone, with production cue/response visuals anchored to the matching `tapMoment`; the existing HTML hotspot button, accessible label, caption, live status, Sound-gated feedback, repeatability, no-fail, and calm equivalent contracts remain intact and stay aligned under the stage's slice projection. | must |
| FR-7 | Every production scene exposes the reader's layer parallax/ambient hooks and token-derived rig presets, animates only transform/opacity with at most one ambient gesture at a time, supports hidden-tab suspend, and provides the required calm/OS-reduced-motion static equivalent (held poses/static glow/gentle fade, no loops or travel). | must |
| FR-8 | The track produces deterministic review renders/contact sheet covering every production view in normal and calm states (and activated hotspot states where applicable) plus documented PR preview steps, records fidelity-checklist review results/deviations, and leaves final art as an explicit human merge-gate approval. | must |
| FR-9 | Unit, asset, E2E, axe, and visual tests are added/updated for all production views, hotspots, motion/calm states, scene freshness, and budgets; affected existing tests/baselines are deliberately updated and `pnpm verify:full` passes in Chromium and WebKit. | must |
| FR-10 | Docs (`docs/art/**`, `docs/reader-shell.md`, `README.md`, and relevant conductor product/tech context) are synchronized to the production-art delivery state, residual fallback behavior, budgets, regeneration commands, and final-art approval status. | should |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Budgets: each composed scene ≤600 KB raw SVG, ≤1,500 elements, ≤6 animated placements, and ≤1 concurrently animated rig group; kit part/combined budgets and canonical optimizer checks remain enforced; JS ≤100 KB gzip and CSS ≤30 KB gzip; aggregate `index.html`/shell-precache growth from inline scenes is measured and guarded/documented. |
| NFR-2 | Accessibility: decorative scene SVGs are hidden from assistive tech, all copy/controls remain accessible HTML, every story hotspot has the existing accessible name/64px+ target/visible focus, no color-only cues, captions remain visible in normal/calm/Sound-off states, and automated axe checks report zero serious/critical violations across production views and states in Chromium and WebKit. |
| NFR-3 | Determinism, offline, and performance: generated scene markup/metadata and review renders are deterministic; no runtime network fetch or new runtime dependency; existing shell precache glob/entries remain unchanged; motion uses transform/opacity-only presets with hidden-tab suspend; clean consoles and no layout/phone-portrait regressions at existing viewports. |
| NFR-4 | Quality and coverage: new code meets the configured 80% coverage gate; scene schema/runtime/adapters/freshness/hotspot anchors/motion hooks have unit coverage; E2E/axe run in Chromium+WebKit and visual baselines cover the production views/states; fidelity checklist review and any documented deviations are recorded. |
| NFR-5 | Security and compatibility: no raw palette hex/rgb in runtime scene components, no `<script>`/external URLs/rasters/`<text>`, no new storage keys or changes to existing sound/calm/progress keys, and token-only CSS-in-SVG fallbacks; production behavior remains compatible with the existing tablet landscape targets (16:10, 4:3) and best-effort phone portrait. |
| NFR-6 | Art-process traceability: every new or updated kit part and scene goes through the documented render → critique → refine loop against the style bible/fidelity checklist, with canonical optimized sources and review evidence captured in the track artifacts. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | The scene registry/key set includes production recipes for `tortoise-and-hare-library`, `tortoise-and-hare-cover`, `tortoise-and-hare-page-1`…`page-8`, and `tortoise-and-hare-end`; each recipe passes schema/runtime validation, and the Page 3 slice remains present and passing. | FR-1 |
| AC-2 | Every production scene is composed exclusively from catalogued kit parts with the required ordered layers, lighting, safe-zone key content, style-bible beat-map composition, token-only colors, no `<text>`/rasters/scripts/external resources, and per-scene budget checks passing. | FR-2 |
| AC-3 | `pnpm validate:assets` passes for the final kit inventory, canonical optimized SVGs, and freshly generated gallery; if parts were added, catalog/validator/optimizer/gallery/tests all cover them and no orphan/unvalidated art remains. | FR-3 |
| AC-4 | Running the production-scene generation command from a clean tree yields no diff on re-check; `index.html` contains the inline templates/metadata for all production scenes; freshness tests pass; runtime reader modules use type-only art imports; `dist/`/precache contain no kit SVGs, `kit.json`, or gallery files; and reader loads make zero network requests for scene art. | FR-4 |
| AC-5 | In the built reader, library, cover, Story Pages 1–8, and end page all render production kit-composed scenes behind their existing HTML overlays; navigation, focus, narration, progress, calm toggle, and Sound behavior still pass existing tests; not-found remains a simple fallback and no production route renders placeholder `ReaderStage`/`LibraryNook`/`BookCoverArt` art. | FR-5 |
| AC-6 | On Story Pages 1–8, each production scene's declared interactive hotspot resolves to the matching `tapMoment` label/cue/response, uses the existing accessible HTML hotspot control with caption/live-status/Sound/calm behavior, stays inside the safe zone, and visually aligns with the scene art at target viewports; repeated activations cleanly restart with no fail state. | FR-6 |
| AC-7 | All production scenes expose expected layer parallax/ambient hooks and rig-group pivot hooks; normal motion uses only transform/opacity presets with one active gesture; calm mode and OS reduced-motion hold static/gentle equivalents with no loops/travel; hidden-tab visibility suspends/resumes safely; route changes reset motion/hotspot states. | FR-7 |
| AC-8 | Deterministic review renders/contact sheet cover every production view in normal and calm states (and activated hotspots where applicable), fidelity-review evidence lists per-view results and documented deviations, PR preview steps are provided, and the PR/tower flow records explicit human final-art approval before merge. | FR-8 |
| AC-9 | `pnpm verify:full` passes (format, lint, typecheck, unit/coverage ≥80% new code, assets, content, docs, build, E2E Chromium+WebKit, axe zero serious/critical, visual baselines); JS/CSS/scene budgets pass and measured aggregate inline/precache size growth is documented. | FR-9, NFR-1, NFR-2, NFR-3, NFR-4 |
| AC-10 | `pnpm check:docs` and docs checks pass, and updated art/reader/README/conductor docs accurately describe all production views, fallback rules, regeneration/check commands, budgets, review/approval status, and remaining out-of-scope work. | FR-10, NFR-5, NFR-6 |

## Edge Cases

- Library and book scenes must preserve readable overlay pockets and avoid covering faces/cues/controls at 16:10, 4:3, and phone portrait; `preserveAspectRatio="xMidYMid slice"` crop must not push a hotspot cue or focal character off-stage.
- Hotspot controls must remain ≥64×64 CSS px, avoid the story panel/copy and navigation controls, and stay clickable when swipe/gesture handling runs; rapid repeated activations must cancel/restart cleanly without stale timers, orphaned animations, or duplicate live-status announcements.
- Calm mode or OS reduced-motion can be toggled before, during, or after a rig/hotspot gesture; animations must settle to static held poses immediately with captions/controls still visible and usable.
- Hidden tabs, route navigation, back/forward, `Read again`, and reduced-motion changes must stop or reset rig/hotspot motion and avoid leaks.
- Production scene generation must be deterministic across clean checkouts; duplicate/unknown scene keys, missing kit parts, invalid hotspot placements, stale catalog/gallery, or stale inline blocks must fail validation clearly rather than silently fall back to placeholder art for the production story.
- Stories without authored production scenes keep the existing safe placeholder fallback; not-found and empty-library states remain usable without production art dependencies.
- Aggregate inline HTML growth and many scene templates must not break HTML parsing, service-worker precache, PWA build, or the phone-portrait layout; budget failures or unexpected growth must be reported.
- If human final-art approval is not given, the track must remain open (leave/open or rework) rather than merging; review findings and documented art deviations must be resolved or explicitly accepted before approval.

## Dependencies

- **Tracks:** `20261217-vertical-slice-production-spread` (RM-12, completed/merged); its transitive dependencies RM-5, RM-7, RM-8, RM-9, RM-10, RM-11 are already complete.
- **External:** None for tooling or services; human art-direction approval is required as the final merge-gate decision (workflow manual exception).

## Open Questions & Assumptions

- **Assumption:** The production library view includes the nook background and shelf-card cover artwork, using production kit art; the not-found view stays a simple HTML/typographic fallback without new scene art.
- **Assumption:** All production scenes are inlined into `index.html` under the existing shell precache with zero runtime fetches; no new asset precache glob is introduced and aggregate HTML/precache growth is measured and documented.
- **Assumption:** Book scene keys use the values reserved in `stories/tortoise-and-hare/book.json`; the library scene uses `tortoise-and-hare-library`.
- **Assumption:** New kit parts are allowed only when needed for fidelity or accessibility, and each must go through the full catalog/schema/validator/optimizer/gallery/scene/test workflow.
- **Assumption:** Final art approval is a human merge-gate decision informed by deterministic review renders/contact sheet and the PR preview; passing automation alone does not authorize merge.
- **Question:** None blocking; any art-direction changes discovered during visual review will be handled within the style bible/fidelity checklist and documented as deviations if needed.

## References

- [Roadmap: RM-13](../../conductor/roadmap.md)
- [Product definition](../../conductor/product.md)
- [Product guidelines](../../conductor/product-guidelines.md)
- [Tech stack](../../conductor/tech-stack.md)
- [Workflow](../../conductor/workflow.md)
- [Visual style bible](../../docs/art/style-bible.md)
- [Fidelity checklist](../../docs/art/fidelity-checklist.md)
- [Asset conventions](../../docs/art/asset-conventions.md)
- [Art kit guide](../../docs/art/art-kit.md)
- [Reader shell reference](../../docs/reader-shell.md)
- [Content schema](../../docs/content-schema.md)
- [Story manifest: tortoise-and-hare](../../stories/tortoise-and-hare/book.json)
- [Page 3 production scene recipe](../../src/lib/art/scenes/tortoise-and-hare-page-3.ts)
- [Inline production scene builder](../../tools/assets/build-production-scene-inline.ts)
- [RM-12 archived vertical-slice review](../../conductor/archive/20261217-vertical-slice-production-spread/review.md)
