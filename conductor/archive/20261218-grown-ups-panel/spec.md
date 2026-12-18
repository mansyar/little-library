# Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add a quiet, dedicated `/grown-ups` page to Little Library that gives parents,
carers and teachers honest, plain-language information about the stories and
the app: story credits and public-domain source, a clear synthetic-narration
disclosure, a local-only privacy note, and a structured licence ledger. Quiet
`For grown-ups` links on the Library, Cover and End views lead to the page
without adding adult UI to Story Pages; the page has no external links, makes
no network calls, introduces no storage or runtime dependencies, works offline
from the existing shell precache, and stays in sync with repository docs
through automated checks.

## Problem / Motivation

Little Library already ships production art, narration, calm motion, hotspots
and story credits, while privacy, synthetic narration and licence facts live
mostly in developer-facing files (`LICENSE`, `docs/dependency-licenses.md`,
`docs/audio/narration.md`, story manifests and narration manifests). Grown-ups
should be able to understand who made the story, that the voice is synthetic
computer speech, what data stays on the device, and which third-party
tools/assets are involved without reading the repository. Without a dedicated
grown-up page, the product's honesty and privacy promises remain hidden, and
licence/version drift between code and documentation goes unnoticed.

## Goals & Success Metrics

- **Goal:** Give grown-ups a calm, readable, offline-capable page with accurate
  credits, synthetic-narration disclosure, privacy note and full structured
  licence ledger reachable from Library, Cover and End views.
- **Metric:** `/grown-ups` renders all required sections from structured data,
  passes Chromium + WebKit axe checks with zero serious/critical violations,
  keyboard/target/reflow/offline checks, new visual baseline(s), and
  `pnpm verify:full`.
- **Goal:** Keep facts truthful and synchronised with repository documentation.
- **Metric:** Unit/docs checks fail when ledger entries, dependency versions or
  licences, font licence records, narration voice/model disclosure or privacy
  storage-key statements drift; `docs/grown-ups.md` documents the update path.
- **Goal:** Preserve the quiet child reading flow and the existing PWA budgets.
- **Metric:** Story Pages gain no new adult controls; JS remains ≤100 KB gzip,
  CSS ≤30 KB gzip, precache glob/entries unchanged except embedded app shell,
  and no runtime dependency, storage key, network request or external link is
  added.

## Scope

### In Scope

- A dedicated canonical `/grown-ups` route integrated into the existing route
  parser/history/document-title/a11y flow, reachable by direct URL, browser
  navigation and quiet links on Library, Cover and End views.
- Quiet `For grown-ups` entry links in Library, Cover and End overlays/topbars
  using centralized `UI_STRINGS` copy, 64 px+ targets and visible focus; no
  Story Page or not-found additions.
- Grown-ups page sections: story credits and public-domain source from story
  manifests; synthetic narration disclosure from narration/repository facts;
  plain-language privacy note including local storage keys; full structured
  licence ledger for app code, runtime dependencies, fonts, story/art assets,
  narration and local-only build tools.
- A single structured TypeScript ledger/data source rendered safely as text
  with no clickable external links, plus automated sync checks against repo
  docs/manifests/`LICENSE`.
- Styling using existing design tokens, responsive/tablet/phone layout,
  offline precache compatibility, axe/keyboard tests, visual baselines, unit
  tests and documentation updates.

### Out of Scope

- Clickable external links, third-party embeds, remote content fetches or any
  runtime network calls.
- Accounts, analytics, consent banners, cookie settings, telemetry or storage
  changes; the page only explains existing local storage keys.
- Moving or duplicating the full developer ledger away from
  `docs/dependency-licenses.md`; repo docs remain the detailed source and the
  page renders the structured app ledger/check syncs them.
- Narration voice selection or regeneration, audio asset generation/ducking
  (RM-14), PWA install/privacy/CSP changes (RM-16), accessibility remediation
  beyond this page's own conformance (RM-17), or whole-book art changes.
- Build-time version/commit metadata, release notes, owner contact form or
  external portfolio links.
- Changes to story manifests/content schema, reader progress or child-facing
  Story Page controls.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Add a canonical `/grown-ups` route (`ReaderRoute.kind` `grown-ups`, matching `ReaderHistoryState`, document title, landmarks and history) that renders the grown-ups page with a Back to library link, works on direct load/deep link/offline shell, pushes history consistently and stops active narration when leaving a story view. | must |
