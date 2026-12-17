# Prove the vertical slice: one production-grade spread end-to-end on tablet - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Replace the placeholder stage for **Story Page 3** (`tortoise-and-hare/page-3`, `sceneKey: tortoise-and-hare-page-3`) with one production-grade, kit-composed spread that proves the complete reader stack end-to-end: validated production art, inline delivery, layer parallax and calm mode, character/prop rig motion, the production daisy hotspot cue and response, narration/read-along, accessibility, visual baselines, performance budgets and tablet verification. Cover, end, library and all other story pages remain on placeholder art until a follow-up track.

## Problem / Motivation

The reader currently integrates narration, motion, calm mode and hotspots only against inline placeholder SVG. The validated 32-part art kit and its conventions exist, but no production scene is imported or rendered at runtime. If the first production spread is not exercised end-to-end now, art/runtime integration risks—layer mapping, rig pivots, hotspot re-anchoring, DOM/element counts, bundle size, readability over real art, and calm-mode equivalence—would surface only when all spreads are replaced.

## Goals & Success Metrics

- **Goal:** Render Story Page 3 as a production kit-composed spread with production motion, calm behavior and hotspot visuals while preserving all existing reader, narration and accessibility behavior.
- **Metric:** `pnpm verify:full` passes in Chromium and WebKit; Page 3 has deterministic visual baselines in normal and calm states plus tablet viewports; axe reports zero serious/critical violations; JS stays ≤100 KB gzip and CSS ≤30 KB gzip; the production page stays within ≤600 KB raw SVG and ≤1,500 SVG elements/DOM nodes.
- **Goal:** Establish a reusable, typed production scene pattern for RM-13 without changing other pages.
- **Metric:** Only Page 3 renders production art; existing baselines for all other pages remain unchanged.

## Scope

### In Scope

- Production kit composition for Story Page 3 using the established seven-layer scene stack and style-bible beat map.
- Adding validated kit parts only where Page 3 genuinely needs accents not covered by the existing inventory (for example music notes, motion trail or petal accents), with catalog/schema/validator/optimizer/gallery/tests updated.
- Inline runtime delivery of the production scene in the app bundle with no runtime fetch and no new asset type or precache glob.
- Existing parallax/ambient drift/page-transition hooks mapped onto production kit layers, plus gentle, calm-aware character/prop rig motion for Page 3 pivots.
- Production re-anchoring/replacement of the Page 3 daisy hotspot cue and response visuals while preserving the RM-11 hotspot control contract.
- Preserving read-along narration, controls, Sound preference, progress, routing, keyboard/swipe behavior and focus behavior on Page 3.
- Automated tablet/phone browser, axe, visual, performance/budget and offline verification, plus fidelity checklist review evidence.
- Documentation updates describing the first production spread and its runtime architecture.

### Out of Scope

