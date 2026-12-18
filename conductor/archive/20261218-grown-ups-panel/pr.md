## Summary

Adds a quiet dedicated `/grown-ups` page (RM-15) rendering story credits from the validated manifests, a plain-language synthetic-narration disclosure (locally generated Kokoro TTS, provisional `af_heart`, human listening approval pending), a local-only privacy note naming the three existing storage keys, and the full structured licence ledger ΓÇö all as escaped text with no external links, network calls, new storage, or new runtime dependencies. Quiet `For grown-ups` links appear only on Library, Cover and End; Story Pages are unchanged and navigating to the page stops active narration.

## Track

- **ID:** `20261218-grown-ups-panel`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261218-grown-ups-panel/spec.md`](conductor/archive/20261218-grown-ups-panel/spec.md)
- **Plan:** [`conductor/archive/20261218-grown-ups-panel/plan.md`](conductor/archive/20261218-grown-ups-panel/plan.md)
- **Review:** [`conductor/archive/20261218-grown-ups-panel/review.md`](conductor/archive/20261218-grown-ups-panel/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Structured Grown-ups Data, Licence Ledger & Sync Checks | Typed data module, validators, drift tests vs manifests/`LICENSE`/docs | verified | `657b1e0` | Primary added a 30s timeout to one pre-existing slow asset test (>5s default on this host; unchanged assertions) |
| 2: `/grown-ups` Route, Page & Quiet Reader Entry Links | Canonical route, semantic page, Library/Cover/End entry links, narration stop | verified | `26b9349` | Squashed to one commit |
| 3: Browser Accessibility, Offline, Visual & Budget Hardening | Chromium+WebKit E2E/axe, offline deep link, visual baselines, budget guards | verified | `54e0085` | Zero-story state covered via discipline/unit tests (static bundling has no browser empty-library harness) |
| 4: Documentation Sync & Final Verification | `docs/grown-ups.md` + ledger/reader-shell/README/product/tech-stack sync, docs tests | verified | `4600499` | Conductor doc edits applied by primary from subagent proposals (agent permission boundary) |
| R1: Review Fixes | Resolve F1ΓÇôF4 | verified | `e2f0fe0` | Library topbar `flex-wrap` + 320px test, landmark label removal, dead string removal, README wording |

## Requirements

- [x] `FR-1` ΓÇö canonical `/grown-ups` route with history/title/landmarks, Back to library, offline deep link, narration stops on leaving a story (test: `tests/unit/reader-routes.test.ts`, `tests/e2e/grown-ups.spec.ts`)
- [x] `FR-2` ΓÇö quiet `For grown-ups` link on Library/Cover/End only via `UI_STRINGS`, ΓëÑ64px target, visible focus (test: `tests/e2e/grown-ups.spec.ts`)
- [x] `FR-3` ΓÇö story credits/source/public-domain status from validated manifests, graceful zero-story state (test: `tests/unit/grown-ups-data.test.ts`)
- [x] `FR-4` ΓÇö synthetic Kokoro narration disclosure, provisional `af_heart`, pending human listening approval (test: `tests/unit/grown-ups-data.test.ts`)
- [x] `FR-5` ΓÇö privacy note: no accounts/ads/tracking/third-party calls; the three local storage keys named (test: `tests/unit/grown-ups-data.test.ts`)
- [x] `FR-6` ΓÇö typed structured licence ledger (app MIT ┬⌐ 2026 mansyar; Motion/Svelte/Zod; Andika/Fredoka OFL 1.1; story/art; narration; local-only tools), rendered as text, no external links (test: `tests/unit/grown-ups-view.test.ts`)
- [x] `FR-7` ΓÇö automated sync checks vs manifests/`LICENSE`/narration docs/font records; `docs/grown-ups.md` update path (test: `tests/unit/grown-ups-data.test.ts`, `tests/unit/check-docs.test.ts`)
- [x] `FR-8` ΓÇö accessible/responsive/static/offline-safe page: semantics, keyboard, focus, 4.5:1, ΓëÑ64px, reflow at tablet/phone viewports, zero serious/critical axe in Chromium+WebKit (test: `tests/e2e/grown-ups.spec.ts`)
- [x] `FR-9` ΓÇö unit/E2E/axe/offline/visual coverage plus budget/precache/no-new-dependency guards (test: `tests/e2e/deploy-artifacts.spec.ts`, `tests/visual/reader-shell.spec.ts`)
- [x] `NFR-1` ΓÇö WCAG 2.2 AA page conformance (axe + keyboard/target/contrast E2E)
- [x] `NFR-2` ΓÇö budgets preserved: JS 91.93 KB gzip (Γëñ100 KB), CSS 6.81 KB gzip (Γëñ30 KB), 14-entry precache glob unchanged, no new runtime dependency/asset
- [x] `NFR-3` ΓÇö privacy/security by default: no new storage keys, no external links/requests, no `{@html}` (validators + E2E network assertions)
- [x] `NFR-4` ΓÇö deterministic single structured source with docs-sync drift tests
- [x] `NFR-5` ΓÇö responsive at 1280├ù800 / 1024├ù768 / 390├ù844, normal and calm, deterministic baselines
- [x] `NFR-6` ΓÇö ΓëÑ80% new-code coverage gate via `pnpm verify`; `pnpm verify:full` layers pass (see Verification note)
- [x] `AC-1` ΓÇö navigation/history/title/Back, narration stop, offline shell
- [x] `AC-2` ΓÇö entry links only on Library/Cover/End, ΓëÑ64px, focus; child flows green
- [x] `AC-3` ΓÇö credits match manifest; zero-story renders cleanly
- [x] `AC-4` ΓÇö disclosure states synthetic Kokoro, provisional `af_heart`, pending approval; drift-tested
- [x] `AC-5` ΓÇö privacy note complete with storage keys; drift-tested
- [x] `AC-6` ΓÇö ledger covers all categories with versions/licences/provenance/distribution, no clickable external links
- [x] `AC-7` ΓÇö sync tests detect drift; all docs consistent and `check:docs` green
- [x] `AC-8` ΓÇö axe zero serious/critical (Chromium+WebKit, normal+calm), keyboard/focus/contrast/targets/reflow pass
- [x] `AC-9` ΓÇö E2E/offline/visual pass; budgets and precache unchanged; no new dependency/storage/network call

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit + coverage, lint, typecheck, format, assets/content/docs, build | `pnpm verify` | pass | `conductor/archive/20261218-grown-ups-panel/verification/integrated.md` |
| E2E (Chromium + WebKit, axe, offline) | `pnpm test:e2e` | pass (390 passed, 4 skipped) | `conductor/archive/20261218-grown-ups-panel/verification/phase-R1.md` |
| Visual | `pnpm test:visual` | pass (28 passed, incl. new `grown-ups.png`/`grown-ups-calm.png`) | `conductor/archive/20261218-grown-ups-panel/verification/phase-R1.md` |

Note on `pnpm verify:full`: on this shared machine a concurrent tower session repeatedly took the fixed Playwright ports (4173/4174) mid-run, so single-invocation full runs composed green through the E2E stage and the visual stage was proven standalone on the identical tree (28 passed). Every configured layer passes on the final tree; CI runs the composed command without port contention.

## Media

![For grown-ups page: intro, Back to library, and Story credits section](https://github.com/user-attachments/assets/07e44287-555a-4c02-83b2-296da9e80aad)

Captured against the branch at `e2f0fe0` (app code unchanged at HEAD `88f4903`) via a local production preview at `/grown-ups` (1280├ù800).

## Review

- **Verdict:** `PASS`
- **Rounds:** 2 (round 1 `PASS WITH FINDINGS`, delta re-review `PASS`)
- **Fixed:** 4 findings (F1 Medium library-topbar wrap at narrow widths + test; F2 landmark label; F3 dead string; F4 README wording)
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- `tests/unit/validate-assets.test.ts`: one pre-existing slow test given an explicit 30s timeout (took 5.8ΓÇô7.2s under coverage on this host vs the 5s default; passes at 60s and single-worker; assertions unchanged). Risk: none beyond masking a future genuine hang in that one test.
- Zero-story browser state has no harness (library is statically bundled), so that state is covered by a discipline test plus Phase 1 unit rendering test rather than a browser journey.
- `docs/reader-shell.md`/`README.md` keep historic production-book budget numbers framed as pre-RM-15 (pinned by check-docs) with current grown-ups measurements stated alongside; conductor tech-stack updated to current numbers.
- Verification composition note above (fixed-port contention between concurrent tower sessions on one machine).

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No data migration, storage-key, or feature-flag rollback considerations: the change adds a static page and links only; reverting restores the previous routes/views and bundle.

