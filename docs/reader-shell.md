# Reader Shell Reference

**Status:** delivered in the `20261216-reader-shell` track (RM-7). Covers the library-first entry screen, the single-story reader shell, routing, local progress, placeholder stage art and current accessibility/offline behavior. The `20261216-audio-controller-readaloud` track (RM-9) delivers narration playback, read-along highlighting and Sound preference; production spreads and kit composition, motion and hotspots are later tracks.

Related docs: [README](../README.md) · [Content schema](./content-schema.md) · [Asset conventions](./art/asset-conventions.md) · [Narration audio](./audio/narration.md) · [Deployment](./deployment.md)

---

## 1. Route map and canonicalization

Routes are path-based (History API, no hash routing). `src/lib/reader/routes.ts` parses a pathname into a canonical `ReaderRoute`; `src/App.svelte` resolves it against the discovered library and renders one of five views.

| URL                                                      | View          | Notes                                                                             |
| -------------------------------------------------------- | ------------- | --------------------------------------------------------------------------------- |
| `/`                                                      | Library       | Sunlit reading-nook entry with one face-out card per valid story.                 |
| `/stories/:storyId`                                      | Cover         | Title, tagline, credit, `Start story`, and conditional `Continue reading`.        |
| `/stories/:storyId/cover`                                | Cover (alias) | Normalized to `/stories/:storyId`.                                                |
| `/stories/:storyId/page-1` .. `/stories/:storyId/page-8` | Story page    | One route per manifest story page; `Page N of 8`.                                 |
| `/stories/:storyId/end`                                  | End page      | Closing line, separate moral callout, credit, `Read again` and `Back to library`. |
| anything else                                            | Not found     | Friendly not-found view with a `Back to library` link.                            |

**Canonicalization rules** (from `normalizePathname`, `parseRoute`, `matchRouteInLibrary`, `needsCanonicalReplace`):

- Story ids must match `^[a-z0-9]+(?:-[a-z0-9]+)*$`; anything else is not-found.
- Trailing slashes are stripped (`/` stays `/`), and `/stories/:storyId/cover` becomes `/stories/:storyId` for valid story ids.
- Query strings and hashes are stripped during pathname normalization; the app routes by `window.location.pathname`. In-app link clicks with a hash or a different origin/target are left to the browser.
- Unknown story ids (for example `/stories/unknown-story`), unknown page ids (`page-9`, `foo`), extra/missing segments, and unknown top-level routes render the not-found view.
- On initial mount and on `popstate`, if the raw pathname differs from the route's canonical path, `replaceState` rewrites the address to the canonical path (never `pushState`).

**History and navigation:**

- Native anchors supply the progressive base: library cards, `Open`, `Start story`, `Continue reading`, `Back`, `Next`, `Read again`, `Back to library`.
- `App.svelte` intercepts same-origin, unmodified primary clicks (ignoring `defaultPrevented`, modifier keys, non-left buttons, `download`, non-`_self` targets, hash-only and cross-origin links), calls `pushRoute` (`history.pushState`) and completes the navigation without a full reload. Re-navigating to the current committed canonical href is ignored (not-found routes excepted).
- `popstate` re-parses the current pathname, canonicalizes if needed, saves page progress, moves focus to `#reader-main`, and renders the matching view. Browser Back/Forward therefore retrace visited routes.
- Deep links and reloads for any valid route work in development, `vite preview`, Workers SPA fallback (`assets.not_found_handling: "single-page-application"`), and the production service worker precache.

## 2. Library discovery and manifest flow

- `src/lib/reader/library.ts` eagerly globs the story manifests at build time with Vite using raw text imports:
  `import.meta.glob('../../../stories/*/book.json', { eager: true, query: '?raw', import: 'default' })`.
- Modules are processed in sorted source-path order (`localeCompare(..., 'en')`). Each module's raw JSON text is parsed inside a guarded `JSON.parse` and then validated with the strict `BookManifestSchema.safeParse` from `src/lib/book/`. Syntax errors and invalid manifests are excluded without throwing or breaking the build. If two valid manifests claim the same `id`, the first in source-path order wins.
- The resulting list is sorted deterministically by `title`, then by `id`, and exported as `LIBRARY_STORIES`. Adding a valid `stories/<story-id>/book.json` is enough for the story to appear in the library and open through cover, story pages and end with placeholder stage art — no UI code change is required. Workspace validation still reports invalid manifests.
- `LibraryView.svelte` renders one large card per story (cover placeholder, title and manifest subtitle/tagline, `Open` action); the cover SVG uses local snippet geometry with no shared per-card ids. When the library is empty it renders the friendly `.library-empty` panel with `UI_STRINGS.library.emptyHeading` / `emptyBody` ("No stories on the shelf yet…"), never a blank screen. A real Svelte SSR render with `stories={[]}` and a two-story render checking unique DOM ids are covered by unit tests.
- Story copy (title, subtitle, tagline, credit, page `readAloud`, end `moral`) comes only from the validated manifest. Shell copy lives in `src/lib/ui-strings.ts` (`UI_STRINGS`).