- Production art for the library, cover, end page, or story pages 1–2 and 4–8 (RM-13).
- New narration audio, SFX/music/ducking (RM-14), or narration MP3 precaching (RM-16).
- Playback of produced sound effects; the existing synthesized hotspot cue behavior stays behind its current hook.
- New content, copy, narration timings, `sceneKey` changes or manifest schema changes.
- Haptics, extended seek/find hints (RM-32), device tilt (RM-27), or grown-ups controls (RM-15).
- Real iPad manual QA (RM-19) and final whole-book art sign-off (RM-13).
- New runtime dependencies, analytics, accounts, remote asset hosting or runtime network requests.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Compose Story Page 3 as a production scene from validated kit parts in the master `1600×1000` stage with the standard bleed and safe zone, covering all seven layers (`sky`, `far`, `mid`, `cast`, `interactive`, `foreground`, `light-atmosphere`) and matching the style-bible Page 3 beat map: bright sky/sunbeam source, distant meadow, S-curved path/oak/leaning wildflowers, Hare with motion trail, Tortoise with hum notes, butterflies, interactive daisy patch beside the path, leaning foreground grass/petals, sunbeams and drifting petals. New kit parts are added only when needed and must pass catalog, schema, validator, optimizer, gallery and test coverage. | must |
| FR-2 | Render the production scene inline for the Story Page 3 route only, preserving the stage/overlay separation, route aliases, history/deep links, scroll/focus behavior and progress restoration. Library, cover, end and other story pages keep their existing placeholder art. Production scene code is delivered inline in the bundle with no runtime asset fetch or new precache entry, and reusable scene wiring is data-driven so RM-13 can add spreads without changing the placeholder contract. | must |
| FR-3 | Map production kit layers onto the existing `data-layer`/`data-parallax` motion hooks, existing parallax/ambient-drift presets and page transitions, using motion tokens and transform/opacity-only animation. Calm mode (OS `prefers-reduced-motion` or persisted in-app toggle) stops parallax, ambient drift and rig motion and presents artful static/gentle-fade/held-pose equivalents; visibility changes and route teardown cleanly suspend or cancel motion. | must |
| FR-4 | Provide gentle Page 3 character/prop rig motion using kit pivot metadata (for example Hare motion trail, Tortoise hum notes and butterflies/petals) sharing the existing Motion runtime and timing tokens. Motion follows the calm paper-puppet style (slow, weighted, soft, one gesture at a time, no rapid zoom/shake/flash or color-only cue), has explicit calm equivalents, and is limited to the production page so it does not run on placeholder pages. | must |
| FR-5 | Re-anchor the Page 3 daisy hotspot cue and response visuals onto the production scene while preserving the RM-11 native button contract: accessible label `Daisies beside the path`, caption `The daisies wave hello!`, ≥64 px target inside the safe zone, visible focus and non-color-only cue, keyboard activation, tap/repeat-safe response animation (happy bob/sway with two drifting petals), calm static/held equivalent, shared `little-library.reader.sound` Sound setting and existing cue-audio hook/lifecycle, swipe exclusion, and polite live status announcement. Hotspot interaction never pauses, seeks or tracks narration/progress. | must |
| FR-6 | Preserve narration and read-along behavior on Story Page 3: auto-play only after first unlock with Sound on, Listen/Pause/Resume/Replay/Sound controls, word highlighting, hidden-tab pause, error status, route-change stop/reset, and visible HTML read-aloud copy; production art must not obscure, replace or intercept panel copy/controls. | must |
| FR-7 | Keep Story Page 3 accessible and responsive at tablet landscape/portrait and existing phone viewports: zero serious/critical axe violations in normal and calm states plus hotspot/narration states, visible focus, logical reading/tab order, no horizontal overflow or overlapping controls, 64 px targets, contrast and non-color-only cues, reduced-motion equivalence, and decorative SVG hidden from assistive tech. | must |
| FR-8 | Keep the production spread within performance and offline budgets: JS ≤100 KB gzip, CSS ≤30 KB gzip, production page ≤600 KB raw SVG and ≤1,500 SVG elements/DOM nodes with ≤6 animated groups, no new runtime dependency, no external/runtime network requests, existing shell-only precache unchanged, and new-code coverage ≥80%. | must |
| FR-9 | Add/update deterministic automated visual baselines and E2E coverage for the production Page 3 states, and produce a Page 3 fidelity-checklist review record covering style, layers, motion/calm equivalence, hotspot cue/response, accessibility, performance and deviations. Update `docs/reader-shell.md`, `docs/art/art-kit.md`, `docs/art/asset-conventions.md`, `docs/art/style-bible.md`, `docs/art/fidelity-checklist.md`, `README.md` and `conductor/tech-stack.md` wherever behavior/architecture changed. Final whole-book art approval remains a human gate and RM-13 responsibility. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Performance and bundle discipline: stay within the project's JS/CSS gzip budgets; keep production SVG inline without runtime fetch; respect art-kit per-page source, element, animated-group and filter limits; avoid measured jank on tablet viewports. |
| NFR-2 | Accessibility and inclusive motion: meet the project's WCAG 2.2 AA baseline, zero serious/critical axe findings, ≥64 px targets, visible focus, keyboard operability, non-color-only cues, and calm/reduced-motion equivalence with no time pressure. |
| NFR-3 | Offline, privacy and dependency discipline: no new runtime dependency, no analytics/accounts, no third-party or external asset requests, unchanged shell-only precache behavior, and no new storage keys or narration audio precaching. |
| NFR-4 | Architecture and token discipline: production scenes are typed/data-driven from kit metadata and reusable by later spreads; preserve stage/overlay separation and placeholder fallback; production scene components obey token-only color and no raster/`<text>` rules while kit source fallbacks remain in the validated kit layer; discipline tests are deliberately narrowed only for approved production modules. |
| NFR-5 | Motion robustness and determinism: animations use only transform/opacity, suspend/settle on calm or hidden tab, clean up on route change/destroy, never rely on timing races; tests freeze motion and audio deterministically; calm toggle mid-motion leaves a stable static composition. |
| NFR-6 | Verification completeness: `pnpm verify:full` passes with Chromium and WebKit E2E/axe and visual baselines; new-code coverage ≥80%; docs checks pass; evidence is recorded in the track verification folder. |
| NFR-7 | Documentation accuracy: docs describe the production Page 3 slice, any new kit parts and the reusable scene pattern without claiming all spreads are final production art. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Story Page 3 renders a complete production kit scene in the correct layer order and beat-map composition; all referenced kit parts validate (`pnpm validate:assets`), use token colors only, contain no rasters/`<text>`, and any added parts are covered by kit catalog/schema/validator/optimizer/gallery tests. | FR-1 |
| AC-2 | Only `/stories/tortoise-and-hare/page-3` (and its alias/deep link) renders production art; other pages/views keep placeholder stages; the scene is inline in the bundle with zero runtime SVG/asset requests and no new precache entry; history/reload/route navigation and fallback behavior pass. | FR-2 |
| AC-3 | Production layers respond to the existing pointer/ambient parallax contract and page transitions; calm mode and live reduced-motion changes remove motion and show the approved static equivalents; hidden-tab and route-change suspension/cleanup pass unit and E2E checks. | FR-3 |
| AC-4 | Page 3 rig motion is observable in normal mode (pivot-driven gestures on the selected page only), uses transform/opacity tokens, has calm held-pose equivalents, repeats cleanly without drift/overlap, and leaves the scene stable after settle/teardown. | FR-4 |
| AC-5 | The Page 3 daisy hotspot cue/response is visually anchored to the production daisies; activating by click/tap/keyboard shows the production response, repeats safely, preserves caption/accessible label/live status, respects Sound off/on, ignores swipe start on the hotspot, and renders the calm equivalent in calm mode. | FR-5 |
| AC-6 | On Page 3, narration controls, word highlighting, auto-play-after-unlock, hidden-tab pause, error status, Sound persistence, and read-aloud text remain visible and functional over production art; narration is not disrupted by hotspot taps. | FR-6 |
| AC-7 | Chromium and WebKit E2E/axe checks pass for Page 3 at 1280×800, 1024×768 and 390×844 in normal and calm states plus hotspot and narration states; zero serious/critical axe violations, no overflow/overlap, focus order and 64 px targets verified. | FR-7 |
| AC-8 | Build output remains ≤100 KB gzip JS and ≤30 KB gzip CSS; Page 3 scene stays within raw SVG/element/animated-group budgets; coverage is ≥80% for new code; no new dependency, no external requests, precache stays shell-only, and `pnpm verify:full` passes. | FR-8 |
| AC-9 | Deterministic visual baselines cover the production Page 3 normal/calm/hotspot states, remaining baselines are unchanged, the fidelity-checklist review record is committed, docs/README/tech-stack are updated accurately, and `pnpm verify:full` plus docs checks pass. | FR-9 |

