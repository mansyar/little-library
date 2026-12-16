# Phase 4 Verification - Product Alignment and Reader Documentation

- **Track:** `20261216-reader-shell`
- **Phase:** 4 - Product Alignment and Reader Documentation
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-reader-shell`
- **Phase base commit:** `6d49a12fea992d9253364f2ce82cd2096c91602c`
- **Head commit:** `e281f9a2357db3b5ac203c51a8532038ac2b6dea`
- **Result:** verified

## Task commits

| Task | Commit | Subject |
| --- | --- | --- |
| P4.T1 | `e281f9a2357db3b5ac203c51a8532038ac2b6dea` | `docs(reader): document reader shell and align product guides` |
| P4.T2 | `e281f9a2357db3b5ac203c51a8532038ac2b6dea` | `docs(reader): document reader shell and align product guides` |

All Phase 4 changes are docs-only and land in one grouped commit strictly inside the
Touches (`docs/reader-shell.md`, `docs/art/asset-conventions.md`, `README.md`,
`conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`).
No `src/**`, `tests/**`, `tools/**`, config, `package.json`, `conductor/workflow.md`,
`docs/deployment.md`, `docs/content-schema.md`, `plan.md`, `metadata.json`, `tracks.md`
or `review.md` changed. This evidence file is left untracked for the primary state
commit.

## Files changed

| File | Change |
| --- | --- |
| `docs/reader-shell.md` | New canonical reader-shell reference: route map and canonicalization/History API behavior; Vite eager `import.meta.glob('../../../stories/*/book.json')` library discovery with strict `BookManifestSchema`, deterministic title-then-id ordering, invalid/duplicate exclusion and friendly empty state; view/UI/placeholder-art inventory (inline token-SVG only in `src/components/reader/**` and `src/styles/reader.css`, no rasters, no `<text>`, no `src/lib/art/**` imports, 16:10 full-bleed stage with HTML overlays, self-hosted Fredoka/Andika); navigation and accessibility (Start story/conditional Continue, Back/Next, keyboard and ~48 px swipe guards, Read again per-story clear, Back to library, focus `#reader-main`, per-view titles, 64 px targets, visible focus, axe zero serious/critical, 1280×800/1024×768/390×844); progress key/schema/fallbacks; placeholder art vs production kit, PWA offline precache and gzip budgets; explicit future hooks for RM-9 narration, RM-10 motion and RM-11 hotspots without claiming they exist. |
| `docs/art/asset-conventions.md` | Added section 8 "Reader shell placeholder art" and updated the section 7 wording from app/start-screen to app shell: inline token-SVG placeholders live in reader components, are not production kit parts, do not import `src/lib/art/**`, contain no `<text>` or rasters, and production spread/kit wiring remains future work. Existing conventions untouched. |
| `README.md` | Replaced stale start-screen-only / reader-not-built / `src/lib/content.ts` claims with library-first reader-shell status, routes/progress link to `docs/reader-shell.md`, pending production art/voice/narration/motion/hotspots, four reader visual baselines for `test:visual`, updated project structure (`src/lib/reader/`, `src/components/reader/`, `src/lib/ui-strings.ts`, `src/styles/reader.css`, `tests/visual/reader-shell.spec.ts`, removal of `src/lib/content.ts` and start-screen baseline), multi-book catalog management out of scope. Preserved `pnpm check:docs`, `tools/docs/README.md`, verify chain, CI Node 24 action notes, deployment link and Fredoka/Andika content. |
| `conductor/product.md` | Updated core flows/scope/non-goals/risks/open questions for the delivered library-first single-story entry and complete reader shell with placeholder art; shelf-ready single-story library in scope; multi-book catalog management out of scope; calm noise-free, child-led no-auto-advance UX; narration/motion/hotspots/final art remain explicitly future/pending. |
| `conductor/product-guidelines.md` | Split UX section into implemented reader-shell rules (library-first nook, Start/Continue, Back/Next + keyboard/swipe, no auto-advance, Read again clears, focus/titles/reduced motion, 64 px targets, placeholder art) and planned later-track items (sound/narration RM-9, motion/calm mode RM-10, hotspots RM-11). |
| `conductor/tech-stack.md` | Added reader-shell architecture (routes/library/progress/input modules, components, strings, styles, progress key/schema, no kit imports), clarified `BookManifestSchema` is imported by the library loader, marked Motion/AudioController as future RM-10/RM-9, documented PWA precache/offline and dev isolation, expanded unit/E2E/visual coverage (16:10 four Linux-canonical baselines, Svelte SSR empty-library test, Chromium offline service-worker test, gzip budget assertions), updated storage and measured build numbers; preserved docs checker, CI Node 24 action notes and production-kit-unimported facts. |

