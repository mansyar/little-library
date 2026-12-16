# Build the library entry screen and reader shell with SVG stage, typography, routing, page navigation, and local state restore - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Replace the scaffold's minimal start screen with Little Library's first real reader surface: a library-first, tablet-landscape reader shell for *The Sunny Meadow Race*. The root route is a warm sunlit reading-nook library where the child picks a book; choosing the book opens its cover, and the reader moves through the ten manifest pages (cover, Story Pages 1-8, end) with HTML typography, correct routes, browser history, touch/keyboard/swipe navigation, and local progress restore. All art in this track is polished, token-driven placeholder SVG; production kit spreads, narration playback, hotspots, parallax, and page transitions remain later tracks.

## Problem / Motivation

Today the app renders only a branded start screen. The validated `book.json` manifest, styled art tokens, and 32 narration clips exist but are not reachable from the app, so no child or grown-up can open the book, read a page, or see the story's typography and illustration stage. The entry point should already be a library where a reader chooses a book, establishing a reusable single-story library pattern for future Little Library stories without building catalog management. Without this shell, later narration, motion, hotspot, and spread tracks have no reader surface to extend.

## Goals & Success Metrics

- **Goal:** A child or grown-up can open the app at the library, choose *The Sunny Meadow Race*, open the cover, start the story, move through all ten pages, finish at the end page, read again, and return to the library using touch, keyboard, swipe, or browser navigation.
- **Metric:** Playwright journeys pass in Chromium and WebKit from `/` through the end page and back; deep links and refresh work; corrupted or missing saved state never blocks reading; axe reports zero serious/critical issues on library, cover, story, end, and not-found screens.
- **Goal:** The library is genuinely shelf-ready, not a hard-coded single-book mock.
- **Metric:** Unit tests prove valid manifests discovered under `stories/` render deterministically, invalid manifests are excluded safely, and adding a valid second manifest needs no UI code change.
- **Goal:** Preserve the project's quality bar and budgets on the new first screen.
- **Metric:** `pnpm verify:full` passes with Chromium visual baselines for library, cover, a story page, and end page; production JS stays at or below 100 KB gzip and CSS at or below 30 KB gzip excluding fonts/icons; zero third-party runtime requests and zero console errors.

## Scope

### In Scope

- Library first screen at `/` following the approved sunlit reading-nook concept: paper-cream wall, diagonal morning sunbeam, honey-oak shelf, terracotta plant, face-out featured book with placeholder cover art, wooden bookend/quiet space for future books, terracotta Open action. The nook scene is polished inline token-driven SVG; wordmark, title, and actions are accessible HTML overlays. The Nano Banana concept image is a design reference only and is not committed, shipped, or referenced by the app.
- Automatic discovery of valid story manifests under `stories/*/book.json`, validated with `BookManifestSchema`, producing a library list and book cards with title, subtitle, and a face-out placeholder cover.
- Book cover at `/stories/:storyId` with title, tagline, and credit from the manifest, primary "Start story" action, and a secondary "Continue reading" action when valid non-cover progress exists.
- Story Pages 1-8 at `/stories/:storyId/page-1` through `/stories/:storyId/page-8` with page-specific polished token-SVG placeholder stage, full `readAloud` text in an HTML overlay, page indicator, Back/Next controls, and correct first/last page boundaries.
- End page at `/stories/:storyId/end` with the closing line, separate moral callout, credit, "Read again" action (returns to cover and clears saved progress), and "Back to library" action.
- Path-based History API routing with canonical URLs, `/stories/:storyId/cover` normalization to the cover route, friendly not-found screen for unknown story/page/paths, browser Back/Forward support, and deep-link/refresh support through the existing SPA fallback and production service worker.
- Navigation inputs: large touch controls (64 px+), keyboard ArrowLeft/ArrowRight mirroring Back/Next, horizontal swipe on the stage, and native anchors as the progressive base. Focus moves to the page heading/main landmark after client-side navigation and document titles reflect the current view. No auto-advance.
- Versioned local progress restore in `localStorage`, Continue reading eligibility, safe handling of corrupt/unavailable storage, and clearing progress on Read again. Sound preference persistence is deferred to RM-9 with the audio controls.
- Centralised UI strings and self-hosted Fredoka/Andika typography through design tokens; read-aloud text stays readable at tablet landscape with 4.5:1 body contrast.
- Replace the starter start screen and its start-screen-only tests/visual baseline with the library-first reader shell; update PWA/offline and production artifact tests to cover the new routes and bundle.
- Documentation sync: new reader-shell reference, README, `conductor/product.md`, `conductor/product-guidelines.md`, and `conductor/tech-stack.md` aligned with the library-first entry screen and reader behavior.

### Out of Scope

