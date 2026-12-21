# Little Library

A quiet corner for stories, made for children and their grown-ups.

**Status: pre-alpha.** This repository is a tablet-landscape-first storybook PWA with a delivered library-first reader shell (library, cover, Story Pages 1–8, end and friendly not-found routes with keyboard/swipe navigation, local last-page progress, a persisted calm-mode toggle, gesture-unlocked narration playback/read-along with word highlighting, Pause/Resume/Replay, persistent Sound preference and calm retryable fallback status, and manifest-driven tap-to-discover hotspots with native buttons, visible captions, polite live status, page-specific cue/response visuals with calm equivalents and an optional shared-Sound synthesized Web Audio cue). All eleven _Sunny Meadow Race_ reader views render **painted/hybrid illustrations** (gouache + paper-cut spreads with gentle overscan drift, pointer parallax and decorative overlays) from a validated art manifest, with output WebPs precached offline and covered by unit, E2E, axe and visual tests. The approved manuscript and story brief, typed content contract, complete art-direction foundation (style bible, fidelity checklist, asset conventions, painted art pipeline guide, `--art-*` tokens and five static docs-only reference plates), painted review pack and build-time narration pipeline are committed. The legacy modular SVG production kit, scene recipes, rigs, inline production-scene templates and gallery were retired in `20261220-painted-book-art-rework`. Final whole-book art approval was granted by a human on 2026-12-21 ([approval record](conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)); narration voice approval is pending human listening and SFX/music listening approval is pending; all 45 audio MP3s (32 narration + 13 beds) and 11 painted WebPs are precached for offline playback (70 entries, 5,250,006 bytes ≤5.5 MiB).

Little Library is a static single-page progressive web app built with Vite, Svelte and TypeScript. It is library-first: `/` shows the painted reading nook with every valid story on the shelf, and opening a story leads to its painted cover, pages 1–8 and end page. The shell runs on a single design-token source with self-hosted open-license fonts, no runtime services and no third-party network requests. Story content has a strict, versioned JSON contract validated offline and loaded into the library at build time via `stories/*/book.json`; painted art is loaded from `stories/<story-id>/art.json` through a fail-closed loader. Stage page transitions, painted overscan drift/pointer parallax, fallback-stage parallax and calm mode are driven by exact-pinned `motion` `15.0.3` (MIT) with reduced-motion support and a persisted calm toggle. The 11 painted runtime WebPs and all 45 narration/ambience/music MP3s are precached so every painted view and audio playback work offline; final art approval was granted on 2026-12-21, narration voice and SFX/music listening approvals remain pending, and the unified manual QA handoff in [docs/manual-qa.md](docs/manual-qa.md) is pending — not yet executed.

## Stack

