# Author the visual style bible, fidelity checklist, art tokens, and asset conventions — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

This track establishes Little Library's visual source of truth before any production story art is built. It delivers a reusable house style (global visual system) plus a story-specific chapter for *The Sunny Meadow Race* (the approved 10-page manuscript's full cast, meadow friends, props, landmarks, lighting arc, scene system and page-by-page art beat maps), five compact SVG reference plates with PNG previews, a fidelity checklist that defines "production grade" as observable review criteria, modular SVG asset conventions, and a concrete art-token layer wired into CSS plus the asset validator and tests. It also clears the small stale-docs debt surfaced during planning. The result gives RM-5 (SVG kit), RM-6 (story schema), RM-7 (reader shell), RM-10 (motion/parallax) and every later art track a fixed, testable quality bar and naming system instead of ad-hoc visual choices.

## Problem / Motivation

The manuscript and story brief are complete, but there is no agreed definition of the house look, character/world model sheets, depth-layer model, art palette tokens, SVG authoring rules, or what makes an asset production grade. Without this, each downstream track would invent its own colours, layer names, SVG structure and review bar, producing inconsistent art, non-reusable one-off pieces and subjective reviews. The product also contains stale hosting/status wording from before Cloudflare Workers Builds went live, which misleads contributors.

## Goals & Success Metrics

- **Goal:** One coherent, reusable visual system plus a complete art-direction chapter for *The Sunny Meadow Race* that downstream tracks can execute and review against.
- **Metric:** `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md` and `docs/art/asset-conventions.md` exist with complete required sections; five SVG reference plates with valid PNG previews exist under `docs/art/reference/`; all 10 manuscript pages have an art beat map; art tokens are imported and validated by `pnpm validate:assets`; `pnpm verify` and `pnpm verify:full` pass with unchanged start-screen visual baseline; stale hosting wording is gone.
- **Goal:** Make the quality bar enforceable in the existing fast verification loop without adding runtime weight or new services.
- **Metric:** Validator/unit tests reject missing art token groups, low-contrast token pairs, missing/invalid plates, external references or scripts, and token/preview drift; production app bundle gains no artwork and no new dependency.

## Scope

### In Scope

- Global Little Library visual system (reusable across future stories): house style "warm gouache picture-book + paper-cut depth", palette/lighting rules, line and shape language, typography/layout composition rules, depth-layer/parallax layer model, motion and interaction visual language, accessibility-in-art rules, and the generate → render/capture → critique → revise → re-test → approve asset loop.
- *The Sunny Meadow Race* chapter: full cast (Tortoise, Hare, and recurring meadow friends: squirrel, rabbits, robin, bluebird, butterflies, snail), landmarks/props (big friendly oak, winding path, wildflowers, wooden signpost, leaf-and-vine start line, finish-line posts and leafy garland, daisy basket, four-leaf clover, meadow bell flower), morning-to-golden-hour lighting arc, reusable scene system, and all 10 page art beat maps aligned to the manuscript and story brief.
- Five SVG reference plates (masters under `docs/art/reference/`, token-based, 1600×1000 viewBox where it fits, self-contained, no scripts/external references) plus rendered PNG previews embedded in the style bible:
  1. Palette / light / type swatch sheet.
  2. Lead cast model sheet — Tortoise and Hare (turnarounds, expressions, key markings).
  3. Meadow friends, props and landmarks sheet.
  4. Sunny Meadow world style frame (depth layers, landmarks, morning-to-golden-hour light range).
  5. Parallax depth-layer and motion-cue study (layer order/depth guidance, moving-hold/follow-through cues, calm-mode visual equivalents).