## 3. Views, placeholder art status and typography

All delivered shell art is **placeholder-quality inline token-driven SVG** authored inside `src/components/reader/**` and styled with `src/styles/reader.css`. It is not production kit art and does not claim final art approval.

- **Library reading nook** (`LibraryNook.svelte`, `viewBox="0 0 1600 1000"`): paper wall, morning sunbeam, honey-oak shelf, terracotta plant, quiet future shelf space; accessible HTML wordmark and story cards sit in overlays above it.
- **Face-out book cover placeholder** (`BookCoverArt.svelte`, `viewBox="0 0 600 800"`): abstract meadow shapes for library cards; title/subtitle come from HTML overlays.
- **Cover, story page and end stage** (`ReaderStage.svelte`, `viewBox="0 0 1600 1000"`, `preserveAspectRatio="xMidYMid slice"`): shared full-bleed stage with `cover`, numbered page 1–8, and `end` variants; focal shapes stay inside the centered 4:3 safe zone (approximately x 200–1400). All copy sits in HTML panels above the stage.
- **End page** renders the derived closing line plus the `moral` as a separate callout (derived by `deriveEndPageCopy` so the moral is not duplicated), the manifest credit, `Read again` and `Back to library`.
- **Not found** reuses the reading nook and shows the friendly not-found panel and `Back to library`.
- **Art discipline:** the shell has no raster `<img>`/data-URI images, no `<text>` inside SVG, no raw palette hex/`rgb()` colors in `App.svelte`, reader components or `reader.css`, and **no imports from `src/lib/art/**`** (the 32-part production kit). Decorative root SVGs are `aria-hidden="true" focusable="false"`; all art colors come from the `--art-*` and `--type-*`/layout tokens in `src/styles/tokens.css` and `src/styles/art-tokens.css`. `tests/unit/reader-shell-discipline.test.ts` enforces these rules.
- **Typography:** self-hosted Fredoka (display) and Andika (body) from `src/assets/fonts/` via `src/styles/fonts.css`; no external fonts or third-party requests.
- **Reduced motion:** the only shell animation is a slow gentle nook sunbeam opacity breath; `prefers-reduced-motion: reduce` disables it and disables control/card transitions and hover lifts.

## 4. Navigation, accessibility and responsive behavior

