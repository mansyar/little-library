# Build the modular SVG art kit, asset validate/optimize tools, and kit gallery — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not renumber it. If a requirement is removed, mark it `Withdrawn` instead of deleting it.

## Overview

Build the first production art kit for *The Sunny Meadow Race* under `src/lib/art/kits/tortoise-and-hare/`: a strict catalog plus 32 modular, token-based SVG masters covering rig-ready Tortoise and Hare with expression variants, wordless meadow friends, landmarks/props, and reusable full-bleed layer primitives for morning, midday, and golden-hour lighting. Extend the asset toolchain with a Zod kit schema, validation of catalog/SVG/rig/layer contracts, a safe pinned-SVGO optimizer, and a generated docs-only static kit gallery. The kit is the reusable source from which RM-10 motion and RM-12/RM-13 spreads compose; this track does not compose final spreads or add runtime reader code.

## Problem / Motivation

RM-4 established the visual style bible, fidelity checklist, art tokens, and five docs-only reference plates, but there is no production art kit to compose pages from. Without reusable named parts, pivot/ground hooks, expression groups, and layer primitives, RM-10 and RM-12 would either draw ad hoc art or refactor flat illustrations. There is also no catalog, optimizer, or gallery: reviewers cannot inspect modular parts and accessibility annotations, and SVG safety/token/ID invariants would rely on manual review. Delaying this risks inconsistent character models, non-reusable art volume, and art that cannot be animated or audited.

## Goals & Success Metrics

- **Goal:** Deliver the full reusable Sunny Meadow kit (32 cataloged SVG parts) with rig/expression/ground metadata and three lighting states.
- **Metric:** `pnpm validate:assets` validates the real catalog and every kit SVG with 0 errors; all 32 parts render without console errors, external requests, or failed loads in Chromium and WebKit; no part or gallery file enters `dist/` or the PWA precache.
- **Goal:** Make art assets deterministic to validate, optimize, and inspect.
- **Metric:** `pnpm optimize:assets` is idempotent and preserves all IDs, titles/descriptions, `data-*` hooks, `<use>` references, and token fallbacks; canonical drift and stale gallery output fail `pnpm validate:assets`; negative unit tests cover each failure class; new-code coverage stays ≥ 80%.
- **Goal:** Give reviewers an accessible, docs-only static gallery generated from the same catalog.
- **Metric:** `docs/art/gallery/index.html` opens from `file://` offline, shows all catalog parts with accessible names and metadata, toggles every lead expression, and filters/searches by keyboard.

## Scope

### In Scope

- `src/lib/art/kits/tortoise-and-hare/kit.json` and 32 SVG masters:
  - **Characters (9):** `char-tortoise`, `char-hare`, `char-squirrel`, `char-rabbit-tall`, `char-rabbit-small`, `char-robin`, `char-bluebird`, `char-butterfly`, `char-snail`.
  - **Props/landmarks (12):** `prop-oak`, `prop-winding-path`, `prop-daisy`, `prop-buttercup-cluster`, `prop-bluebell`, `prop-grass-tuft`, `prop-signpost`, `prop-start-line`, `prop-finish-line`, `prop-daisy-basket`, `prop-clover`, `prop-meadow-bell-flower`.
  - **Layer primitives (11):** `layer-sky-morning`, `layer-sky-midday`, `layer-sky-golden-hour`, `layer-light-morning`, `layer-light-midday`, `layer-light-golden-hour`, `layer-far-hills`, `layer-far-treeline`, `layer-mid-meadow-ground`, `layer-foreground-left`, `layer-foreground-right`.
