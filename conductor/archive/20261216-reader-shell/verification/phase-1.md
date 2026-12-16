# Phase 1 Verification — Reader Data, Routing, and Progress Foundations

- **Track:** `20261216-reader-shell`
- **Phase:** 1 — Reader Data, Routing, and Progress Foundations
- **Date:** 2026-12-16
- **Branch:** `feat/20261216-reader-shell`
- **Base commit:** `b168de4ad62bbe35f25895fd44d21aa4e763e743`
- **Head commit:** `0d6034ab05d0fe412dc302d5128174660f0005c0`
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| static / format | `pnpm format:check` | 0 | 127 files checked; all use the correct format |
| static / lint | `pnpm lint` | 0 | `oxlint .` clean, no warnings |
| static / typecheck | `pnpm check` | 0 | `svelte-check` found 0 errors and 0 warnings |
| unit / coverage | `pnpm test:coverage` | 0 | 11 test files, 235 tests passed; `src/lib/reader` 100% statements/functions/lines, 99.32% branches; overall 94.62% statements / 89.25% branches / 98.79% functions / 94.69% lines (≥ 80% thresholds) |
| asset | `pnpm validate:assets` | 0 | 8/8 checks OK (tokens, art-tokens, art-plates, art-kit, manifest, icons, fonts, licenses) |
| content | `pnpm validate:content` | 0 | 1 story manifest validated (`stories/tortoise-and-hare/book.json`) |
| build | `pnpm build` | 0 | Vite production build succeeded; PWA precache 14 entries (116.05 KiB); JS 30.66 kB (12.29 kB gzip), CSS 7.06 kB (2.26 kB gzip) |
| phase gate | `pnpm verify` | 0 | Full gate passed (format → lint → check → coverage → assets → content → build) |

## Acceptance Criteria / Requirements

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-2 | Discover and validate `stories/*/book.json` manifests with `BookManifestSchema`, deterministic title-then-id sorting, safe exclusion of invalid/duplicate entries, missing manifests no UI change | `src/lib/reader/library.ts` (Vite eager `import.meta.glob('../../../stories/*/book.json', { eager: true, import: 'default' })`, `buildLibraryFromModules`, `discoverLibrary`, `LIBRARY_STORIES`); `tests/unit/reader-library.test.ts` covers bundled discovery, sorting, invalid exclusion, duplicate-id deterministic winner, empty library | verified (Phase 1 module scope; empty-state UI is Phase 2) |
| FR-7 | Canonical routes `/`, `/stories/:storyId`, `/stories/:storyId/page-1`..`page-8`, `/stories/:storyId/end`; `/cover` alias and trailing-slash normalization; malformed/unknown routes not-found; href builders; history helpers without DOM | `src/lib/reader/routes.ts` (`parseRoute`, `normalizePathname`, `matchRoute`, `matchRouteInLibrary`, href builders, `historyStateForRoute`, `pushRoute`, `replaceRoute`, `needsCanonicalReplace`); `tests/unit/reader-routes.test.ts` covers every route shape, aliases, trailing slashes, query/hash stripping, malformed/unknown paths, story matching, and fake-history push/replace | verified |
| FR-8 | Versioned `localStorage` progress keyed by story id; valid story pages/end stored, cover ignored; read/write/clear safe on corrupt/outdated/wrong-type/unavailable/quota failures; Continue eligibility only valid non-cover saved page; Read again clears story progress | `src/lib/reader/progress.ts` (`READER_PROGRESS_STORAGE_KEY`, version 1 schema, injectable `ProgressStorage`, `parseReaderProgress`, `readReaderProgress`, `writeReaderProgress`, `recordReaderProgress`, `clearReaderProgress`, `getSavedProgressPage`); `getContinueReadingTarget` in `src/lib/reader/view-model.ts`; `tests/unit/reader-progress.test.ts` and Continue tests in `tests/unit/reader-copy.test.ts` | verified (Phase 1 module scope; Continue UI/E2E journey in later phases) |
| NFR-3 | No third-party runtime requests/dependencies; canonical route normalization works build-time; pure modules | No dependency additions (`package.json`/lockfile untouched); `library.ts` uses build-time Vite glob; new modules contain no `window`/`document`/network access; `pnpm verify` build passes | verified (Phase 1 scope) |
| NFR-4 | Strict TypeScript, pure tested modules, story strings from manifests, ≥ 80% new-code coverage | `pnpm check` 0 errors; `pnpm test:coverage` reader modules 100% statements/functions/lines and 99.32% branches; `tests/unit/reader-*.test.ts` use real `book.json` manifests and synthetic clones, no app copy duplication | verified |
| NFR-7 | Adding a valid `stories/<story-id>/book.json` is enough for discovery; invalid manifests fail safely | `tests/unit/reader-library.test.ts` injects synthetic valid stories and invalid manifests through the injectable builder; real discovery finds `tortoise-and-hare` alongside any globbed story | verified (Phase 1 discovery scope; rendering/open journey in later phases) |
| AC-2 | Library unit tests show valid manifests discovered and deterministically sorted, valid added story appears without UI changes, invalid manifests excluded, empty library handled cleanly | `tests/unit/reader-library.test.ts` (bundled discovery, empty map, sorting by title then id, invalid exclusion, duplicate handling, added-story module map) | verified (Phase 1 unit scope; friendly empty-state UI is Phase 2) |
| AC-7 | Progress tests show saved page resumes, cover includes not eligible, corrupt/outdated/invalid/unavailable storage falls back safely with no Continue action | `tests/unit/reader-progress.test.ts` + `tests/unit/reader-copy.test.ts` (`getContinueReadingTarget` for page-3/end, corrupt/cover/missing-manifest/unknown story, unavailable storage); cleared progress test for Read again helper | verified (Phase 1 unit/helper scope; E2E journey in Phase 3) |
| FR-4 (helper coverage) | Page indicator and story page lookup/Back/Next targets sufficient for Phase 2 | `formatPageIndicator`, `getBookPage`, `getStoryPage`, `getStoryPageNavigation` in `src/lib/reader/page-copy.ts` and `view-model.ts`; `tests/unit/reader-copy.test.ts` covers “Page N of 8”, lookups, cover ← page-1, adjacent pages, page-8 → end | verified (helper scope; rendering in Phase 2) |
| FR-5 (helper coverage) | End closing line derived from `readAloud` plus `moral` without duplicating the moral sentence, with fallback | `deriveEndClosingLine`/`deriveEndPageCopy` in `src/lib/reader/page-copy.ts`; `tests/unit/reader-copy.test.ts` verifies real story end copy, case/whitespace/punctuation tolerance, moral-only read-aloud, and non-matching fallback | verified (helper scope; rendering in Phase 2) |

