# Phase 2 verification — enriched cue SFX + shared audio-mix engine

Date: 2026-12-18
Branch: `feat/20261218-audio-sfx-music-ducking` (base `70aa9ce`)
Commit message: `feat(audio): procedural SFX enrichment and shared mix engine`

## Scope delivered

- `src/lib/reader/cue-audio.ts`
  - Motifs enriched per page with distinct gestures: page-1 two glide flicks
    (soft wing-flick), page-2 three rising-glide triangle tweets (bluebird),
    page-3 high shimmer notes plus a filtered noise swish (daisy rustle),
    page-4 gentle low gliding notes plus a softer noise swish (leaf rustle),
    page-5 soft two-note chime, page-6 gentle ding with a quiet octave
    shimmer, page-7 warm three-note cheer chime with glides, page-8
    bell-like three-note chime. Page-3 total remains 370 ms and page-4
    remains 460 ms, preserving hotspot timing expectations.
  - Optional per-note `endFrequencyHz` glide (exponential ramp when the
    parameter supports it, linear ramp otherwise) and optional motif noise
    (`CueMotifNoise`: band-passed buffer source through its own gain). Noise
    is skipped silently when the context lacks buffer support; a throwing
    buffer/filter creation cancels the whole motif silently, matching the
    existing partial-failure behavior.
  - Optional shared-context injection via `CueAudioOptions.getSharedAudioContext`:
    a non-null shared context takes precedence over `createAudioContext`; a
    null or throwing getter falls back to the factory. `dispose()` closes
    only factory-owned contexts, never a shared one.
  - Additive `setMuted(muted)` on the engine (true stops the cue; false never
    restarts it). Existing `play`/`stop`/`dispose` API and
    `getCueMotif`/`CUE_MOTIFS` are preserved.
- `src/lib/reader/audio-mix.ts` (new)
  - `AudioMixController` / `createAudioMixController` with graph:
    bed source -> per-voice gain -> ambience/music bus -> master -> destination.
    Bus gains carry base level × duck factor; voice gains carry fade-in,
    crossfade, and fade-out.
  - Exported constants: `AMBIENCE_BASE_GAIN = 0.3`, `MUSIC_BASE_GAIN = 0.45`,
    `MASTER_BASE_GAIN = 1.0`, `DUCK_FACTOR = 0.25`, `FADE_IN_MS = 800`,
    `CROSSFADE_MS = 600`, `DUCK_DOWN_MS = 400`, `DUCK_UP_MS = 800`,
    `END_FADE_MS = 1500`.
  - Explicit lifecycle only: context/graph created lazily by `unlock()` (or an
    explicit `playView()`); constructor never plays; `setMuted(false)` never
    auto-starts. Unknown page is a no-op plus `onError('unknown-view')`.
    Rapid view changes are generation-guarded (A-B-A safe); decoded buffers
    are cached and in-flight loads deduped. Fetch/decode/context failures are
    silent except snapshot `errorCode` (`network` / `decode` / `unsupported`
    / `missing-bed`) and `onError`.
  - Ducking follows a minimal structural narration interface
    (`NarrationSourceLike`: `state`/`unlocked`/`muted`): ducks on
    `loading`/`playing`, restores on `paused`/`ended`/`idle`/`error`, with
    linear ramps (400 ms down, 800 ms restore). `AudioController` satisfies
    this structurally; no `audio.ts` change was needed.
  - `fade-to-quiet` end views force music `loop = false`, then fade both
    buses to zero over `END_FADE_MS` ending near the music bed duration and
    stop to idle. Hidden-tab suspension stops voices while remembering the
    view; becoming visible restarts it only if it was playing/loading.
  - Loading resolves clips with `resolveClipUrl(bed.clip)`, fetches, and
    decodes via injectable `fetchArrayBuffer` / `decodeAudioData` options
    (defaults: `fetch` + context `decodeAudioData`). `getSharedAudioContext()`
    exposes the created context for Phase 3 cue wiring; it is directly
    assignable to the cue engine's `CueAudioContextLike` (verified by a
    compile-time construction in the mix tests).
