# Rework merge verification

- **Track:** `20261216-motion-parallax-calm-mode`
- **Date:** 2026-12-17 (UTC `2026-12-16T14:54:08.661Z`)
- **Reason:** Tower rework decision after `origin/main` advanced with PR #9 (`20261216-audio-controller-readaloud`, `fd8c02f`) while the archived track waited at PR #10.
- **Merge base / merged head:** `origin/main` `fd8c02f` merged into `feat/20261216-motion-parallax-calm-mode`; merge commit `7449ef202d07b6dde13069d6ddcf2a2cf15ffdaa`.
- **Result:** pass (`pnpm verify:full`, exit 0)

## Conflict resolution

Resolved conflicts in shared reader shell, docs and conductor state while preserving both delivered behaviors:

- **RM-9 narration/read-along:** `AudioController`, narration clips and word timing, explicit Listen / Start story / Sound preference, Pause/Resume/Replay, navigation/reset, and narration tests/baselines remain intact from `origin/main`.
- **RM-10 motion/calm:** Motion `15.0.3` foundation, route transitions, fine-pointer parallax/ambient drift, accessible persisted calm toggle, lifecycle cleanup and motion tests/baselines remain intact.
- Combined `src/App.svelte` and `CoverView`/`EndView`/`StoryPageView` props, route completion (narration sync plus transition runner), mounts/cleanup, and rendered controls.
- Combined `README.md`, `conductor/product.md`, `conductor/tech-stack.md`, `docs/reader-shell.md` and `docs/deployment.md`; retained both archived tracks in `conductor/tracks.md` and retired both RM-9 and RM-10 rows from `conductor/roadmap.md`.
- Combined accessibility, reader-shell and visual specs; retained the robust Tab-to-`Next` focus path and both calm-toggle and narration-state axe coverage.

## Primary verification

Command: `pnpm verify:full` at merge commit `7449ef2`.

- Format: `176 files` passed.
- Lint: 0 errors; non-blocking warnings only in `tests/e2e/reader-motion.spec.ts` and `tests/e2e/audio-fixtures.ts`.
- Type check: `svelte-check` 0 errors / 0 warnings.
- Unit: Vitest 25 files / 415 tests passed; coverage 95.14% statements / 89.35% branches / 97.99% functions / 95.2% lines (`src/lib/motion` 96.18% statements / 93.47% branches / 96.55% lines; `src/lib/reader` 97.78% statements / 93.96% branches).
- Assets/content/docs: 8/8 asset checks, 1 story, docs 27 files / 190 links / 0 issues.
- Build: 559 modules; JS `index-j2jRJO0U.js` 264.11 kB raw / 74.88 kB gzip; CSS `index-OKnwgpLv.css` 20.87 kB raw / 4.58 kB gzip; PWA precache 14 entries / 357.52 KiB.
- E2E: 178 total, 175 passed, 3 intentionally skipped Chromium-only PWA checks on WebKit, 0 failed.
- A11y: axe 0 serious/critical in merged normal + calm/narration states across Chromium and WebKit; 390×844, 1024×768 and 1280×800 checks pass.
- Visual: 10/10 normal/calm/narration baselines passed. Changed baselines were regenerated with `node tests/visual/run.ts -u` in this workspace (Playwright Chromium `1.66.0`; Linux Docker daemon was unavailable).
