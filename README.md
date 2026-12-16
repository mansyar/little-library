# Little Library

A quiet corner for stories, made for children and their grown-ups.

**Status: pre-alpha.** This repository is a tablet-landscape-first storybook PWA scaffold with a real start screen, the approved manuscript and story brief for _The Sunny Meadow Race_, a typed story-content contract with a validated book manifest, and a complete art-direction foundation (style bible, fidelity checklist, asset conventions, `--art-*` tokens and five reference plates). The reader shell, narration runtime, production art kits and audio are still planned for later tracks.

## What it is

Little Library is a static single-page progressive web app built with Vite, Svelte and TypeScript. It ships a minimal branded start screen on a single design-token source, with self-hosted open-license fonts, no runtime services and no third-party network requests. Story content has a strict, versioned JSON contract validated offline; the reader UI, narration runtime and audio playback are not built yet.

## Stack

- Vite + Svelte 5 + TypeScript (strict) single-page app
- `vite-plugin-pwa` for the web manifest and production service worker
- Vitest with v8 coverage for unit tests
- Playwright for Chromium and WebKit end-to-end tests, axe accessibility checks and a Chromium visual baseline
- oxlint, oxfmt and `svelte-check` for static checks
- `zod` (exact-pinned `4.6.7`) for strict story and narration schemas, with a Node/TypeScript content validator
- Wrangler (exact-pinned) and a static-assets Worker config for Cloudflare Workers Builds, including the required `previews` block for Worker Previews
- pnpm with exact version pins

## Prerequisites

- Node 24 LTS (`.nvmrc` pins `24`; `package.json` requires `>=24 <25`)
- pnpm 12 (`package.json` pins `pnpm@12.21.0`)

## Install

```bash
pnpm install
pnpm exec playwright install chromium webkit
```

The second command downloads the Playwright browser engines used by `pnpm test:e2e` and `pnpm test:visual`.

## Commands

| Command                                             | What it does                                                                                                          |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                                          | Start the Vite development server with HMR. Does not register a service worker.                                       |
| `pnpm build`                                        | Build the production app into `dist/`, including the manifest, icons, fonts and service worker.                       |
| `pnpm preview`                                      | Serve the production build locally.                                                                                   |
| `pnpm test`                                         | Run unit tests once.                                                                                                  |
| `pnpm test:watch`                                   | Run unit tests in watch mode.                                                                                         |
| `pnpm test:coverage`                                | Run unit tests with v8 coverage and enforce the 80% gate.                                                             |
| `pnpm lint`                                         | Lint with oxlint.                                                                                                     |
| `pnpm format`                                       | Format files with oxfmt.                                                                                              |
| `pnpm format:check`                                 | Check formatting without writing.                                                                                     |
| `pnpm check`                                        | Typecheck Svelte and TypeScript with `svelte-check`.                                                                  |
| `pnpm validate:assets`                              | Validate tokens, art tokens, contrast pairs, reference plates, manifest, icons, fonts and licenses.                   |
| `pnpm validate:content`                             | Validate story book manifests, manuscript cross-checks and optional narration manifests offline.                      |
| `node tools/content/validate-books.ts [root]`       | Run content validation against a repository root containing `stories/*/book.json` (defaults to cwd).                  |
| `node tools/assets/render-art-plates.ts`            | Regenerate the PNG previews for the five docs-only SVG reference plates (uses Playwright Chromium).                   |
| `pnpm test:e2e`                                     | Build, preview and run Playwright E2E, axe and art-plate render checks on Chromium and WebKit.                        |
| `pnpm test:visual`                                  | Build, preview and compare the start screen against the Chromium visual baseline.                                     |
| `pnpm verify`                                       | Run the phase gate: `format:check`, `lint`, `check`, `test:coverage`, `validate:assets`, `validate:content`, `build`. |
| `pnpm verify:full`                                  | Run `verify`, then `test:e2e` and `test:visual`.                                                                      |
| `pnpm build && pnpm exec wrangler deploy --dry-run` | Validate `wrangler.jsonc` and built `dist/` assets offline without deploying.                                         |