- Vite + Svelte 5 + TypeScript (strict) single-page app
- `vite-plugin-pwa` for the web manifest and production service worker
- Vitest with v8 coverage for unit tests
- Playwright for Chromium, WebKit and Firefox end-to-end tests (including deterministic audio-stub narration and hotspot cue journeys; 8 service-worker/offline/update tests are skipped on WebKit and Firefox and run on Chromium), axe WCAG 2.0/2.1/2.2 A/AA accessibility checks (zero reported violations) in normal, calm, Sound-off and responding states plus compact/reflow checks, runtime performance budget tests on Chromium ([docs/performance.md](docs/performance.md)), and forty-two Linux-canonical Chromium visual baselines (forty reader views/states — library, cover, end and all eight story pages at rest and with page-specific hotspot responses in normal and calm modes, plus highlighted playing and Sound-off Page 3 — and two static `/grown-ups` baselines; all reader baselines capture painted stages)
- oxlint, oxfmt and `svelte-check` for static checks
- `motion` (exact-pinned `15.0.3`, MIT) imported through `motion/mini` for page transitions, painted drift/parallax and calm-mode motion policy
- `zod` (exact-pinned `4.6.7`) for strict story, narration and painted-art schemas, with Node/TypeScript content/asset validators
- `sharp` (exact-pinned `0.35.6`, Apache-2.0, dev/build only) for deterministic painted WebP encoding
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
pnpm exec playwright install chromium webkit firefox
```

The second command downloads the Playwright browser engines used by `pnpm test:e2e` (Chromium, WebKit and Firefox), `pnpm test:visual` (Chromium) and `pnpm test:perf` (Chromium).

## Commands

| Command                                             | What it does                                                                                                                                                                                                                 |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                          | Start the Vite development server with HMR. Does not register a service worker.                                                                                                                                              |
| `pnpm build`                                        | Build the production app into `dist/`, including the manifest, icons, fonts, painted WebPs and service worker.                                                                                                               |
| `pnpm preview`                                      | Serve the production build locally.                                                                                                                                                                                          |
| `pnpm test`                                         | Run unit tests once.                                                                                                                                                                                                         |
| `pnpm test:watch`                                   | Run unit tests in watch mode.                                                                                                                                                                                                |
| `pnpm test:coverage`                                | Run unit tests with v8 coverage and enforce the 80% gate.                                                                                                                                                                    |
| `pnpm lint`                                         | Lint with oxlint.                                                                                                                                                                                                            |
| `pnpm format`                                       | Format files with oxfmt.                                                                                                                                                                                                     |
| `pnpm format:check`                                 | Check formatting without writing.                                                                                                                                                                                            |
| `pnpm check`                                        | Typecheck Svelte and TypeScript with `svelte-check`.                                                                                                                                                                         |
| `pnpm validate:assets`                              | Validate app/art tokens and contrast pairs, static reference plates, the complete painted manifest/masters/WebPs/provenance/budgets, PWA manifest, apple-touch-icon link and icon dimensions, fonts and licenses (8 checks). |
| `pnpm optimize:art`                                 | Deterministically encode all 11 painted runtime WebPs from `docs/art/masters/**` with `sharp` (all-or-nothing, idempotent).                                                                                                  |
| `pnpm optimize:art:check`                           | Verify painted WebP byte parity without writing; exits non-zero naming stale files (wired into `pnpm verify`).                                                                                                               |
| `pnpm review:art`                                   | After `pnpm build`, render the deterministic painted review pack (76 WebPs + `contact-sheet.html`/`.png` + `manifest.json`) into track verification evidence; never enters `dist/` or precache.                              |
| `pnpm validate:content`                             | Validate story book manifests, manuscript cross-checks and optional narration manifests offline.                                                                                                                             |
| `node tools/content/validate-books.ts [root]`       | Run content validation against a repository root containing `stories/*/book.json` (defaults to cwd).                                                                                                                         |
| `pnpm check:docs`                                   | Check internal Markdown file links and heading anchors offline for in-scope repository docs (see [`tools/docs/README.md`](tools/docs/README.md)).                                                                            |
| `pnpm build && pnpm review:art`                     | Regenerate the deterministic painted review pack and contact sheet under `conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`.                                                                  |
| `pnpm test:e2e`                                     | Build, preview and run Playwright E2E, axe and static reference-plate render checks on Chromium, WebKit and Firefox (8 service-worker/offline/update tests are skipped on WebKit/Firefox and run on Chromium).               |
| `pnpm test:perf`                                    | Build, preview on port 4175 and run the committed runtime performance budgets on Chromium ([docs/performance.md](docs/performance.md)).                                                                                      |
| `pnpm test:visual`                                  | Build, preview and compare the forty-two Chromium visual baselines (library, cover, end and all eight story pages at rest/hotspot response in normal and calm modes, highlighted/Sound-off narration, and static grown-ups). |
| `pnpm verify`                                       | Run the phase gate: `format:check`, `lint`, `check`, `test:coverage`, `validate:assets`, `optimize:art:check`, `validate:content`, `check:docs`, `build`.                                                                    |
| `pnpm verify:full`                                  | Run `verify`, then `test:perf`, `test:e2e` and `test:visual`.                                                                                                                                                                |
| `pnpm build && pnpm exec wrangler deploy --dry-run` | Validate `wrangler.jsonc` and built `dist/` assets offline without deploying.                                                                                                                                                |

Useful focused loops:

- Unit tests filtered: `pnpm test -- <pattern>`
- One Chromium E2E spec: `pnpm test:e2e -- --project=chromium <spec>`
- Update visual baselines only after reviewing an intentional change: `pnpm test:visual -- -u`

## Verification tiers

| Tier       | Command                                                                                                                                    | When                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------- |
| Inner loop | targeted scripts such as `pnpm test:watch`, filtered unit or E2E runs                                                                      | while working                                       |
| Phase gate | `pnpm verify` — format check, lint, typecheck, unit coverage, asset validation, painted WebP parity, content validation, docs check, build | before every commit and phase                       |
| Full gate  | `pnpm verify:full` — `pnpm verify` plus runtime budgets on Chromium, E2E/axe (Chromium/WebKit/Firefox) and the Chromium visual baselines   | before opening a pull request and for any UI change |

Unit tests check the reader modules and components (including Svelte SSR rendering of the empty library and all 11 painted views), painted manifest/stage/motion/hotspot/fallback/optimizer/validator suites, motion tokens/presets/calm/lifecycle and narration/audio modules and UI suites, starter modules, asset validator, content schema/validator and docs checker. Assets are checked by `pnpm validate:assets` and `pnpm optimize:art:check`; story manifests, manuscript alignment and optional narration manifests are checked by `pnpm validate:content`; internal Markdown links and heading anchors are checked offline by `pnpm check:docs` (tool details in [`tools/docs/README.md`](tools/docs/README.md)). Browser checks are split between Playwright E2E on Chromium, WebKit and Firefox (painted views/hotspot/calm/fallback journeys for every view, deterministic audio-stub narration journeys, route-transition/parallax/calm/lifecycle journeys, axe accessibility checks across reader, narration and hotspot states in normal/calm/Sound-off/responding conditions, responsive/target/alignment/focus-order checks, offline precache checks for all 11 painted deep links, deploy-artifact budget/precache checks and static reference-plate rendering; 8 service-worker/offline/update tests are skipped on WebKit and Firefox and run on Chromium), runtime performance budget checks in Chromium (`pnpm test:perf`, see [docs/performance.md](docs/performance.md)), and the forty-two Chromium-only visual baselines (normal motion, calm mode, all eight page-specific hotspot responses, highlighted playing and Sound-off narration states on painted stages, plus two byte-identical static `/grown-ups` baselines). The browser scripts manage their own preview server and stop it when done.

The visual baselines are Linux-canonical and compared with a small documented cross-OS tolerance (`threshold: 0.2`, `maxDiffPixelRatio: 0.002`) so Windows and Ubuntu agree without hiding real visual changes. Regeneration command, provenance and tolerance policy are in [Deployment and operations](docs/deployment.md#visual-baseline-regeneration-and-tolerance-policy).

## Reader shell

The delivered single-story reader shell starts at the library reading nook (`/`) and provides cover, story page, end and not-found routes with History API navigation, keyboard (`ArrowLeft`/`ArrowRight`) and stage swipe controls, accessible focus management and targets, local last-page progress (`little-library.reader.progress`) with `Start story` / conditional `Continue reading` / `Read again`, and offline-capable production precache. All eleven _Sunny Meadow Race_ views render painted/hybrid spreads from `stories/tortoise-and-hare/art.json` through `PaintedStage.svelte`; the library card uses the painted cover, and a story/view without painted art keeps the token fallback stage. The not-found view is a simple HTML fallback. Stages add token-driven route transitions, painted overscan drift and fine-pointer parallax within clamped bounds, and a per-view Calm mode toggle; calm is forced by OS `prefers-reduced-motion: reduce` or persisted in `little-library.motion.calm.v1` (`{"version":1,"calm":boolean}`, default off), with visible OS-forced copy on tablet/desktop (compacted on phone while the accessible label keeps the forced indication), opacity-only/immediate transitions and stopped painted/overlay/fallback/CSS motion. Narration playback/read-along controls are unlocked by `Start story` or Listen; story pages auto-play after unlock with Sound on while cover and end are explicit-only Listen; word highlighting advances/holds/resets; Pause/Resume and Replay are available; Sound persists at `little-library.reader.sound` (default on with safe fallbacks, mute stops playback and unmute/reload never auto-starts); navigation/history/`Read again` stop and reset narration; a hidden tab pauses; missing or blocked clips show calm retryable status via Listen; clip end does not auto-advance. Each story page (`page-1`..`page-8`) also renders its manifest `tapMoment` as one native labelled hotspot button, a visible caption, a polite live status and decorative cue/response visuals; every story page re-anchors the cue/response to its painted manifest hotspot anchor, with preset positions retained only as the no-anchor fallback; calm mode swaps motion for steady glow/gentle fade/held pose/static sparkles; tapping does not pause/restart/duck narration, write Sound or progress, or change history; an optional shared-Sound synthesized Web Audio cue is lazy-created/unlocked on activation, fails silently when unavailable, cancels cleanly on repeat, calm changes, hidden tabs, route/history reset and teardown, and never plays on arrival or deep links. Hotspots stay in the safe zone outside the topbar/panel/caption and keep ≥64 px targets across all responsive viewports. The route map, canonicalization, library discovery, progress/sound schemas, motion/calm, narration and hotspot behavior, painted delivery, fallback art rules, budgets and future-track extension points are documented in the canonical [Reader shell reference](docs/reader-shell.md). Accessibility is tracked to WCAG 2.2 A/AA in one honest, docs-only [accessibility conformance record](docs/accessibility.md) (self-assessment, not certification): automated axe scans on WCAG 2.0/2.1/2.2 A/AA tags (zero reported violations), unit tests, Playwright E2E in Chromium, WebKit and Firefox, scripted contrast/focus/reflow/text-spacing checks and Chromium visual baselines cover the audited routes and states, while real assistive-technology and hardware checks (VoiceOver macOS/iOS, NVDA/JAWS, TalkBack, physical keyboard/switch/touch, real browser zoom/OS text size, hardware audio/pronunciation/reduced motion) and real iPad Safari/Android Chrome checks remain pending — not yet executed in the unified manual runbook [docs/manual-qa.md](docs/manual-qa.md). The quiet `For grown-ups` page at `/grown-ups` (linked only from Library, Cover and End) collects story credits, synthetic-narration and AI-illustration disclosures, a privacy note and the structured licence ledger; see [For grown-ups](docs/grown-ups.md).

## Story content

The story and narration manifest contract is documented in [Content schema](docs/content-schema.md). The real story manifest lives at `stories/tortoise-and-hare/book.json` alongside its [`manuscript.md`](stories/tortoise-and-hare/manuscript.md), [`story-brief.md`](stories/tortoise-and-hare/story-brief.md), sibling `narration.json` timing manifest and painted [`art.json`](stories/tortoise-and-hare/art.json); authoring-only notes stay in the manuscript. Run `pnpm validate:content` to check schemas, manuscript alignment and narration manifests offline. The reader shell renders validated manifests with painted art on every _Sunny Meadow Race_ view (token fallback stages remain for stories without painted art) and consumes `narration.json` for delivered narration playback/read-along (RM-9) with all narration/bed clips precached for offline playback.

## Narration

The narration pipeline is an isolated, local build-time Python tool under [`tools/narrate/`](tools/narrate/README.md). It parses the manuscript, synthesizes sentence clips with Kokoro-82M v1.0, loudness-normalises the story and writes a typed timing manifest. The web app consumes only static files and never invokes Python or TTS; narration and ambience/music MP3 clips are committed under `public/audio/` and precached for offline playback (70 entries, 5,250,006 bytes ≤5.5 MiB).

- Generated artifacts: 32 sentence MP3 clips under `public/audio/tortoise-and-hare/` and `stories/tortoise-and-hare/narration.json` (schema v1, 78.60 s, 1,292,888 bytes, measured -16.3 LUFS / -2.1 dBTP).
- Voice auditions (docs-only, not shipped or precached): `docs/audio/auditions/tortoise-and-hare/{af_heart,af_bella,af_nicole}.mp3`.
- **Voice approval is pending human listening.** The committed story narration uses the provisional default `af_heart`; a chosen voice can be applied with `generate --story tortoise-and-hare --voice <voice> --speed 0.9` and `validate`.
- Reader playback/read-along is delivered (RM-9): one native `HTMLAudioElement` in `AudioController`, manifest-driven sentence clips, gesture unlock, Pause/Resume/Replay, read-along word highlighting, persistent Sound preference (`little-library.reader.sound`, `{ "version": 1, "enabled": boolean }`, default on, safe fallback), calm retryable error status for missing/blocked clips, and no third-party runtime dependency. All narration and ambience/music bed MP3s are precached for offline playback (RM-16).

Details: [Narration audio](docs/audio/narration.md) (provenance, artifact contract, loudness, auditions, pending approval), [Story audio](docs/audio/story-audio.md) (ambience/music beds, ducking, tap sounds and the pending listening-approval gate), [tools/narrate/README.md](tools/narrate/README.md) (setup, commands, troubleshooting), [Dependency licences](docs/dependency-licenses.md) and [For grown-ups](docs/grown-ups.md).

## Art direction

The visual system and story art are docs-only/token-governed, deterministic and validated:

- [Visual style bible](docs/art/style-bible.md) — global house style, Sunny Meadow palette/light/type, depth/motion language and 10 page art beat maps for _The Sunny Meadow Race_.
- [Fidelity checklist](docs/art/fidelity-checklist.md) — production-grade review bar and the generate → render/capture → critique → revise → re-test → approve loop.
- [Asset conventions](docs/art/asset-conventions.md) — painted master/manifest conventions, 1600×1000 stage, 4:3 safe zone, naming, overlays, token fallbacks, static reference plates and validation rules.
- [Painted art pipeline](docs/art/painted-art.md) — masters → `pnpm optimize:art` → WebPs, manifest schema/provenance/anchors/overlays, validator, review-pack regeneration, stage/fallback contract and build-time AI provenance.
- [Painted art generation method](docs/art/painted-art-generation.md) — committed record of how the 11 masters were produced: master paths/dimensions/bytes/SHA-256, per-scene generator/model/date/style-reference usage, known prompts/seeds/settings (`painted-art-generation-prompts.json`), ComfyUI workflow examples, unknown/not-captured items, manual runbook and reproducibility statement (committed masters are source of truth; upstream AI is non-deterministic, downstream pipeline deterministic).
- [Painted masters](docs/art/masters/) — eleven committed 1600×1000 PNG masters (docs-only, never shipped or precached); runtime derivatives live in `public/art/tortoise-and-hare/*.webp` (11 files, 1,819,264 bytes total; each ≤ 450 KB, total ≤ 4.5 MB). The versioned manifest is `stories/tortoise-and-hare/art.json`; the strict Zod schema lives in `src/lib/art/painted-art-schema.ts` and the fail-closed loader/anchors in `src/lib/reader/painted-art.ts`.
- [Static reference plates](docs/art/reference/) — five docs-only SVG visual reference plates with committed PNG previews under `docs/art/reference/previews/`; validated by `pnpm validate:assets` and rendered by `tests/e2e/art-plates.spec.ts`, never shipped or precached (static docs; no regeneration script).
- **Painted review pack** — deterministic normal/calm/hotspot captures of all 11 painted views at 1280×800 and 1024×768 plus `contact-sheet.html`/`.png` and `manifest.json` under [`conductor/archive/20261220-painted-book-art-rework/verification/review-renders/`](conductor/archive/20261220-painted-book-art-rework/verification/review-renders/); regenerate with `pnpm build && pnpm review:art`. Final art approval was granted by a human on 2026-12-21 ([approval record](conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)); the noted Story Page 2/6 and library-card crops were accepted.

Art tokens (`--art-*`) live in `src/styles/art-tokens.css`, imported by `src/styles/tokens.css`. Painted masters use the palette/light direction; app UI, hotspot overlays, fallback stages and static reference plates use tokens and exact fallback values. Painted runtime art totals 1,819,264 bytes. The **70-entry** Workbox precache contains 14 shell/font/license/manifest/icon entries, 11 painted WebPs and all 45 audio MP3s (32 narration + 13 ambience/music beds), totaling 5,250,006 bytes (~5,126.96 KiB, within the 5.5 MiB / 5,767,168-byte budget); globs are `**/*.{js,css,html,woff2,txt}`, `art/**/*.webp` and `audio/**/*.mp3`, with a build-time guard failing on omissions, unwanted entries or budget overflow. `index.html` is a ~0.74 kB shell with no inline scripts or production scenes and links the manifest-injected app shell plus `/icons/apple-touch-icon-180.png`; the production build measures **99.34 kB gzip JS** and **7.58 kB gzip CSS** against the 100 KB / 30 KB gzip caps. Legacy kit SVGs, scene recipes, production rigs, gallery files, inline-scene templates, audition clips and review renders are not emitted into `dist/` or included in the precache. The shell's token-SVG stages inside `src/components/reader/**` (`ReaderStage`, `LibraryNook`, `BookCoverArt`) remain only as no-art fallbacks (see [Reader shell reference](docs/reader-shell.md) and [Asset conventions](docs/art/asset-conventions.md)); painted stages and fallbacks contain no story text baked into artwork. Run `pnpm optimize:art` / `pnpm optimize:art:check` for painted WebPs and `pnpm validate:assets` for all assets (wired into `pnpm verify`). Final art approval was granted by a human on 2026-12-21 ([approval record](conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)).

## CI and deployment

GitHub Actions (`.github/workflows/ci.yml`) runs four parallel jobs on pull requests to `main`, pushes to `main`, and manual dispatch: `verify` (`pnpm verify`), `e2e` (Chromium, WebKit and Firefox, axe included; 8 service-worker/offline/update tests skipped on WebKit/Firefox), `performance` (`pnpm test:perf` on Chromium, timeout 20 minutes; see [docs/performance.md](docs/performance.md)) and `visual` (Chromium). Failing browser jobs (including `performance`) upload Playwright `test-results/` artifacts for 7 days. Workflow actions use Node 24-compatible major releases (`pnpm/action-setup@v6`, `actions/checkout@v7`, `actions/setup-node@v7`, `actions/upload-artifact@v7`).

Cloudflare Workers Builds is connected to the GitHub repository and serves the production site from `main` as the static-assets Worker `little-library` at **<https://little-library.ansyar.dev/>**, with Worker Preview builds for pull requests. Root `wrangler.jsonc` serves `./dist` with `assets.not_found_handling: "single-page-application"` and includes the required top-level `"previews": {}` block for `wrangler preview` (empty for this static-assets Worker; `assets` and `compatibility_date` stay top-level; no Worker script and no `_redirects`). `public/_headers` is copied to `dist/_headers` and applied to every response: an enforcing, self-only `Content-Security-Policy` (no `'unsafe-eval'`, no inline scripts, a documented minimal `style-src 'unsafe-inline'` allowance for Svelte/Motion inline styles) plus `X-Content-Type-Options: nosniff`, `Referrer-Policy`, deny-by-default `Permissions-Policy` and `X-Frame-Options: DENY`. Production verification serves `dist/` through a Node static server that applies `dist/_headers` verbatim and confirms zero CSP violations in Chromium, WebKit and Firefox. Workers Builds dashboard settings use production branch `main`, root directory blank, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, preview command `pnpm exec wrangler preview`, and preview builds enabled; the Workers Builds image provides Node `24.22.1` (reading `.nvmrc` `24`) and reads pnpm `12.21.0` from `packageManager`, so no `NODE_VERSION`/`PNPM_VERSION` variables are needed. The full runbook — prerequisites, remote setup, dashboard settings, header policy, PR preview flow, branch protection, rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`, and production verification — is in [docs/deployment.md](docs/deployment.md).

## Project structure

```text
.
├── .conductor/              # local Conductor working state and gitignored evidence
├── conductor/               # project workflow, specs, plans and phase evidence
├── docs/                    # reader-shell reference, accessibility conformance record, manual QA runbook, performance docs, deployment runbook, content schema, dependency licenses, art, narration and the For grown-ups panel
│   ├── reader-shell.md      # routes, discovery, progress, accessibility, painted art, budgets and extension points
│   ├── accessibility.md     # WCAG 2.2 A/AA self-assessment conformance record, criterion statuses, limitations and RM-19 manual handoff
│   ├── manual-qa.md         # unified manual QA runbook (iPad Safari, Android Chrome, real AT/hardware, zoom, audio, calm) — all pending
│   ├── performance.md       # committed runtime performance budgets, methodology, baseline and governance
│   ├── grown-ups.md         # /grown-ups route, credits, disclosures, privacy, ledger, accessibility note and update path
│   ├── art/                 # style bible, fidelity checklist, asset conventions, painted-art guide, static reference plates, docs-only masters
│   └── audio/               # narration docs and docs-only voice auditions
├── public/                  # static assets served as-is (icons, font license texts, narration clips, painted WebPs, _headers)
│   ├── _headers             # enforcing CSP and security headers (copied verbatim to dist/_headers)
│   ├── art/tortoise-and-hare/ # 11 painted runtime WebPs (precached)
│   ├── audio/tortoise-and-hare/ # 45 committed clips (32 narration + 13 beds, precached)
│   ├── fonts/licenses/      # Andika-OFL.txt, Fredoka-OFL.txt
│   └── icons/               # PWA icons (192, 512, maskable 512, apple-touch 180)
├── src/
│   ├── assets/fonts/        # bundled Andika and Fredoka WOFF2 files
│   ├── components/reader/   # shell views, PaintedStage + painted-stage motion, token fallback stages (ReaderStage, LibraryNook, BookCoverArt), TapHotspot, motion runtime/parallax action, calm toggle
│   ├── lib/art/             # painted-art-schema.ts (strict Zod painted manifest schema) and index exports
│   ├── lib/zod-config.ts    # CSP-safe Zod jitless configuration (no eval probe)
│   ├── lib/book/            # strict Zod book/narration schemas, types and helpers
│   ├── lib/motion/          # motion tokens/presets, parallax depth clamp, calm storage/media policy and document lifecycle
│   ├── lib/reader/          # routes, library discovery, progress/sound storage, view models, page copy, keyboard/swipe input, AudioController, painted-art loader/motion, hotspot controller/audio helpers
│   ├── lib/ui-strings.ts    # reader copy and per-view document titles
│   ├── styles/
│   │   ├── art-tokens.css   # --art-* visual system tokens (imported by tokens.css)
│   │   ├── fonts.css        # @font-face declarations
│   │   ├── global.css       # base styles and calm motion-token remaps
│   │   ├── reader.css       # reader shell layout, overlays, painted stage/motion, fallback and calm/reduced-motion rules
│   │   └── tokens.css       # design tokens (single source, including --motion-*)
│   ├── App.svelte           # library-first reader shell: routing, history, progress, focus, keyboard/swipe, transitions and calm state
│   └── main.ts              # app entry
├── stories/
│   └── tortoise-and-hare/   # manuscript, story brief, validated book.json, art.json, narration.json and audio.json
├── tests/
│   ├── e2e/                 # Playwright E2E, narration/audio-stub, axe, painted views, motion, hotspots, offline PWA, enforced-CSP/headers, deploy artifacts and static reference-plate checks
│   ├── fixtures/            # valid/invalid book fixtures and synthetic narration clips
│   ├── performance/         # Chromium runtime performance budget suite (pnpm test:perf)
│   ├── unit/                # Vitest unit tests (painted pipeline, reader shell discipline, motion, narration/audio, SSR views, validators)
│   ├── visual/              # Chromium visual tests and forty-two Linux-canonical baselines (painted reader views/states + static grown-ups)
├── tools/
│   ├── assets/              # manifest source, validate:assets, painted-art optimizer, painted review renderer
│   ├── content/             # validate-books.ts content validator CLI
│   ├── docs/                # offline Markdown link/anchor checker CLI (`pnpm check:docs`) and README
│   └── narrate/             # local build-time Python narration CLI, tests and README
├── index.html               # clean app shell (~0.74 kB; no inline scripts or production scenes)
├── package.json
├── pnpm-lock.yaml
├── wrangler.jsonc           # Workers static-assets config, SPA fallback, Previews block
├── vite.config.ts
└── vitest.config.ts / playwright.config.ts / playwright.config.visual.ts / playwright.performance.config.ts
```

## Design tokens

All design values live in `src/styles/tokens.css` as CSS custom properties for color, typography, spacing, radius, shadow, motion and layout. Components read tokens only through `var(--token)`. Motion tokens (`--motion-*`) cover page transitions, parallax depth/travel, ambient drift and calm overrides, mirrored by `src/lib/motion/tokens.ts`; see the [Reader shell reference](docs/reader-shell.md) and [Visual style bible](docs/art/style-bible.md). The global art token layer lives in `src/styles/art-tokens.css`, imported by `tokens.css`, and defines `--art-*` groups for the meadow palette, light/shadow, characters, depth/atmosphere and text-safe/UI pairs. Art docs, UI, hotspot/fallback SVGs and static reference plates use these token names, and `pnpm validate:assets` checks token groups, contrast pairs and reference-plate token fallbacks.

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
- Production PWA icons are committed in `public/icons/`: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` and the linked `apple-touch-icon-180.png`. `pnpm validate:assets` checks the manifest entries (192/512 any and 512 maskable) and icon dimensions; the manifest source is `tools/assets/manifest.json` and no `public/manifest.json` exists.
- The service worker is generated at build time and registered only in production. `pnpm dev` does not register it. Workbox precaches the built shell (`**/*.{js,css,html,woff2,txt}` plus manifest icons and the linked 180×180 apple-touch-icon), the 11 painted runtime WebPs (`art/**/*.webp`) and all 45 audio MP3s (`audio/**/*.mp3`: 32 narration clips + 13 ambience/music beds) — 70 entries total, 5,250,006 bytes within the 5.5 MiB budget — so the library, all 11 painted reader views and narration/bed playback work offline after the first load, including deep links. `pnpm build` fails closed via the precache guard when a required entry is omitted, an unwanted docs/audition/raw/review artifact appears, or the byte budget is exceeded. Hotspot cues are synthesized Web Audio sounds with no audio assets, no new storage keys and no network requests. The legacy kit/gallery/review artifacts are never shipped or precached.
- Offline precache, deep-link navigation for all 11 painted views, app-shell behavior and offline narration/bed playback (with Sound preference, ducking, pause/stop and calm error fallback) are covered by Playwright E2E tests.
- **Enforcing CSP and security headers:** `public/_headers` emits the production policy into `dist/_headers`, and `pnpm build` fails closed via a validation guard in `vite.config.ts`. The policy is self-only with no `'unsafe-eval'` or inline scripts; the only inline allowance is `style-src 'unsafe-inline'` for Svelte/Motion inline styles. Zod runs in jitless mode (`src/lib/zod-config.ts`) so its eval probe never fires. Production Playwright verification serves `dist/` with the emitted headers applied and checks zero `securitypolicyviolation` events, console/page errors or third-party requests in Chromium, WebKit and Firefox, including fonts, painted images, audio, dynamic inline styles, motion, manifest, service worker/precache and an offline painted deep link.
- **Install control and update notice:** the Library (`/`) shows a quiet `Install app` button only when the browser fires a valid `beforeinstallprompt` event; activating it calls the deferred prompt, and the button hides for the rest of the page session after acceptance, `appinstalled`, or prompt dismissal, using in-memory state only (no new storage key). It is structurally absent from Story Pages and every other view. `/grown-ups` carries static Add-to-Home-Screen guidance with no external links or images. The production service worker uses prompt-mode module registration in `src/main.ts` (no inline script, no registration in `pnpm dev`, no automatic reload): a waiting update surfaces one calm `App update` notice globally with `Refresh` and `Dismiss`; `Refresh` sends `SKIP_WAITING` to the waiting worker and reloads once when it takes control, while `Dismiss` hides that waiting update for the page session with no storage key and playback/navigation keep working.

## Pre-alpha caveats and out of scope

The library-first single-story reader shell, page navigation, manuscript, story brief, validated `book.json`/`art.json`/`narration.json` manifests, painted art pipeline and committed review pack for all eleven _Sunny Meadow Race_ views, generated narration assets (sentence clips, `narration.json` and docs-only auditions), visual art-direction foundation, stage motion/calm mode and narration playback/read-along exist in this repository. The reader shell renders validated stories with painted art on every view of this story (token fallback stages remain for stories without painted art; not-found and grown-ups stay HTML/CSS), and covers the full cover → pages 1–8 → end journey with local progress plus delivered narration playback, read-along highlighting, Pause/Resume/Replay/Sound controls, persistent Sound preference, calm retryable fallback status and manifest-driven tap-to-discover hotspots with production cue/response visuals, calm equivalents and optional synthesized Web Audio cues. Offline audio precaching is delivered; backend/accounts are not built yet; multi-book catalog management (search, filtering, per-book admin) is out of scope for the single-story shelf-ready library. Final art approval was granted by a human on 2026-12-21 ([approval record](conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md)); narration voice approval remains a human decision pending human listening (see [docs/audio/narration.md](docs/audio/narration.md)) and SFX/music listening approval remains pending ([listening review](docs/audio/listening-review.md)). Real-device, real-AT/hardware and zoom manual QA is pending — not yet executed; see [docs/manual-qa.md](docs/manual-qa.md). CI runs on GitHub Actions and the app is deployed from GitHub via Cloudflare Workers Builds at <https://little-library.ansyar.dev/> — see [docs/deployment.md](docs/deployment.md) and [docs/performance.md](docs/performance.md). Dependencies are pinned exactly and recorded in `docs/dependency-licenses.md`.

## License

App code is MIT licensed — see `LICENSE`. Font and dependency licenses are recorded in `docs/dependency-licenses.md`. The in-app summary ledger lives on the `For grown-ups` page (see [docs/grown-ups.md](docs/grown-ups.md)).
