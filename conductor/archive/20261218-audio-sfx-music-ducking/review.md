# Review — 20261218-audio-sfx-music-ducking

- Reviewer configured in `conductor/workflow.md`: `antigravity:gemini-4-hydrogen`. That provider/model is **not available in this environment** (verified: 0 matching providers via model catalog), so both review rounds ran on the inherited model via the `conductor-reviewer` subagent. Deviation recorded here.
- Verdict (final): **APPROVE_WITH_WARNINGS** (PASS WITH FINDINGS, no blockers). Rounds used: 2 of 2.

## Round 1 (HEAD `1a91531`)

Verdict: PASS WITH FINDINGS. All FR-1..FR-8 / NFR / AC covered or partial-by-design (human listening gate pending); budgets verified (JS gzip 92.38 kB, CSS 6.30 kB, beds 1,631,026 B, precache 14, no dep/key changes).

- F1 (Medium, FR-6): end fade-to-quiet left bus gains at 0; suspend-restart bed inaudible until next duck change.
- F2 (Medium, FR-5): `rampParam` never called `cancelScheduledValues`; stale duck ramps survived rapid toggles; fakes masked timeline semantics.
- F3 (Low, FR-4): cue engine cached factory AudioContext forever, defeating shared-context wiring after late unlock.
- F4 (Low, FR-8): `docs/audio/story-audio.md` lifecycle prose contradicted code (end bed auto-start, visible-tab resume).
- F5 (Low, NFR-4): `startVoice` catch leaked connected source/gain nodes.

## Fix round (`7dc03f4`)

- F1: `playView` calls `resetBusGains()` after `ensureGraph()`; cancels automation and sets buses to `effectiveBusGain(base)` honoring duck state. Tests: completed-fade restart + suspend-mid-fade restart.
- F2: `rampParam` cancels scheduled values before anchoring; `AudioMixParamLike.cancelScheduledValues` required (typeof-guarded for JS stubs); unit + E2E fakes model cancellation. Test: early duck restore asserts cancel + no stale ramp.
- F3: factory-owned cue context re-polls shared getter per play and switches when available; shared context never closed by cue engine. Test: null→shared switch, factory oscillators stop, `shared.closeCalls === 0`.
- F4: `story-audio.md` lifecycle prose corrected to match `App.svelte`/`audio-mix.ts`.
- F5: `startVoice` catch disconnects source/gain under guards. Degrade test asserts disconnect counts.
- Verification (fixer + primary): targeted unit 51 passed; primary `pnpm verify` exit 0 at `7dc03f4`; E2E `reader-audio-mix` 24/24 (12 Chromium + 12 WebKit, alt-port temp config).

## Round 2 re-review (`7dc03f4`)

Verdict: APPROVE_WITH_WARNINGS. F1–F5 all **closed** with file:line evidence and failure-mode tests; no regressions in fix diff.

- N1 (Low, FR-6) — **accepted debt**: `resetBusGains` instant-sets bus gains on every `playView`; navigating mid-duck-ramp or mid-end-fade while crossfading voices still sound can step the outgoing bed audibly instead of ramping. Narrow windows, quiet beds, self-limiting; non-blocking per reviewer. Suggested follow-up: instant-set only when no voices sounding, otherwise `rampParam` bus to `effectiveBusGain` over `CROSSFADE_MS`; add mid-fade-navigation + ducked-restart tests. The pending human listening pass is the practical check for this edge.

## Accepted environment items (not findings)

- Pre-existing `validate-assets` coverage-timeout flake (proven identical at base `c9537b9`).
- Sibling-session port-4173 contention; canonical `verify:full` exit 0 achieved at `bf6ac00` and final HEAD `7dc03f4`; alt-port evidence used only where canonical was blocked.
- Legacy Safari without `AudioContext` alias: beds/SFX silent, narration unaffected — documented in `docs/audio/story-audio.md`.
- Human listening approval intentionally pending as PR merge gate (`docs/audio/listening-review.md` checklist unchecked).
