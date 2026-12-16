# CI Accessibility Rework — 20261216-motion-parallax-calm-mode

- **Trigger:** Remote CI `e2e` failed on PR #10 head `9ed1956` (run `49825686437`): Chromium axe `color-contrast` (serious) on `.narration-action--playback` in the `error` state at `tests/e2e/reader-accessibility.spec.ts:398`.
- **Root cause:** `.narration-action` inherited `.reader-action`'s `background-color` and `color` transitions. Restoring Sound from the muted disabled state enabled the primary Playback button with `#a6432a`/`#fffaf1` while the disabled state was `#fbf3e4`/`#574535`. Axe could sample the 160ms transition midway, where interpolated background and text colors had insufficient contrast. The race was timing-dependent, so the local run did not reproduce it.
- **Fix:** `src/styles/reader.css` now overrides `.narration-action` transitions to animate only `border-color`, `box-shadow`, and `transform` with the existing motion tokens. Background and text color changes between disabled/muted and enabled/primary states snap together, eliminating intermediate low-contrast pairs while keeping motion feedback and reduced-motion/calm overrides.
- **Regression assertion:** `tests/e2e/reader-accessibility.spec.ts` checks the computed `transitionProperty` of `.narration-action--playback` after Sound is restored and before the narration error-state axe audit, asserting `background-color` and `color` are not animated.
- **Fix commit:** `07fd230` (`fix(reader): Keep narration control contrast stable across state transitions`).

## Verification

- Targeted browser re-check: `node tests/e2e/run.ts tests/e2e/reader-accessibility.spec.ts --project=chromium` → 8/8 passed after the fix.
- Full gate on `07fd230`: `pnpm verify:full` exited 0.
  - Formatting: 176 files passed; lint 0 errors (14 pre-existing/non-blocking warnings across test files); svelte-check 0 errors / 0 warnings.
  - Vitest: 25 files / 415 tests passed; overall coverage 95.14% statements / 89.35% branches / 97.99% functions / 95.2% lines (`src/lib/motion`: 96.18% statements / 93.47% branches).
  - Assets 8/8, content 1 story, docs 27 files / 190 links / 0 issues.
  - Build: 559 modules; JS `index-B-VsjiuW.js` 264.11 kB raw / 74.88 kB gzip; CSS `index-0gjfQiUA.css` 21.08 kB raw / 4.59 kB gzip; PWA precache 14 entries (357.72 KiB).
  - E2E: 178 total, 175 passed, 3 intentionally skipped Chromium-only PWA tests on WebKit, 0 failed. Axe reported 0 serious/critical findings across reader/calm/narration states in Chromium and WebKit.
  - Visual: 10/10 normal, calm, and narration baselines passed.
