# Little Library — Technology Stack

## Summary

- **Application:** Static single-page PWA built with **Vite + Svelte + TypeScript (strict)**. Tablet-landscape-first; no backend at runtime.
- **Animation:** **Motion (MIT)** drives SVG/DOM animation, parallax and page transitions, with a small typed cue layer for narration-synced beats; WAAPI/CSS for simple ambient loops.
- **Styling:** Modern CSS with custom-property design tokens shared between the HTML UI and SVG theme colors; self-hosted OFL fonts (Andika 400/700 for body text; Fredoka 500/600 as the display face, selected at scaffold time).
- **Content model (hybrid):** Each story has a strict typed `book.json` manifest (Zod, `schemaVersion: 1`) holding metadata, ordered page text, tap moments and scene keys, plus an optional sibling `narration.json` manifest (Zod, `schemaVersion: 1`) for voice/model metadata, clip paths and word timings; both are documented in [docs/content-schema.md](../docs/content-schema.md). Reusable Svelte scene components compose modular SVG art kits and rigs, so engine data and bespoke spread art stay cleanly separated. All asset paths are relative so future stories can reuse kits.
- **Content schema & validation:** `zod` `4.6.7` (MIT) is an exact-pinned runtime dependency used by the pure TypeScript schema modules under `src/lib/book/` (exported through `src/lib/book/index.ts`; no Node-only imports or browser globals, and not imported by the app start screen yet). The Node-run TypeScript validator CLI `tools/content/validate-books.ts` (`pnpm validate:content`, wired into `pnpm verify` after `validate:assets` and before `build`) validates `stories/*/book.json`, manuscript cross-checks and optional/explicit `narration.json` offline and deterministically. The contract lives in [docs/content-schema.md](../docs/content-schema.md). *Recorded 2026-12-16.*
- **Audio:** Native `HTMLAudioElement` wrapped in a typed `AudioController` — first-tap unlock, per-sentence clips, pause/replay/mute, timing events for highlighting. No Web Audio scheduler or Howler in v1; Web Audio can be added later if SFX or ducking need it.
- **Narration pipeline:** Python tool under `tools/narrate/` (local venv) runs **Kokoro TTS v1.0** (Apache-2.0 weights) to generate sentence clips and a timing manifest. Outputs are transcoded to web-friendly audio and committed under `public/audio/<story-id>/<sentence-id>.mp3` with a sibling `narration.json` timing manifest following [docs/content-schema.md](../docs/content-schema.md). The real story currently has no narration manifest or audio yet. If Kokoro is unavailable or a voice is rejected after listening, the tool is isolated enough to swap for a human-recorded clip set with the same narration contract.
- **Asset pipeline:** Node/TypeScript tools under `tools/assets/` validate and prepare SVG kits, optimize SVGs while preserving IDs, and keep manifest types in sync. The current validator also enforces `--art-*` token groups, WCAG contrast pairs, reference-plate structure and token fallbacks; art direction lives in [docs/art/](../docs/art/style-bible.md), and reference plates are docs-only (never bundled or precached). Generated outputs are committed; the app never runs Python or TTS at runtime.
- **PWA & offline:** `vite-plugin-pwa` 2.0.0 with Workbox precaches the shipped app shell, fonts, icons and manifest, and registers the service worker in production only. The scaffold supplies the manifest and icons; page SVGs, audio clips, a quiet update notice and the full install/update UX arrive with the reader and offline track (RM-16).
- **Hosting & CI:** Public GitHub repository [`mansyar/little-library`](https://github.com/mansyar/little-library) with GitHub Actions CI (`.github/workflows/ci.yml`) running parallel `verify`, `e2e` and `visual` jobs on pull requests to `main`, pushes to `main`, and manual dispatch. **Cloudflare Workers Builds** is Git-connected to the repo as the static-assets Worker `little-library` (no Worker script): production branch `main`, root directory blank, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, preview command `pnpm exec wrangler preview`, preview builds enabled, and toolchain from the Workers Builds image defaults (Node `24.22.1`, reads `.nvmrc` `24`; pnpm `12.21.0` from `packageManager`) with no `NODE_VERSION`/`PNPM_VERSION` build variables. Root `wrangler.jsonc` (pinned `wrangler` `4.173.1` devDependency) serves `./dist` with `assets.not_found_handling: "single-page-application"` for the SPA fallback and includes the required top-level `"previews": {}` block for `wrangler preview` (empty for this static-assets Worker; `assets` and `compatibility_date` stay top-level; asserted by the deploy-artifact test); there is no `_redirects` file. Production is the authoritative custom domain <https://little-library.ansyar.dev/> with Worker Preview builds for pull requests; no repository secrets or runtime environment variables. Production was originally uploaded manually as Worker versions before the repository was Git-connected, and the first Workers Build for PR #1 failed; that preview failure was fixed by adding the top-level `previews` block. Workers Builds production deploys and Worker Preview builds are now live and run on subsequent pushes. CI and deployment settings, branch protection, rollback via Workers Version History/Deployments and `wrangler deployments`/`versions`, and verification are documented in [docs/deployment.md](../docs/deployment.md). *Recorded 2026-12-15 when GitHub Actions CI and Cloudflare Workers Builds went live.*
- **Testing & quality:**
  - **Vitest** for unit tests: Zod book/narration schema validation, content validator, timing/cue helpers, audio controller logic.
  - **Playwright** for E2E, interaction tests and deterministic visual frames (freeze animations, wait for fonts/audio, screenshot); Chromium and WebKit projects.
  - **axe-core** accessibility checks in Playwright.
  - Manual real-device QA on an iPad in Safari before launch.
  - CI runs `pnpm verify`, `pnpm test:e2e` (Chromium + WebKit, axe included) and `pnpm test:visual` (Chromium against the Linux-canonical baseline with documented cross-OS tolerance) in parallel GitHub Actions jobs; local full gate is `pnpm verify:full`. Runbook: [docs/deployment.md](../docs/deployment.md).
- **Lint / format / typecheck:** **oxlint + oxfmt + `svelte-check`**. oxfmt formats `.svelte` with `svelte: true` (delegates Svelte structure to its bundled Prettier path and needs the installed `svelte` compiler). oxlint currently lints TypeScript/JavaScript fully but not Svelte templates, so template correctness leans on `svelte-check`, axe and Playwright.
- **Local dev environment:** Windows; Node 24.22.2; Python 3.13.5; pnpm 12.21.0; local Chrome + Playwright Chromium and WebKit browsers; no containers, no secrets or `.env` files expected. `packageManager` and all direct dependency versions are exact-pinned; `pnpm-lock.yaml` is committed.
- **Storage:** No database. Story content, audio and manifests live in Git; runtime state (last page, sound preference) is local-only in the browser.
- **Constraints:** Free/open-source only; permissive licenses (MIT/Apache-2.0/ISC/OFL). Kokoro weights are Apache-2.0; `espeak-ng` (GPLv3) is used only by the local narration tool if required and is not redistributed. No third-party runtime network requests.

## Rejected Alternatives

- **Rive CLI** — gated publishing (login, allowance, watermark); ruled out.
- **React / vanilla / Astro** — Svelte gives the best size/control balance for an SVG-heavy single-story PWA.
- **GSAP** — capable but closed-source; Motion (MIT) chosen.
- **Tailwind / Sass** — unnecessary for a bespoke UI with token-driven CSS.
- **Web Audio scheduler / Howler.js** — overkill for sentence-clip narration.
- **Fully manifest-driven renderer / bespoke pages** — hybrid manifest + reusable scene components balances reuse and per-spread craft.
- **Runtime TTS in the browser** — large download, cold start, poor offline fit; build-time generation chosen.
- **Hand-written service worker** — vite-plugin-pwa is safer and less code.
- **GitHub Pages / Netlify / Vercel** — viable, but Cloudflare Workers Builds gives free CDN/Worker Previews with no bandwidth concern and keeps the existing custom domain.
- **Native wrappers / game engines** — app-store builds are a non-goal; the web PWA is the showcase.

## Upgrade & Maintenance Policy

- Exact version pins plus committed `pnpm-lock.yaml`; dependency reviews at milestones (and roughly quarterly), always gated by typecheck, tests and visual checks.
- Node 24 LTS as runtime; pin Kokoro model version/voice in the narration tool and record it in the manifest so narration can be regenerated reproducibly.

## Open Questions & Assumptions

- Foundation packages are pinned at scaffold time (Svelte 5, Vite 8, TypeScript 6, vite-plugin-pwa 2, Playwright, Vitest, oxlint/oxfmt); Motion is pinned when its track begins, and Zod is pinned at `4.6.7` for content schemas (recorded 2026-12-16).
- Browser targets: current evergreen Chrome, Safari/iPadOS and Firefox; older browsers best-effort (assumption).
- oxlint template limitation for Svelte accepted; revisit if Oxc adds template linting.
- Font pairing resolved at scaffold time and recorded in [docs/art/style-bible.md](../docs/art/style-bible.md): Andika body / Fredoka display. Revisit only if real-device reading tests reject it.
- Final audio codec (MP3 vs AAC/M4A) confirmed during the audio track after a Safari compatibility check.
- PWA precache scope tested against real bundle size so first load stays fast on tablets. Scaffold baseline (2026-12-15): production JS 12.29 kB gzip, CSS 1.64 kB gzip, fonts 16.24–19.47 kB each; revisit when page art and audio join the precache.
