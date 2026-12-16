# Phase R1 — Review Fixes Verification

- **Track:** `20261216-reader-shell`
- **Kind:** Trivial review-fix fast path (2 localized mechanical findings, no Critical/High)
- **Base:** `36cd82e` (conductor review record)
- **Date:** `2026-12-16`

## Findings resolved

### F1 — Malformed JSON manifest text no longer breaks discovery (Medium)

- `src/lib/reader/library.ts` now discovers `stories/*/book.json` through Vite eager raw imports (`query: '?raw', import: 'default'`).
- `parseStoryModule` parses raw JSON inside `try/catch` and returns `undefined` on syntax errors before `BookManifestSchema.safeParse`; invalid modules are excluded and valid sibling modules remain in the sorted library.
- `tests/unit/reader-library.test.ts` adds a malformed raw JSON text fixture (`'{not json'`) alongside a valid raw manifest and asserts only the valid story is returned.

### F2 — Book cover art no longer shares a duplicate SVG defs id (Low)

- `src/components/reader/BookCoverArt.svelte` renders the daisy geometry through a local Svelte snippet at each of the three placements instead of `<defs><g id="cover-daisy">` plus `<use href="#cover-daisy">`; no SVG ids are emitted per card.
- `tests/unit/reader-library-render.test.ts` renders `LibraryView` with two stories and asserts two cards, unique DOM ids, no `cover-daisy` id/reference, and expanded daisy geometry.

## Files changed

- `src/lib/reader/library.ts`
- `src/components/reader/BookCoverArt.svelte`
- `tests/unit/reader-library.test.ts`
- `tests/unit/reader-library-render.test.ts`

## Verification

Targeted:

- `pnpm exec vitest run tests/unit/reader-library.test.ts tests/unit/reader-library-render.test.ts` — exit 0, 2 files / 10 tests passed.
- `pnpm check` — svelte-check 0 errors / 0 warnings.

Full gate `pnpm verify:full` — exit 0:

- `format:check` — all matched files formatted (150 files).
- `lint` — `oxlint .` clean.
- `check` — `svelte-check` 0 errors / 0 warnings.
- `test:coverage` — 16 files / 281 tests passed; 94.76% statements, 88.98% branches, 98.98% functions, 94.81% lines; `src/lib/reader` 100% statements/branches/functions/lines except `view-model.ts` 95.23% branch (combined 99.45% branches).
- `validate:assets` — 8/8 checks OK.
- `validate:content` — 1 story manifest validated.
- `check:docs` — 27 files / 187 links / 0 issues.
- `build` — Workbox precache 14 entries / 279.62 KiB; JS `dist/assets/index-DBZwn_hC.js` 188.80 kB raw / 56.58 kB gzip (budget <= 100 kB); CSS `dist/assets/index-DvsNMjow.css` 16.41 kB raw / 3.89 kB gzip (budget <= 30 kB).
- `test:e2e` — Chromium + WebKit: 137 passed, 3 Chromium-only PWA tests skipped in WebKit (140 total).
- `test:visual` — 4/4 passed against the committed Linux-canonical baselines (library, cover, story-page, end-page).

An orphaned media-capture preview server on port 4180 was stopped before the clean full-gate rerun. Visual baselines and E2E behavior are unchanged by the fixes.