| FR-2 | Render a quiet, clearly labelled `For grown-ups` link to `/grown-ups` in the Library, Cover and End views only, through `UI_STRINGS` copy, with 64 px+ target and visible focus; do not add it to Story Pages or not-found, and preserve existing child controls/navigation/swipe/gesture behavior. | must |
| FR-3 | Render story credits and source/provenance on the grown-ups page from validated story manifests (story title, credit, source fable, attribution, publicDomain status), with the existing story copy as the single source of truth and a graceful zero-story state. | must |
| FR-4 | Render a plain-language synthetic-narration disclosure stating that narration is computer-generated (Kokoro TTS, generated locally), naming the provisional voice/model status truthfully (`af_heart`, human listening approval pending while unresolved), and clearly distinguishing synthetic speech from human recording. | must |
| FR-5 | Render a plain-language privacy note explaining no accounts, ads, tracking/analytics, third-party runtime calls or server-side data collection; describe local browser storage (at least progress `little-library.reader.progress`, Sound `little-library.reader.sound`, and calm preference `little-library.motion.calm.v1`), that it remains on device, and how clearing site data resets it. | must |
| FR-6 | Provide one typed structured licence-ledger source rendered on the page as accessible text/lists (no clickable external links) covering app code (MIT, © 2026 mansyar), bundled runtime dependencies and versions (Motion, Svelte, Zod and licences), bundled fonts (Andika/Fredoka OFL 1.1), story/art provenance, narration model/clips provenance, and local-only build tools/generated audio notes; entries identify name, version/scope, licence/provenance and distribution status. | must |
| FR-7 | Add automated sync checks that compare the structured ledger/disclosure/privacy data with repository sources (`docs/dependency-licenses.md`, `LICENSE`, `docs/audio/narration.md`, story book/narration manifests, font/licence records and local build-tool docs) so versions, licences, voice/model status, source attribution and storage-key statements fail tests when drifted; document the update path in `docs/grown-ups.md` and sync reader/product/licence docs. | must |
| FR-8 | Make the grown-ups page accessible, responsive, static/calm and offline-safe: semantic headings/landmarks/lists, logical keyboard/tab order, visible focus, 4.5:1 text contrast, ≥64 px interactive targets, 200% zoom/reflow without horizontal overflow at `1280×800`, `1024×768` and `390×844`, zero serious/critical axe violations in Chromium and WebKit, no animations that require a calm variant (or fully static reduced-motion presentation), all content rendered as text without raw HTML injection, and no external links/requests/storage writes. | must |
| FR-9 | Add unit, Chromium/WebKit E2E/axe, offline and visual coverage for `/grown-ups` and entry links, plus verify unchanged JS/CSS gzip budgets, unchanged precache glob, no new runtime dependency/storage key/network call, and existing child reading flows remain green. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Accessibility meets WCAG 2.2 AA for the page: semantic structure, heading hierarchy, list/definition semantics where useful, visible focus, keyboard operation, readable line length, 4.5:1 body/link contrast, ≥64 px targets, no color-only cues, and 200% zoom/reflow without horizontal overflow. |
| NFR-2 | Preserve budgets and offline model: JS ≤100 KB gzip, CSS ≤30 KB gzip, existing 14-entry shell precache glob unchanged (no new external/precache requests), page loads offline by direct URL after first load, and no new runtime dependency, scheduler, fetch, font or image asset is added. |
| NFR-3 | Privacy and security by default: no accounts, ads, tracking, analytics, cookies, external links, third-party runtime requests or new localStorage keys; story/ledger text is escaped/rendered as text; no `{@html}` or unsafe injection; no secrets/credentials. |
| NFR-4 | Content accuracy and maintainability: all ledger/disclosure/privacy content is deterministic and driven by one structured source; docs-sync checks cover versions/licences/voice/model/storage keys; copy stays plain-language and truthful when status changes (including future narration voice approval or RM-14 audio landing). |
| NFR-5 | Responsive visual quality: tablet landscape is primary; layout remains readable with no overflow at `1280×800`, `1024×768` and `390×844`, both normal and reduced-motion/calm states; deterministic Chromium visual baseline(s) added under the existing policy without inflating other baselines unnecessarily. |
| NFR-6 | Verification and coverage: ≥80% coverage on new code; unit tests for schema/ledger/sync/router/copy; Chromium + WebKit E2E/axe/offline tests; `pnpm verify:full` passes before PR; `pnpm check:docs` passes with synced docs. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Direct and in-app navigation to `/grown-ups` renders the page with expected document title/landmarks/Back to library, handles history back/forward, stops any active narration on route change, and works offline via the existing shell. | FR-1 |
| AC-2 | Library, Cover and End each expose one quiet `For grown-ups` link with accessible name, ≥64 px hit target and visible focus; Story Pages and not-found do not add one; child navigation/swipe/gesture tests remain green. | FR-2 |
| AC-3 | Story title, credit, source fable, attribution and public-domain status shown on `/grown-ups` match the validated story manifest; zero-story state renders cleanly without errors. | FR-3 |
| AC-4 | Synthetic-narration disclosure clearly states computer-generated Kokoro speech, provisional `af_heart` voice and pending human listening approval while unresolved, and sync tests fail if narration docs/status drift. | FR-4 |
| AC-5 | Privacy note enumerates no accounts/ads/tracking/third-party runtime calls/server collection and names the existing local storage keys; sync checks fail if storage keys or privacy statements drift. | FR-5 |
| AC-6 | The rendered licence ledger covers all required categories/entries from the structured source (app code, runtime deps, fonts, story/art, narration, local-only tools/generated audio) with versions/licences/provenance/distribution status, no clickable external links, and passes accessible-list semantics. | FR-6 |
| AC-7 | Automated ledger/disclosure/privacy/docs sync tests detect deliberate version/licence/voice/storage drift; `docs/grown-ups.md`, `docs/dependency-licenses.md`, `docs/reader-shell.md`, `README.md`, product docs and `check:docs` are consistent. | FR-7 |
| AC-8 | Chromium and WebKit axe checks report zero serious/critical violations on `/grown-ups` (normal and reduced motion); keyboard/tab order, focus visibility, 4.5:1 contrast, 200% zoom/reflow and ≥64 px targets pass at tablet/phone viewports. | FR-8 |
| AC-9 | E2E/offline/visual checks pass for `/grown-ups` and entry links; JS ≤100 KB gzip and CSS ≤30 KB gzip; precache entries/glob unchanged; no new runtime dependency, storage key or network call; `pnpm verify:full` passes. | FR-9 |