Useful focused loops:

- Unit tests filtered: `pnpm test -- <pattern>`
- One Chromium E2E spec: `pnpm test:e2e -- --project=chromium <spec>`
- Update visual baselines only after reviewing an intentional change: `pnpm test:visual -- -u`

## Verification tiers

| Tier       | Command                                                                                                   | When                                                |
| ---------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Inner loop | targeted scripts such as `pnpm test:watch`, filtered unit or E2E runs                                     | while working                                       |
| Phase gate | `pnpm verify` — format check, lint, typecheck, unit coverage, asset validation, content validation, build | before every commit and phase                       |
| Full gate  | `pnpm verify:full` — `pnpm verify` plus E2E/axe on Chromium and WebKit and the Chromium visual check      | before opening a pull request and for any UI change |

Unit tests check the starter modules, asset validator and content schema/validator. Assets are checked by `pnpm validate:assets`; story manifests, manuscript alignment and optional narration manifests are checked by `pnpm validate:content`. Browser checks are split between Playwright E2E on Chromium and WebKit (including axe accessibility checks) and the Chromium-only visual baseline. The browser scripts manage their own preview server and stop it when done.

The visual baseline is Linux-canonical and compared with a small documented cross-OS tolerance (`threshold: 0.2`, `maxDiffPixelRatio: 0.002`) so Windows and Ubuntu agree without hiding real visual changes. Regeneration command, provenance and tolerance policy are in [Deployment and operations](docs/deployment.md#visual-baseline-regeneration-and-tolerance-policy).

## Story content

The story and narration manifest contract is documented in [Content schema](docs/content-schema.md). The real story manifest lives at `stories/tortoise-and-hare/book.json` alongside its [`manuscript.md`](stories/tortoise-and-hare/manuscript.md) and [`story-brief.md`](stories/tortoise-and-hare/story-brief.md); authoring-only notes stay in the manuscript. Run `pnpm validate:content` to check schemas, manuscript alignment and any optional narration manifests offline. The reader UI, narration runtime and audio clips for the real story are not implemented yet.

## Art direction

The visual system and story art direction are docs-only, token-driven and validated:

- [Visual style bible](docs/art/style-bible.md) — global house style, Sunny Meadow palette/light/type, depth-layer and motion language, and 10 page art beat maps for _The Sunny Meadow Race_.
- [Fidelity checklist](docs/art/fidelity-checklist.md) — production-grade review bar and the generate → render/capture → critique → revise → re-test → approve loop.
- [Asset conventions](docs/art/asset-conventions.md) — 1600×1000 SVG stage, safe zone/bleed, depth layers, naming, token fallbacks and validation expectations.
- [Reference plates](docs/art/reference/) — five SVG masters and their PNG previews under `docs/art/reference/previews/`; regenerate previews with `node tools/assets/render-art-plates.ts`.

Art tokens (`--art-*`) live in `src/styles/art-tokens.css`, imported by `src/styles/tokens.css`. Reference plates and previews are documentation only: they are not imported by the app, not emitted into `dist/` and not part of the PWA precache.

## CI and deployment

GitHub Actions (`.github/workflows/ci.yml`) runs three parallel jobs on pull requests to `main`, pushes to `main`, and manual dispatch: `verify` (`pnpm verify`), `e2e` (Chromium + WebKit, axe included) and `visual` (Chromium). Failing browser jobs upload Playwright `test-results/` artifacts for 7 days.

Cloudflare Workers Builds is connected to the GitHub repository and serves the production site from `main` as the static-assets Worker `little-library` at **<https://little-library.ansyar.dev/>**, with Worker Preview builds for pull requests. Root `wrangler.jsonc` serves `./dist` with `assets.not_found_handling: "single-page-application"` and includes the required top-level `"previews": {}` block for `wrangler preview` (the block may be empty for this static-assets Worker; `assets` and `compatibility_date` stay top-level, and the deploy-artifact test asserts the block is present; no Worker script and no `_redirects`). Workers Builds dashboard settings use production branch `main`, root directory blank, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, preview command `pnpm exec wrangler preview`, and preview builds enabled; the Workers Builds image provides Node `24.22.1` (reading `.nvmrc` `24`) and reads pnpm `12.21.0` from `packageManager`, so no `NODE_VERSION`/`PNPM_VERSION` variables are needed. The full runbook — prerequisites, remote setup, dashboard settings, PR preview flow, branch protection, rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`, and production verification — is in [docs/deployment.md](docs/deployment.md).

## Project structure

```text
.
├── .conductor/              # local Conductor working state and gitignored evidence
├── conductor/               # project workflow, specs, plans and phase evidence
├── docs/                    # deployment runbook, content schema, dependency licenses and art direction
│   └── art/                 # style bible, fidelity checklist, asset conventions, reference plates
├── public/                  # static assets served as-is (icons, font license texts)
│   ├── fonts/licenses/      # Andika-OFL.txt, Fredoka-OFL.txt
│   └── icons/               # placeholder PWA icons (192, 512, maskable 512)
├── src/
│   ├── assets/fonts/        # bundled Andika and Fredoka WOFF2 files
│   ├── lib/book/            # strict Zod book/narration schemas, types and helpers
│   ├── lib/content.ts       # start-screen copy
│   ├── styles/
│   │   ├── art-tokens.css   # --art-* visual system tokens (imported by tokens.css)
│   │   ├── fonts.css        # @font-face declarations
│   │   ├── global.css       # base styles
│   │   └── tokens.css       # design tokens (single source)
│   ├── App.svelte           # start screen
│   └── main.ts              # app entry
├── stories/
│   └── tortoise-and-hare/   # manuscript, story brief and validated book.json manifest
├── tests/
│   ├── e2e/                 # Playwright E2E, axe, PWA, art-plate render and dev checks
│   ├── fixtures/            # valid/invalid book fixtures and synthetic narration clips
│   ├── unit/                # Vitest unit tests
│   └── visual/              # Chromium visual baseline and test
├── tools/
│   ├── assets/              # manifest source, validate:assets validator and art-plate render tool
│   └── content/             # validate-books.ts content validator CLI
├── index.html
├── package.json
├── pnpm-lock.yaml
├── wrangler.jsonc           # Workers static-assets config, SPA fallback, Previews block
├── vite.config.ts
└── vitest.config.ts / playwright.config.ts / playwright.config.visual.ts
```

## Design tokens

All design values live in `src/styles/tokens.css` as CSS custom properties for color, typography, spacing, radius, shadow, motion and layout. Components read tokens only through `var(--token)`. The global art token layer lives in `src/styles/art-tokens.css`, imported by `tokens.css`, and defines `--art-*` groups for the meadow palette, light/shadow, characters, depth/atmosphere and text-safe/UI pairs. Art docs and SVG plates use these token names, and `pnpm validate:assets` checks token groups, contrast pairs and plate fallbacks.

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
- The service worker is generated at build time and registered only in production. `pnpm dev` does not register it.
- Full offline and install/update UX is deferred to RM-16. This scaffold only provides the build foundation.

## Pre-alpha caveats and out of scope

The manuscript, story brief, validated `book.json` manifest for _The Sunny Meadow Race_ and the visual art-direction foundation exist in this repository, but there is no reader shell, page navigation, production art pipeline, audio, narration runtime, backend or accounts yet. The real story has no narration manifest or audio files; the strict narration schema and validator support are ready for a future narration track. The start screen remains the only live app surface. CI runs on GitHub Actions and the app is deployed from GitHub via Cloudflare Workers Builds at <https://little-library.ansyar.dev/> — see [docs/deployment.md](docs/deployment.md). Dependencies are pinned exactly and recorded in `docs/dependency-licenses.md`.

## License

App code is MIT licensed — see `LICENSE`. Font and dependency licenses are recorded in `docs/dependency-licenses.md`.
