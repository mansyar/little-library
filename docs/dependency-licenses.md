# Dependency licences

Last verified: 2026-12-20 from the installed packages under `node_modules/` and the committed pin in `package.json` / `pnpm-lock.yaml`, plus the local narration tool venv metadata under `tools/narrate/.venv/Lib/site-packages/` and `tools/narrate/requirements.txt` (2026-12-16) and the in-app structured licence ledger in `src/lib/grown-ups/data.ts`. Only direct app dependencies are summarized in the first table; the local-only Python narration tool section below also lists its pinned transitive packages. The in-app ledger rendered at `/grown-ups` summarizes this document; this document remains the detailed source.

## Direct dependencies

| Package                        | Version | Scope         | Licence           |
| ------------------------------ | ------- | ------------- | ----------------- |
| `motion`                       | 15.0.3  | runtime       | MIT               |
| `svelte`                       | 5.61.1  | runtime       | MIT               |
| `zod`                          | 4.6.7   | runtime       | MIT               |
| `@axe-core/playwright`         | 4.14.1  | dev / test    | MPL-2.0           |
| `@playwright/test`             | 1.66.0  | dev / test    | Apache-2.0        |
| `@sveltejs/vite-plugin-svelte` | 7.3.3   | dev / build   | MIT               |
| `@types/node`                  | 24.19.5 | dev / types   | MIT               |
| `@vitest/coverage-v8`          | 5.1.2   | dev / test    | MIT               |
| `oxfmt`                        | 0.83.0  | dev / tooling | MIT               |
| `oxlint`                       | 1.98.0  | dev / tooling | MIT               |
| `sharp`                        | 0.35.6  | dev / build   | Apache-2.0        |
| `svelte-check`                 | 4.8.0   | dev / tooling | MIT               |
| `typescript`                   | 6.0.3   | dev / tooling | Apache-2.0        |
| `vite`                         | 8.4.3   | dev / build   | MIT               |
| `vite-plugin-pwa`              | 2.0.0   | dev / build   | MIT               |
| `vitest`                       | 5.1.2   | dev / test    | MIT               |
| `wrangler`                     | 4.173.1 | dev / deploy  | MIT OR Apache-2.0 |

`motion` (`motion/mini`) is the exact-pinned MIT-licensed motion runtime from Motion B.V. (installed `node_modules/motion/LICENSE.md`); the app imports only `motion/mini`, tree-shaken into the production bundle and recorded in `conductor/tech-stack.md`. `@axe-core/playwright` is a test-only tool and is not included in the production build. `sharp` (Apache-2.0, exact-pinned devDependency) is build/asset tooling used by `tools/assets/optimize-painted-art.ts` to deterministically encode painted 1600×1000 PNG masters into runtime WebP derivatives; it is not imported by the app and is not included in the production bundle. The asset validator and painted review-render tool are Node/TypeScript build tools using existing dependencies; no runtime dependency was added for the painted pipeline. `wrangler` is deploy and configuration tooling and is not included in the production bundle. The CSP/security headers and PWA install/update work add no runtime dependency: `public/_headers` and `vite.config.ts` guards are static/build-time only, the install control and update notice use existing Svelte/browser APIs and in-memory state, and `zod` runs in its built-in jitless mode (`src/lib/zod-config.ts`) under the enforcing CSP. All runtime dependencies use permissive licences.

## In-app licence ledger (`/grown-ups`)