- A concrete art-token layer in `src/styles/` (CSS custom properties for palette, light/shadow, character colours, depth/atmosphere and any art-side UI/surface values), imported by the existing token entry point, with the start screen remaining visually unchanged.
- Extend the existing Node asset validator, its unit tests, and Playwright checks to enforce: required art token groups, declared WCAG contrast pairs, five plates present and parseable with valid viewBox, no scripts/external references, token usage and token/fallback consistency, previews present, and rendered plate screenshots in Chromium and WebKit for visual review without committed visual baselines.
- Docs sync: link the art docs from the README and relevant product/design-system guidance; update product open questions (style guide now defined; fonts confirmed); fix stale Cloudflare Pages references and outdated "manually uploaded / next push triggers a build" status wording in `conductor/product.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, `docs/deployment.md` and the README caveat.

### Out of Scope

- Production story asset kit, scene components, rigs or interactive hotspots (RM-5, RM-10, RM-11, RM-12).
- `book.json` schema/fixture, reader shell, narration/audio pipeline, PWA completion, new fonts, new runtime dependencies.
- Changing the start screen's look or existing theme tokens; the start screen must keep passing its visual baseline.
- Final art/voice approval (human-only exception) and iPad QA.
- Shipping reference plates in the app bundle or precache.
- Generalising the art bible for additional stories beyond keeping the global system reusable.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | `docs/art/style-bible.md` defines the reusable Little Library visual system: gouache picture-book + paper-cut depth house style; sunlit-meadow palette direction with cool violet/indigo shadows (never pure black); line/shape language; Fredoka display + Andika body typography and HTML-overlay composition rules; the depth-layer model (sky, far, mid, cast, interactive, foreground, light/atmosphere overlay) with parallax/nesting guidance; motion and interaction visual language (moving holds, delayed follow-through, calm-mode equivalents); and the asset refinement loop. It must state that deviations are allowed when the story benefits and are documented in art notes (consistent with product guidelines). | must |
| FR-2 | `docs/art/style-bible.md` includes *The Sunny Meadow Race* chapter covering: full cast (Tortoise, Hare, squirrel, rabbits, robin, bluebird, butterflies, snail) with design/expression/consistency notes; landmarks and props (oak, winding path, wildflowers, signpost, start line, finish line + garland, daisy basket, four-leaf clover, bell flower); the morning-to-golden-hour lighting arc; reusable scene system; and compact art beat maps for all 10 manuscript pages (Cover, Story Pages 1–8, End Page) each naming framing/camera, lighting, depth-layer usage, key props/friends, tap-cue highlight and calm-mode visual, consistent with the approved manuscript and story brief. | must |
| FR-3 | Five self-contained SVG reference plates live under `docs/art/reference/` as masters, each valid XML with a 1600×1000 viewBox (or a documented justified sheet layout), `<title>`/`<desc>`, no scripts, no embedded raster images, no external URLs/resources, and colour content expressed through art tokens (with consistent CSS fallbacks where standalone rendering requires them): (1) palette/light/type swatch sheet, (2) Tortoise + Hare model sheet, (3) meadow friends + props/landmarks sheet, (4) Sunny Meadow world style frame showing depth layers and morning-to-golden-hour light range, (5) parallax depth-layer + motion-cue study. Rendered PNG previews under `docs/art/reference/previews/` are derived and committed, and `style-bible.md` embeds them with descriptive alt text. | must |
| FR-4 | `docs/art/fidelity-checklist.md` defines the production-grade bar as observable, reviewable checks organized by dimension: silhouette/readability, character model consistency, line/shape/texture language, palette/light/colour contrast (including WCAG thresholds for text and UI/tap cues), depth/occlusion/bleed, composition and safe zones, motion quality and calm-mode equivalence, tap-cue visibility and multi-sensory response, accessibility, performance/bake-vs-live-filter budgets, and originality/provenance. It defines verdicts (Approve / Revise / Reject), evidence expectations (rendered captures, calm-mode check, page/size legibility) and the generate → render/capture → critique → revise → re-test → approve loop. | must |
| FR-5 | `docs/art/asset-conventions.md` defines the modular SVG system: master stage 1600×1000 viewBox, centred 4:3 safe zone and 10% overdraw bleed for parallax; depth-layer names/order and parallax depth guidance; naming for files, layers, groups, IDs and art tokens; SVG authoring rules (shapes/parts, pivots/origins for rigs, no embedded rasters/external refs/scripts, no live heavy filters on animated groups, baked paper grain/texture guidance, stable IDs, `<use>`/`<symbol>` reuse, `<title>`/`<desc>`/roles for interactive art, annotation-text exception for docs-rendered reference sheets); production story copy stays in HTML, not SVG `<text>`; lint/format/optimise and validation expectations; and proposed folder conventions for the future art kit/gallery. | must |
| FR-6 | Art tokens are implemented as CSS custom properties in a dedicated `src/styles/` token file (e.g. `art-tokens.css`) imported by the existing token source, covering required groups: meadow palette (cream paper base, buttercup/sunflower yellows, leaf and olive greens, sky blues, terracotta/tan path and shell tones, etc.), light/shadow (warm highlight, indigo-violet shadow, dapple), character colours for Tortoise/Hare/meadow friends, depth/atmosphere, and text-safe/UI art pairs. Existing `--color-*` theme tokens and the start screen look remain unchanged; tokens are the single source of truth for values used in art docs/plates. | must |
| FR-7 | Extend `tools/assets/validate-assets.ts` and `tests/unit/validate-assets.test.ts` (and add a reproducible Playwright plate test/script) so validation fails when: a required art token group/property is missing; a declared text/UI contrast pair falls below its WCAG threshold (4.5:1 normal text, 3:1 large text/UI cues) on the light palette; any of the five SVG plates or PNG previews is missing; a plate is not valid XML, lacks the expected viewBox/title/desc, contains `<script>`, external URLs/resources or embedded raster images, or fails to use art tokens; a token fallback in a plate disagrees with `src/styles/art-tokens.css`; or a plate fails to render with no console errors/external requests. Playwright renders each plate in Chromium and WebKit and writes screenshots for visual review (no committed visual baselines required). Negative tests cover the validation failures. | must |
| FR-8 | Docs sync: README links the art docs and notes the current story/art direction status; `conductor/product-guidelines.md` design-system conventions reference the art docs without limiting creative permission; `conductor/product.md` fixes stale Cloudflare Pages wording and updates open questions/assumptions (style guide now defined, fonts resolved); `conductor/tech-stack.md`, `conductor/workflow.md` and `docs/deployment.md` remove or rewrite stale "production was manually uploaded / next push triggers a build" status text to reflect the live Workers Builds state while preserving accurate historical context; the README "foundation only / no story content" caveat is updated to the real state (manuscript + art direction exist; no reader/audio yet). Internal Markdown links resolve. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Docs are written in clear US English, skimmable with heading anchors/tables/checklists, and use only real, checkable references (no fabricated citations). The style bible is a production quality bar, not a tool to suppress creative exploration; deviations are documented. |
| NFR-2 | No new runtime or dev dependencies, no new services or credentials; reference plates are docs-only and must not enter the app bundle or PWA precache. The app's production JS/CSS budget is unchanged except for the small token CSS addition; start-screen visual baseline remains pixel-passing. |
| NFR-3 | Art tokens use CSS custom properties with clear `--art-*` naming; values are not duplicated as raw hex in production docs/components beyond declared token fallbacks verified by the validator. Existing theme override behaviour (e.g. dusk) remains intact. |
| NFR-4 | Reference plates are self-contained, deterministic and safe: no scripts, no external network/font requests, no embedded rasters; each SVG has `<title>`/`<desc>`; embedded previews have descriptive alt text; combined plate weight stays reasonable for docs (target ≤ ~1 MB total SVG; no arbitrary loss of craft). |
| NFR-5 | Validation is deterministic and offline (aside from local Playwright browsers already installed), runs within the existing `pnpm verify` / `pnpm verify:full` flow (plate screenshots via Playwright E2E/script), and gives specific, actionable failure messages naming the offending token/plate/file. |
| NFR-6 | Art direction is accessible by design: body text contrast ≥ 4.5:1, large text/UI cues ≥ 3:1, no colour-only meaning, 64px+ tap targets for interactive art cues, reduced-motion/calm-mode visual equivalents documented, and reference plates remain legible with labels not relying on colour alone. |
| NFR-7 | Conventions are reusable: names and layer/token taxonomy are story-agnostic where global and story-scoped only where needed (`--art-...` token groups and depth layers vs. `tortoise-and-hare` chapter sections), so RM-5/RM-7 can adopt them without renaming. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | `docs/art/style-bible.md` exists and contains: house style, palette/light rules, line/shape/texture, typography/HTML-overlay rules, depth-layer model, motion/interaction visual language, refinement loop, creative-deviation note, full Sunny Meadow Race cast/world/scene system and a complete 10-page art beat map table/list (Cover, Story Pages 1–8, End Page) matching the manuscript. | FR-1, FR-2 |
| AC-2 | Five SVG master files exist under `docs/art/reference/` with the specified subjects, valid XML, expected 1600×1000 viewBox (or documented justified layout), `<title>`/`<desc>`, no `<script>`/external refs/embedded rasters, and art-token usage with consistent fallbacks; five corresponding PNG previews exist and are embedded in `style-bible.md` with alt text. | FR-3 |
| AC-3 | `docs/art/fidelity-checklist.md` contains every required review dimension, explicit Approve/Revise/Reject verdicts, evidence expectations, and the full generate → render/capture → critique → revise → re-test → approve loop with observable/testable checks. | FR-4 |
| AC-4 | `docs/art/asset-conventions.md` contains the 1600×1000 stage, 4:3 safe zone + 10% bleed, depth-layer names/order, naming taxonomy, SVG authoring/accessibility/optimization rules, HTML-copy rule with reference-sheet annotation exception, and future kit folder conventions. | FR-5 |
| AC-5 | `src/styles/art-tokens.css` (or equivalent documented path) defines all required art token groups and is imported by the app token entry point; `pnpm build` output CSS includes the tokens; the start-screen visual test passes unchanged (no pixel diff) and existing unit tests still pass. | FR-6 |
| AC-6 | `pnpm validate:assets` and `pnpm test` pass on the final content, and unit tests include negative cases proving validation fails for: missing token group, failing contrast pair, missing plate/preview, invalid XML/viewBox/missing title-desc, script/external/raster content, missing art-token use, and mismatched token fallback. Failure messages name the offending item. | FR-7 |
| AC-7 | A reproducible Playwright check renders all five plates in Chromium and WebKit with no console errors or external requests and writes review screenshots; `pnpm verify` and `pnpm verify:full` exit 0. | FR-2, FR-3, FR-7 |
| AC-8 | README links all three art docs and states current project status accurately; `conductor/product-guidelines.md` references art docs; `conductor/product.md` no longer says Cloudflare Pages and open questions reflect the defined style guide/fonts; `conductor/tech-stack.md`, `conductor/workflow.md` and `docs/deployment.md` contain no stale "next push triggers a build" / pre-build platform-status wording; README no longer claims there is no story content/art pipeline; internal links resolve (link check passes). | FR-8 |
| AC-9 | No new runtime dependency or service is added (`package.json` dependency list unchanged), reference plates/previews are absent from `dist/` and the PWA precache, and `pnpm build` bundle size stays within the existing budgets (only the small CSS token addition). | NFR-2, NFR-4 |
| AC-10 | Style bible + asset conventions keep global vs story-scoped taxonomy explicitly separated, use US English, and every cited reference/link is real and verifiable; all headings/tables render cleanly with no broken relative links. | NFR-1, NFR-3, NFR-7 |

## Edge Cases

- A plate's `var(--art-…, #hex)` fallback drifts from the token value in `src/styles/art-tokens.css` — validator must flag the mismatch with the token name and file.
- Adding an art token to CSS without registering its required group/contrast pair in validation (or vice versa) — validator fails clearly.
- A standalone SVG opened directly in a browser has no external stylesheet — reference plates must remain fully rendered via their own fallbacks while still using the shared token names; documentation/kit rules explain the fallback pattern.
- Reference-sheet annotation labels may use SVG `<text>`, while production/child-facing story copy must not; conventions must state the exception so validation doesn't reject real sheets or allow text into production scenes.
- Existing dusk theme overrides start-screen `--color-*` values; new art tokens must not break the dusk theme or change the existing baseline.
- Windows vs Linux cross-OS visual baseline: art-token/plate changes must not alter the start-screen screenshot; any accidental diff must be fixed, not accepted via tolerance.
- One plate's content is intentionally a diagram/sheet rather than a 1600×1000 scene (depth/motion study) — viewBox rule must permit a documented justified layout or require 1600×1000 consistently; choose consistently in implementation and document it.
- Link-check false positives for external URLs in docs; only real internal/relative links must be verified.
- No external network: reference plates must render fully offline with system/local fonts or vector shapes; font fallback declared in SVG annotations.

## Dependencies

- **Tracks:** `20261216-fable-selection-manuscript` (RM-3 — must be complete and merged before this track; verified complete on `main` at `6157257` / content from branch tip `e0e262a`).
- **External:** none; local Playwright browsers (Chromium + WebKit) and existing dev dependencies suffice. No credentials, no new services, no image-generation service required.

## Open Questions & Assumptions

- **Assumption:** Exact hex palette values, shade ramps, plate compositions and annotation typography are decided during implementation and recorded in `art-tokens.css` + `style-bible.md`; no additional user interview is required beyond spec/plan approval and the normal PR review gate.
- **Assumption:** Fredoka (display) + Andika (body) remain the fonts; no new fonts or font licences are introduced.
- **Assumption:** Reference plates are art-direction references only (not shipped story assets); RM-5 may reuse/extend their shapes, conventions and palette but production assets are built and refined in later tracks.
- **Assumption:** `.png` previews are regenerated through a documented local script/test using Playwright; they are committed as docs derivatives, while SVG remains the editable master.
- **Assumption:** Contrast enforcement applies to the light/default art token palette pairs declared in the validator; existing dark/dusk start-screen theming is not expanded in this track.
- **Question:** none blocking; any creative-direction refinements will be handled in PR review or a follow-up track.

## References

- `conductor/product.md` — vision, production approach (agent-generated, production-grade, modular assets), risks, open questions.
- `conductor/product-guidelines.md` — non-restrictive guardrails, design-system conventions, accessibility baseline.
- `conductor/tech-stack.md` — Vite + Svelte + TypeScript, tokens, font pairing, validation tooling, hosting.
- `conductor/workflow.md` — command contract (`pnpm verify`, `pnpm verify:full`), verification layers, human exceptions.
- `stories/tortoise-and-hare/manuscript.md` — approved 10-page manuscript with illustration briefs, tap moments and narration/sound notes.
- `stories/tortoise-and-hare/story-brief.md` — cast, setting, tone, 10-page structure and downstream hand-off notes (RM-4).
- `conductor/roadmap.md` — RM-4 entry and downstream dependencies (RM-5, RM-7, RM-10).
- Existing implementation context: `src/styles/tokens.css`, `tools/assets/validate-assets.ts`, `tests/unit/validate-assets.test.ts`, `tests/e2e/`, `playwright.config.ts`, `playwright.config.visual.ts`.
