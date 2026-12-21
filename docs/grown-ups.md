# For grown-ups

The `For grown-ups` page is a quiet, static information page for the adults
sharing Little Library with a child. It collects, in one place, who made each
story, how the read-aloud voice was made, what the app stores on the device,
and the licences for everything in the app. It is described here because its
content is generated from structured data that must stay in sync with the
story manifests, the dependency pins and the licence texts.

Related docs: [Reader shell reference](./reader-shell.md) ·
[Accessibility conformance record](./accessibility.md) ·
[Dependency licences](./dependency-licenses.md) ·
[Narration audio](./audio/narration.md)

## Route, history and title

- The route is a library-independent top-level route: `src/lib/reader/routes.ts`
  parses the exact pathname `/grown-ups` into a `{ kind: 'grown-ups', path: '/grown-ups' }`
  route before any story segments are considered, and `matchRoute` /
  `matchRouteInLibrary` return it unchanged whatever stories are on the shelf
  (including an empty library). Entry links are built with `hrefForGrownUps()`
  and route objects with `createGrownUpsRoute()`.
- Trailing slashes, query strings and hashes are normalized away like every
  other route, so `/grown-ups/`, `/grown-ups?from=cover` and `/grown-ups#top`
  all resolve to `/grown-ups`.
- History state is `{ kind: 'grown-ups' }`. In-app navigation uses the normal
  `pushState` path, browser Back/Forward retrace it, and a deep link or reload
  works offline from the precached app shell (the path is served by the SPA
  fallback / service worker like `/stories/<story-id>/page-4`).
- The document title is `For grown-ups · Little Library`
  (`UI_STRINGS.documentTitles.grownUps` in `src/lib/ui-strings.ts`), and client
  navigation moves focus to `#reader-main` as on every other view.
- Navigating from a story to `/grown-ups` stops narration: `syncNarrationForRoute`
  in `src/App.svelte` stops the audio controller for every non-story route.
  The page writes no reading progress and adds no storage key.

## Entry links

A `For grown-ups` text link appears only on three views, beside the calm-mode
toggle:

- the library (`/`), in the top bar next to the calm toggle;
- the story cover (`/stories/<story-id>`);
- the end page (`/stories/<story-id>/end`).

There is deliberately **no** `For grown-ups` link on story pages
(`/stories/<story-id>/page-1` .. `page-8`) or on the not-found view, so the
reading flow itself stays free of adult-facing chrome. The link label is
`UI_STRINGS.grownUps.linkLabel` (`For grown-ups`), and the page's own single
link back is `Back to library` (`/`).

This entry pattern is an accepted design decision (F5) recorded in the
[Accessibility conformance record](./accessibility.md): keeping the grown-ups
entry only beside the calm toggle on Library/Cover/End protects the focused
reading flow and compact/calm budgets while remaining consistent where offered.

## Accessibility

The `/grown-ups` page stays a quiet static information page with no extra
interactive widgets. It uses the same semantic landmarks, visible focus outline,
64 px+ targets and normal/calm axe coverage as the rest of the shell, with no
external links. The [Accessibility conformance record](./accessibility.md)
holds the per-criterion WCAG 2.2 A/AA statuses, evidence tests and the
outstanding RM-19 manual assistive-technology/hardware handoff. It is a
docs-only self-assessment, not a certification: automated axe/unit/E2E checks
cover Chromium, WebKit and Firefox (8 service-worker/offline/update tests skip
on WebKit and Firefox and run on Chromium), while real
VoiceOver/NVDA/JAWS/TalkBack and hardware checks are not yet executed and are
tracked in the unified [manual QA runbook](./manual-qa.md) (all items pending —
not yet executed).

## What the page shows

`src/components/reader/GrownUpsView.svelte` renders a `GrownUpsContent` object
built by `buildGrownUpsContent(...)` in `src/lib/grown-ups/data.ts` from the
validated library manifests. Everything is rendered as plain text definition
lists — there are no external links on the page and no raw-HTML rendering.

### Story credits

Derived automatically from each validated `stories/<story-id>/book.json`
manifest (`deriveStoryCredits`): title, subtitle, credit, source fable,
attribution and source notes when present, and the public-domain status
(`Public-domain source`, `Not a public-domain source`, or
`Public-domain status not recorded` when the manifest records none). With no
stories on the shelf the section shows its empty message instead of failing.

### How the stories are read aloud

The synthetic-narration disclosure (`NARRATION_DISCLOSURE`) says plainly that
the voice is computer-generated speech, not a recording of a person, made
locally with Kokoro text-to-speech before the app was built; the app plays
finished clips and neither generates speech nor contacts a speech service at
runtime.

- Voice: `af_heart` (**provisional** — human listening approval is still
  pending; see [Narration audio](./audio/narration.md)).
