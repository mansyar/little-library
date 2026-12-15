# Phase 3 Verification — Documentation, Licence Metadata, and Integrated Verification

- **Track:** 20261216-kokoro-narration-pipeline — Build the Kokoro narration pipeline with voice audition, sentence clips, word timings, loudness, and licence metadata
- **Phase:** 3 — Documentation, Licence Metadata, and Integrated Verification
- **Date:** 2026-12-16
- **Branch:** `t3/kokoro-narration-pipeline` (worktree branch assigned to this track checkout; no branch switch performed)
- **Base commit:** `75266a83cd8e6b1f9da2e93d36655c3a227ecc92`
- **Head commit:** `9a54528a003494d52421caf62d094f3cfac76f3b`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| exact phase verification | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify:full` | 0 | Combined gate passed on head `9a54528`: manifest/clip validation passed, then full app verification (format, lint, check, coverage, assets, build, E2E Chromium+WebKit, visual) passed |
| narration validation | `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare` | 0 | `validated tortoise-and-hare: 10 pages, 32 sentences`; per-page counts cover 3, page-1 2, page-2 3, page-3 4, page-4 3, page-5 3, page-6 3, page-7 4, page-8 5, end 2; `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass` |
| format check | `pnpm format:check` (inside `pnpm verify:full`) | 0 | `oxfmt --check .` — all matched files correctly formatted; 3 touched docs formatted with `pnpm exec oxfmt` before commit |
| lint and type check | `pnpm lint && pnpm check` (inside `pnpm verify:full`) | 0 | `oxlint .` passed; `svelte-check` found 0 errors and 0 warnings |
| unit + coverage | `pnpm test:coverage` (inside `pnpm verify:full`) | 0 | 2 test files, 36 tests passed; coverage 89.69% statements / 87.96% branches / 92.85% functions / 89.77% lines |
| asset validation | `pnpm validate:assets` (inside `pnpm verify:full`) | 0 | 7/7 checks OK (tokens, art-tokens, art-plates, manifest, icons, fonts, licenses) |
| build + PWA | `pnpm build` (inside `pnpm verify:full`) | 0 | Vite production build succeeded; 14 precache entries, 116.05 KiB (unchanged); narration clips and auditions not precached |
| E2E (Chromium + WebKit) | `pnpm test:e2e` (inside `pnpm verify:full`) | 0 | 32 passed, 2 skipped (WebKit-only skipped preview/dev-SW isolation checks), 34 total; Chromium+WebKit start screen, axe, PWA, art plates, deploy artifacts, no third-party requests |
| visual | `pnpm test:visual` (inside `pnpm verify:full`) | 0 | 1 passed — tablet-landscape reference frame matches baseline |
| narration unit tests | `python -m unittest discover -s tools/narrate/tests -p "test_*.py"` | 0 | 86 stdlib-only tests passed in 2.844 s under system Python 3.13.5 (no venv/ffmpeg needed) |
| link check | PowerShell relative-link existence check over all 6 touched docs | 0 | No missing relative links (external `https://` links skipped) |
| inventory and hygiene | clip/audition size audit; `git status --porcelain` | 0 | 32 clips = 1,292,888 bytes; 3 auditions = 377,548 bytes; working tree clean before writing this evidence file; `.venv`, `models/`, `.cache/`, `tmp/` ignored and untracked |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-10 | Documentation covers setup, regeneration, audition, provenance and licence metadata for the narration pipeline. | Added `tools/narrate/README.md` (Windows/Python 3.13 setup, exact requirements, model URLs+SHA-256, gitignore, all commands, outputs, module map, loudness/timing, failure/atomicity/pruning, troubleshooting) and `docs/audio/narration.md` (status, provenance, artifact contract, loudness, regeneration, auditions/approval, licence summary). Updated `docs/dependency-licenses.md`, `conductor/product.md`, `conductor/tech-stack.md`, `README.md`. | met |
| AC-5 | Docs list model/runtime versions, licences, voice, speed, commands, local-only GPLv3 note; dependency licences and product open questions updated. | Model `hexgrad/Kokoro-82M` v1.0 rev `f3ff3571791e39611d31c381e3a41a3af07b4987` Apache-2.0; runtime `kokoro-onnx==0.6.1` / `onnxruntime==1.32.0`; all 13 exact requirements and installed-metadata licences tabulated in `docs/dependency-licenses.md`; voice `af_heart` (provisional), speed 0.9, `en-US`; commands documented; ffmpeg/ffprobe GPLv3, eSpeak NG GPLv3, phonemizer GPLv3+ recorded as local-only/not redistributed/not app runtime; product and tech-stack narration notes/open questions synchronized. | met |
| AC-6 | Python tests and expected failure modes pass/documented; `pnpm verify:full` passes unchanged. | 86 narration unit tests passed; failure/atomicity/troubleshooting documented in `tools/narrate/README.md`; exact `validate && pnpm verify:full` command exited 0 with all app layers passing. | met |
| AC-7 | Git has no venv/models/cache/secrets/temp; narration audio within budget; production app unchanged. | `git status --porcelain` clean before evidence write; ignored local dirs confirmed; 32 clips total 1,292,888 bytes ≤ 2,621,440 bytes; 3 docs-only auditions 377,548 bytes; no app source/package/PWA/precache changes in this phase; precache 14 entries / 116.05 KiB unchanged. | met |
| NFR-1 | App runtime does not require Python/TTS or third-party network access. | Docs explicitly state local build-time only; no app source/dependency changes; E2E start-screen no-third-party-request and PWA checks passed; `dist/` unchanged in composition. | met |
| NFR-3 | Committed narration audio ≤ 2.5 MB; auditions docs-only; weights/venv not committed. | Measured 1,292,888 bytes clips; auditions 377,548 bytes under `docs/audio/auditions/` not referenced by app/precache; `tools/narrate/.venv`, `models`, `.cache`, `tmp` gitignored and untracked. | met |
| NFR-4 | Licences verified and documented; GPL local-only tools not redistributed. | `docs/dependency-licenses.md` records installed venv metadata for every pinned package (including numpy compound licence, phonemizer GPLv3+, espeakng-loader no declared field / eSpeak NG GPLv3, MIT for kokoro-onnx per installed LICENSE) and local-only ffmpeg/ffprobe GPLv3; not shipped in `dist/` or required at runtime. | met |
| NFR-8 | No app code/dependency changes; gates green. | Touched docs only (`tools/narrate/README.md`, `docs/audio/narration.md`, `docs/dependency-licenses.md`, `conductor/product.md`, `conductor/tech-stack.md`, `README.md`); `pnpm verify:full` green. | met |