## Edge Cases

- Deep link/reload directly to Page 3, route alias, browser back/forward, or progress restore to Page 3.
- Navigating away or toggling calm while rig motion, hotspot response or narration highlight is active; returning to Page 3 resets cleanly.
- Rapid repeated hotspot activation before a prior response settles; activation while narration is playing/paused/ended/error; activation with Sound off or unavailable audio.
- System reduced-motion setting changes live; in-app calm toggle overrides the current motion state; hidden tab during playback/motion.
- Narrow phone and tablet portrait/landscape layouts with long read-aloud/hotspot caption text; browser zoom/text scaling; focus traversal across overlay, hotspot and controls.
- New kit parts missing required metadata or gallery/validator coverage; optimizer changes altering SVG structure; budget pressure near JS/CSS gzip limits.
- Offline/after-first-load navigation to Page 3 remains functional with no runtime asset fetch.
- Placeholder pages remain visually unchanged by the production scene integration.
- Visual runner determinism when rig motion/parallax/hotspot response is frozen.

## Dependencies

- **Tracks:** `20261216-modular-svg-art-kit`, `20261216-book-schema-fixture-story`, `20261216-reader-shell`, `20261216-kokoro-narration-pipeline`, `20261216-audio-controller-readaloud`, `20261216-motion-parallax-calm-mode`, `20261217-tap-to-discover-hotspot-system` (all completed/merged).
- **External:** none; uses existing local kit sources, Motion `15.0.3`, Svelte, Zod and test tooling already installed.

## Open Questions & Assumptions

- **Assumption:** Story Page 3 is the chosen production spread; all other pages, cover, end and library remain placeholder until RM-13.
- **Assumption:** Production kit SVGs are imported/composed inline in the app bundle; no runtime fetch, new asset type or precache expansion. If bundle budgets tighten, optimize composition/part selection rather than adding network loading.
- **Assumption:** New kit parts are permitted only if needed for Page 3 (for example notes/motion trail/petal accents) and must update the kit inventory, validator, optimizer, gallery and tests; no unvalidated ad-hoc art files.
- **Assumption:** Gentle production rig motion for Page 3 is in scope using kit pivot metadata and the existing Motion runtime/tokens; no new animation library or general rig system beyond Page 3's needs unless required for reuse by RM-13.
- **Assumption:** Tablet proof is automated via Chromium+WebKit viewports plus PR preview; real iPad QA stays RM-19, and human merge review provides art-direction approval for this slice while whole-book art sign-off stays RM-13.
- **Assumption:** Existing manifest `readAloud`/`tapMoment` copy and narration timings are unchanged; RM-12 does not add SFX/music or narration precaching.

## References

- `conductor/roadmap.md` — RM-12
- `docs/art/style-bible.md` — Page 3 beat map, scene stack and calm motion rules
- `docs/art/art-kit.md`, `docs/art/asset-conventions.md`, `docs/art/fidelity-checklist.md`
- `docs/reader-shell.md` — reader extension points and accessibility/visual contracts
- `src/lib/art/kits/tortoise-and-hare/` — validated shelf kit
- `src/components/reader/ReaderStage.svelte`, `src/components/reader/StoryPageView.svelte`, `src/components/reader/ReaderHotspots.svelte`
- `stories/tortoise-and-hare/book.json` — `page-3` and `page-3-tap`