- Model: Kokoro-82M (`hexgrad/Kokoro-82M`), v1.0, revision
  `f3ff3571791e39611d31c381e3a41a3af07b4987`, run locally via
  `kokoro-onnx 0.6.1 / onnxruntime 1.32.0`, under Apache-2.0. The model weights
  stayed on the local build machine and are not redistributed; only the
  generated clips ship, as story assets.

### How the illustrations were made

The painted story illustrations are **AI-generated at build time** under human
art direction; the app only loads static optimised WebP derivatives and makes
**no runtime AI calls**:

- **Antigravity image-generator** (Nano Banana Gemini image model) produced the
  approved Story Page 3 and Story Page 7 spike anchors.
- **Qwen-Image 2.1** (GGUF, local ComfyUI build-time) produced the recomposed
  Cover (without a style reference, keeping the left safe zone clear) and the
  remaining eight views using the approved Story Page 3 painting as visual
  style reference.
- Model weights and generation services are never bundled or called at
  runtime. The manifest `stories/tortoise-and-hare/art.json` records per-scene
  provenance, and `pnpm validate:assets` rejects external links in provenance.
- **Human final-art approval was granted on 2026-12-21** at the Tower human
  merge gate (all 11 painted views approved; see the archived approval record
  `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`);
  see the
  [painted art pipeline](./art/painted-art.md) and the committed review pack
  under the archived track verification evidence.

### Add to Home Screen

The page includes a static `Add to Home Screen` guidance section
(`UI_STRINGS.grownUps.installHeading`, `installIntro` and `installSteps`): it
explains the browser Share/menu route on iPhone/iPad Safari and Android Chrome,
the address-bar/menu route on desktop Chrome and Edge, and that reading in the
browser stays unchanged. It notes that the Library shows a quiet `Install app`
control only when the browser offers an install prompt (never on Story Pages)
and that other browsers can still read the same way. The guidance is plain
text with no external links, no images and no tracking.

### Privacy

The privacy note (`PRIVACY_NOTE`) states that Little Library is
self-contained: no accounts, no ads, no tracking or analytics, no third-party
runtime calls, and no server-side data collection (there is no backend). The
browser keeps exactly three small local-storage settings on the device:

| Storage key                      | What it remembers                                               |
| -------------------------------- | --------------------------------------------------------------- |
| `little-library.reader.progress` | Your place in each story, so you can pick up where you left off |
| `little-library.reader.sound`    | Whether Sound is on or off                                      |
| `little-library.motion.calm.v1`  | Whether Calm mode is on or off                                  |

Clearing the site's data in the browser removes these settings and resets the
saved place, Sound and Calm mode choices. No other storage key exists; the
page itself adds none.

### Licences and credits

The licence ledger (`LICENCE_LEDGER` in `src/lib/grown-ups/data.ts`) is the
structured single source of truth for what the page renders. Its categories
are: application code (MIT, Copyright (c) 2026 mansyar, per `LICENSE`),
bundled runtime libraries (Motion 15.0.3, Svelte 5.61.1 and Zod 4.6.7, all
MIT), bundled fonts (Andika and Fredoka under the SIL Open Font License 1.1,
with licence texts kept beside the font files), story text and artwork
(`story-art` for the original public-domain-based story text and
`story-art-illustrations` for the AI-generated painted illustrations, naming
Antigravity image-generator / Nano Banana Gemini and Qwen-Image 2.1 via local
ComfyUI, no runtime AI calls, and final-art approval approved by the human merge
gate on 2026-12-21), narration and audio (Apache-2.0 Kokoro model, local only; generated
clips shipped as story assets), and local-only build tools (never
redistributed: `kokoro-onnx` and `onnxruntime` under MIT, `ffmpeg`/`ffprobe`,
`phonemizer` and eSpeak NG under GPL terms).

This document is the detailed human-readable record and stays the source for
full tables and provenance; the in-app ledger is its summary rendering. The
two are kept consistent by the sync tests below — update both together.

## Budgets and precache

The page adds no dependency, no storage key and no extra precache entry of its
own (it ships inside the existing app shell, alongside the 11 precached painted
WebPs owned by the painted art rework). It ships inside the existing app bundle
within the shell budgets enforced by `tests/e2e/deploy-artifacts.spec.ts`:

- all built JS together at or below **100 KB gzip** (98,711 bytes gzip /
  96.40 KB gzip measured for the current build);
- all built CSS together at or below **30 KB gzip** (7,560 bytes gzip /
  7.38 KB gzip measured);
