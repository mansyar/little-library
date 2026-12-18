# Phase 4 Verification — Documentation Sync & Final Verification

- Track: `20261218-grown-ups-panel` — Add the "For grown-ups" panel with credits, synthetic-narration disclosure, privacy note, and licence ledger
- Phase: 4 — Documentation Sync & Final Verification
- Date: 2026-12-18
- Branch: `feat/20261218-grown-ups-panel`
- Phase base: `bf7c61d`
- Head commits: `1bdbe7d` (docs), `556d678` (tests), plus this evidence commit
- Result: **blocked** — all documentation work and the full `pnpm verify` stage pass; the browser stages of `pnpm verify:full` could not start because `http://127.0.0.1:4173` is already used by an external process (both attempts). Primary to re-run `pnpm verify:full` when the port is free.

## Tasks

- P4.T1: Create `docs/grown-ups.md` and synchronize dependency-licence, reader-shell, README, product/guideline and tech-stack docs — done for in-Touches docs (`docs/grown-ups.md` new, `docs/dependency-licenses.md`, `docs/reader-shell.md`, `README.md`); Conductor product/guideline/tech-stack edits proposed verbatim below (permission boundary).
- P4.T2: Update docs-sync/check-docs tests for new docs, anchors and ledger cross-references and confirm full verification — tests done and green inside `pnpm verify`; full `pnpm verify:full` blocked at the E2E web-server startup on both attempts (external port 4173 occupancy), so the E2E/visual stages were not run in this phase.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Format check (first `pnpm verify:full` attempt) | `pnpm verify:full` | 1 | `oxfmt --check` failed on `docs/grown-ups.md` and `docs/reader-shell.md` only; fixed with `pnpm format` (fix attempt 1) |
| Format fix | `pnpm format` | 0 | `oxfmt .` reformatted only the two flagged docs (route-table realignment in `docs/reader-shell.md`); no other files changed |
| Verify stage (inside `pnpm verify:full`, attempts 2 and 3) | `pnpm verify` | 0 | Format check pass; lint warnings only (pre-existing, plus one new `consistent-function-scoping` warning on the `readGrownUpsDocFile` helper mirroring the existing `readRepoFile` warning); `svelte-check` 0 errors/0 warnings; 36 test files / 631 tests passed with coverage; assets 8/8; production-scene fresh; content validation passes (1 story); docs check passes (30 files, 226 links, 0 issues); build succeeds — JS 91.93 KB gzip (326.19 kB raw, budget ≤100 KB), CSS 6.81 KB gzip (36.94 kB raw, budget ≤30 KB), precache 14 entries (2087.04 KiB, glob `**/*.{js,css,html,woff2,txt}`), `index.html` 1,693.53 kB |
| E2E stage (attempts 2 and 3) | `pnpm test:e2e` (via `pnpm verify:full`) | 1 | Did not start: `Error: http://127.0.0.1:4173 is already used, make sure that nothing is running on the port/url or set reuseExistingServer:true in config.webServer.` No test ran; no process was killed (outside allowance) |
| Visual stage | `pnpm test:visual` (via `pnpm verify:full`) | — | Never reached (E2E stage failure stops the chain) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-7 | Docs accurately describe the route, entry links, credits, disclosure, privacy note and structured ledger | `docs/grown-ups.md` (route/history/title, entry links only Library/Cover/End, all four sections, ledger source `LICENCE_LEDGER` in `src/lib/grown-ups/data.ts` as single source of truth rendered as text with no external links, budgets, update path, test pointers); `docs/dependency-licenses.md` ledger cross-reference; `docs/reader-shell.md` route row/title/scope/PWA/RM-15 entries; `README.md` mentions — all link-checked green (30 files, 226 links, 0 issues) | Pass |
| FR-9 | Docs-sync tests cover the new docs so future drift fails loudly | New `grown-ups panel documentation` describe in `tests/unit/check-docs.test.ts` (doc existence, headings/anchors, entry-link rule, cross-links) and `grown-ups documentation sync` describe in `tests/unit/grown-ups-data.test.ts` (pins `NARRATION_DISCLOSURE.voice`/`modelId`, pending-approval wording, the three storage keys from `PRIVACY_NOTE`, measured budgets, ledger source/update path); both green in the 631-test unit run | Pass |
| AC-7 | New and existing docs stay truthful to shipped behaviour (provisional `af_heart`, human listening approval pending; no external links on the app page) | Voice/model/status pinned against `src/lib/grown-ups/data.ts` constants; `docs/grown-ups.md` states Kokoro-82M `hexgrad/Kokoro-82M` generated locally and `af_heart` provisional pending human listening approval; docs link repo-relative files only (docs check 0 issues) | Pass |
| AC-9 | Offline deep link, budgets/precache guards and full verification green | Budgets/precache re-measured green in this phase's build (91.93/6.81 KB gzip, 14 entries); offline/visual behaviour was verified in Phase 3, but the E2E and visual stages of `pnpm verify:full` could not start here (port 4173 occupied externally, both attempts) | Partial — blocked on browser-stage server startup |
| NFR-4 | Documentation sync maintained with the ledger as single source of truth | `LICENCE_LEDGER`/`NARRATION_DISCLOSURE`/`PRIVACY_NOTE` in `src/lib/grown-ups/data.ts` remain the source; `docs/dependency-licenses.md` keeps the detailed record and cross-references the in-app summary; sync tests updated on both sides | Pass |
| NFR-6 | Full verification (`pnpm verify:full`) passes | `pnpm verify` stage green twice (631 tests, docs check, build budgets); `pnpm test:e2e` failed only at web-server startup (`127.0.0.1:4173 already used`) on both attempts; visual stage unreached | Partial — blocked, primary re-run required |

