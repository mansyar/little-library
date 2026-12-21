# Phase 1 Verification — Landscape-only orientation and responsive layouts

- Track: 20261221-reader-edge-case-hardening — Harden reader edge cases and reconcile roadmap debt
- Phase: 1 — Landscape-only orientation and responsive layouts
- Date: 2026-12-21
- Branch: `feat/20261221-reader-edge-case-hardening`
- Base commit: `ebc82d95c0b8d60f4a17061bd9c8187a10d318ce`
- Task head commit: `3378f9e` (evidence files committed separately)
- Result: verified

## Primary verification

- Command: `pnpm verify:full`
- Exit code: 0
- Result: verified — full gate (verify + performance + E2E + visual) passed; see Commands table and `.conductor/evidence/phase-1-verify-full.txt`.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Full gate | `pnpm verify:full` | 0 | Passed: verify + perf + E2E + visual. The run exceeded the harness 600s foreground cap during the 9.2m E2E stage and was automatically continued by the harness; completion and exit 0 were awaited before writing this report. |
| Format | `pnpm format:check` | 0 | All 225 matched files formatted. |
| Lint | `pnpm lint` | 0 | 0 errors; warnings only in pre-existing lint warnings. |
| Types / Svelte | `pnpm check` | 0 | svelte-check: 0 errors, 0 warnings. |
| Unit + coverage | `pnpm test:coverage` | 0 | 47 files, 627 tests passed; statements 90.92%, branches 85.84%, functions 90.98%, lines 91.02%; `src/lib/pwa/orientation-lock.ts` 96.29% lines, 92.3% branches. |
| Assets | `pnpm validate:assets` | 0 | 8/8 checks passed (tokens, art tokens, plates, painted art, manifest, icons, fonts, licenses); manifest includes `"orientation": "landscape"`. |
| Art optimization | `pnpm optimize:art:check` | 0 | All 11 painted art WebPs match masters. |
| Content | `pnpm validate:content` | 0 | 1 story manifest validated. |
| Docs | `pnpm check:docs` | 0 | 37 files, 599 links, 0 issues. |
| Build | `pnpm build` | 0 | 70 precache entries, 5112.92 KiB; CSP/static headers, icons, and manifest preserved. |
| Performance | `pnpm test:perf` | 0 | 4/4 passed: cold library LCP 140 ms / CLS 0.0008 / 0 long tasks; library-to-story LCP 43.1 ms / CLS 0; painted motion p95 16.8 ms; initial library resources 457.97 KB, 0 audio ticks, 0 external requests. |
| E2E | `pnpm test:e2e` | 0 | 593 passed, 16 skipped (existing platform-skipped offline cases) across Chromium, WebKit, and Firefox, including PWA manifest/lock, orientation gate, landscape matrix, axe, narration, and hotspot suites. |
| Visual | `pnpm test:visual` | 0 | 28/28 Chromium visual tests passed (42 existing baselines unchanged; no new visual baselines added). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-4 | Built `manifest.webmanifest` declares `"orientation": "landscape"`; standalone mock calls `lock('landscape')` once; missing/rejecting API or non-standalone is a silent no-op. | `tools/assets/manifest.json`, `src/lib/pwa/orientation-lock.ts`, `src/main.ts`, `tools/assets` build validation, `tests/unit/pwa-orientation-manifest.test.ts`, `tests/unit/pwa-orientation-lock.test.ts`, `tests/e2e/pwa-install.spec.ts` built-manifest assertions, full verification. | passed |
| AC-5 | Portrait viewports 390×844 and 768×1024 show a calm accessible gate on every route, inert/unfocusable content, no horizontal overflow, state preserved across rotation, narration paused under Listen control, axe serious/critical clean. | `src/components/reader/OrientationGate.svelte`, `src/lib/ui-strings.ts`, `src/App.svelte`, `src/styles/reader.css`, `tests/e2e/reader-orientation.spec.ts` (route matrix normal/calm, preservation, boundary), `tests/e2e/reader-accessibility.spec.ts` (gate axe normal/calm at both portrait viewports), full verification. | passed |
| AC-6 | Landscape 667×375, 844×390, 1024×768, 1280×800 routes remain usable: no horizontal overflow, no clipped/overlapping controls/panel/caption/hotspot, ≥64 px targets, logical tab order, clean axe and consoles normal/calm plus narration/hotspot. | `src/styles/reader.css` compact landscape rules, `tests/e2e/reader-accessibility.spec.ts` four-landscape-viewport loops/reflow/hotspots, `tests/e2e/reader-orientation.spec.ts` landscape route/state matrix, `tests/e2e/reader-painted-views.spec.ts`, `tests/e2e/painted-cover.spec.ts`, `tests/e2e/grown-ups.spec.ts`, `tests/e2e/reader-hotspots.spec.ts`, full verification. | passed |
| AC-12 | Full verification passes with new coverage ≥80%, existing budgets/precache preserved, no new dependencies/storage keys/origins, existing visual baselines unchanged unless intentionally documented. | `pnpm verify:full` exit 0; coverage summary; 70-entry precache at 5112.92 KiB; visual 28/28 with existing baselines unchanged; no new dependencies or storage keys. | passed |
| FR-4 | Manifest landscape orientation and safe one-shot installed orientation lock. | Same evidence as AC-4. | passed |
| FR-5 | Calm accessible portrait rotate gate with state preservation and paused narration across rotation. | Same evidence as AC-5. | passed |
| FR-6 | Responsive landscape layouts across phone, tablet, desktop routes and states. | Same evidence as AC-6. | passed |
| NFR-2 | WCAG 2.2 A/AA gate and landscape surfaces, visible focus, keyboard, 64 px targets, calm/reduced-motion equivalence. | Gate axe tests normal/calm; landscape axe/target/overflow/focus-order suites; `tests/unit/reader-shell-discipline.test.ts`; full verification. | passed |
| NFR-4 | Feature-detected browser APIs, import-safe guard, Chromium/WebKit/Firefox compatibility. | Import-safe helper tests; full E2E pass across Chromium, WebKit, and Firefox; `src/lib/pwa/orientation-lock.ts`. | passed |