- Narration playback, AudioController, Sound toggle, pause/replay, read-along highlighting, and audio unlock (RM-9).
- Parallax depth, page transitions, Motion library installation, ambient motion system, calm-mode switch, and tilt parallax (RM-10 and later).
- Tap-to-discover hotspots, idle hints, and multi-sensory tap responses (RM-11).
- Production final spreads, scene composition from the 32-part art kit, bespoke page art, and final art approval (RM-12/RM-13). No production kit imports in this track.
- Sound preference persistence (RM-9), audio preloading/caching scope, and full PWA install/update UX (RM-16).
- The For grown-ups panel and full credits/privacy overlay (RM-15).
- Multi-book catalog management, search, filtering, accounts, cloud sync, analytics, branching stories, or localisation.
- Spelling checks, external-link checking, and RM-1 doctor drift changes (separate docs/quality chore where applicable).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The root route `/` renders the library entry screen: an accessible HTML "Little Library" wordmark and one face-out book card per valid story, over a polished sunlit reading-nook placeholder composition built from inline token-driven SVG (paper wall, sunbeam, shelf, plant, bookend/future shelf space). No raster assets and no baked text in SVG. | must |
| FR-2 | The library discovers story manifests eagerly from `stories/*/book.json` at build time, validates each with `BookManifestSchema`, exposes a deterministic list sorted by title then id, and excludes invalid manifests without crashing. A valid new story manifest appears without UI code changes; an empty library shows a friendly empty state with a link/reload guidance instead of a blank screen. | must |
| FR-3 | Selecting a book card navigates client-side to `/stories/:storyId` and renders the cover: polished token-SVG placeholder stage with title, tagline, and credit from the manifest as HTML overlays, a primary "Start story" link/button to `/stories/:storyId/page-1`, and a secondary "Continue reading" action to the saved page when valid non-cover progress exists. | must |
| FR-4 | Story pages at `/stories/:storyId/page-1` through `page-8` render a page-specific polished token-SVG placeholder stage, the full `readAloud` text as an HTML overlay, a visible page indicator (for example "Page 3 of 8"), and Back/Next controls. On `page-1` Back targets the cover; on `page-8` Next targets the end page; intermediate pages target adjacent story pages. Direct deep links and refreshes to any valid page load the same view. | must |
| FR-5 | The end page at `/stories/:storyId/end` renders the closing portion of `readAloud` and the `moral` as a separate callout without duplicating the moral sentence, plus the credit, a primary "Read again" action to the cover that clears saved progress, and a "Back to library" link to `/`. | must |
| FR-6 | Navigation is available through native link-based controls (64 px+ targets, visible focus), keyboard ArrowLeft/ArrowRight mirroring Back/Next (ignoring modifier combinations), and a horizontal swipe on the stage (about 48 px threshold, clearly horizontal gestures only, never hijacking vertical scroll or control activation). After client-side page changes, focus moves to the destination heading/main content and the document title plus an accessible page context reflect the new view. | must |
| FR-7 | Routing uses canonical path routes (`/`, `/stories/:storyId`, `/stories/:storyId/page-1`..`page-8`, `/stories/:storyId/end`) via the History API without full reloads. `/stories/:storyId/cover` normalizes to `/stories/:storyId`; trailing slashes normalize. Unknown story IDs, page IDs, malformed paths, and unknown top-level routes render a friendly not-found view with a "Back to library" link. Browser Back/Forward retrace visited routes; no hash routing. | must |
| FR-8 | Reader progress is stored locally under a versioned `localStorage` schema as the last page per story id. Entering a valid story page or end page records it; visiting the library or cover does not erase existing progress; "Read again" clears it. "Continue reading" appears only when the stored page is valid for that story and is not `cover`. Corrupt JSON, wrong versions/types, invalid page ids, storage unavailability, or quota errors fall back safely without throwing or blocking reading. | must |
| FR-9 | UI copy is centralised in a typed strings module (wordmark, Open, Start story, Continue reading, Back, Next, Read again, Back to library, page indicator, not-found and empty-state text) and story copy comes only from the validated manifest. Typography uses the existing self-hosted Fredoka/Andika tokens: display for wordmark/title, body for read-aloud text, generous leading, 4.5:1 body contrast, no third-party fonts or network requests. | must |
| FR-10 | The existing scaffold start screen is retired from the app: `App.svelte` renders the library-first reader shell for all routes, and start-screen-only copy/components/tests/visual baseline are removed or replaced. Dynamic document titles describe the library, story title, page, end, or not-found view. | must |
| FR-11 | Documentation is updated: a reader-shell reference documents the route map, library discovery, progress storage key/schema, placeholder art status, and extension points for RM-9/RM-10/RM-11; README, `conductor/product.md`, `conductor/product-guidelines.md`, and `conductor/tech-stack.md` reflect the library-first entry screen and reader shell, including revised wording that a shelf-ready single-story library is in scope while multi-book catalog management remains out of scope. | should |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | WCAG 2.2 AA for the reader shell: semantic landmarks/headings, screen-reader names/roles, 64 px+ touch targets, visible keyboard focus, full keyboard operation, no colour-only cues, 4.5:1 body text contrast, meaningful alt/aria treatment for decorative placeholder SVG, and axe zero serious/critical on library, cover, story, end, and not-found views. |
| NFR-2 | Performance and bundle budgets: production JS ≤ 100 KB gzip and CSS ≤ 30 KB gzip excluding fonts/icons; no new runtime dependency beyond the already-pinned `zod` (no Motion or animation library in this track); layouts stable without heavy filters, live blur, or raster images; smooth on a 1280×800 tablet viewport. |
| NFR-3 | Privacy, offline and same-origin: zero third-party runtime requests, analytics, cookies, or external fonts; all new route and UI assets are part of the static build and work offline after first load through the existing precache; production deep links work through the Workers SPA fallback. |
| NFR-4 | Type safety and maintainability: strict TypeScript/Svelte; routing, library discovery, progress persistence, and page-copy helpers live in pure testable modules with unit tests; story manifests are never duplicated into app copy; 80% coverage gate on new/changed code. |
| NFR-5 | Art discipline: all shell art is inline SVG or CSS using design/art tokens (no raw palette hex in components, no raster files, no text inside SVG); placeholder compositions keep focal elements within the 1600×1000 stage's 4:3 safe zone and remain clearly placeholder-quality, never importing the production art kit or claiming final art approval. |
| NFR-6 | Cross-browser and responsive verification: Playwright E2E on Chromium and WebKit; deterministic Chromium visual snapshots for library, cover, story page, and end page at 1280×800 using the documented Linux-canonical baseline process and existing tolerance; no horizontal overflow at 1280×800, 1024×768, and 390×844; tablet landscape is primary and phone portrait is a scrollable best-effort fallback. |
| NFR-7 | Discoverability and story reuse: adding a valid `stories/<story-id>/book.json` (with manuscript) is enough for the library to list and open it through cover, story pages, and end with placeholder stage art; invalid manifests fail safely and are reported by workspace tests/validation rather than breaking the app. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Loading `/` shows the "Little Library" library reading-nook screen with the featured *The Sunny Meadow Race* book card (title and subtitle from `book.json`), a single "Open" action, polished token-SVG placeholder art, no raster images, no third-party requests, and no console errors. | FR-1, FR-9, NFR-3, NFR-5 |
| AC-2 | Library unit tests show valid manifests are discovered and sorted deterministically, a valid added story appears without UI changes, invalid manifests are excluded, and an empty library renders a friendly empty state. | FR-2, NFR-7 |
| AC-3 | Selecting the book navigates client-side to `/stories/tortoise-and-hare`, rendering the cover with title, tagline, credit from the manifest, placeholder stage, and "Start story"; no full page reload occurs. | FR-3, FR-7 |
| AC-4 | Starting from the cover and pressing Next/ArrowRight/swiping moves through Story Pages 1-8 to the end page; every story page shows its exact `readAloud` text and "Page N of 8"; Back/ArrowLeft/swipe-right returns toward the cover; direct deep link and reload on `page-4` show the same page. | FR-4, FR-6, FR-7 |
| AC-5 | The end page shows the closing line and moral once each plus credit; "Read again" returns to the cover and clears saved progress; "Back to library" returns to `/`. | FR-5, FR-8 |
| AC-6 | Keyboard, swipe, buttons, and browser Back/Forward all navigate correctly; after client-side navigation focus lands on the new page heading/main content and the document title updates; vertical swipe/drag and control clicks do not accidentally navigate. | FR-6, FR-7, NFR-1 |
| AC-7 | Progress tests and an E2E journey show that after reaching `page-3`, returning to `/` then the cover shows "Continue reading" which resumes `page-3`; corrupt, outdated, invalid-page, or unavailable storage falls back safely with no Continue action. | FR-8, NFR-4 |
| AC-8 | Unknown story/page/malformed routes render the friendly not-found view with a "Back to library" link; `/stories/tortoise-and-hare/cover` and trailing slashes normalize to canonical routes; deep links refresh in the production build. | FR-7, NFR-3 |
| AC-9 | Playwright axe checks report zero serious/critical issues on library, cover, story, end, and not-found views; no horizontal overflow at 1280×800, 1024×768, and 390×844; all interactive controls are keyboard reachable with visible focus and 64 px+ targets. | NFR-1, NFR-6 |
| AC-10 | `pnpm verify:full` passes: format, lint, svelte-check, unit coverage ≥ 80% new code, asset/content validation, build budgets (JS ≤ 100 KB gzip, CSS ≤ 30 KB gzip excluding fonts/icons), E2E on Chromium and WebKit, and updated Linux-canonical Chromium visual baselines for library, cover, story page, and end page (old start-screen baseline removed). | NFR-2, NFR-4, NFR-6 |
| AC-11 | Docs and product artifacts are synced: `docs/reader-shell.md` documents routes/state/discovery/placeholder status; README and Conductor product/guidelines/tech-stack docs describe the library-first reader shell accurately with no stale "start screen only / no reader shell" claims and valid internal links. | FR-11 |