## Evidence paths

- `docs/grown-ups.md` (new), `docs/dependency-licenses.md`, `docs/reader-shell.md`, `README.md`
- `tests/unit/check-docs.test.ts`, `tests/unit/grown-ups-data.test.ts`
- This file: `conductor/tracks/20261218-grown-ups-panel/verification/phase-4.md`
- Prior phase evidence: `verification/phase-1.md` … `phase-3.md` (Phase 3 records the primary's independent green `pnpm verify:full` on the pre-docs tree)

## Conductor doc edits for primary

Agent permissions deny edits under `conductor/**` except `verification/`, so the three Conductor docs were not edited. Apply these verbatim during doc-sync (substring replacements, minimal):

### `conductor/product.md`

1. Line 36 — old: `plus cover, pages 1-8, end and friendly not-found routes with history navigation,`
   new: `plus cover, pages 1-8, end, friendly not-found and library-independent \`/grown-ups\` routes (story credits, synthetic-narration disclosure, privacy note and licence ledger; linked only from library, cover and end) with history navigation,`
2. Line 91 — old: `Final voice selection requires human listening and is **pending**;`
   new: `Final voice selection requires human listening and is **pending** (provisional \`af_heart\` in the shipped clips; the in-app disclosure states this);`

### `conductor/product-guidelines.md`

1. Line 80 — old: `A simple credits and privacy note appears in a "For grown-ups" panel.`
   new: `Credits, the synthetic-narration disclosure, a plain-language privacy note and the structured licence ledger appear in the "For grown-ups" panel at \`/grown-ups\` (linked only from library, cover and end).`
2. Line 88 — old: `- The grown-up panel's final content and placement are settled during implementation.`
   new: `- The grown-up panel (\`/grown-ups\`) final content and placement are settled (RM-15 delivered): story credits, narration disclosure, privacy note and licence ledger, with entry links only on library, cover and end.`
3. Line 14 already reads correctly in the present tense (“live in a quiet grown-up space”) — no change needed.

### `conductor/tech-stack.md`

1. Line 9 (Reader shell route list) — old: `` `/stories/:id/end`) ``
   new: `` `/stories/:id/end`, `/grown-ups` (library-independent credits/disclosure/privacy/licence page; structured data in `src/lib/grown-ups/data.ts`, linked only from library/cover/end)) ``
2. Line 14 (PWA) — old: `unchanged by RM-9, RM-11, the Page 3 production slice and production book art:`
   new: `unchanged by RM-9, RM-11, the Page 3 production slice, production book art and RM-15:`
3. Line 14 (PWA) — old: `(2,068.36 KiB measured)`
   new: `(2,087.04 KiB measured)`
4. Line 55 (budgets) — old: `production JS \`index-*.js\` 311.13 kB raw / 87.53 KB gzip (budget ≤100 KB gzip), CSS \`index-*.css\` 32.87 kB raw / 6.30 KB gzip`
   new: `production JS \`index-*.js\` 326.19 kB raw / 91.93 KB gzip (budget ≤100 KB gzip), CSS \`index-*.css\` 36.94 kB raw / 6.81 KB gzip`