- Lead character rig groups, pivots, ground origins, and named expression groups: Tortoise `calm-smile` (default), `warm-nod`, `peaceful-hum`, `grateful-grin`; Hare `joyful-grin` (default), `cheerful-pride`, `contented-yawn`, `sleepy`, `admiring-beam`.
- Friend/prop modular named parts and pivots where animatable (for example butterfly wing hinges, squirrel tail, rabbit ears, bell-flower stem, leaves).
- Strict Zod catalog schema and types under `src/lib/art/` (pure TypeScript).
- Extended `tools/assets/validate-assets.ts` checks for catalog, inventory, SVG safety/tokens, rig/layer metadata, canonical optimization, and gallery freshness.
- Pinned dev dependency `svgo` plus `tools/assets/optimize-svg.ts` with write and check modes.
- `tools/assets/build-kit-gallery.ts` producing the committed docs-only static gallery under `docs/art/gallery/`.
- Unit tests (schema, validator, optimizer, gallery generation) and Playwright Chromium + WebKit render tests for every kit SVG and the gallery.
- Documentation sync: asset conventions (coordinate spaces, naming, catalog, toolchain, gallery), style-bible/kit references, README, `docs/dependency-licenses.md`, and affected `conductor/` docs.

### Out of Scope

- Composing final story spreads, cover, end page, or bespoke page illustrations (RM-12/RM-13).
- Runtime Svelte scene components, reader shell, routing, page navigation, or in-app gallery route (RM-7/RM-10).
- Motion/parallax implementation, timelines, rig drivers, or tap-hotspot behavior (RM-10/RM-11).
- Additional stories or a shared multi-story kit promotion process.
- Changing the existing start screen, PWA manifest/icons/offline UX, narration/audio, fonts, or existing `docs/art/reference/` plates and previews.
- Committed per-part PNG thumbnail previews or per-part visual baseline screenshots.
- Hand-authored or human-recorded art; artwork is agent-generated and refined against the style bible/fidelity checklist.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Provide a strict Zod `KitManifest` schema and exported TypeScript types in pure TypeScript under `src/lib/art/` (no Node/browser globals). `schemaVersion` is integer `1`; top-level fields include `id`, `title`, `storyId`, and `stage` (`width: 1600`, `height: 1000`, centered 4:3 `safeZone` `133.33,0,1333.33,1000`, and 10% `bleed` `-160,-100,1920,1200`), and `parts`. Each part has unique kebab-case `id`, `title`, non-empty `summary`, kit-relative `file`, `kind` (`character\|prop\|layer`), global `layer` (`sky\|far\|mid\|cast\|interactive\|foreground\|light-atmosphere`), `tags`, `pivots` (`{part, x, y}`), optional `ground` (`{x, y}`), optional `expressions` (`{id, label, default}` with exactly one default and non-empty when present), optional `lighting` (`morning\|midday\|golden-hour`), and `parallax` for layer parts. Unknown fields are rejected. | must |
| FR-2 | Author the real 32-part `tortoise-and-hare` kit at the exact catalog paths (`characters/char-*.svg`, `props/prop-*.svg`, `layers/layer-*.svg`) with the inventory listed in Scope. Characters use tight local numeric viewBoxes, declare `data-ground="x y"` on the SVG root and named `data-part` groups carrying `data-pivot="x y"` coordinates that match the catalog; lead characters include every named expression group as `<g data-expression="<id>">` matching the catalog (exactly one default via catalog). Props use tight local numeric viewBoxes and declare catalog-listed pivots where animatable. Layer primitives use the bleed viewBox `-160 -100 1920 1200` in master-stage coordinates (master stage region `0 0 1600 1000`), declare root `data-layer="<layer>"` matching catalog `layer`, declare numeric `data-parallax` matching catalog `parallax` within the asset-conventions range for that layer, and light variants declare matching catalog `lighting`. | must |
| FR-3 | Every kit SVG is valid XML, self-contained and safe: `xmlns`, `<title>`, `<desc>`, required viewBox, no `<script>`, inline event handlers, `javascript:` URLs, `foreignObject`, external URLs/resources, embedded raster `<image>`/data-URI bitmaps, `<text>` production copy, or pure black (`#000`, `#000000`, `rgb(0 0 0)`). Every color uses `var(--art-*, #fallback)` where the token exists in `src/styles/art-tokens.css` and the fallback equals the token value exactly (case-insensitive hex, normalized whitespace); unused/raw literal colors fail; each kit SVG uses at least one art token. Artwork follows the approved house style and fidelity budgets (baked vector texture, rounded forms, warm key light, violet/indigo shadows, no heavy live filters on animatable groups). | must |
| FR-4 | Extend `tools/assets/validate-assets.ts` with kit checks wired into `pnpm validate:assets` (and therefore `pnpm verify`): catalog schema validation; exact required inventory with no missing, extra, or orphan SVGs; file/naming/layer consistency; SVG safety/token checks from FR-3; cross-checks of character `data-ground`, catalog pivots vs SVG `data-part`/`data-pivot`, lead expression IDs/default, and layer `data-layer`/`data-parallax`/viewBox; canonical optimizer check; and gallery freshness check. Failures exit 1 with source file and part/field context, aggregated across parts. | must |
| FR-5 | Add exact-pinned `svgo` as a devDependency (MIT; recorded in `docs/dependency-licenses.md`) and a Node/TypeScript CLI `tools/assets/optimize-svg.ts` wired as `pnpm optimize:assets` (write mode) and `--check` mode. The preservation configuration keeps IDs, `<title>`/`<desc>`, `data-*` attributes, `var(--art-*, fallback)` fallback exactness, `<use>`/`href` references, layer/expression/pivot semantics, and XML safety; output is deterministic LF canonical form. Write mode computes all results before writing, writes nothing if any file fails, and is idempotent; `--check` exits non-zero naming non-canonical files; only production kit SVGs under `src/lib/art/kits/**` are optimized (docs plates/previews untouched). | must |
| FR-6 | Add `tools/assets/build-kit-gallery.ts` wired as `pnpm gallery:assets` that deterministically generates committed docs-only `docs/art/gallery/index.html` and its CSS from `kit.json` (and kit SVGs where needed for expression display). The gallery works offline from `file://` with relative paths and no external resources or CDN dependencies; presents every catalog part grouped by kind/layer with accessible names/alt text from `summary`, IDs, tags, layer/parallax/lighting metadata, and pivot/ground annotations; provides keyboard-operable search and kind/layer filters; previews all lead expression states via accessible controls without requiring motion; and includes a short legend explaining docs-only generated status and how to regenerate/optimize/validate. Catalog strings are HTML-escaped. | must |
| FR-7 | Update documentation to match the delivered kit: `docs/art/asset-conventions.md` records the hybrid coordinate convention, file-name layout, catalog fields, optimizer/validator/gallery commands and replaces the "proposed" folder section; `docs/art/style-bible.md` links the production kit/gallery from the story chapter; add/update concise kit usage guidance (inventory, adding a part, rig/expression conventions, regeneration workflow); sync `README.md`, `docs/dependency-licenses.md`, `conductor/tech-stack.md`, `conductor/workflow.md` (new scripts), and `conductor/product.md` open questions. All modified Markdown links resolve. | must |
| FR-8 | Add automated verification and preserve non-regression: unit tests cover catalog schema valid/invalid fixtures, validator negative cases, optimizer preservation/idempotence/no-partial-write/check behavior, and deterministic gallery generation/escaping; Playwright tests render every cataloged kit SVG and the docs gallery in Chromium and WebKit, asserting no console errors, no external requests, no failed local loads, visible non-zero bounds, catalog part coverage in the gallery, expression toggle behavior, and keyboard filter/search. Generated gallery/kit docs and kit art names are absent from `dist/` and `sw.js`; start-screen behavior, existing `pnpm verify` checks and the existing Chromium visual baseline remain passing; `pnpm verify:full` passes. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Deterministic and offline: validator, optimizer, gallery generator, and tests make no network calls, use stable ordering and LF line endings, and work on Windows and Linux CI. |
| NFR-2 | Art budgets: each kit SVG ≤ 200 KB raw and ≤ 800 SVG elements; combined catalog SVG source ≤ 2 MB; no embedded rasters; no live `feGaussianBlur`/`feTurbulence`/`feDropShadow` or heavy CSS filters on animatable groups; static filters at most 2 lightweight filters per part. |
| NFR-3 | Bundle/PWA non-regression: no new runtime dependency, font, or app code; production JS ≤ 100 KB gzip and CSS ≤ 30 KB gzip (excluding fonts/icons) unchanged from the scaffold baseline; kit SVGs and gallery are not imported by `src/main.ts`/start screen and do not enter `dist/` or PWA precache in this track. |
| NFR-4 | Accessibility: gallery uses semantic landmarks/headings, native controls, visible focus, keyboard operability, text contrast using art tokens (≥ 4.5:1 body, ≥ 3:1 large/UI), no color-only meaning, and meaningful alt text from catalog summaries; kit SVGs carry meaningful `<title>`/`<desc>`. |
| NFR-5 | Code quality and licensing: strict TypeScript, oxlint/oxfmt clean, pure schema module separate from Node tooling, exact-pinned `svgo` (MIT) with licence ledger update, Vitest coverage ≥ 80% on new/changed code. |
| NFR-6 | Single source of truth and maintainability: `kit.json` drives validation, optimizer scope, and gallery generation; adding one part requires adding its file and catalog record only, then running the documented optimize/gallery/validate commands; no separate hand-maintained inventory lists in docs/tests beyond expected inventory fixtures. |
| NFR-7 | Robustness/security: malformed JSON/SVG, missing files, duplicate IDs, wrong viewBox, token fallback drift, forbidden content, rig metadata mismatches, optimizer errors, and stale gallery output fail closed with actionable messages; generated HTML escapes catalog strings; optimizer never writes a partially updated kit. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Schema tests parse valid kit fixtures into typed manifests and reject invalid fixtures (unknown fields, wrong schemaVersion, duplicate IDs, missing fields, bad enums, invalid expressions/defaults, non-positive coordinates) with path-aware errors; schema module has no Node/browser globals. | FR-1 |
| AC-2 | The real `stories/tortoise-and-hare`-scoped kit catalog passes schema validation with exactly the 32 named parts and files; lead expressions match the named sets; every character has `data-ground` and matching pivots; every layer has matching `data-layer`/`data-parallax` and bleed viewBox; no orphan SVGs exist. | FR-2 |
| AC-3 | Validator unit tests and `pnpm validate:assets` confirm every real kit SVG passes safety/token/viewBox/data checks, and each negative fixture (script/event/external URL/raster/text/pure black/raw color/fallback drift/wrong viewBox/pivot or expression mismatch/parallax out of range/missing or extra part) fails with a clear message. | FR-3, FR-4 |
| AC-4 | `pnpm validate:assets` includes the kit checks and fails on canonical optimizer drift or stale gallery output; fixing with `pnpm optimize:assets` / `pnpm gallery:assets` makes it pass. | FR-4 |
| AC-5 | `pnpm optimize:assets` rewrites kit SVGs to canonical form, a second run changes nothing, and all preserved constructs survive fixtures; `--check` fails on an unoptimized copy; a failing file causes no files to be written; `svgo` is exact-pinned and listed in `docs/dependency-licenses.md`. | FR-5 |
| AC-6 | `pnpm gallery:assets` produces byte-identical output on repeat and `validate:assets` checks freshness; the gallery loads offline in Chromium and WebKit with all 32 parts visible, accessible names/metadata present, every lead expression toggleable, filter/search keyboard-operable, and catalog HTML escaping tested. | FR-6 |
| AC-7 | Documentation updates exist and are accurate (coordinate rules, inventory, tools, gallery link, scripts, licence, product/tech-stack/workflow/README); link check passes; asset-conventions has no stale "proposed" section. | FR-7 |
| AC-8 | `pnpm verify:full` passes: unit coverage ≥ 80% new code, all kit SVGs and gallery render checks pass in Chromium and WebKit, start-screen E2E/axe/visual baseline pass, and `dist/`/`sw.js` contain no docs gallery or kit source names. | FR-8 |

