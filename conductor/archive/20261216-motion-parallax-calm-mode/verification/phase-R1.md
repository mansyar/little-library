# Review Fix Round 1: Resolve L-1

- **Track:** `20261216-motion-parallax-calm-mode`
- **Branch:** `feat/20261216-motion-parallax-calm-mode`
- **Base:** `690b869` (`conductor(review): Record review for track '20261216-motion-parallax-calm-mode'`)
- **Verdict before fix:** `PASS WITH FINDINGS` (0 Critical, 0 High, 0 Medium, 1 Low)
- **Finding resolved:** `L-1` — `docs/dependency-licenses.md` omitted the new direct runtime dependency `motion@15.0.3` (MIT).

## Fix applied

- Added `| \`motion\` | 15.0.3 | runtime | MIT |` to the Direct dependencies table in `docs/dependency-licenses.md`.
- Updated the document's `Last verified` date to `2026-12-17` (retaining the `2026-12-16` venv verification date).
- Added a note that `motion` (`motion/mini`) is the exact-pinned MIT-licensed runtime from Motion B.V. (verified against `node_modules/motion/package.json` version `15.0.3`, license `MIT`, and `node_modules/motion/LICENSE.md`, copyright Motion B.V.), tree-shaken into the production bundle and recorded in `conductor/tech-stack.md`.

Root cause fixed in the canonical dependency-licence record; README's existing pointer to that file is now accurate. No code or test changes were required.

## Verification

Ran `pnpm verify` (exit 0) after the fix:

| Layer | Command | Result |
| --- | --- | --- |
| format | `pnpm format:check` | pass (165 files) |
| lint | `pnpm lint` | pass (0 errors, 6 pre-existing non-blocking warnings in `tests/e2e/reader-motion.spec.ts`) |
| typecheck | `pnpm check` (`svelte-check`) | pass (0 errors, 0 warnings) |
| test + coverage | `pnpm test:coverage` (`vitest run --coverage`) | pass (21 files / 354 tests; 94.9% statements, 89.26% branches, 97.51% functions, 94.99% lines) |
| assets | `pnpm validate:assets` | pass (8/8 checks) |
| content | `pnpm validate:content` | pass (1 story) |
| docs | `pnpm check:docs` | pass (27 files, 190 links, 0 issues) |
| build | `pnpm build` | pass (553 modules; JS 218.58 kB raw / 66.03 kB gzip, CSS 19.43 kB raw / 4.33 kB gzip — within budgets) |

E2E/a11y/visual layers are unchanged in code and retain the Phase 3 `verify:full` evidence at checkpoint `fbaa5a0` (`integrated.md`, commit `80f1494`); this fix touches documentation only.

## Result

- `L-1` resolved. Review verdict updated to `PASS` (0 open findings).
- Full fix phase was not required (1 localized Low documentation finding; trivial-fix fast path).