- **Cover actions:** `Start story` always targets `/stories/:storyId/page-1` and unlocks audio within the user gesture so the first story page auto-plays when Sound is on. `Continue reading` appears only when saved progress for that story is a valid non-cover page present in its manifest, and targets that saved page/end route. `Back to library` targets `/`.
- **Narration playback and controls:** the manifest-driven `AudioController` (`src/lib/reader/audio.ts`) wraps one native `HTMLAudioElement`, resolves per-sentence clips from `stories/<story-id>/narration.json` and never plays before a user gesture. `Start story` (story flow) or the explicit Listen button unlocks playback; cover and end offer explicit-only Listen. Once unlocked with Sound on, story pages auto-play on entry; cover and end never auto-play. Playback enters loading/playing/paused/ended/error states, exposes Listen, Pause/Resume and Replay through the `Read-aloud controls` group, and native Sound button (`Sound On`/`Sound Off`, `aria-pressed`). Pause holds the current sentence/word and Resume continues from it; Replay restarts the page from the first sentence and resets the highlight; clip end advances to the next sentence on the page and stops at page end without auto-advancing the page.
- **Read-along highlighting:** the story read-aloud paragraph renders sentence word tokens aligned to the narration manifest and marks the current word with a non-color-only cue (background, ink and underline styling from the art tokens) driven from audio timing events; highlight clears on stop/replay/reset and holds while paused. The controls and highlight expose accessible names/states and node-level narration axe checks cover idle, playing/highlighted, paused, muted and error states.
- **Sound preference and persistence:** Sound is on by default and stored in `localStorage` under key `little-library.reader.sound` with schema `{ "version": 1, "enabled": boolean }`; corrupted/invalid/wrong-version/throwing storage safely falls back to on. Turning Sound off mutes/stops active narration and blocks playback on reload without auto-starting on unmute or after reload; unmuting only re-enables the controls.
- **Navigation, visibility and failure UX:** route/page/story navigation, Back/Forward and `Read again` stop playback, clear the highlight and reset to the route's initial state; hiding the tab pauses playback and returning keeps it paused until the reader resumes. Missing, blocked or decode-failed clips show the calm status `Narration could not play right now. Tap Listen to try again.` in a `role="status"` element and allow retry via Listen, with no uncaught/page errors or unexpected console errors.
- **Story page controls:** `Back` on `page-1` targets the cover; `Next` on `page-8` targets the end page; intermediate pages target adjacent story pages. Native anchors with `tabindex="0"` keep sequential Tab behavior consistent in WebKit; controls meet the 64 px minimum target (`--layout-reader-action-min: 4rem`).
- **Keyboard:** on story pages only, `ArrowLeft` = Back and `ArrowRight` = Next. Modifier combinations (Ctrl/Meta/Alt/Shift), already-handled events, and editable targets (`input`, `textarea`, `select`, `contenteditable`) are ignored. Other views do not bind arrow keys.
- **Swipe:** pointer gestures on story pages resolve to a direction when horizontal travel is at least `48` px (`SWIPE_THRESHOLD_PX`) and greater than `1.5×` vertical travel (`SWIPE_HORIZONTAL_RATIO`); swipe left = Next, swipe right = Back. Gestures are ignored when they start on interactive controls/editable fields or inside `.reader-panel`, `.story-panel`, `.story-read-aloud` or `.story-controls`, and non-left mouse buttons or cancelled pointers are ignored. Vertical scroll and control activation are never hijacked; native drag on anchors is suppressed so swipes work consistently in Chromium and WebKit.
- **No auto-advance:** pages change only on reader action (link, keyboard, swipe, browser history).
- **`Read again`:** clears saved progress for the current story before navigating to its cover; it does not disturb other stories' entries.
- **Focus and titles:** after client-side navigation (links, keyboard, swipe, `popstate`) the document scrolls to top and focus moves to `<main id="reader-main" tabindex="-1">`; the view heading remains inside. Document titles are set per view from `UI_STRINGS.documentTitles`:
  - Library: `Little Library`
  - Cover: `<title> · Little Library`
  - Story page: `<title> · Page N of 8 · Little Library`
  - End: `<title> · The End · Little Library`
  - Not found: `Page not found · Little Library`
- **Accessibility baseline:** semantic landmarks/headings and region labels, visible focus outlines (`--art-ui-focus`, at least 3 px in tests), keyboard-operable controls, no colour-only cues, 4.5:1 body text, decorative SVG hidden from assistive tech. Playwright axe checks assert zero serious/critical violations on library, cover, story page, end and not-found views plus narration states (idle, playing/highlighted, paused, muted, error); narration controls expose accessible names and `aria-pressed`/disabled/busy states, and every interactive target stays at least 64 px square with visible focus.
- **Responsive:** tablet landscape is primary. Playwright checks no horizontal overflow and 64 px+ targets at `1280×800` (16:10), `1024×768` (4:3) and `390×844` (phone portrait). Below `767px`, the library cards stack in a scrollable flow and panels span the width; phone portrait is a best-effort fallback. Chromium (Linux-canonical) visual baselines cover library, cover, story page and end plus playing/highlighted and Sound-off narration states at `1280×800`.

## 5. Progress persistence

Implemented in `src/lib/reader/progress.ts` and wired in `App.svelte`.

- **Storage key:** `little-library.reader.progress` in `window.localStorage`.
- **Schema (version 1):**

```json
{
  "version": 1,
  "lastPageByStory": {
    "<storyId>": "page-1"
  }
}
```

`lastPageByStory` values are only `page-1`..`page-8` or `end`. `cover` is never stored.

- **Writes:** entering a valid story page or the end page records that page for the story (`recordReaderProgress`). Visiting the library or cover neither saves nor clears progress. `Start story` goes to `page-1`, which records `page-1` as the new last page. `Read again` clears only that story's entry (`clearReaderProgress`).
- **Continue eligibility:** `getContinueReadingTarget` requires the story to be in the library, the saved page id to be valid and non-cover, and that page to exist in the story's manifest; otherwise no `Continue reading` action is shown.
- **Safe fallbacks:** missing, corrupt JSON, wrong `version`, wrong types, invalid story ids, invalid page ids, unknown story ids, or entries whose page is missing from the manifest are ignored or dropped without throwing. `localStorage` access/write failures (disabled storage, security errors, quota) are caught: reads return empty progress and writes fail silently, leaving reading and navigation unaffected and showing no `Continue` action. No errors reach the console.
- **Scope:** only last-page progress is stored in this track (`little-library.reader.progress`). RM-9 narrative playback adds an independent versioned Sound preference key `little-library.reader.sound` (`{ "version": 1, "enabled": boolean }`, default on, safe fallback on invalid/corrupt/throwing storage) rather than changing the progress schema.