The app renders a structured summary of the licences below on its
`For grown-ups` page (`/grown-ups`, linked only from Library, Cover and End).
The page's single source of truth is `LICENCE_LEDGER` in
`src/lib/grown-ups/data.ts`, rendered as plain text with no external links;
its categories are application code, bundled runtime libraries, bundled
fonts, story text and artwork (including the AI-generated illustration
provenance entry), narration and audio, and local-only build tools (not
redistributed). This document remains the detailed source for the same facts —
full tables, file lists and provenance — and the page is orientation, not a
second record: see [For grown-ups](./grown-ups.md#licences-and-credits).

## Story illustrations (AI-generated at build time)

The painted story illustrations are original Little Library content, AI-generated at build time under human art direction. They are not produced by a runtime model or external service:

- **Antigravity image-generator** (Nano Banana Gemini image model) produced the
  approved Story Page 3 and Story Page 7 spike anchors.
- **Qwen-Image 2.1** (GGUF, local ComfyUI build-time) produced the recomposed
  Cover (without a style reference, keeping the left safe zone clear) and the
  remaining eight views using the approved Story Page 3 painting as visual
  style reference.
- Model weights stayed on the local build machine and are not bundled or
  redistributed. The app only loads static optimised WebP derivatives; **there
  are no runtime AI calls**, no external links and no third-party runtime
  requests.
- Provenance is recorded in `stories/tortoise-and-hare/art.json` (manifest and
  per-scene entries, validated to reject external URLs) and in the
  `story-art-illustrations` entry of the grown-ups ledger.
- **Human final-art approval was granted on 2026-12-21** at the Tower human
  merge gate (all 11 painted views approved; see the archived approval record
  `conductor/archive/20261220-painted-book-art-rework/verification/final-art-approval.md`).
  The 11 painted
  WebPs (`public/art/tortoise-and-hare/*.webp`, 1,819,264 bytes total) ship as
  story assets and are precached; the 1600×1000 PNG masters under
  `docs/art/masters/` are docs-only and never shipped. See the
  [painted art pipeline](./art/painted-art.md).

Keep the two in sync: `tests/unit/grown-ups-data.test.ts` compares the ledger
entries against `package.json`, `LICENSE`, the shipped OFL texts, the
book/narration manifests and the tables in this document, and
`tests/unit/check-docs.test.ts` pins this cross-reference. When a version,
licence, font or tool changes, update `src/lib/grown-ups/data.ts` and this
document together (see [Updating this page and its docs](./grown-ups.md#updating-this-page-and-its-docs)).

## Bundled fonts

| Font    | Files                                                                                                | Licence                   | Licence text                            |
| ------- | ---------------------------------------------------------------------------------------------------- | ------------------------- | --------------------------------------- |
| Andika  | `src/assets/fonts/andika-latin-400-normal.woff2`, `src/assets/fonts/andika-latin-700-normal.woff2`   | SIL Open Font License 1.1 | `public/fonts/licenses/Andika-OFL.txt`  |
| Fredoka | `src/assets/fonts/fredoka-latin-500-normal.woff2`, `src/assets/fonts/fredoka-latin-600-normal.woff2` | SIL Open Font License 1.1 | `public/fonts/licenses/Fredoka-OFL.txt` |

## Local-only Python narration tool (not shipped)

The narration pipeline under `tools/narrate/` is a local build-time-only Python
tool. It is **not** shipped in `dist/`, is not required at app runtime, and the
app never invokes Python or TTS. Its exact pins live in
`tools/narrate/requirements.txt`; versions and licences below were verified
from installed package metadata in `tools/narrate/.venv/Lib/site-packages/`
on 2026-12-16. Model weights (`tools/narrate/models/`, gitignored) are
generated from `hexgrad/Kokoro-82M` v1.0 (Apache-2.0) and are never committed.

| Package             | Version  | Scope              | Licence                                                                     |
| ------------------- | -------- | ------------------ | --------------------------------------------------------------------------- |
| `kokoro-onnx`       | 0.6.1    | local / runtime    | MIT (installed package `LICENSE`; copyright github.com/thewh1teagle)        |
| `onnxruntime`       | 1.32.0   | local / runtime    | MIT                                                                         |
| `numpy`             | 2.5.5    | local / transitive | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0                          |
| `phonemizer`        | 3.6.0    | local / transitive | GPL-3.0-or-later (GPLv3+)                                                   |
| `espeakng-loader`   | 0.2.4    | local / transitive | Not declared in installed package metadata; bundles/loads eSpeak NG (GPLv3) |
| `attrs`             | 26.1.0   | local / transitive | MIT                                                                         |
| `cloudpickle`       | 3.1.3    | local / transitive | BSD-3-Clause                                                                |
| `dlinfo`            | 2.0.0    | local / transitive | MIT                                                                         |
| `flatbuffers`       | 26.12.11 | local / transitive | Apache-2.0                                                                  |
| `joblib`            | 1.6.0    | local / transitive | BSD-3-Clause                                                                |
| `packaging`         | 26.4     | local / transitive | Apache-2.0 OR BSD-2-Clause                                                  |
| `protobuf`          | 7.37.0   | local / transitive | BSD-3-Clause                                                                |
| `typing_extensions` | 4.16.0   | local / transitive | PSF-2.0                                                                     |

Local-only external tools (not redistributed, not in the app bundle, not
required at app runtime):

| Tool                 | Version used locally                | Licence | Notes                                                                                          |
| -------------------- | ----------------------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `ffmpeg` / `ffprobe` | 8.1.1                               | GPLv3   | Resampling, gain/limiter, MP3 encoding, probing, loudness measurement; local-only build tools. |
| eSpeak NG            | bundled via `espeakng-loader` 0.2.4 | GPLv3   | Phonemization for the local tool only; not distributed with the app.                           |
| `phonemizer`         | 3.6.0                               | GPLv3+  | Python phonemization wrapper installed only in the local venv; not distributed with the app.   |

The Kokoro-82M model weights themselves are Apache-2.0, and the generated MP3
clips/manifest are committed story assets.

The story-audio synthesis under `tools/audio/` (`generate.py`,
`listening_pack.py`) is likewise a local build-time-only tool: it uses
`numpy` (pinned in `tools/audio/requirements.txt`) and the local
`ffmpeg`/`ffprobe` above, neither is redistributed nor required at app
runtime, and the committed bed MP3s are original locally synthesized
story assets. See [Story audio](./audio/story-audio.md).

`phonemizer` (GPLv3+) and eSpeak NG (GPLv3) are local-only build dependencies
in the isolated venv; they are not redistributed, not part of `dist/`, and not
required by the app runtime. `kokoro-onnx`, `onnxruntime`, `numpy` and the
other transitive packages are likewise local-only. No credentials or secrets
are needed.

## Application code

Little Library application code is MIT licensed. See `LICENSE`.
