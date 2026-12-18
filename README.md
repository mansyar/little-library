# Little Library

A quiet corner for stories, made for children and their grown-ups.

**Status: pre-alpha.** This repository is a tablet-landscape-first storybook PWA with a delivered library-first reader shell (library reading nook, cover, eight story pages, end and friendly not-found routes with keyboard/swipe navigation, local last-page progress, placeholder-stage motion/parallax and a persisted calm-mode toggle, gesture-unlocked narration playback/read-along with word highlighting, Pause/Resume/Replay, persistent Sound preference and calm retryable fallback status, and manifest-driven tap-to-discover hotspots with native buttons, visible captions, polite live status, production cue/response visuals with calm equivalents and an optional shared-Sound synthesized Web Audio cue), the approved manuscript and story brief for _The Sunny Meadow Race_, a typed story-content contract with a validated book manifest, a complete art-direction foundation (style bible, fidelity checklist, asset conventions, `--art-*` tokens and five reference plates), a 36-part modular SVG production art kit (9 characters, 16 props, 11 layers; including the four added Page 3 props) with catalog, optimizer, validator and docs-only gallery, production inline scenes for every _Sunny Meadow Race_ view (library, cover, Story Pages 1–8 and end — 11 kit-composed scenes with production rig/calm hooks and production hotspot cues/responses on all story pages; Story Page 3 was the first such slice), committed deterministic review renders with a per-view fidelity record for human art approval, and a build-time narration pipeline with committed `af_heart` sentence clips, a timing manifest and three docs-only voice audition samples. The not-found view remains a simple HTML/typographic fallback with no production scene, and stories or views without a production recipe keep the existing safe fallback stage paths. Final whole-book art approval is **pending human approval at the merge gate** (RM-13) and voice approval is pending human listening; production offline audio precaching remains deferred to RM-16.

Little Library is a static single-page progressive web app built with Vite, Svelte and TypeScript. It is library-first: `/` shows the reading nook with every valid story on the shelf, and opening a story leads to its cover, pages 1-8 and end page. The shell runs on a single design-token source with self-hosted open-license fonts, no runtime services and no third-party network requests. Story content has a strict, versioned JSON contract validated offline and loaded into the library at build time via `stories/*/book.json`; navigation, history, accessibility, local progress and narration playback/read-along are implemented. Stage page transitions, fine-pointer parallax, ambient drift and calm mode are driven by exact-pinned `motion` `15.0.3` (MIT) with reduced-motion support and a persisted calm toggle. Story pages also deliver manifest-driven tap-to-discover hotspots with page-specific production response visuals, calm equivalents and an optional synthesized Web Audio cue controlled by the shared Sound preference (no audio assets, new storage keys, network requests or dependencies). Every _Sunny Meadow Race_ view renders a production kit-composed inline scene with a production rig/calm hook set and — on story pages — a production hotspot anchor/response; the not-found view stays a simple HTML fallback, and production offline audio precaching (RM-16) plus final art/voice approval remain outstanding.

## Stack

- Vite + Svelte 5 + TypeScript (strict) single-page app
- `vite-plugin-pwa` for the web manifest and production service worker
- Vitest with v8 coverage for unit tests
- Playwright for Chromium and WebKit end-to-end tests (including deterministic audio-stub narration and hotspot cue journeys), axe accessibility checks in normal, calm, Sound-off and responding states, and forty Linux-canonical Chromium visual baselines (library, cover and end in normal motion and calm mode; all eight story pages at rest and with their page-specific hotspot response in normal and calm modes; plus highlighted playing and Sound-off story page; all forty capture production scenes)
- oxlint, oxfmt and `svelte-check` for static checks
- `motion` (exact-pinned `15.0.3`, MIT) imported through `motion/mini` for page transitions, parallax, ambient drift and calm-mode motion policy
- `zod` (exact-pinned `4.6.7`) for strict story and narration schemas, with a Node/TypeScript content validator
- `svgo` (exact-pinned `4.1.0`, MIT, dev/build only) plus Node/TypeScript tools for kit SVG optimization, asset validation and the docs-only kit gallery generator
- Wrangler (exact-pinned) and a static-assets Worker config for Cloudflare Workers Builds, including the required `previews` block for Worker Previews
- pnpm with exact version pins
- Local build-time Python narration tool under `tools/narrate/` (Kokoro-82M v1.0 via pinned `kokoro-onnx`/`onnxruntime`) — not an app runtime dependency