## 6. Placeholder art vs production kit, PWA and budgets

- **Production kit remains separate:** the 32-part `tortoise-and-hare` kit under `src/lib/art/kits/` and docs-only gallery are not imported by the app or shell, and remain absent from `dist/` and the PWA precache. Replacing placeholder stage compositions with kit-composed production spreads is future work (RM-12/RM-13).
- **PWA/offline:** `vite-plugin-pwa`/Workbox precaches the built app shell (`**/*.{js,css,html,woff2,txt}` plus the manifest icons); the service worker is registered in production only (dev registers nothing). A Chromium Playwright check confirms that after first load and offline switch, `/` and a deep link such as `/stories/tortoise-and-hare/page-4` load from the service worker and client-side Next/Back navigation continues to work. The precache glob is intentionally unchanged by RM-9: narration MP3s are not precached and production offline audio caching is deferred to RM-16 (precache scope/offline audio review), so the precache holds the app shell and fonts only.
- **Budgets:** shell production bundles must stay at or below **100 KB gzip JS** and **30 KB gzip CSS** (`tests/e2e/deploy-artifacts.spec.ts` measures all built JS/CSS in `dist/assets`). The pre-alpha build with narration is comfortably inside budget: about 64.1 KB gzip JS (65,630 bytes) and 4.0 KB gzip CSS (4,122 bytes), with a 14-entry app-shell precache (~327 KiB) and no narration MP3s; see the track verification evidence and `docs/deployment.md` for the current visual-baseline policy.

## 7. Extension points (not yet implemented)

The shell deliberately leaves clean seams for later roadmap tracks. RM-9 narration playback is delivered; the remaining features below do not exist yet.

- **RM-9 - narration playback, `AudioController`, read-along, Sound toggle (delivered):** `stories/<story-id>/narration.json` and `public/audio/<story-id>/*.mp3` drive the typed `AudioController` (`src/lib/reader/audio.ts`) and manifest/view-model helpers documented in [docs/audio/narration.md](./audio/narration.md); the UI renders `NarrationControls` with Listen/Pause/Resume, Replay and Sound (`Sound On`/`Sound Off`, `aria-pressed`), read-along tokens with active-word highlighting, centralised copy in `UI_STRINGS`, and the versioned `little-library.reader.sound` preference. Playback is gesture-unlocked (`Start story` or Listen), never auto-plays before gesture, stops/resets on navigation/history/`Read again`, pauses on hidden tabs, shows calm retryable fallback status on missing/blocked clips, and does not auto-advance pages at clip end. **RM-16 deferral:** production precache scope remains the unchanged app-shell glob and does not precache narration MP3s or ship offline audio caching; that work is deferred to RM-16.
- **RM-10 — motion, parallax, page transitions, calm-mode switch:** `ReaderStage.svelte` is the placeholder stage surface to replace with production kit-composed scenes, and `src/styles/reader.css` owns the only shell motion (nook beam breathe, hover/active transitions, `prefers-reduced-motion` overrides). The layer/cast/parallax contracts in [asset conventions](./art/asset-conventions.md) define future `data-layer`/`data-parallax`/pivot hooks; calm mode and Motion-based transitions would hook into the stage and viewer shell here. No Motion dependency, parallax, transitions or calm-mode switch is installed yet.
- **RM-11 — hotspots and tap responses:** interactive cues belong in the `interactive` art layer and as real HTML controls (accessible name, ≥ 64×64 px target, visible focus) positioned over the stage; manifest pages already reserve `sceneKey` values for future scene components. Swipe/gesture handling in `src/lib/reader/input.ts` and `App.svelte` must ignore hotspot controls (already blocked as interactive targets). No hotspot markup, cues or captions exist today.
- **Production art (RM-12/RM-13):** replace `ReaderStage.svelte`/`LibraryNook.svelte`/`BookCoverArt.svelte` placeholders with approved kit compositions while preserving the stage/overlay separation, token discipline and accessible HTML copy.