- the Workbox precache at **70 entries** (5,250,006 bytes): the shell/font/icon
  entries (glob `**/*.{js,css,html,woff2,txt}` plus manifest icons and the
  linked 180×180 apple-touch-icon), the 11 painted WebPs (`art/**/*.webp`) and
  all 45 audio MP3s (`audio/**/*.mp3`: 32 narration clips + 13 ambience/music
  beds) — `/grown-ups` is served from the precached app shell and loads offline.
  Production responses carry the `public/_headers` enforcing CSP/security policy
  (self-only sources, no `'unsafe-eval'` or inline scripts, minimal documented
  `style-src 'unsafe-inline'` allowance); `tests/e2e/csp.spec.ts` verifies zero
  CSP violations in Chromium, WebKit and Firefox (8 service-worker/offline/update
  tests skip on WebKit and Firefox and run on Chromium).
- install/update chrome adds no dependency and no storage key: the Library
  Install control is in memory only, and the update notice's Dismiss lasts for
  the page session only (see [Reader shell reference](./reader-shell.md)).

## Updating this page and its docs

Edit the structured data first, then mirror the change in the docs; the sync
tests name the stale side when the two disagree.

- **Dependency version or licence:** update the pin in `package.json` /
  `pnpm-lock.yaml`, the matching `LICENCE_LEDGER` entry in
  `src/lib/grown-ups/data.ts`, and the tables in
  [Dependency licences](./dependency-licenses.md). `tests/unit/grown-ups-data.test.ts`
  fails until the ledger, `package.json` and that doc agree (and
  `deploy-artifacts.spec.ts` guards the exact Motion pin).
- **Bundled font:** replace the files and their OFL texts under
  `public/fonts/licenses/`, update the `fonts` ledger entries and the
  bundled-fonts table in [Dependency licences](./dependency-licenses.md). The
  grown-ups unit tests compare the ledger against the shipped OFL texts.
- **Narration voice or model:** regenerate with the local tool per
  [Narration audio](./audio/narration.md), update the sibling
  `stories/<story-id>/narration.json` manifest, then update
  `NARRATION_DISCLOSURE` (voice, status, model, revision, runtime) and the
  narration ledger entries. The voice must stay described as provisional
  `af_heart` until a human has listened and approved it. Unit tests sync the
  disclosure against the narration doc, the manifest and the pinned tool
  requirements.
- **Storage keys:** change the key in its source module
  (`src/lib/reader/progress.ts` for `little-library.reader.progress`,
  `src/lib/reader/sound-preference.ts` for `little-library.reader.sound`,
  `src/lib/motion/calm.ts` for `little-library.motion.calm.v1`), then update
  `PRIVACY_NOTE` in `src/lib/grown-ups/data.ts` and the tables in this doc and
  [Reader shell reference](./reader-shell.md). Never add a key without listing
  it here — the unit tests pin the three keys against their source files and
  the E2E journeys assert no others appear.
- **Stories:** adding a valid `stories/<story-id>/book.json` is enough — the
  story credit is derived from the manifest at build time, with no data edit.
  If credit or source fields change, update the manifest schema docs
  ([Content schema](./content-schema.md)) and the derivation in `data.ts`
  together. Story illustrations follow the manifest provenance in
  `stories/<story-id>/art.json` and the
  [painted art pipeline guide](./art/painted-art.md); update the
  `story-art-illustrations` ledger entry and this doc if the generation tools
  or approval status change.
- **Docs only:** keep links repo-relative and run `pnpm check:docs`; broken
  file links or heading anchors fail there and in `tests/unit/check-docs.test.ts`.

## Tests

- `tests/unit/grown-ups-data.test.ts` — validates the content shape and
  syncs the ledger, disclosure and privacy note against `LICENSE`,
  `package.json`, `docs/dependency-licenses.md`, `docs/audio/narration.md`,
  the book/narration manifests, the shipped OFL texts, the storage-key source
  files, and the facts stated in this doc.
- `tests/unit/check-docs.test.ts` — the repo-wide docs check auto-discovers
  this file (links and anchors), and its `grown-ups documentation` suite pins
  the route, entry-link rule, voice status, storage keys and ledger
  cross-references across this doc, `docs/reader-shell.md`,
  `docs/dependency-licenses.md` and `README.md`.
- `tests/e2e/grown-ups.spec.ts` — route/title/history, entry links only on
  Library/Cover/End (never Story Pages or not-found), section content,
  narration stop on leaving a story, offline deep link, axe and responsive
  checks.
- `tests/e2e/deploy-artifacts.spec.ts` — JS/CSS gzip budgets, the 70-entry
  precache (shell + 11 painted WebPs + 45 audio MP3s) and the `/grown-ups`
  deep-link guard; `tests/e2e/pwa.spec.ts` verifies all 11 painted deep links
  load offline from precache; `tests/e2e/pwa-install.spec.ts` and
  `tests/e2e/pwa-update.spec.ts` cover the Library Install control, `/grown-ups`
  Add-to-Home-Screen guidance and the waiting-worker Refresh/Dismiss notice.
- `tests/visual/reader-shell.spec.ts` — the `grown-ups.png` and
  `grown-ups-calm.png` baselines (the static page renders identically in calm
  mode).
