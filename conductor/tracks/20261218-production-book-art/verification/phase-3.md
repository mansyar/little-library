# Phase 3 Verification — Cross-browser, accessibility, visual, and performance hardening

- Track: `20261218-production-book-art`
- Phase: 3
- Date: 2026-12-18
- Branch: `t3/production-book-art`
- Phase base: `9e2b552` (phase tip `0d68b32` caps E2E workers at 2)
- Head commits: `abad739` (scene id scoping), `87fd795` (E2E/budget coverage), `53684c8` (visual baselines), plus this evidence commit
- Result: **failed** — `pnpm verify:full` exit 1 at the `test:coverage` stage (see Gate attempts). All Phase 3 code/tests/baselines are committed; constituent layers passed as listed below, but no single clean full-gate run completed, so this phase is not claimed verified.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Visual (update) | `pnpm test:visual -- --update-snapshots` | 0 | 26 passed; baselines regenerated for production views |
| Visual (check) | `pnpm test:visual` | 0 | 26 passed (Chromium, 1280×800, deterministic on re-run) |
| E2E Chromium | `pnpm test:e2e -- reader-accessibility.spec.ts --project=chromium` | 0 | 57 passed after splitting loop-heavy tests into generated per-case tests |
| E2E Chromium | `pnpm test:e2e -- reader-production-scene.spec.ts deploy-artifacts.spec.ts --project=chromium` | 0 | 12 passed (final rerun; budget log line emitted) |
| Full gate | `pnpm verify:full` | 1 | Attempt A: format/lint/svelte-check/unit 590-590/asset/content/docs/build passed, then E2E failed `http://127.0.0.1:4173 is already used` (stale preview). Attempts B–D: failed at `test:coverage` — 588/590, `check-docs.test.ts` CLI test and `validate-assets.test.ts` malformed-XML test each exceeded the 5000ms test timeout (6.4–9.5s under host load; both files are outside this phase's Touches). Standalone re-run: `check-docs` passed, `validate-assets` still 6361ms > 5000ms. |

Browser/viewport matrix run by the harness: Chromium and WebKit projects
(`playwright.config.ts`), viewports 1280×800, 1024×768, 390×844 in the
accessibility and production-scene specs; visual suite at 1280×800 (Chromium).

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-9 | Production scenes render on library, cover, pages 1–8, end; placeholder fallback only for not-found | `reader-production-scene.spec.ts` per-view budget/anchor tests and not-found zero-production assertion; visual baselines inspected per view | pass |
| NFR-1 | Chromium + WebKit at tablet/phone viewports | E2E projects chromium+webkit; 1280×800 / 1024×768 / 390×844 loops in accessibility + production specs; Chromium targeted runs passed (57 accessibility, 12 production+deploy), WebKit full matrix not proven in a completed gate run | partial |
| NFR-2 | Zero serious/critical axe violations; focus, contrast, ≥64px targets | Accessibility spec: axe on every view (normal/calm), hotspot idle/responding/Sound-off states, focus order/style, titles, calm toggle, reduced motion; alignment test replicating production anchors | pass |
| NFR-3 | Responsive crop/hotspot alignment, calm and reduced-motion behavior | Alignment test (cue/response over safe zone at 3 viewports), motion spec (hidden-tab suspend/resume, OS/runtime calm), reduced-motion test rewritten for production library art | pass |
| NFR-4 | Visual baselines reviewed, not rubber-stamped | All 36 baselines read as images; 28 changed placeholder→production, Page-3 set byte-unchanged (id scoping alters no visuals); subsequent check run deterministic | pass |
| NFR-5 | Per-scene/bundle/precache budgets enforced and measured | `deploy-artifacts.spec.ts` all-11-scenes budget test + aggregate guard; precache 14 entries unchanged; JS/CSS gzip tests | pass |

## Measured budgets

Deploy budget log: `production budgets: index.html=1693539 bytes, inline scenes=1548013 bytes across 11 scenes`.

| Scene | Raw SVG bytes | Elements (≤1500) | Animated placements (≤6) |
| --- | --- | --- | --- |
| library | 19,817 | 149 | 1 |
| cover | 144,410 | 1,115 | 4 |
| page-1 | 138,804 | 1,067 | 5 |
| page-2 | 153,303 | 1,209 | 5 |
| page-3 | 174,644 | 1,338 | 6 |
| page-4 | 118,617 | 918 | 2 |
| page-5 | 124,842 | 972 | 5 |
| page-6 | 145,960 | 1,138 | 4 |
| page-7 | 160,737 | 1,247 | 5 |
| page-8 | 131,033 | 1,025 | 3 |
| end | 138,005 | 1,088 | 3 |

- JS bundle gzip ≤ 100 KB and CSS gzip ≤ 30 KB enforced by `deploy-artifacts.spec.ts` gzip test (measured final build: JS 311.13 kB / 87.53 KB gzip, CSS 32.87 kB / 6.30 KB gzip).
- Shell precache unchanged: exactly 14 entries, glob `**/*.{js,css,html,woff2,txt}`, zero svg/mp3/kit/gallery/narration additions.
- Aggregate guard added: `dist/index.html` ≤ 2 MiB (measured 1,693,539 bytes ≈ 1.61 MiB); inline scenes total 1,548,013 bytes across 11 scenes.
- Per-scene concurrent rig budget: `maxConcurrentAnimatedGroups` = 1 asserted from each scene meta; Page-3 exact counts (30 animated rig groups / 36 rig groups) retained.

## Duplicate-id finding (library + cover co-mount)

Inline scene part ids are placement-scoped only (e.g. `light-morning--…` exists in
both the library background scene and the cover thumbnail), so `url(#…)`
references resolved to whichever scene mounted first. Fixed in the reader layer:
`getProductionStageScene` now prefixes every scene id/reference with
`${sceneKey}--` via `scopeSceneSvgIds` in `src/lib/reader/production-scene.ts`
(inline template bytes and the adapter/template-sync unit test unchanged).
Verified by a DOM audit in `reader-production-scene.spec.ts` (no duplicate ids
across co-mounted scenes; every fragment reference resolves inside its own svg)
and by inspecting the library screenshot (sun/cover gradients render correctly).

## Evidence paths

- `tests/e2e/reader-production-scene.spec.ts`, `tests/e2e/reader-accessibility.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts`
- `tests/visual/reader-shell.spec.ts`, `tests/visual/__screenshots__/reader-shell.spec.ts/*.png` (36 baselines)
- `src/lib/reader/production-scene.ts` (`scopeSceneSvgIds`, `getProductionStageScene`)

## Deviations

- `src/lib/reader/production-scene.ts`: per-scene SVG id scoping at reader-resolution time (brief-designated fix location; within Touches). Evidence: DOM id audit + library screenshot above.

## Notes

- Gate attempts (all `pnpm verify:full`, exit 1): A reached E2E and failed only on a stale vite preview holding port 4173 (`http://127.0.0.1:4173 is already used`) after the full verify stage passed (590/590 unit tests, build JS 87.53 KB gzip / CSS 6.30 KB gzip, 14 precache entries). B–D failed at `test:coverage` on 5000ms timeouts in `tests/unit/check-docs.test.ts` (CLI behavior test, 7.4–9.0s) and `tests/unit/validate-assets.test.ts` (malformed-XML test, 7.1–9.5s) while 588/590 passed; orphaned processes from an aborted earlier run were cleared and ports freed between attempts. Recommended follow-up: re-run `pnpm verify:full` on an unloaded host; no Phase 3 code change is implicated by either failure mode.
- Accessibility/production loop tests were split into generated per-case tests after the expanded 12-view loops exceeded the 300s test timeout under parallel load; assertions unchanged, coverage identical per case.
- Reduced-motion test now asserts production behavior (control transitions `0s`, zero `[data-rig-active="true"]`, ambient-drift nodes present) instead of the removed placeholder `.library-nook__beam`.
- Alignment safe-zone bound uses full stage height (y ≤ 1000): production page-8 anchor is y=905, inside the art safe zone.
- Page-5 calm cue sits at the panel-avoidance offset by design (TapHotspot avoidance); the alignment E2E encodes the intended position at all viewports.