## Edge Cases

- Unknown story id, unknown page id (`page-9`, `foo`), empty path segments, trailing slashes, `/stories/:id/cover` alias, and unknown top-level routes all resolve deterministically or show not-found.
- No valid story manifests, invalid manifest JSON, manifest failing schema validation, or duplicate story ids never crash the library; invalid entries are excluded and an empty-state view remains usable.
- Saved progress pointing to a removed page/story, corrupt JSON, wrong schema version, wrong value types, storage disabled/throwing, or quota exceeded: ignore saved state, keep reading, and show no Continue action.
- Direct deep link to a story page on first load: page renders; browser Back returns to previous page or leaves the app without breaking; no audio is implied to play in this track.
- Rapid Next/Back, double activation, browser Back/Forward, and swipe starting on a control: single navigation per gesture/activation; no duplicate history entries or focus loss.
- Swipe that is mostly vertical or starts in the read-aloud/controls area does not navigate; keyboard shortcuts with Ctrl/Alt/Meta/Shift are ignored.
- Narrow portrait viewport (390×844) and 1024×768 4:3 landscape: readable text, no horizontal overflow, all controls reachable, stage art does not obscure HTML text (portrait may scroll vertically).
- Offline after first load: `/`, deep links, and navigation work from precache without network requests.
- Reduced motion: the shell has no required animated transitions; any incidental CSS transition is disabled under `prefers-reduced-motion: reduce`.