## Edge Cases

- Empty library (no valid stories): grown-ups page still renders app-level narration/privacy/licence sections with a clear no-stories credit note.
- Story missing optional source/narration fields or story uses fallback placeholder: page renders available facts safely without crashing or inventing missing provenance.
- Long licence names/notes and narrow phone width: text wraps without clipping/horizontal scroll; lists remain readable at 200% zoom.
- Direct `/grown-ups` load, offline deep link after first load, refresh, trailing slash/query/hash handling, and browser Back/Forward.
- Navigating from Cover/End while narration is playing/paused: route change stops narration, clears highlight and writes no progress; returning to story keeps existing progress behavior.
- localStorage disabled/throwing: page renders unaffected; privacy note explains on-device storage without depending on storage access.
- Reduced motion/OS calm preference: page is static/no required motion; calm overrides do not hide content.
- Future drift: narration voice changes, dependency version/licence changes, storage key changes, RM-14 audio tooling/docs updates, or additional stories; sync tests surface needed ledger/docs updates.
- Content containing quotes/apostrophes/HTML-like text from manifests renders as plain text, never markup.

## Dependencies

- **Tracks:** `20261216-fable-selection-manuscript`, `20261216-reader-shell`, `20261216-kokoro-narration-pipeline`, `20261218-production-book-art`
- **External:** none (no external links, network calls, credentials or new runtime dependencies)

## Open Questions & Assumptions

- **Question:** Should the page expose an owner/contact or portfolio link?
  **Assumption:** No external links; user selected full structured ledger with no external links.
- **Question:** Should build version/commit metadata be displayed?
  **Assumption:** No build-time version/commit display; reproducible static content from repo data.
- **Question:** Will RM-14 add generated ambience/music assets/tools while this track runs?
  **Assumption:** Ledger includes local build-time tooling/generated-audio provenance categories and an update path; sync checks cover current repo state and can absorb RM-14 docs entries without restructuring the page.
- **Assumption:** `For grown-ups` link placement is Library, Cover and End only; Story Pages stay free of additional adult UI.
- **Assumption:** Narration voice remains provisional `af_heart` pending human listening approval; the disclosure must truthfully state that status and be updated when approved/changed.
- **Assumption:** Dedicated `/grown-ups` page is static text/lists with existing token styling; no reader stage scene, audio, calm toggle or progress state is needed there.

## References

- `conductor/roadmap.md` (RM-15)
- `conductor/product.md` and `conductor/product-guidelines.md` (privacy, grown-up info, legal/licence principles)
- `docs/dependency-licenses.md`, `LICENSE`, `public/fonts/licenses/*`
- `docs/audio/narration.md`, `stories/tortoise-and-hare/book.json`, `stories/tortoise-and-hare/narration.json`
- `docs/reader-shell.md`, `src/App.svelte`, `src/lib/reader/routes.ts`, `src/lib/ui-strings.ts`
- `src/components/reader/{LibraryView,CoverView,EndView,ReaderCalmToggle}.svelte`
- `src/styles/reader.css`, `src/styles/tokens.css`, `tests/e2e/reader-accessibility.spec.ts`