- `src/lib/book/index.ts`: one barrel line, `export * from './audio-schema.ts';`
  (deviation from strict Touches, flagged in the brief; required so Phase 3
  can import manifest types/canonical audio pages from the book barrel).
- Tests: `tests/unit/cue-audio.test.ts` updated (glide/noise scheduling,
  shared-context precedence/fallback/no-close, noise fallback and failure,
  `setMuted`); `tests/unit/audio-mix.test.ts` new (lazy unlock, both-beds
  playback, duck/restore, mute, suspend/resume, crossfade, end fade-to-quiet,
  rapid A-B-A generation guard, stopAll cancelling loads, decode/network/
  unsupported/missing-bed silent failures, dispose, shared-context typing).

## Commands run

| Command | Result |
| --- | --- |
| `pnpm exec vitest run tests/unit/cue-audio.test.ts` | 20 passed |
| `pnpm exec vitest run tests/unit/audio-mix.test.ts tests/unit/cue-audio.test.ts tests/unit/hotspot-controller.test.ts` | 47 passed (harness matched 2 files: audio-mix + cue-audio; no separate hotspot-controller unit file matched) |
| `pnpm exec oxfmt <touched files>` | formatted |
| `pnpm check` | first run: 3 narrowing errors on `musicResult` in `audio-mix.ts`; fixed by typing the local `LoadResult \| null`; second run: 0 errors, 0 warnings |
| `pnpm verify` (1st) | failed at lint: 6 `vitest(no-conditional-expect)` errors in `cue-audio.test.ts` motif loop + 1 `unicorn(no-useless-spread)` in `audio-mix.test.ts`; refactored to unconditional expectations and dropped the spread |
| `pnpm verify` (2nd, final) | **exit 0**: format:check, lint (pre-existing warnings only), svelte-check 0/0, `test:coverage` 36 files / 647 tests passed, validate:assets, check:production-scene, validate:content, check:docs, build (precache still 14 entries) all passed |

Coverage (final verify): statements 91.61%, branches 87.03%, functions
92.04%, lines 91.71% (gate 80%). `audio-mix.ts`: 90.48% statements /
82.97% branches / 91.30% functions / 90.46% lines. `cue-audio.ts`: 97.18% /
91.22% / 100% / 97.16%.

## Known flake note

`tests/unit/validate-assets.test.ts > reports malformed XML shapes...` was
proven pre-existing at base in Phase 1 (5000 ms timeout under full coverage
on this host). It did **not** trigger in the final Phase 2 `pnpm verify`
run (647/647 passed, validate:assets green). No new failures were added and
the flake was not chased.

## Deviations / decisions recorded

- `src/lib/book/index.ts` barrel line added (flagged deviation, per brief).
- `audio.ts` and `hotspot-controller.ts` untouched: ducking subscribes via the
  minimal `NarrationSourceLike` interface, and Phase 3 constructs the cue
  engine with the shared-context getter.
- `CueBufferSourceLike.buffer` typed as `unknown` so the mix context is
  directly assignable as the cue engine's shared context.
- End fade-to-quiet fades both buses to silence after the single music play.
- No new dependencies, storage keys, network endpoints, or precache changes.

## Primary independent verification (conductor-implement §5.4)

- `git status` clean at `44b7e5f`; changed files exactly the six phase files above.
- Primary re-ran `pnpm verify` at `44b7e5f`: fully green (647/647 tests; build JS gzip 88.96 kB ≤ 100 kB, CSS gzip 6.30 kB ≤ 30 kB; PWA precache still 14 entries).
- Phase 2 accepted. Phase 3 wiring notes carried into the Phase 3 brief: gesture `unlock()` before `playView()`, mix `setMuted` driven by the single Sound toggle (narration mute not auto-mirrored), `setSuspended` from `visibilitychange`, cue engine constructed with `getSharedAudioContext: () => mix.getSharedAudioContext()` before first cue use, `src/lib/reader/index.ts` barrel export for `audio-mix`.