## Evidence paths

- `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-1.md`
- `.conductor/evidence/phase-1-verify-full.txt`
- `tools/assets/manifest.json`
- `src/lib/pwa/orientation-lock.ts`
- `src/lib/pwa/index.ts`
- `src/main.ts`
- `src/components/reader/OrientationGate.svelte`
- `src/lib/ui-strings.ts`
- `src/App.svelte`
- `src/styles/reader.css`
- `tests/unit/pwa-orientation-lock.test.ts`
- `tests/unit/pwa-orientation-manifest.test.ts`
- `tests/unit/reader-ui-strings.test.ts`
- `tests/e2e/pwa-install.spec.ts`
- `tests/e2e/reader-orientation.spec.ts`
- `tests/e2e/reader-accessibility.spec.ts`
- `tests/e2e/grown-ups.spec.ts`
- `tests/e2e/painted-cover.spec.ts`
- `tests/e2e/reader-hotspots.spec.ts`
- `tests/e2e/reader-painted-views.spec.ts`

## Deviations

- `tests/e2e/grown-ups.spec.ts` — Updated portrait viewport expectations to landscape/gate-compatible viewports (`844×390`, `667×375`) because portrait viewports now intentionally show the rotate gate; file is outside Phase 1 Touches.
- `tests/e2e/painted-cover.spec.ts` — Replaced the old 390×844 portrait cover layout assertion with compact landscape 667×375 unclipped-controls coverage because portrait now intentionally shows the gate; file is outside Phase 1 Touches.
- `tests/e2e/reader-hotspots.spec.ts` — Changed responsive hotspot viewport list from portrait 390×844 to landscape 844×390/667×375; file is outside Phase 1 Touches.
- `tests/e2e/reader-painted-views.spec.ts` — Updated tablet/phone layout test from portrait 768×1024/390×844 to landscape 844×390/667×375; file is outside Phase 1 Touches.

## Notes

- The gate uses calm copy from `UI_STRINGS.orientationGate`, focuses its heading on mount, hides underlying content with `display: none`, `inert`, and `aria-hidden="true"`, and pauses active narration/mix without auto-resuming when returning to landscape.
- Compact landscape media rules target `(orientation: landscape) and (max-height: 480px)` and do not affect the 1024×768 or 1280×800 visual compositions; library remains vertically scrollable at 667×375 with no horizontal overflow, while cover, story, and end controls fit within the viewport.
- Existing 42 visual baselines are unchanged; no new baselines were added because the gate is covered by axe, focus/inert, layout, and boundary E2E assertions. No product docs, conductor state files, or manual QA claims were modified.