## Evidence Paths

- Implementation:
  - `src/lib/reader/library.ts`
  - `src/lib/reader/routes.ts`
  - `src/lib/reader/progress.ts`
  - `src/lib/reader/page-copy.ts`
  - `src/lib/reader/view-model.ts`
  - `src/lib/reader/index.ts`
- Tests:
  - `tests/unit/reader-library.test.ts`
  - `tests/unit/reader-routes.test.ts`
  - `tests/unit/reader-progress.test.ts`
  - `tests/unit/reader-copy.test.ts`
- Verification report: `conductor/tracks/20261216-reader-shell/verification/phase-1.md`

## Deviations

- None. All code and tests stayed within `src/lib/reader/**` and `tests/unit/reader-*.test.ts`; the only file outside those paths is this permitted evidence file. No plan/spec/state files, app UI, styles, or dependencies were modified.

## Notes

- **Library discovery:** `src/lib/reader/library.ts` uses eager Vite glob `../../../stories/*/book.json` with `import: 'default'` and resolves relative to `src/lib/reader/` to the repository `stories/` directory. Entries are processed in sorted source-path order; each value is validated with `BookManifestSchema.safeParse`; invalid entries are excluded without throwing; the first valid manifest for a duplicate story id wins and later duplicates are excluded; output is sorted by title then id using `localeCompare(..., 'en')`.
- **Route normalization:** `parseRoute` always returns canonical `route.path`. `/stories/:storyId/cover` and trailing slashes normalize to canonical paths; root stays `/`; query/hash input is stripped/ignored; unknown top-level routes, malformed story ids, empty segments, extra segments, unknown page ids, and `page-0`/`page-9`/`page-01` return `not-found`. `needsCanonicalReplace(route, pathname)` reports when the browser pathname should be replaced via History API (`/cover` alias or trailing slash).
- **Progress persistence:** Stored under exported key `little-library.reader.progress` as `{ version: 1, lastPageByStory: { [storyId]: 'page-N' | 'end' } }`. Only `page-1`..`page-8` and `end` are accepted; `cover` is rejected and never overwrites existing progress. Corrupt JSON, wrong version, wrong container/value types, invalid keys/page ids, throwing storage methods, null storage, and quota/write failures return empty/false without throwing. `recordReaderProgress` records pages/end; visiting library/cover does not call it; `clearReaderProgress` clears only the target story ("Read again" semantics). Storage is injected (`ProgressStorage`), so pure modules do not depend on global `localStorage`; Phase 2 can resolve `window.localStorage` safely and pass it in.
- **Continue reading:** `getContinueReadingTarget` requires the story to exist in the library, the stored page to be a valid non-cover progress page present in that story's manifest, and returns `{ storyId, pageId, route, href }` for either a story page or the end page.
- **End-page copy:** `deriveEndClosingLine` removes a trailing moral sentence matched token-wise case-insensitively with flexible whitespace/punctuation; when the read-aloud is only the moral it returns an empty closing line; when the moral is not a matching suffix it falls back to the full trimmed read-aloud text. `deriveEndPageCopy` also returns the trimmed separate moral.
- **Page navigation helpers:** `getStoryPageNavigation` returns Back/Next route + href targets: page-1 back → cover, page-8 next → end, otherwise adjacent story pages. Invalid page numbers throw `RangeError` consistently with existing `storyPageId`.
- **Commits:** `6d0e5d2` (P1.T1 library discovery), `b5c07ae` (P1.T2 routes), `1d2ca18` (P1.T3 progress/page-copy/view helpers + index), `bd9ce02` (P1.T4 unit tests), `0d6034a` (lint-warning cleanup using non-mutating array helpers). Evidence file added after the verified head.

## Primary verification

- **Command:** `pnpm verify`
- **Exit code:** 0
- **Result:** pass — `format:check` clean (127 files), `oxlint` clean, `svelte-check` 0 errors / 0 warnings, Vitest 11 files / 235 tests passed with `src/lib/reader` at 100% statements/functions/lines and 99.32% branches (overall 94.62% statements / 89.25% branches), asset validation 8/8, content validation 1 manifest, Vite production build succeeded (JS 30.66 kB / 12.29 kB gzip, CSS 7.06 kB / 2.26 kB gzip; PWA precache 14 entries).
- **Phase guard:** `phase_guard.py --track 20261216-reader-shell --phase 1` returned `ok: true`, no outside-Touches changes, no state violations, no unreported commits.
- **Verified head:** `0d6034ab05d0fe412dc302d5128174660f0005c0`.
- **Squashed checkpoint:** `993a10e` (`feat(reader): implement reader data, routing, and progress foundations`), squash of task commits `6d0e5d2`, `b5c07ae`, `1d2ca18`, `bd9ce02`, `0d6034a` over phase base `b168de4`.
