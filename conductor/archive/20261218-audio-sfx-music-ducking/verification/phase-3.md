# Phase 3 Verification — Reader Integration, Browser Accessibility & Regression Hardening

- Phase commit: `f101a4a` (`feat(reader): wire story audio mix, ducking and SFX into reader lifecycle`) on base `16f0b32`.
- Primary verification by orchestrator on `f101a4a`.

## Result: verified

### Primary `pnpm verify` (twice, identical)

- format:check, lint (warnings only, pre-existing classes + 2 new `no-underscore-dangle` warnings for the E2E `__audioContextStub`, same accepted class), svelte-check 0 errors / 0 warnings, coverage 647/647 passed (36 files; statements 91.61%, audio-mix.ts 90.48%, cue-audio.ts 97.18%), validate:assets 8/8 (known pre-existing timeout flake did not trigger), production-scene fresh, content 1 story, docs 30 files / 210 links / 0 issues.
- Build: JS gzip 92.38 kB (≤100 kB), CSS gzip 6.30 kB (≤30 kB), PWA precache 14 entries (2087.90 KiB). MP3 beds not precached.

### E2E / visual

- Canonical `pnpm verify:full` attempt by primary: `pnpm verify` portion green; E2E portion failed only at webServer startup — port 4173 held by a sibling session (`reuseExistingServer: false`). Retried once, same environment failure.
- Subagent canonical `pnpm verify:full` on the same commit `f101a4a` completed exit 0 end-to-end (E2E 385 passed + 3 skipped; visual 26/26).
- Primary E2E on alternate port 4174 (temporary config in gitignored `.conductor/evidence/`, canonical config untouched): **385 passed, 3 skipped** across Chromium + WebKit, including the 12 new `reader-audio-mix.spec.ts` journeys on both browsers and the existing axe accessibility spec unstubbed.
- Primary visual via canonical `pnpm test:visual`: **26/26 passed**, zero baseline changes.

### Wiring evidence (from commit diff, 7 files inside Touches)

- `src/App.svelte`: mix controller created beside narration controller with parsed story-audio manifest (null-safe), initial mute mirrors Sound preference; unlock only at Start/Listen/Replay gestures; route policy (story/end auto-start when unlocked + Sound on, cover/non-story stop); Sound toggle drives `setMuted` (unmute never auto-starts); visibility suspend/resume; dispose in cleanup before narration destroy. Manifest loaded via exact-path eager raw glob + schema parse (deviation recorded by subagent: no JSON module types configured; mirrors narration.ts precedent).
- `src/components/reader/StoryPageView.svelte` + `TapHotspot.svelte`: shared cue context getter forwarded so SFX use the mix-owned AudioContext.
- `src/lib/reader/index.ts`: barrel export for `audio-mix.ts`.
- `tests/e2e/audio-fixtures.ts` + `reader-audio-mix.spec.ts`: deterministic FakeAudioContext stub (sources/gains/ramps/decode recorded), bed route interception, 12 journeys covering gesture gating, ducking gains, Sound off/persistence, hidden suspend/resume, crossfade, library/Read-again stop, end fade-to-quiet, rapid taps, and silent fallbacks.
- `tests/e2e/reader-hotspots.spec.ts`: 10 stale `630 -> 600` timer-probe expectations corrected for the Phase 2 page-6 motif (pre-existing expectation rot at base `16f0b32`; Phase 2 ran only `pnpm verify`).

### Guards

- No UI copy, focus, target-size, dependency, or storage-key changes (only the 3 pre-existing `little-library.*` keys in `src/`; `package.json` untouched).
- No unit-test additions (audio-ui/sound-preference mount App via SSR without live controllers; toggle/persistence covered by E2E instead — recorded deviation).

### Phase 4 inputs

- Final mix constants to document: `AMBIENCE_BASE_GAIN 0.3`, `MUSIC_BASE_GAIN 0.45`, `MASTER_BASE_GAIN 1.0`, `DUCK_FACTOR 0.25`, `FADE_IN_MS 800`, `CROSSFADE_MS 600`, `DUCK_DOWN_MS 400`, `DUCK_UP_MS 800`, `END_FADE_MS 1500`.
- Known gap to decide in Phase 4: default context factories try only global `AudioContext` (no `webkitAudioContext` fallback). Playwright WebKit exposes the alias; legacy Safari would silently get no beds/SFX.
- Port 4173 contention between concurrent sessions can flake `verify:full` webServer startup; alternate-port temp config is an accepted primary-evidence fallback (canonical config untouched).
- Human listening approval still pending (Phase 4 pack + PR gate).