## Commands

| Layer | Command | Exit | Measured result |
| --- | --- | --- | --- |
| full gate | `pnpm verify:full` | 0 | All layers passed at head `e281f9a`; log saved at `%TEMP%\ll-verify-full-phase4-final.log` |
| format | `pnpm format:check` | 0 | 150 files checked; all matched files use the correct format (initial run caught `README.md` and `docs/reader-shell.md`; fixed with `pnpm exec oxfmt` on the two Touches files) |
| lint | `pnpm lint` | 0 | `oxlint .` clean |
| typecheck | `pnpm check` | 0 | `svelte-check` 0 errors, 0 warnings |
| unit / coverage | `pnpm test:coverage` | 0 | **16 files / 279 tests passed** (includes parallel docs-checker suite); statements **94.75%** (2238/2362), branches **88.97%** (1420/1596), functions **98.97%** (291/294), lines **94.8%** (2188/2308); `src/lib/reader` 100% statements/functions/lines, 99.44% branches; all thresholds >= 80% |
| asset validation | `pnpm validate:assets` | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses) |
| content validation | `pnpm validate:content` | 0 | 1 story manifest validated (`stories/tortoise-and-hare/book.json`) |
| docs checker | `pnpm check:docs` | 0 | `Docs check passed: files checked 27, links checked 186, issues 0.` (also verified standalone before final full gate) |
| build | `pnpm build` (inside verify:full) | 0 | Vite 8.4.3 build, PWA precache 14 entries (278.26 KiB), four self-hosted font files 16.24–19.47 kB each |
| bundle budgets | `deploy-artifacts.spec.ts` via `node:zlib` `gzipSync` | 0 | JS `index-BWDblesK.js`: 187,415 raw bytes / **55,864 gzip bytes** (≤ 102,400; Vite 56.40 kB gzip); CSS `index-DvsNMjow.css`: 16,419 raw bytes / **3,867 gzip bytes** (≤ 30,720; Vite 3.89 kB gzip) |
| E2E | `pnpm test:e2e` (inside verify:full) | 0 | **140 tests: 137 passed, 3 skipped** (Chromium-only PWA/SW tests skipped in WebKit: registration, offline precache, dev isolation); Chromium + WebKit; ~1.3m |
| visual | `pnpm test:visual` (inside verify:full) | 0 | **4/4 passed** Chromium at 1280×800 (library, cover, story page, end page) |

## Task / acceptance verification matrix

| Task | Requirement | Evidence | Status |
| --- | --- | --- | --- |
| P4.T1 | Canonical reader-shell reference exists and covers routes/canonicalization, discovery/manifest flow, UI/art status, navigation/accessibility, progress persistence, placeholder art vs production kit, PWA/offline/budgets, RM-9/RM-10/RM-11 extension points | `docs/reader-shell.md` sections 1–8 written from HEAD implementation (`src/lib/reader/**`, `src/App.svelte`, `src/components/reader/**`, `src/lib/ui-strings.ts`, `src/styles/reader.css`, E2E/unit/visual specs); future hooks explicitly marked not implemented | verified |
| P4.T1 | Art conventions clarify reader-shell inline token-SVG placeholder compositions without disturbing existing art rules | `docs/art/asset-conventions.md` section 8 added; section 7 wording corrected to app shell; existing sections 1–7 preserved | verified |
| P4.T1 | README removes stale start-screen/content claims, documents library-first shell/routes/progress/status/structure/four baselines and preserves parallel docs/CI/Fredoka additions | `README.md` updated; grep for stale "start screen"/`content.ts` shows only accurate pending-feature statements; `pnpm check:docs` validates all links/anchors | verified |
| P4.T1 | Product, product guidelines and tech stack minimally and accurately aligned; no false shipped claims for narration playback, motion, hotspots or final art | `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md` updated; future items labelled RM-9/RM-10/RM-11/future/pending; certified kit still documented unimported | verified |
| P4.T2 | Claim/link audit against HEAD implementation and `pnpm verify:full` output; no stale start-screen-only claims in Touches | All six Touches files re-read/grepped; links/anchors verified by `pnpm check:docs` (27 files, 186 links, 0 issues); measured test/coverage/budget/precache numbers recorded | verified |
| FR-11 | Reader documentation set (canonical shell doc, art conventions, README, product/guidelines/tech stack) complete and internally consistent | Achieved via the six Touches files; docs checker exit 0; full gate exit 0 | verified |
| AC-11 | Documentation matches delivered app behavior and verification gate passes | `pnpm verify:full` exit 0 with measured results above; documentation claims correspond to implementation/tests | verified |