## Edge Cases

- Missing/extra/orphan kit SVG, duplicate catalog ID/file, catalog file path outside kit directory, wrong naming prefix/kind/layer.
- Malformed kit JSON, unsupported `schemaVersion`, unknown fields, empty parts, negative/zero pivots or invalid coordinates.
- Malformed SVG/XML, forbidden element/handler/external resource/embedded raster/`<text>`, pure black, raw literal color, unknown `--art-*` token, fallback value drift, missing `<title>`/`<desc>`/xmlns.
- Character missing `data-ground`, pivot in catalog not in SVG or vice versa, duplicate `data-part`, lead missing expression group, duplicate/no/multiple default expressions, catalog `expressions` on a non-character.
- Layer viewBox not equal to bleed bounds, `data-layer` mismatch, missing/non-numeric/out-of-range `data-parallax`, lighting metadata missing or mismatched for light/sky variants.
- Optimizer not idempotent, alters token fallback text/IDs/data attributes, or fails midway: write nothing and exit non-zero.
- Gallery generator with missing template/output directory, special HTML characters in titles/summaries/tags, Windows paths, stale committed gallery, or injected markup from catalog strings.
- Visual/rendering failures: blank/transparent SVG, external font/image request, console error, layer art not covering bleed edges, gallery control not keyboard reachable, expression radio toggling showing the wrong group.
- Test environment: `file://` navigation in Chromium and WebKit, no network, LF canonical files on Windows checkout.