## Documentation coverage checklist

- [x] Setup instructions: Windows repo-root Python 3.13, Node/pnpm only for app gates, venv creation, exact requirements install, model downloads + SHA-256 verification, `.gitignore` local-only paths.
- [x] Commands: default generate (`--story tortoise-and-hare [--voice af_heart] [--speed 0.9]`), alternate voice, auditions, validate, unit tests; no invented flags.
- [x] Output paths and artifact contract: 32 sentence MP3s at `public/audio/tortoise-and-hare/`, manifest `stories/tortoise-and-hare/narration.json` schemaVersion 1, fields, word shape `{text,startMs,endMs}`, all `timingSource: estimated`, page/sentence counts, 10 ms duration tolerance, atomic publish/pruning.
- [x] Loudness: target -16.0 ± 1.0 LUFS and ≤ -1.5 dBTP, measured -16.3 LUFS / -2.1 dBTP / LRA 1.8 LU, uniform +10.20 dB gain and -2.00 dBFS limiter ceiling, re-measurement ffmpeg `ebur128` snippet, where validation reports values.
- [x] Provenance and licensing: model id/version/revision/licence/source; runtime exact versions and installed-metadata licences; ONNX CPU fallback because reference `kokoro` requires Python <3.13; local-only GPLv3/GPLv3+ tools not redistributed; no credentials/secrets.
- [x] Voice audition section: table of `af_heart` (6.496 s, 104,951 bytes), `af_bella` (6.885 s, 111,221 bytes), `af_nicole` (10.006 s, 161,376 bytes) at `docs/audio/auditions/tortoise-and-hare/*.mp3`; same `page-1` excerpt at speed 0.9; docs-only/not app/precache; how to regenerate with `--voice` then `validate`.
- [x] Approval status explicit: **pending human listening; not approved.** Default `af_heart` is provisional throughout README, narration doc, product, tech-stack, root README and evidence.
- [x] Cross-links: `docs/audio/narration.md` links `tools/narrate/README.md`, `docs/dependency-licenses.md`, `conductor/product.md`, `conductor/tech-stack.md`; root README links narration docs and setup; all relative links resolve.
- [x] Existing README/art/licence/deployment sections and existing `conductor/product.md` / `conductor/tech-stack.md` content preserved with targeted edits.