## Claim audit notes

- Routes, canonicalization, title strings, focus behavior, keyboard/swipe guards and progress
  schema/key were checked against `src/lib/reader/**`, `src/App.svelte`,
  `src/components/reader/**`, `src/lib/ui-strings.ts` and `src/styles/reader.css`.
- Measured build/budget numbers (`55,864` gzip JS, `3,867` gzip CSS, 14 precache entries
  / 278.26 KiB, 16 unit files / 279 tests, coverage 94.75/88.97/98.97/94.8) were taken
  from the final `pnpm verify:full` log at `e281f9a`; docs-only changes do not alter the
  bundle.
- Documentation intentionally does not claim RM-9 narration playback/AudioController/Sound
  toggle, RM-10 Motion/parallax/transitions/calm-mode switch, RM-11 hotspots, RM-12/RM-13
  production spread wiring, or final art/voice approval shipped.
- Stale start-screen wording remains outside Phase 4 Touches in
  `docs/deployment.md`, `docs/art/art-kit.md`, `docs/art/fidelity-checklist.md`,
  `docs/art/style-bible.md`, `conductor/workflow.md` and `docs/content-schema.md`;
  these were deliberately left unedited per the Phase 4 scope restrictions for the
  primary/parallel follow-up.
- Parallel-track additions (`pnpm check:docs`, `tools/docs/**`, offline docs checker tests,
  CI Node 24 action notes in `tech-stack.md`, `docs/deployment.md` additions) were preserved.

## Primary verification

- **Command:** `pnpm verify:full` at head `e281f9a2357db3b5ac203c51a8532038ac2b6dea`
- **Exit code:** 0
- **Result:** pass — format check 150 files; oxlint clean; svelte-check 0 errors / 0 warnings; Vitest 16 files / 279 tests passed (94.75% statements, 88.97% branches, 98.97% functions, 94.80% lines; `src/lib/reader` 100% statements/functions/lines, 99.44% branches); asset validation 8/8; content validation 1 story manifest; `pnpm check:docs` 27 files / 186 links / 0 issues; Vite build with Workbox precache 14 entries (278.26 KiB); E2E 140 tests — 137 passed / 3 Chromium-only PWA skips in WebKit (~1.2m); visual 4/4 passed against Linux-canonical baselines (~9.2s). Production budgets: JS 187,415 raw bytes / 55,864 gzip bytes (≤102,400), CSS 16,419 raw bytes / 3,867 gzip bytes (≤30,720).
- **Scope guard note:** `phase_guard.py --phase 4 --reported-commits e281f9a...` reported `outside_touches: []`, clean working tree and single reported commit `e281f9a` (`can_squash: true`). Its generic `state_violations` check flagged `conductor/product.md`, `conductor/product-guidelines.md` and `conductor/tech-stack.md` solely because they live under `conductor/`; the plan's Phase 4 `Touches` explicitly list those three product/technology docs, and no conductor workflow state (`plan.md`, `metadata.json`, `tracks.md`, `review.md`, run files) was modified by the phase commit. The three paths are accepted product-doc deliverables per the sole scope authority (`spec.md`/`plan.md`).
- **Evidence acceptance:** task commit `e281f9a` remains unsquashed (single docs commit inside Touches); primary appended this verification and committed phase state with `plan.md`, `metadata.json` and this evidence file.