## Prerequisites

- Node 24 LTS (`.nvmrc` pins `24`; `package.json` requires `>=24 <25`)
- pnpm 12 (`package.json` pins `pnpm@12.21.0`)
- Only to regenerate narration (not needed for app development, `pnpm verify` or `pnpm verify:full`): Python 3.13 and local `ffmpeg`/`ffprobe` on `PATH`, plus the local venv and Kokoro ONNX model files described in [`tools/narrate/README.md`](tools/narrate/README.md). `ffmpeg`/`ffprobe` and eSpeak NG are local-only build tools and are not redistributed.

## Install

```bash
pnpm install
pnpm exec playwright install chromium webkit
```

The second command downloads the Playwright browser engines used by `pnpm test:e2e` and `pnpm test:visual`.

## Commands

| Command                                                                 | What it does                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm dev`                                                              | Start the Vite development server with HMR. Does not register a service worker.                                                                                                                                                                                                |
| `pnpm build`                                                            | Build the production app into `dist/`, including the manifest, icons, fonts and service worker.                                                                                                                                                                                |
| `pnpm preview`                                                          | Serve the production build locally.                                                                                                                                                                                                                                            |
| `pnpm test`                                                             | Run unit tests once.                                                                                                                                                                                                                                                           |
| `pnpm test:watch`                                                       | Run unit tests in watch mode.                                                                                                                                                                                                                                                  |
| `pnpm test:coverage`                                                    | Run unit tests with v8 coverage and enforce the 80% gate.                                                                                                                                                                                                                      |
| `pnpm lint`                                                             | Lint with oxlint.                                                                                                                                                                                                                                                              |
| `pnpm format`                                                           | Format files with oxfmt.                                                                                                                                                                                                                                                       |
| `pnpm format:check`                                                     | Check formatting without writing.                                                                                                                                                                                                                                              |
| `pnpm check`                                                            | Typecheck Svelte and TypeScript with `svelte-check`.                                                                                                                                                                                                                           |
| `pnpm validate:assets`                                                  | Validate tokens, art tokens, contrast pairs, reference plates, production art kit (catalog, SVGs, rigs, layers, optimizer state, gallery freshness), manifest, icons, fonts and licenses.                                                                                      |
| `pnpm optimize:assets`                                                  | Canonicalize all production kit SVGs under `src/lib/art/kits/**` in place (all-or-nothing, idempotent, LF output).                                                                                                                                                             |
| `pnpm optimize:assets:check`                                            | Check kit SVG canonical form without writing; exits non-zero naming stale files.                                                                                                                                                                                               |
| `pnpm gallery:assets`                                                   | Deterministically regenerate the docs-only kit gallery (`docs/art/gallery/index.html` and `gallery.css`) from `kit.json` and kit SVGs.                                                                                                                                         |
| `pnpm validate:content`                                                 | Validate story book manifests, manuscript cross-checks and optional narration manifests offline.                                                                                                                                                                               |
| `node tools/content/validate-books.ts [root]`                           | Run content validation against a repository root containing `stories/*/book.json` (defaults to cwd).                                                                                                                                                                           |
| `pnpm check:docs`                                                       | Check internal Markdown file links and heading anchors offline for in-scope repository docs (see [`tools/docs/README.md`](tools/docs/README.md)).                                                                                                                              |
| `node tools/assets/render-art-plates.ts`                                | Regenerate the PNG previews for the five docs-only SVG reference plates (uses Playwright Chromium).                                                                                                                                                                            |
| `pnpm build && node tools/assets/render-art-plates.ts --review-renders` | Regenerate the deterministic production review renders and contact sheet (`conductor/archive/20261218-production-book-art/verification/review-renders/`) from the built app; artifacts stay outside `dist/`/precache.                                                          |
| `pnpm test:e2e`                                                         | Build, preview and run Playwright E2E, axe and art-plate render checks on Chromium and WebKit.                                                                                                                                                                                 |
| `pnpm test:visual`                                                      | Build, preview and compare the library, cover, end, all eight story pages (at rest and hotspot response) in normal motion and calm mode plus highlighted playing and Sound-off narration states against forty Chromium visual baselines (all forty capture production scenes). |
| `pnpm verify`                                                           | Run the phase gate: `format:check`, `lint`, `check`, `test:coverage`, `validate:assets`, `validate:content`, `check:docs`, `build`.                                                                                                                                            |
| `pnpm verify:full`                                                      | Run `verify`, then `test:e2e` and `test:visual`.                                                                                                                                                                                                                               |
| `pnpm build && pnpm exec wrangler deploy --dry-run`                     | Validate `wrangler.jsonc` and built `dist/` assets offline without deploying.                                                                                                                                                                                                  |

Useful focused loops:

- Unit tests filtered: `pnpm test -- <pattern>`
- One Chromium E2E spec: `pnpm test:e2e -- --project=chromium <spec>`
- Update visual baselines only after reviewing an intentional change: `pnpm test:visual -- -u`

## Verification tiers

| Tier       | Command                                                                                                                                             | When                                                |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Inner loop | targeted scripts such as `pnpm test:watch`, filtered unit or E2E runs                                                                               | while working                                       |
| Phase gate | `pnpm verify` — format check, lint, typecheck, unit coverage, asset validation, content validation, docs check, build                               | before every commit and phase                       |
| Full gate  | `pnpm verify:full` - `pnpm verify` plus E2E/axe (Chromium/WebKit) and the forty Chromium visual baselines (all forty views; +2 static `/grown-ups`) | before opening a pull request and for any UI change |

Unit tests check the reader modules and components (including Svelte SSR rendering of the empty library), production scene/rig/hotspot modules, motion tokens/presets/calm/lifecycle and narration/audio modules and UI suites, starter modules, asset validator, content schema/validator and docs checker. Assets are checked by `pnpm validate:assets`; story manifests, manuscript alignment and optional narration manifests are checked by `pnpm validate:content`; internal Markdown links and heading anchors for in-scope repository docs are checked offline by `pnpm check:docs` (tool details in [`tools/docs/README.md`](tools/docs/README.md)). Browser checks are split between Playwright E2E on Chromium and WebKit (including production scene/hotspot/viewport journeys for every view and per-scene inline budget checks, deterministic audio-stub narration playback/highlight/persistence/fallback journeys, hotspots during narration loading/playing/paused/ended/error plus gesture, lifecycle, calm/reduced-motion, visibility/reset and cue-audio edge journeys, route-transition/parallax/calm/lifecycle journeys, axe accessibility checks across reader, narration and hotspot states in normal/calm/Sound-off/responding conditions, responsive/target/alignment/focus-order checks and offline service-worker precache checks) and the forty Chromium-only visual baselines (normal motion, calm mode, all eight page-specific hotspot responses, highlighted playing and Sound-off narration states; all forty capture production scenes; plus the two additional static `/grown-ups` baselines, `grown-ups.png` and `grown-ups-calm.png`, which are byte-identical across modes because the page is fully static). The browser scripts manage their own preview server and stop it when done.

The visual baselines are Linux-canonical and compared with a small documented cross-OS tolerance (`threshold: 0.2`, `maxDiffPixelRatio: 0.002`) so Windows and Ubuntu agree without hiding real visual changes. Regeneration command, provenance and tolerance policy are in [Deployment and operations](docs/deployment.md#visual-baseline-regeneration-and-tolerance-policy).

## Reader shell

The delivered single-story reader shell starts at the library reading nook (`/`) and provides cover, story page, end and not-found routes with History API navigation, keyboard (`ArrowLeft`/`ArrowRight`) and stage swipe controls, accessible focus management and targets, local last-page progress (`little-library.reader.progress`) with `Start story` / conditional `Continue reading` / `Read again`, and offline-capable production precache. All eleven _Sunny Meadow Race_ views render production kit-composed inline scenes from `index.html` inside the existing shell precache with adapted layer/parallax/ambient hooks, a single-gesture token-derived rig and calm held pose (Story Page 3, `sceneKey: tortoise-and-hare-page-3`, was the first such slice); the not-found view is a simple HTML fallback with no production scene, and stories/views without a production recipe keep the fallback stages. Stages add token-driven route transitions, fine-pointer parallax within clamped bounds, gentle ambient drift and a per-view Calm mode toggle; calm is forced by OS `prefers-reduced-motion: reduce` or persisted in `little-library.motion.calm.v1` (`{"version":1,"calm":boolean}`, default off), with visible OS-forced copy on tablet/desktop (compacted on phone while the accessible label keeps the forced indication), opacity-only/immediate transitions and stopped parallax/ambient/CSS loops. Narration playback/read-along controls are unlocked by `Start story` or Listen; story pages auto-play after unlock with Sound on while cover and end are explicit-only Listen; word highlighting advances/holds/resets; Pause/Resume and Replay are available; Sound persists at `little-library.reader.sound` (default on with safe fallbacks, mute stops playback and unmute/reload never auto-starts); navigation/history/`Read again` stop and reset narration; a hidden tab pauses; missing or blocked clips show calm retryable status via Listen; clip end does not auto-advance. Each story page (`page-1`..`page-8`) also renders its manifest `tapMoment` as one native labelled hotspot button, a visible caption, a polite live status and decorative cue/response visuals; each story page re-anchors the cue/response to its production hotspot from inline scene metadata (Story Page 3: the production `daisy-patch` hotspot and three-daisy response), with preset positions retained only as the no-recipe fallback; calm mode swaps motion for steady glow/gentle fade/held pose/static sparkles; tapping does not pause/restart/duck narration, write Sound or progress, or change history; an optional shared-Sound synthesized Web Audio cue is lazy-created/unlocked on activation, fails silently when unavailable, cancels cleanly on repeat, calm changes, hidden tabs, route/history reset and teardown, and never plays on arrival or deep links. Hotspots stay in the safe zone outside the topbar/panel/caption and keep ≥64 px targets across all responsive viewports. The route map, canonicalization, library discovery (`stories/*/book.json`), progress/sound schemas, motion/calm, narration and hotspot behavior, production delivery, fallback art rules, budgets and future-track extension points are documented in the canonical [Reader shell reference](docs/reader-shell.md). The quiet `For grown-ups` page at `/grown-ups` (linked only from Library, Cover and End) collects story credits, the synthetic-narration disclosure, a privacy note and the structured licence ledger; see [For grown-ups](docs/grown-ups.md).

## Story content

The story and narration manifest contract is documented in [Content schema](docs/content-schema.md). The real story manifest lives at `stories/tortoise-and-hare/book.json` alongside its [`manuscript.md`](stories/tortoise-and-hare/manuscript.md), [`story-brief.md`](stories/tortoise-and-hare/story-brief.md) and sibling `narration.json` timing manifest; authoring-only notes stay in the manuscript. Run `pnpm validate:content` to check schemas, manuscript alignment and narration manifests offline. The reader shell renders validated manifests with production scenes on every _Sunny Meadow Race_ view (fallback stage paths remain for stories without recipes), and consumes `narration.json` for delivered narration playback/read-along (RM-9); narration clips remain intentionally outside the precache (RM-16 deferral).

## Narration

The narration pipeline is an isolated, local build-time Python tool under [`tools/narrate/`](tools/narrate/README.md). It parses the manuscript, synthesizes sentence clips with Kokoro-82M v1.0, loudness-normalises the story and writes a typed timing manifest. The web app consumes only static files and never invokes Python or TTS; the precache glob is intentionally unchanged, and narration MP3 clips are streamed on demand rather than precached (production offline audio caching is deferred to RM-16).

- Generated artifacts: 32 sentence MP3 clips under `public/audio/tortoise-and-hare/` and `stories/tortoise-and-hare/narration.json` (schema v1, 78.60 s, 1,292,888 bytes, measured -16.3 LUFS / -2.1 dBTP).
- Voice auditions (docs-only, not shipped or precached): `docs/audio/auditions/tortoise-and-hare/{af_heart,af_bella,af_nicole}.mp3`.
- **Voice approval is pending human listening.** The committed story narration uses the provisional default `af_heart`; a chosen voice can be applied with `generate --story tortoise-and-hare --voice <voice> --speed 0.9` and `validate`.
- Reader playback/read-along is delivered (RM-9): one native `HTMLAudioElement` in `AudioController`, manifest-driven sentence clips, gesture unlock, Pause/Resume/Replay, read-along word highlighting, persistent Sound preference (`little-library.reader.sound`, `{ "version": 1, "enabled": boolean }`, default on, safe fallback), calm retryable error status for missing/blocked clips, and no third-party runtime dependency. The precache glob is unchanged; narration MP3s are not precached (RM-16 deferral).

Details: [Narration audio](docs/audio/narration.md) (provenance, artifact contract, loudness, auditions, pending approval), [Story audio](docs/audio/story-audio.md) (ambience/music beds, ducking, tap sounds and the pending listening-approval gate), [tools/narrate/README.md](tools/narrate/README.md) (setup, commands, troubleshooting), [Dependency licences](docs/dependency-licenses.md) and [For grown-ups](docs/grown-ups.md).

## Art direction

The visual system and story art direction are docs-only, token-driven and validated:

- [Visual style bible](docs/art/style-bible.md) — global house style, Sunny Meadow palette/light/type, depth-layer and motion language, and 10 page art beat maps for _The Sunny Meadow Race_.
- [Fidelity checklist](docs/art/fidelity-checklist.md) — production-grade review bar and the generate → render/capture → critique → revise → re-test → approve loop.
- [Asset conventions](docs/art/asset-conventions.md) — 1600×1000 SVG stage, safe zone/bleed, hybrid kit coordinates, depth layers, naming, catalog, token fallbacks, optimizer/validator/gallery toolchain and validation expectations.
- [Reference plates](docs/art/reference/) - five SVG masters and their PNG previews under `docs/art/reference/previews/`; regenerate previews with `node tools/assets/render-art-plates.ts`.
- [Art kit usage guide](docs/art/art-kit.md) - the 36-part `tortoise-and-hare` modular kit (9 characters, 16 props/landmarks, 11 layers/lighting primitives; including the four added Page 3 props `prop-motion-trail`, `prop-music-notes`, `prop-petal-accent` and `prop-daisy-patch`), catalog schema, rig/expression conventions, production scene/inline delivery, adding parts and regeneration workflow.
- [Production kit](src/lib/art/kits/tortoise-and-hare/kit.json) - canonical SVG masters under `src/lib/art/kits/tortoise-and-hare/{characters,props,layers}/`, with `kit.json` as the single source of truth and `src/lib/art/kit-schema.ts` as the pure TypeScript strict Zod schema; typed scene recipes/schema/composer for all eleven production scenes live under `src/lib/art/{scene-schema.ts,scene-runtime.ts,scenes/tortoise-and-hare-*.ts}`.
- Production review renders — deterministic normal/calm/activated captures of every production view plus a contact sheet under `conductor/archive/20261218-production-book-art/verification/review-renders/`; regenerate with `pnpm build && node tools/assets/render-art-plates.ts --review-renders`. The per-view fidelity record sits beside them in `fidelity-review.md`; final art approval is pending human approval at the merge gate.
- [Docs-only kit gallery](docs/art/gallery/index.html) - generated offline-browsable gallery with every catalog part, metadata/rig annotations, lead expression toggles and keyboard search/filters; regenerate with `pnpm gallery:assets`.

Art tokens (`--art-*`) live in `src/styles/art-tokens.css`, imported by `src/styles/tokens.css`. Reference plates/previews and the generated kit gallery are documentation only, and kit SVGs/`kit.json`/gallery are not emitted into `dist/` or included in the PWA precache. All eleven production scenes (library, cover, Story Pages 1–8, end) ship their composed SVG + metadata inline in `index.html` inside the existing 14-entry shell precache (1,693,539-byte `index.html` including 1,548,013 bytes of inline scenes; JS 87.53 KB gzip, CSS 6.30 KB gzip); the runtime reader imports art types only, the typed recipes/schema/composer remain for validation/unit tests with a freshness test preventing drift, and `tests/e2e/deploy-artifacts.spec.ts` enforces every scene's budgets (≤600 KB raw SVG, ≤1,500 elements, ≤6 animated placements, ≤1 concurrently animated group — the largest, Page 3, measures 174,644 raw SVG bytes, 1,338 elements, 27 placements including 6 animated placements, 36 rig groups with 30 animated rig groups). The shell's inline token-SVG stages inside `src/components/reader/**` remain only as no-recipe fallbacks (see [Reader shell reference](docs/reader-shell.md) and [Asset conventions](docs/art/asset-conventions.md)); production scenes and fallbacks alike contain no `<text>` or rasters. Final art approval is pending human approval at the merge gate. Canonicalize kit SVGs with `pnpm optimize:assets`, check with `pnpm optimize:assets:check`, and validate everything with `pnpm validate:assets` (wired into `pnpm verify`).

## CI and deployment

GitHub Actions (`.github/workflows/ci.yml`) runs three parallel jobs on pull requests to `main`, pushes to `main`, and manual dispatch: `verify` (`pnpm verify`), `e2e` (Chromium + WebKit, axe included) and `visual` (Chromium). Failing browser jobs upload Playwright `test-results/` artifacts for 7 days. Workflow actions use Node 24-compatible major releases (`pnpm/action-setup@v6`, `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`).

Cloudflare Workers Builds is connected to the GitHub repository and serves the production site from `main` as the static-assets Worker `little-library` at **<https://little-library.ansyar.dev/>**, with Worker Preview builds for pull requests. Root `wrangler.jsonc` serves `./dist` with `assets.not_found_handling: "single-page-application"` and includes the required top-level `"previews": {}` block for `wrangler preview` (the block may be empty for this static-assets Worker; `assets` and `compatibility_date` stay top-level, and the deploy-artifact test asserts the block is present; no Worker script and no `_redirects`). Workers Builds dashboard settings use production branch `main`, root directory blank, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, preview command `pnpm exec wrangler preview`, and preview builds enabled; the Workers Builds image provides Node `24.22.1` (reading `.nvmrc` `24`) and reads pnpm `12.21.0` from `packageManager`, so no `NODE_VERSION`/`PNPM_VERSION` variables are needed. The full runbook — prerequisites, remote setup, dashboard settings, PR preview flow, branch protection, rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`, and production verification — is in [docs/deployment.md](docs/deployment.md).

## Project structure

```text
.
├── .conductor/              # local Conductor working state and gitignored evidence
├── conductor/               # project workflow, specs, plans and phase evidence
├── docs/                    # reader-shell reference, deployment runbook, content schema, dependency licenses, art, narration and the For grown-ups panel
│   ├── reader-shell.md      # routes, discovery, progress, accessibility, art status, budgets and extension points
│   ├── grown-ups.md         # /grown-ups route, credits, disclosure, privacy, ledger and update path
│   ├── art/                 # style bible, fidelity checklist, asset conventions, art-kit guide, reference plates, generated gallery
│   └── audio/               # narration docs and docs-only voice auditions
├── public/                  # static assets served as-is (icons, font license texts, narration clips)
│   ├── audio/tortoise-and-hare/ # 32 committed sentence MP3 clips
│   ├── fonts/licenses/      # Andika-OFL.txt, Fredoka-OFL.txt
│   └── icons/               # placeholder PWA icons (192, 512, maskable 512)
├── src/
│   ├── assets/fonts/        # bundled Andika and Fredoka WOFF2 files
│   ├── components/reader/   # shared shell views + inline token-SVG fallback stages (ReaderStage, LibraryNook, BookCoverArt, TapHotspot), ProductionStoryStage + production rig/motion, motion runtime/parallax action, calm toggle
│   ├── lib/art/             # pure kit catalog schema, scene recipes/schema/composer and modular production art kit (tortoise-and-hare: kit.json, 9 characters, 16 props, 11 layers; scenes/tortoise-and-hare-*.ts — 11 production scenes); runtime reader imports types only
│   ├── lib/book/            # strict Zod book/narration schemas, types and helpers
│   ├── lib/motion/          # motion tokens/presets, production rig presets, parallax depth clamp, calm storage/media policy and document lifecycle
│   ├── lib/reader/          # routes, library discovery, progress/sound storage, view models, page copy, keyboard/swipe input, AudioController, production scene/rig/hotspot modules and hotspot controller/audio helpers
│   ├── lib/ui-strings.ts    # reader copy and per-view document titles
│   ├── styles/
│   │   ├── art-tokens.css   # --art-* visual system tokens (imported by tokens.css)
│   │   ├── fonts.css        # @font-face declarations
│   │   ├── global.css       # base styles and calm motion-token remaps
│   │   ├── reader.css       # reader shell layout, overlays, focus, motion layers and calm/reduced-motion rules
│   │   └── tokens.css       # design tokens (single source, including --motion-*)
│   ├── App.svelte           # library-first reader shell: routing, history, progress, focus, keyboard/swipe, transitions and calm state
│   └── main.ts              # app entry
├── stories/
│   └── tortoise-and-hare/   # manuscript, story brief, validated book.json and narration.json manifest
├── tests/
│   ├── e2e/                 # Playwright E2E, narration/audio-stub, axe, reader/motion, offline PWA, art-plate/art-kit render, gallery and dev checks
│   ├── fixtures/            # valid/invalid book fixtures, art kit fixtures and synthetic narration clips
│   ├── unit/                # Vitest unit tests (including reader shell discipline, motion suites, narration/audio suites and Svelte SSR empty library)
│   ├── visual/              # Chromium visual tests and forty Linux-canonical reader baselines (normal/calm production views, all eight page hotspot responses, highlighted and Sound-off narration; all forty capture production scenes)
├── tools/
│   ├── assets/              # manifest source, validate:assets, SVG optimizer, kit gallery generator and art-plate renderer
│   ├── content/             # validate-books.ts content validator CLI
│   ├── docs/                # offline Markdown link/anchor checker CLI (`pnpm check:docs`) and README
│   └── narrate/             # local build-time Python narration CLI, tests and README
├── index.html
├── package.json
├── pnpm-lock.yaml
├── wrangler.jsonc           # Workers static-assets config, SPA fallback, Previews block
├── vite.config.ts
└── vitest.config.ts / playwright.config.ts / playwright.config.visual.ts
```

## Design tokens

All design values live in `src/styles/tokens.css` as CSS custom properties for color, typography, spacing, radius, shadow, motion and layout. Components read tokens only through `var(--token)`. Motion tokens (`--motion-*`) cover page transitions, parallax depth/travel, ambient drift and calm overrides, mirrored by `src/lib/motion/tokens.ts`; see the [Reader shell reference](docs/reader-shell.md) and [Visual style bible](docs/art/style-bible.md). The global art token layer lives in `src/styles/art-tokens.css`, imported by `tokens.css`, and defines `--art-*` groups for the meadow palette, light/shadow, characters, depth/atmosphere and text-safe/UI pairs. Art docs and SVG plates use these token names, and `pnpm validate:assets` checks token groups, contrast pairs and plate fallbacks.

Tokens are override-ready: a theme can set any custom property on the root element without touching components. A `data-theme="dusk"` example is included:

```html
<html lang="en" data-theme="dusk">
```

The manifest colors in `tools/assets/manifest.json` mirror the base `--color-accent` and `--color-paper` tokens, and `pnpm validate:assets` keeps them in sync.

## Fonts

- Body: Andika (400, 700)
- Display: Fredoka (500, 600), selectable through the `--type-display-family` token

Both families are self-hosted as bundled WOFF2 files under `src/assets/fonts/`, declared in `src/styles/fonts.css` with `font-display: swap`. No font requests leave the app origin. The full license texts are bundled at:

- `public/fonts/licenses/Andika-OFL.txt`
- `public/fonts/licenses/Fredoka-OFL.txt`

Both families are licensed under the SIL Open Font License 1.1.

## PWA notes

- The manifest is sourced from `tools/assets/manifest.json` and wired through `vite-plugin-pwa` in `vite.config.ts`.
- Placeholder icons live in `public/icons/`: `icon-192.png`, `icon-512.png` and `icon-maskable-512.png`. They are simple token-colored marks to be replaced later.
- The service worker is generated at build time and registered only in production. `pnpm dev` does not register it. Workbox precaches the built shell (`**/*.{js,css,html,woff2,txt}` plus manifest icons) so the library and reader routes, including deep links, work offline after the first load; narration clips and production kit SVGs/gallery are not precached, while all eleven composed production scenes + metadata ship inline in `index.html` within the existing 14-entry shell precache. The RM-9 narration feature, RM-11 hotspot feature, production Page 3 slice and production book art leave the precache glob unchanged and deliberately do not precache narration MP3s; hotspot cues are synthesized Web Audio sounds with no audio assets, no new storage keys and no network requests. Production offline audio caching/precache-scope review is deferred to RM-16.
- Offline precache, deep-link navigation and app-shell behavior are covered by Playwright E2E tests. Broader install/update UX and production offline audio precaching (RM-16) are still deferred.

## Pre-alpha caveats and out of scope

The library-first single-story reader shell, page navigation, manuscript, story brief, validated `book.json` manifest, generated narration assets (sentence clips, `narration.json` and docs-only auditions), visual art-direction foundation, 36-part modular production kit (plus optimizer, validator and docs-only gallery), production inline scenes for all eleven _Sunny Meadow Race_ views (kit-composed scenes, production rig/calm hooks and production hotspot responses on every story page), stage motion/parallax/calm mode and narration playback/read-along for _The Sunny Meadow Race_ exist in this repository. The reader shell renders validated stories with production scenes on every view of this story (fallback stages remain for stories without recipes; not-found stays a simple HTML fallback), and covers the full cover → pages 1-8 → end journey with local progress plus delivered narration playback, read-along highlighting, Pause/Resume/Replay/Sound controls, persistent Sound preference, calm retryable fallback status and manifest-driven tap-to-discover hotspots with production cue/response visuals, calm equivalents and optional synthesized Web Audio cues. Production offline audio precaching (RM-16) and backend/accounts are not built yet; multi-book catalog management (search, filtering, per-book admin) is out of scope for the single-story shelf-ready library. Final art approval is pending human approval at the merge gate and narration voice approval remains a human decision pending human listening (see [docs/audio/narration.md](docs/audio/narration.md)). CI runs on GitHub Actions and the app is deployed from GitHub via Cloudflare Workers Builds at <https://little-library.ansyar.dev/> - see [docs/deployment.md](docs/deployment.md). Dependencies are pinned exactly and recorded in `docs/dependency-licenses.md`.

## License

App code is MIT licensed — see `LICENSE`. Font and dependency licenses are recorded in `docs/dependency-licenses.md`. The in-app summary ledger lives on the `For grown-ups` page (see [docs/grown-ups.md](docs/grown-ups.md)).