## Dependencies

- **Tracks:** `20261215-scaffold-pwa-foundation` (RM-1) and `20261216-visual-style-bible` (RM-4), both archived complete on `main`.
- **External:** npm devDependency `svgo` (MIT, exact-pinned; installed from registry during implementation); no services, credentials, APIs, or runtime data.

## Open Questions & Assumptions

- **Assumption:** The exact 32-part inventory above is the full reusable kit derived from the style-bible cast, landmarks/props, and reusable scene system; page-specific compositions and any new props discovered in RM-12/RM-13 are out of scope.
- **Assumption:** Layer primitives use bleed viewBox `-160 -100 1920 1200` so the 10% bleed is visible and validatable standalone; full-stage scenes authored later use `0 0 1600 1000` and place bleed layers in master-stage coordinates. `asset-conventions.md` will state this distinction explicitly.
- **Assumption:** Lead expressions are named hidden/visible `<g data-expression>` groups inside the lead SVG; the default expression is rendered when no toggle is applied, and the gallery/runtime toggles by data attribute. Friend characters use named rig groups/pivots without multiple expression groups in this track.
- **Assumption:** Existing `--art-*` tokens cover the kit palette; if implementation needs a new token, add it to `src/styles/art-tokens.css` with contrast validation and document it (prefer none).
- **Assumption:** Gallery is generated inline/relative so it works from `file://` without a server, and is docs-only (not bundled/precached).
- **Open question:** None blocking; human final art/voice approval remains the configured manual exception at the track/PR review gate.