## Voice approval and measurements preserved

- **Voice approval status:** **pending human listening — not approved.** No final voice selection was made or claimed in this phase; `stories/tortoise-and-hare/narration.json` remains `voice: "af_heart"`.
- **Committed story narration:** 32 MP3 clips, 1,292,888 bytes (budget 2,621,440 bytes), 78.60 s summed duration; 32/32 clips validated as MP3 44.1 kHz mono with duration tolerance ≤ 10 ms and all timings `"estimated"`.
- **Loudness measurements preserved:** -16.3 LUFS integrated, -2.1 dBTP true peak, LRA 1.8 LU; uniform +10.20 dB gain, -2.00 dBFS limiter ceiling; target pass.
- **Audition inventory preserved:** total 377,548 bytes; `af_heart` 104,951 bytes / 6.496 s, `af_bella` 111,221 bytes / 6.885 s, `af_nicole` 161,376 bytes / 10.006 s.
- **App gates:** format/lint/check/coverage/assets/build/E2E/visual all passed; PWA precache remains 14 entries / 116.05 KiB.

## Deviations

- Checkout branch is `t3/kokoro-narration-pipeline` rather than the brief's `feat/20261216-kokoro-narration-pipeline`; branch switching is forbidden, so all Phase 3 commits remain on the assigned worktree branch.
- Installed `kokoro-onnx==0.6.1` package metadata ships an MIT `LICENSE`, while `tools/narrate/config.py` defines an unused `RUNTIME_LICENSE = "Apache-2.0"`. Documentation records the installed metadata (MIT for `kokoro-onnx`, Apache-2.0 for Kokoro-82M weights) and notes the discrepancy; `config.py` was left unchanged as it is outside Phase 3 Touches and the constant does not affect manifest output.

## Notes

- Commits: `6f8f8a2` (`docs(narrate): add pipeline README and narration provenance guide`), `9a54528` (`docs: sync narration licences, product notes, stack, and README`).
- Evidence file left uncommitted for the primary/conductor state commit.
- No app source/tests/package/PWA/generated audio/manifest changes; no edits to `plan.md`, `spec.md`, `metadata.json`, `tracks.md`, `conductor/index.md`, `review.md`, `pr.md`, or other tracks' files.
- No subagents, no user questions, no web access; all verification commands ran synchronously in the foreground.
- Commands requiring `oxfmt` formatting fixes were limited to the 3 newly added/edited Markdown docs; no unrelated files were reformatted.

## Primary verification

- **Date:** 2026-12-16
- **Head verified:** `9a54528a003494d52421caf62d094f3cfac76f3b`
- **Command:** `tools/narrate/.venv/Scripts/python.exe tools/narrate/narrate.py validate --story tortoise-and-hare && pnpm verify:full`
- **Exit code:** 0
- **Result:** verified — `validate` reported 10 pages / 32 sentences and `manifest narration.json: voice=af_heart, clips=32, duration=78.60s, checks=pass`; `pnpm verify:full` passed format:check, oxlint, svelte-check, 36 vitest tests at 89.69% statements, 7/7 asset checks, production build with unchanged 14-entry / 116.05 KiB precache, 32 E2E passed + 2 skipped across Chromium/WebKit, and 1 visual baseline pass.
- **Additional checks:** 86 narration unit tests passed under system Python 3.13.5; all relative Markdown links in touched docs resolve; clip total 1,292,888 bytes ≤ 2,621,440 bytes; audition total 377,548 bytes; `git status` clean prior to this evidence file; voice approval remains pending human listening.
- **Guard note:** the scope guard reports `conductor/product.md` and `conductor/tech-stack.md` under its blanket `conductor/**` state-file rule, but both paths are explicitly declared in this phase's `Touches` and required by FR-10/AC-5 for documentation synchronization. No conductor state files (`plan.md`, `spec.md`, `metadata.json`, `tracks.md`, `conductor/index.md`, `review.md`, `pr.md`) were modified by the subagent.
- **Follow-up noted:** `tools/narrate/config.py` has an unused `RUNTIME_LICENSE = "Apache-2.0"` constant that disagrees with installed `kokoro-onnx==0.6.1` MIT metadata; documentation follows installed metadata and the constant will be corrected in an integration follow-up commit outside this docs-only phase scope.
