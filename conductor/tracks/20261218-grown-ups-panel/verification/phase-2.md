# Phase 2 Verification — `/grown-ups` Route, Page & Quiet Reader Entry Links

- Track: 20261218-grown-ups-panel
- Phase: 2 — `/grown-ups` Route, Page & Quiet Reader Entry Links
- Date: 2026-12-18
- Branch: feat/20261218-grown-ups-panel
- Base commit: d029dde
- Head commit: 436a0a5
- Result: verified

## Summary

P2.T1 adds the canonical `grown-ups` route kind (`/grown-ups`, `/grown-ups/`, query/hash, location-like input), library-independent matching, href/history builders, push/replace coverage, and the `For grown-ups · Little Library` document title.
P2.T2 adds the accessible semantic `GrownUpsView` (landmark section, single h1, story-credit definition lists, narration disclosure, privacy note, full licence ledger with h3 category headings) rendered from Phase 1 `buildGrownUpsContent` data, plus token-only static `src/styles/grown-ups.css` imported from App.svelte.
P2.T3 wires App routing/title and reuses the existing `syncNarrationForRoute` path so leaving a story view stops narration with no progress write, skips the route-enter animation for the static page, and adds exactly one quiet `For grown-ups` link (via `UI_STRINGS.grownUps.linkLabel` and `hrefForGrownUps()`, class `reader-action reader-action--quiet`, which enforces the 64px minimum target and visible focus) to Library, Cover and End views only.

## Commits

| SHA     | Subject                                                        |
| ------- | -------------------------------------------------------------- |
| 933b570 | feat(reader): add /grown-ups route parsing and history helpers |
| 2d7b571 | feat(reader): add semantic For grown-ups page with token styles |
| 436a0a5 | feat(reader): wire grown-ups route and quiet entry links         |

## Commands

| Layer    | Command      | Exit | Summary                                                                                                                                                              |
| -------- | ------------ | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verify   | `pnpm verify` | 0   | Format check passes; lint warnings only (pre-existing); `svelte-check` 0 errors; 36 test files / 624 tests passed with coverage; assets 8/8; production-scene fresh; content validation passes (1 story); docs check passes (29 files, 205 links, 0 issues); build succeeds. JS gzip 91.93 KB (budget 100 KB), CSS gzip 6.81 KB (budget 30 KB), precache 14 entries. |
| Verify 1 | `pnpm verify` | 1   | Format check failed on `src/App.svelte` multi-line `buildGrownUpsContent` call; collapsed to one line.                                                                    |
| Verify 2 | `pnpm verify` | 1   | Lint failed with 4× `vitest(valid-expect)` errors in `tests/unit/grown-ups-view.test.ts` (`expect(value, message)`); removed message args and hoisted helper to module scope. |

## Acceptance Criteria

