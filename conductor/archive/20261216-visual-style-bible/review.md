# Review: Author the visual style bible, fidelity checklist, art tokens, and asset conventions

- **Track:** `20261216-visual-style-bible`
- **Type:** `chore`
- **Branch:** `chore/20261216-visual-style-bible`
- **Range:** `6157257492eb7af68b63474990d5e77a1da8686c..afa2738`
- **Date:** `2026-12-16T04:22:00.000Z`
- **Verdict:** `PASS`

## Summary

Round 1 blocked on US English and two Medium findings; Phase R1 resolved those. Round 2 delta re-review confirmed F2-F8 fixed and flagged residual US English issues, a corrupted Round 1 review wording, and evidence/metadata drift; Phase R2 fixed all of them. Round 3 delta re-review verdict is PASS: no Critical, High, Medium or Low findings remain, all requirements are covered, fresh `pnpm verify:full` passes, and only non-blocking wording observations were noted.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm verify:full` (R2), `pnpm test` (round 3) | pass - 36 unit tests | `verification/phase-R2.md`; round-3 reviewer check |
| coverage | `pnpm test:coverage` | pass — 89.69% statements / 87.96% branches / 92.85% functions / 89.77% lines | `verification/phase-R2.md` |
| lint | `pnpm lint` | pass | `verification/phase-R2.md` |
| typecheck | `pnpm check` | pass | `verification/phase-R2.md` |
| build | `pnpm build` | pass - 14 precache entries / 116.05 KiB | `verification/phase-R2.md` |
| E2E / visual | `pnpm verify:full` | pass - E2E 32 passed / 2 skipped Chromium+WebKit; visual baseline 1 passed | `verification/phase-R2.md` |
| asset validation | `pnpm validate:assets` | pass - 7/7 checks OK | `verification/phase-R2.md` |
| non-conductor diff freshness | `git diff --name-only 687add8..HEAD -- . ':!conductor'` | empty (final commit only updates plan/metadata) | Reviewer check |
| link/anchor scan | one-off read-only Node scan | pass - 0 broken paths/anchors in edited/new docs | Phase 4 evidence + reviewer check |
| stale-wording grep | `rg` over edited docs | pass - no stale Pages/next-push/foundation-only wording | Phase 4 evidence |
| spelling scan | `rg` word-boundary scan over changed/new docs | pass - clean after Phase R2 | `verification/phase-R2.md` |
| `git diff --check` | `git diff --check 6157257..HEAD` | pass - clean | Reviewer check |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T2 | `docs/art/style-bible.md` §1.1–1.9; docs inspection, Phase 1 `verify:full` | covered |
| FR-2 | P1.T2 | `style-bible.md` §2.1–2.6 + 10 beat maps; manuscript cross-check, Phase 1 | covered |
| FR-3 | P2.T1–T3 | 5 SVG plates + 5 previews + gallery in `style-bible.md` §2.7; 7/7 validation, E2E Chromium+WebKit, Phase 2; R1 fixed plate guidance | covered |
| FR-4 | P1.T3 | `docs/art/fidelity-checklist.md`; docs inspection | covered |
| FR-5 | P1.T3 | `docs/art/asset-conventions.md`; docs inspection | covered |
| FR-6 | P1.T1 | `src/styles/art-tokens.css`, import in `tokens.css`; build CSS, visual baseline, unit tests | covered |
| FR-7 | P3.T1-T2 | `tools/assets/validate-assets.ts`, unit tests, `tests/e2e/art-plates.spec.ts`, `render-art-plates.ts`; 36 unit tests, 7/7 validation, E2E 32 pass; R1 hardened validation/checks | covered |
| FR-8 | P4.T1–T2 | README, product-guidelines, product, tech-stack, workflow, deployment; Phase 4 link check + read-only scans | covered |
| NFR-1 | P1.T3, P4.T1-T2 | Style bible + guides + edited docs; link check passes, final spelling scan clean (phase R2) | covered |
| NFR-2 | P1.T1, P3.T2 | Docs-only plates; no dependency/lockfile diff; dist/precache E2E, visual baseline | covered |
| NFR-3 | P1.T1, P1.T3 | Separate art tokens; standalone fallbacks; explanatory hex in docs; validator 7/7, contrast recomputation | covered |
| NFR-4 | P2.T1–T3 | Self-contained deterministic SVGs; combined ~83 KB; validator + E2E | covered |
| NFR-5 | P3.T1–T2 | Offline deterministic validator/tests/renderer; `validate:assets`, unit, E2E | covered |
| NFR-6 | P1.T2–T3 | Contrast pairs, 64px cues, calm-mode and non-color cues documented; contrast validator, docs inspection | covered |
| NFR-7 | P1.T2–T3 | Global `--art-*`/layer taxonomy vs story chapter; docs inspection | covered |
| AC-1 | P1.T2 | `style-bible.md` complete; docs inspection, Phase 1 | covered |
| AC-2 | P2.T1-T3 | Five SVGs + previews + alt embeds; validator + E2E + docs inspection; R1 alignment verified | covered |
| AC-3 | P1.T3 | `fidelity-checklist.md`; docs inspection | covered |
| AC-4 | P1.T3 | `asset-conventions.md`; docs inspection | covered |
| AC-5 | P1.T1 | `art-tokens.css`, `tokens.css`; build CSS + visual baseline + unit tests | covered |
| AC-6 | P3.T1 | Validator + negative unit tests; 36 tests, 7/7 validation; R1 XML/local-ref/prose tests added | covered |
| AC-7 | P3.T2 | `art-plates.spec.ts`; Chromium + WebKit passes, 10 screenshots | covered |
| AC-8 | P4.T1–T2 | README + conductor docs + deployment; Phase 4 evidence, link/stale scans | covered |
| AC-9 | P2.T3, P3.T2 | No dependency changes; docs-only; E2E dist/sw assertions, build output | covered |
| AC-10 | P1.T2-T3, P4 | Taxonomy/links correct; US English cleanup complete in R2 | covered |

## Findings

### Critical

- none

### High

- **F1 (H1) — NFR-1 / AC-10: new and edited docs do not use US English**
  - **File:** `docs/art/style-bible.md:13, 83, 98, 312, 315, 319, 322, 329, 336`; `docs/art/fidelity-checklist.md:26, 64, 113, 122, 144, 150, 182`; `docs/art/asset-conventions.md:20, 172, 210, 214, 215, 222, 244`; added lines in `README.md`, `conductor/product-guidelines.md`, `conductor/tech-stack.md`, `docs/deployment.md`.
  - **What:** New docs use British spellings (`colour`, `centred`, `optimise`/`optimiser`/`optimisation`, `licences`, `behaviour`); `style-bible.md:98` mixes both (`colour-only` and `color`). `phase-4.md` inaccurately claims all edited docs use US English.
  - **Why:** NFR-1 ("Docs are written in clear US English") and AC-10 explicitly require US English.
  - **Fix:** Convert the three new art docs and touched lines in README/conductor docs to US English (`color`, `centered`, `optimize`/`optimizer`/`optimization`, `license`/`licenses`, `behavior`); re-run format and link checks; update `phase-4.md` evidence through the workflow.
  - **Requirement:** NFR-1, AC-10.
  - **Test gap:** no automated spelling check; Phase 4 link script checked links/anchors only.

### Medium

- **F2 (M1) — Reference plates contradict the normative style bible / asset conventions**
  - **File:** `docs/art/reference/plate-05-parallax-motion-study.svg:29, 37, 44, 51, 58, 65, 72` vs `docs/art/asset-conventions.md:56-61`; `docs/art/reference/plate-04-sunny-meadow-world.svg:214, 221, 228` vs `docs/art/style-bible.md:151-156`.
  - **What:** Plate 5 teaches ranges `sky 0.00–0.10`, `far 0.15–0.25`, `mid 0.35–0.50`, `cast 0.55–0.70`, `interactive 0.70–0.80`, `foreground 0.85–1.00` with "0 = pinned, 1 = full foreground travel", conflicting with `asset-conventions.md` (`sky 0–0.15×`, `far 0.2–0.35×`, `mid 0.45–0.65×`, `cast 0.75–0.9×`, interactive matches parent plane, `foreground 1.05–1.2×`). Plate 4 groups lighting as Pages 1–3 morning / Pages 4–6 midday dappled / Pages 7–8 + End golden hour, conflicting with the style bible page mapping.
  - **Why:** Downstream art will consult these reference plates; wrong multipliers or page lighting beats mislead production.
  - **Fix:** Rewrite plate 5 range labels and explanatory line to match asset conventions (including `matches parent plane` for interactive and `1.05–1.2×` foreground); align plate 4 captions to the style bible lighting-arc rows; regenerate affected previews with `node tools/assets/render-art-plates.ts`; rerun validation/E2E.
  - **Requirement:** FR-3, AC-2.
  - **Test gap:** validator checks structure/tokens/fallbacks, not numeric/label consistency between plates and docs.

- **F3 (M2) — Validator's XML check accepts malformed XML (unescaped entities, duplicate attributes)**
  - **File:** `tools/assets/validate-assets.ts:408-518`.
  - **What:** `findXmlError` performs only tag/stack balancing. It accepts `Tortoise & Hare` or duplicate attributes such as `fill="x" fill="y"`, though browsers reject them as malformed XML.
  - **Why:** FR-7 requires validation to fail when a plate is "not valid XML"; fast `pnpm verify` loop has a gap.
  - **Fix:** In `findXmlError`, validate text/attribute entity references (allow known entities and numeric refs; reject bare `&`), reject `<` in attributes and duplicate attribute names per tag; add negative unit tests for unescaped `&` and duplicate attributes.
  - **Requirement:** FR-7, AC-6.
  - **Test gap:** no unit cases for entity or duplicate-attribute errors.

### Low

- **F4 (L1) — Raw-color regex falsely flags hex-like fragment IDs**
  - **File:** `tools/assets/validate-assets.ts:655-664`.
  - **What:** `rawColor` scans whole SVG after stripping `var()` and flags `fill="url(#cafe)"` or `href="#face"` as raw color literals.
  - **Why:** False positive for valid local IDs with 3–8 hex-like characters.
  - **Fix:** Exclude local fragment references (`url(#...)`, `href="#..."`) before raw-color scan or scan only color-bearing presentational attributes/style declarations; add unit fixture using a hex-like gradient ID.
  - **Requirement:** FR-7 / NFR-5.
  - **Test gap:** no hex-like-ID fixture.

- **F5 (L2) — Playwright plate test misses failed local loads and hashed dist copies**
  - **File:** `tests/e2e/art-plates.spec.ts:22-27, 73-78`.
  - **What:** Only non-`file://` requests are flagged (no `requestfailed`/non-OK response check for local subresources). Dist assertion checks exact filenames, missing hashed copies (`plate-01-…-Ab12.png`) and hashed SW names.
  - **Why:** Missing local `<use>` targets or future content-hashed copies could escape assertions.
  - **Fix:** Listen for `requestfailed` and response status for local subresource requests (excluding main document); assert no dist path contains `docs/art`, `plate-` or `previews/` (or compare against an explicit allowlist); keep SW content checks.
  - **Requirement:** FR-7, AC-7, AC-9.
  - **Test gap:** request-failure and hashed-copy cases.

- **F6 (L3) — Plate dimensions/paths duplicated between renderer and validator**
  - **File:** `tools/assets/render-art-plates.ts:6-9` vs `tools/assets/validate-assets.ts:106-110`.
  - **What:** Renderer re-declares `REFERENCE_DIR`, `PREVIEW_DIR`, `PLATE_WIDTH`, `PLATE_HEIGHT` instead of importing constants from validator.
  - **Why:** Duplication drift risk if dimensions/paths change.
  - **Fix:** Import `ART_REFERENCE_DIR`, `ART_PREVIEW_DIR`, `PLATE_WIDTH`, `PLATE_HEIGHT` from `./validate-assets.ts` and remove local duplicates.
  - **Requirement:** code style / maintainability.
  - **Test gap:** none.

- **F7 (L4) — External-resource scan can false-positive on URL text in descriptions/annotations**
  - **File:** `tools/assets/validate-assets.ts:520-524`.
  - **What:** `findExternalResource` scans whole markup including `<desc>`/`<title>`/`<text>` prose for `https?://` and `@import`.
  - **Why:** Prose citing a documentation URL or label containing `http://` would be rejected though not fetched.
  - **Fix:** Restrict URL/`@import` checks to tags/attributes/style content (strip text nodes between tags before scanning) or document strict rule with a test; prefer restricting scan and add test documenting behavior.
  - **Requirement:** FR-7 / NFR-5.
  - **Test gap:** no test for URL text in `<desc>`.

- **F8 (L5) — Trailing blank line at EOF in Phase 1 verification file**
  - **File:** `conductor/tracks/20261216-visual-style-bible/verification/phase-1.md:49`.
  - **What:** `git diff --check` reports a new blank line at EOF.
  - **Why:** Whitespace hygiene.
  - **Fix:** Remove extra trailing blank line.
  - **Requirement:** NFR-1 / formatting hygiene.
  - **Test gap:** `pnpm format:check` does not cover this Markdown trailing-newline case.

## Round 2 Delta Re-review

- **Scope:** `6157257492eb7af68b63474990d5e77a1da8686c..d206f4d`, focusing on `e5bda66` and R1 evidence.
- **Fixed:** F2-F8 verified fixed (plate guidance F2, XML validation F3, raw-color local refs F4, Playwright hardening F5, shared constants F6, external scan scope F7, trailing blank line F8).
- **Verdict:** `BLOCK` (F1 partially fixed, M1-New, L1-New, L2-New).
- **Verification:** fresh `pnpm verify:full` on `d206f4d` passed (36 unit tests, 89.69% statements / 87.96% branches, 7/7 asset checks, E2E 32 passed / 2 skipped Chromium+WebKit, visual 1 passed); clean tree.

### High

- **F1-R2 (H1) - US English partly fixed; residual British spellings and new typo**
  - **File:** `docs/art/fidelity-checklist.md:62` (`metres`), `docs/art/style-bible.md:54` (`metres`), `docs/art/style-bible.md:28` (`Optimiztic`), `conductor/product-guidelines.md:41` (`honoured`), `src/styles/art-tokens.css:42` (`colours`).
  - **What:** Five residual/regressed occurrences remain after the R1 conversion; "Optimistic" became "Optimiztic".
  - **Why:** NFR-1 / AC-10 require US English; "Optimiztic" is a normative-doc typo.
  - **Fix:** Correct to `meters` x2, `Optimistic`, `honored`, `colors`; re-scan changed docs for bulk-replace artifacts.
  - **Requirement:** NFR-1, AC-10.
  - **Test gap:** no automated spelling check.

### Medium

- **M1-New - Round 1 F1 wording in review record corrupted**
  - **File:** `conductor/tracks/20261216-visual-style-bible/review.md` (F1 What/Fix lines), edited by `e5bda66`.
  - **What:** Bulk conversion changed British examples in the recorded finding to US spellings, making the sentence self-contradictory; `review.md` was edited outside the review workflow and outside R1 Touches.
  - **Why:** Conductor review state must remain an accurate audit trail.
  - **Fix:** Restore Round 1 wording in the review workflow (done in this round-2 record update); do not touch `review.md` in implementation commits.
  - **Requirement:** AGENTS.md Conductor workflow / review integrity.
  - **Test gap:** none automated.

### Low

- **L1-New - Evidence and metadata drift after R1**
  - **File:** `conductor/tracks/20261216-visual-style-bible/verification/phase-R1.md:14,49`; `verification/phase-4.md:23`; `verification/phase-2.md`, `phase-3.md`; `metadata.json` progress.
  - **What:** Evidence claims clean re-scan and no deviations while `e5bda66` edited `verification/phase-2.md`, `phase-3.md`, `review.md`; `phase-4.md` still claims all edited docs use US English; metadata still says 4 phases / 10 tasks while plan has 5 phases / 14 tasks.
  - **Why:** Evidence must match the tree and plan state.
  - **Fix:** Record out-of-Touches edits as deviations and accurate scan results; update metadata progress counts and timestamps.
  - **Requirement:** NFR-1 / plan compliance.
  - **Test gap:** none automated.

## Round 3 Delta Re-review

- **Scope:** `6157257492eb7af68b63474990d5e77a1da8686c..afa2738`, focusing on `687add8` and `afa2738`.
- **Verdict:** `PASS`.
- **Round 2 findings:** F1-R2 resolved (Optimistic, meters, honored, colors fixed; scan clean); M1-New resolved (Round 1 F1 wording restored in `58d4de2`; `687add8` does not touch `review.md`; `phase-R1.md` records deviations); L1-New resolved (Phase 4/Phase R1 evidence accurate; metadata progress 6 phases / 16 tasks, checkpoints resolve).
- **Round 1 F2-F8:** no regressions; spot-checked validator/tests/plates/Playwright checks.
- **Findings:** Critical none, High none, Medium none, Low none. Two non-blocking wording observations only (Round 1 F1 Fix line uses `license`/`licenses`; historical "scan clean" wording in Phase R1 row is qualified by its correction note and Phase R2).
- **Verification:** reviewer ran `pnpm test` (36/36), `pnpm validate:assets` (7/7), `pnpm format:check` (pass), `git diff --check` (clean); reused fresh Phase R2 `pnpm verify:full` pass on tree `687add8` whose implementation files are identical to HEAD (final commit changed only plan/metadata).
- **Requirements:** FR-1..FR-8, NFR-1..NFR-7, AC-1..AC-10 all covered.

## Overrides

- none

## Plan compliance

All six phases (1-4, R1, R2) are verified with Result, Checkpoint, and Evidence; all 16 tasks are checked and trace to implemented artifacts. Checkpoints `c68ace5`, `b07f95a`, `994f25f`, `7161aea`, `e5bda66`, `687add8` resolve. Documented deviations cover the Phase 4 fix of three heading anchors in `docs/art/style-bible.md` and the historical Round 1 out-of-Touches edits to `phase-2.md`, `phase-3.md`, and `review.md` (review record restored through the review workflow). Pre-existing archived `pr.md` broken links were left untouched as reported.

## Out of scope

- No changes to `package.json` or `pnpm-lock.yaml`; no dependencies or services added.
- No app source changes beyond `@import './art-tokens.css';` in `tokens.css` and new `art-tokens.css`; existing `--color-*`, dusk theme, and start screen untouched.
- Pre-existing British spellings in untouched base docs are outside this track's diff; F1 covers new/edited occurrences.
- Generated preview freshness validation, automated link/spelling checks in `pnpm verify`, and numeric plate/document consistency checks are follow-up debt, not blocking.

## Debt

- Automated link/spelling checks are not wired into `pnpm verify`; Phase 4 used a one-off link script and review rounds used manual word-boundary scans.
- No automated check that committed preview PNGs are regenerated after SVG edits (presence + dimensions only).
- Reference-plate content consistency is manual review.
- Validator XML checking remains a lightweight hand-written check (hardened in R1 with entity/attribute/local-ref/prose tests).

## Doc sync

`updated` — docs synchronized during Phase 4 (`2d85ecb`), corrected after review rounds in `687add8`, and final integrated verification refreshed in this post-review sync.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | BLOCK | 0 | 1 | 2 | 5 | 0 |
| 2 (delta) | BLOCK | 0 | 1 | 1 | 1 | 7 (F2-F8) |
| 3 (delta) | PASS | 0 | 0 | 0 | 0 | all round 2 findings |