## Dependencies

- **Tracks:** `20261215-scaffold-pwa-foundation` (completed), `20261216-visual-style-bible` (completed) as prefilled by roadmap RM-7. Consumes merged outputs of `20261216-book-schema-fixture-story` (`src/lib/book/`, `stories/tortoise-and-hare/book.json` and manuscript) and follows the visual/asset conventions from `20261216-visual-style-bible`; the production art kit from `20261216-modular-svg-art-kit` is intentionally not imported in this track.
- **External:** none beyond local Node 24/pnpm 12 tooling, Playwright browsers, and the documented Playwright container for regenerating Linux-canonical visual baselines.

## Open Questions & Assumptions

- **Assumption:** The library-first screen replaces the scaffold start screen. Product wording that listed a "multi-book library" as a non-goal is clarified to allow a shelf-ready single-story library entry screen while still excluding multi-book catalog management, accounts, search, or filters; product docs are updated in this track.
- **Assumption:** The Nano Banana / Antigravity Hydrogen reading-nook image is a temporary design reference only; it is not committed, shipped, or used as a runtime asset. Production library and stage art are polished inline token-SVG placeholders, with final spreads deferred to RM-12/RM-13.
- **Assumption:** RM-7 persists last-page progress only. Sound preference persistence and all audio controls/playback arrive with RM-9; the progress schema is versioned so RM-9 can extend it.
- **Assumption:** No Motion dependency, page transitions, ambient loops, or calm-mode switch are added in RM-7; RM-10 owns the motion system. Standard instant route swaps and focus management ship now.
- **Assumption:** Phone portrait is a scrollable best-effort layout; tablet landscape 16:10/4:3 is the primary designed composition.
- **Assumption:** "Start story" always begins at `page-1` and overwrites progress as the reader advances; "Continue reading" is offered on the cover when a valid saved non-cover page exists; "Read again" clears progress and returns to the cover.
- **Assumption:** Internal docs link checking is handled by the parallel `20261216-docs-quality-guardrails` chore, not by RM-7.
- **Question:** None blocking; final header/heading labels beyond the agreed wording can be refined during visual review.

## References

- `conductor/roadmap.md` (RM-7)
- `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `conductor/workflow.md`
- `docs/content-schema.md`, `docs/art/style-bible.md`, `docs/art/asset-conventions.md`, `docs/art/fidelity-checklist.md`
- `stories/tortoise-and-hare/book.json`, `stories/tortoise-and-hare/manuscript.md`
- `src/lib/book/` (`BookManifestSchema`, types, helpers), `src/styles/tokens.css`, `src/styles/art-tokens.css`
- Concept mockup (temporary design reference, not committed): `C:\Users\Ansyar\AppData\Local\Temp\opencode\little-library-library-screen-concept.png`