| ID  | Criterion                                                                 | Evidence                                                                                                                                 | Status |
| --- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| AC-1 | `/grown-ups` is a canonical dedicated route (parse, history, title, deep link) | `tests/unit/reader-routes.test.ts` (canonical, trailing slash, query/hash, location-like, extra-segment not-found, matcher passthrough, builders, push/replace); `titleForRoute` case in `src/App.svelte`; `pnpm verify` exit 0 | Pass |
| AC-2 | Exactly one quiet `For grown-ups` link on Library, Cover and End; none on Story Pages/not-found | Source counts asserted in `tests/unit/grown-ups-view.test.ts`; links use `reader-action--quiet` (≥64px target, visible focus) via `UI_STRINGS` | Pass |
| AC-3 | Page renders story credits, narration disclosure, privacy note and full licence ledger as text/lists | SSR render test in `tests/unit/grown-ups-view.test.ts` asserts all headings, credits, narration summary, privacy section, every ledger category/entry/licence; exactly one h1 and four h2 | Pass |
| AC-4 | No external links, no `{@html}`, no fetch, no new storage keys, no animations | View has a single `/` (Back to library) href; SSR test asserts no external hrefs and no script injection; `GrownUpsView.svelte` is fully static; no storage/fetch code added | Pass |
| AC-5 | Token-only responsive styles, no horizontal overflow, contrast from existing tokens | `src/styles/grown-ups.css` uses only defined `--art-ui-*`/`--art-meadow-*`/type/layout tokens, fluid container, shrinkable definition grid (`minmax(0, 1fr)`), `overflow-wrap` throughout; browser-size checks are Phase 3 | Pass |
| AC-6 | Leaving a story view to `/grown-ups` stops narration and writes no progress | Existing `syncNarrationForRoute` in `completeNavigation` stops narration for any non-story route and `saveProgressForRoute` writes only for story/end; no new write path added | Pass |
| FR-1 | Canonical `/grown-ups` route with document title and landmarks | Route kind + `documentTitles.grownUps`; `<section aria-label>` landmark in `GrownUpsView` | Pass |
| FR-2 | Quiet entry links on Library/Cover/End only | `LibraryView.svelte`, `CoverView.svelte`, `EndView.svelte` topbars; source-count test | Pass |
| FR-3 | Story credits from Phase 1 derivation | `buildGrownUpsContent(LIBRARY_STORIES.map((story) => story.manifest))` passed from App; credit/source/public-domain definition rows | Pass |
| FR-4 | Synthetic-narration disclosure | Narration heading, summary, voice/status/model facts and fact list from Phase 1 data | Pass |
| FR-5 | Privacy note | Statements list and storage-entry definition lists (settings only, no values) | Pass |
| FR-6 | Full licence ledger as text/lists | Per-category h3 headings and per-entry licence/provenance/distribution/notes rows | Pass |
| FR-8 | Back to library link and static page | Single `hrefForLibrary()` link at page top; no interactive/animation code in view or CSS | Pass |
| NFR-1 | Accessibility (landmarks, headings, link names, focus, target size) | Semantic section/h1-h3/lists, aria-labelledby, labelled links, 64px `reader-action` targets, global visible focus | Pass |
| NFR-5 | Bundle budgets and token-only styling | JS gzip 91.93 KB ≤ 100 KB; CSS gzip 6.81 KB ≤ 30 KB; no new dependencies; tokens only | Pass |

## Evidence Paths

- `conductor/tracks/20261218-grown-ups-panel/verification/phase-2.md` (this file)
- `tests/unit/reader-routes.test.ts`
- `tests/unit/reader-ui-strings.test.ts`
- `tests/unit/grown-ups-view.test.ts`
- `src/components/reader/GrownUpsView.svelte`
- `src/styles/grown-ups.css`

## Deviations

None. All changes stayed within the phase `Touches` list; `src/lib/reader/index.ts` is in Touches but needed no edit because it re-exports `routes.ts` with `export *`. The CSS import was added inside `src/App.svelte` (in Touches), immediately after the existing `reader.css` import, so no deviation was required.

## Notes

- Narration stop on route change is handled by the pre-existing `syncNarrationForRoute` path, which `completeNavigation` runs for every navigation; the grown-ups branch additionally skips the route-enter animation so the page stays fully static.
- Existing child controls, navigation, swipe and gesture behaviour on Library/Cover/End are unchanged; the entry link was added to each view's existing topbar cluster.
- Phase 3 browser tests (1280×800, 1024×768, 390×844, 200% zoom reflow, focus order, live-back behaviour) remain to be added; styles were built for those breakpoints now.
- Evidence file left uncommitted for the primary state commit, per brief allowance.

## Primary verification

- Primary agent ran `pnpm verify` independently on the exact Phase 2 tree: exit 0. 624 tests pass; JS gzip 91.93 KB (<=100 KB), CSS gzip 6.81 KB (<=30 KB), precache 14 entries (2087.04 KiB). Budgets within NFR-2.
- Phase guard: working tree clean (evidence file aside), no state/secret violations, no files outside Touches, `can_squash` true.
- Spot checks: `GrownUpsView.svelte` contains no `{@html}` and no external URLs (only internal Back-to-library href via route helper); `StoryPageView.svelte` and `NotFoundView.svelte` unchanged in the phase diff.