## References

- [conductor/roadmap.md](../../roadmap.md) — RM-5 (and downstream RM-7, RM-10, RM-12, RM-13).
- [docs/art/style-bible.md](../../../docs/art/style-bible.md) — house style, cast, landmarks/props, reusable scene system, ten-page art beat maps.
- [docs/art/fidelity-checklist.md](../../../docs/art/fidelity-checklist.md) — review dimensions and performance/accessibility budgets.
- [docs/art/asset-conventions.md](../../../docs/art/asset-conventions.md) — stage, layers, naming, SVG authoring, tokens, validation, proposed kit layout (§7).
- [src/styles/art-tokens.css](../../../src/styles/art-tokens.css) — art token source of truth.
- [stories/tortoise-and-hare/manuscript.md](../../../stories/tortoise-and-hare/manuscript.md) and [story-brief.md](../../../stories/tortoise-and-hare/story-brief.md).
- [conductor/product.md](../../product.md), [conductor/product-guidelines.md](../../product-guidelines.md), [conductor/tech-stack.md](../../tech-stack.md), [conductor/workflow.md](../../workflow.md).
- [tools/assets/validate-assets.ts](../../../tools/assets/validate-assets.ts), [tests/unit/validate-assets.test.ts](../../../tests/unit/validate-assets.test.ts), [tests/e2e/art-plates.spec.ts](../../../tests/e2e/art-plates.spec.ts).