5. Line 55 (budgets) — old: `(2,068.36 KiB, glob`
   new: `(2,087.04 KiB, glob`

Accompanying test pin for the above: in `tests/unit/check-docs.test.ts` (production book art documentation describe), change `expect(readRepoFile('conductor/tech-stack.md')).toContain('2,068.36 KiB');` to `.toContain('2,087.04 KiB')` when applying tech-stack edits 3/5, so that assertion does not fail after the number changes. The `87.53 KB gzip` / `1,693,539` pins for `docs/reader-shell.md` and `README.md` remain valid: those docs now frame the production-book numbers as pre-RM-15 and state the current grown-ups build numbers alongside (`docs/reader-shell.md` §6) or in `docs/grown-ups.md`.

## Deviations

- `conductor/product.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`: not edited (permission denied for this agent); exact proposed changes recorded above for the primary's doc-sync instead.
- `docs/reader-shell.md` §6 and `README.md`: the historic production-book build numbers (87.53 KB gzip JS / 6.30 KB gzip CSS / 2,068.36 KiB precache) are retained but reframed as the pre-RM-15 build, because `tests/unit/check-docs.test.ts` pins those strings for the production-book record; the current grown-ups measurements (91.93/6.81 KB gzip, 2087.04 KiB, 14 entries) are stated in `docs/reader-shell.md` §6 and `docs/grown-ups.md`. Refreshing the historic numbers everywhere can be done together with the Conductor tech-stack edit above.
- Ran `pnpm format` (configured project command) once to fix the `oxfmt --check` failure on the two new/edited docs; it touched only those already-modified files.
- Verification status is `blocked`, not `verified`: `pnpm verify:full` could not complete its E2E/visual stages in this session because port 4173 is occupied by an external process (the brief's port note anticipated the analogous 4174 case). No processes were killed.

## Notes

- The `pnpm verify` stage passed identically on both `pnpm verify:full` attempts after formatting: 631 unit tests (36 files, up from 626 — the 5 new documentation tests), docs check 30 files / 226 links / 0 issues, build JS 91.93 KB gzip / CSS 6.81 KB gzip / precache 14 entries (2087.04 KiB), `index.html` 1,693.53 kB (unchanged size class; inline scenes untouched by this phase).
- One new lint warning only: `consistent-function-scoping` on `readGrownUpsDocFile` in `tests/unit/check-docs.test.ts`, mirroring the pre-existing warning on the adjacent `readRepoFile` helper; warnings do not fail the stage.
- `docs/grown-ups.md` intentionally uses no external URLs; every link is repo-relative, consistent with the docs checker, and the app page itself links nowhere external (ledger rendered as text).
- Primary next steps: re-run `pnpm verify:full` once port 4173 (and 4174 for visual) is free; apply the Conductor doc edits above plus the accompanying `2,068.36 KiB` → `2,087.04 KiB` test pin.

## Primary verification

- Primary applied the proposed Conductor doc edits verbatim (conductor/product.md routes + af_heart pending note; conductor/product-guidelines.md panel content/settled; conductor/tech-stack.md /grown-ups route, RM-15 precache note, 2,087.04 KiB and 326.19/91.93 KB + 36.94/6.81 KB budgets) plus the accompanying check-docs pin 2,068.36 -> 2,087.04 KiB (commit 4600499). Product/guideline wording stays within the already-approved spec (no new scope).
- Primary ran `pnpm verify:full` on that exact tree: verify stage passed and full Chromium+WebKit E2E passed (390 passed, 4 skipped); the visual stage then failed only because a concurrent tower session took port 4174 during the 6.5-minute E2E run.
- Primary then waited for ports 4173/4174 to free and ran `pnpm test:visual` on the same tree: 28 passed.
- Together with the subagent two green verify-stage runs (631 unit tests, docs check 30 files/226 links/0 issues, build JS 91.93 KB gzip / CSS 6.81 KB gzip / precache 14 entries), every verify:full layer is proven on the final tree; only the single-invocation composition was defeated by the cross-session port race.
- Squash guard: can_squash false due to the primary doc-sync commit 4600499; task commits kept, fallback range 1bdbe7d..4600499.
