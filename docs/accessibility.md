# Accessibility audit and WCAG 2.2 AA conformance record

> **Status:** Phase 2 remediation complete (draft, non-certification). Findings
> F1–F5 are fixed or recorded as accepted design decisions below; Phase 3
> finalizes the full conformance record after the RM-19 manual handoff. This
> document is **not** a legal conformance claim or an independent accessibility
> audit.

Little Library is a Svelte single-page reader with a calm mode, optional
page narration, and tap-to-discover story hotspots. This record covers the
reader shell, calm mode, narration, interactive hotspots, overlays, the
For grown-ups panel, and the service-worker offline fallback across the routes
and states listed below. Product contracts live in
[the reader shell contract](reader-shell.md) and
[the For grown-ups panel contract](grown-ups.md).

## Route and state inventory

### Routes

| Route                                          | Purpose                                                      | Primary view component                       |
| ---------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------- |
| `/`                                            | Library shelf and story entry                                | `src/components/reader/LibraryView.svelte`   |
| `/stories/tortoise-and-hare`                   | Book cover, start/continue, narration controls               | `src/components/reader/CoverView.svelte`     |
| `/stories/tortoise-and-hare/page-1` … `page-8` | Story pages, read-aloud text, hotspot pages, page navigation | `src/components/reader/StoryPageView.svelte` |
| `/stories/tortoise-and-hare/end`               | Ending, moral, read again/back, narration controls           | `src/components/reader/EndView.svelte`       |
| `/grown-ups`                                   | Credits, narration disclosure, privacy, licence ledger       | `src/components/reader/GrownUpsView.svelte`  |
| `/stories/unknown-story` (and unknown paths)   | Not-found fallback                                           | `src/components/reader/NotFoundView.svelte`  |

Unknown routes resolve to the not-found view in the SPA shell; the service
worker precaches the shell and `/grown-ups` for offline deep links (verified in
Chromium by `tests/e2e/grown-ups.spec.ts`; the equivalent WebKit offline test
remains intentionally skipped by the existing suite).

### States, modes, and viewports audited

- **Motion modes:** normal motion and calm mode (`html[data-calm="true"]`),
  including system `prefers-reduced-motion: reduce` auto-calm and the manual
  calm toggle in both states.
- **Narration states (cover, story pages, ending):** idle, loading
  (`Getting the narration ready…`, announced via a polite atomic
  `role="status"` live region), playing with highlighted word, paused,
  resumed, muted / Sound Off (playback and replay disabled), restored Sound
  On, and playback error (`role="status"` message).
- **Hotspot states (pages with a tap moment):** idle cue/caption, responding
  (active response in normal mode, calm-static response in calm mode), and
  Sound Off with response. Hotspot pages are exercised at 1280×800, 1024×768,
  and 390×844 in both modes, plus deterministic 640×400 and 320×568 compact
  checks on all eight pages with the hotspot stacked below the story panel and
  caption.
- **Keyboard/focus states:** initial main-region focus after route changes,
  Tab order across every interactive control on every route, visible focus
  ring on links/buttons/hotspot, Enter/Space operation, arrow-key navigation
  with modifier and editable-target exclusions, and no keyboard trap. Compact
  viewport tests also Tab to the stacked hotspot, activate it with Enter, and
  assert the focus ring is visible and not overlapped.
- **Viewports and reflow:** 1280×800 desktop, 1024×768 tablet, 640×400
  (equivalent 200% browser zoom of 1280×800), 390×844 phone, 320×568 narrow
  phone, and 320×200 (equivalent 400% zoom of 1280×800). Text spacing
  overrides are applied at 1280×800 and 390×844.
- **Pointer/touch:** tap/click buttons and swipe gestures on story pages;
  every swipe action has Back/Next button and arrow-key equivalents.
- **Offline/fallback:** service-worker precache shell, offline `/grown-ups`
  deep link, and painted-art `onerror` fallback in
  `src/components/reader/PaintedStage.svelte` (decorative, `aria-hidden`).

## Audit method

### Automated axe-core coverage

- Tool: `@axe-core/playwright` 4.14.1 / `axe-core` 4.14.1 against the production
  build served by `vite preview`.
- Browsers: Chromium and WebKit (the two Playwright projects configured in
  `playwright.config.ts`).
- Rulesets: `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22a`, `wcag22aa`
  (WCAG 2.0, 2.1, and 2.2 Levels A and AA).
- Impact policy: all reported violations are recorded and asserted empty, not
  only `serious`/`critical` violations.
- Suites updated: `tests/e2e/reader-accessibility.spec.ts`,
  `tests/e2e/grown-ups.spec.ts`, and `tests/e2e/painted-cover.spec.ts`.
- Baseline scan: 52 runs (2 browsers × 2 motion modes × 13 routes) using the
  expanded tags recorded **0 axe violations**. axe returned an `incomplete`
  `color-contrast` result in 44 of 52 runs because painted background images sit
  behind some text; those cases were reviewed with the manual contrast check
  and visual inspection described below.
- Expanded suite results (Phase 1 baseline): `tests/e2e/reader-accessibility.spec.ts`
  (114 tests passed, Chromium + WebKit, 4.4 min) and
  `tests/e2e/grown-ups.spec.ts` + `tests/e2e/painted-cover.spec.ts` (39 passed,
  1 intentionally skipped WebKit offline test, 47 s).
- Phase 2 regression coverage committed in `tests/e2e/reader-accessibility.spec.ts`:
  named region landmarks on all views; compact 640×400 and 320×568 hotspot
  stacking/non-obscuration/keyboard reachability on pages 1–8 (with axe on
  page 3 idle and responding); compact phone calm-toggle semantics and
  reading-chrome navigation; reflow at 640×400, 320×568, and 320×200 plus WCAG
  text-spacing overrides at 1280×800 and 390×844. `tests/e2e/reader-hotspots.spec.ts`
  asserts the narration loading `role="status"` contract during hotspot
  activation. Unit coverage was added in `tests/unit/audio-ui.test.ts`,
  `tests/unit/painted-hotspot.test.ts`, `tests/unit/reader-library-render.test.ts`,
  `tests/unit/painted-views.test.ts`, and `tests/unit/motion-ui.test.ts`.
- Phase 2 targeted results: Chromium `reader-accessibility.spec.ts` +
  `reader-hotspots.spec.ts` = 85 passed; WebKit targeted new/loading tests = 5
  passed; Chromium visual baselines = 28 passed with no baseline changes;
  `.conductor/evidence/viewport-overlap-audit.json` now reports `results: []`.

Artifacts: `.conductor/evidence/axe-baseline.json`,
`.conductor/evidence/axe-baseline.mjs`.

### Manual and scripted browser checks

- **Keyboard and focus:** Tab through every control on all 13 route/mode
  combinations at 1280×800; verified focus order matches visual order, focus
  moves to `#reader-main` after navigation, every focused control has a solid
  4px outline in `#1f5fa8`, no focused control is clipped by the viewport or
  covered by another element at its centre, and no keyboard trap exists.
- **Focus visibility contrast:** `#1f5fa8` on paper `#fbf3e4` is 5.84:1 and on
  surface `#fffaf1` is 6.19:1; primary/secondary/quiet control text and borders
  met 3:1 non-text / 4.5:1 text thresholds in the sampled controls. The
  `.reader-action:focus-visible` ring includes a surface-coloured halo so the
  blue outline is adjacent to the halo rather than the accent fill.
- **Contrast/non-text contrast/target size:** computed effective foreground and
  nearest opaque background for all visible text nodes on all 13 routes at
  1280×800: **0 failures** below 4.5:1 (3:1 for large text). Sampled text
  ratios include `#2b2118` on `#fffaf1` 15.15:1, `#574535` on `#fffaf1` 8.75:1,
  `#7f2f1d` on `#fffaf1` 8.68:1, and `#7a315f` on `#fbf3e4` 7.83:1. All visible
  links/buttons measured at least 64×64 CSS px in the existing viewport tests
  (`expectMinimumTargetSizes`) and the manual check saw no interactive target
  below 24×24 CSS px.
- **Zoom 200%/400%, reflow, and text spacing:** no horizontal overflow on any
  route in normal or calm mode at 1280×800, 1024×768, 640×400, 390×844,
  320×568, or 320×200 (104 layout combinations checked by the scripted audit;
  existing tests also cover 1280/1024/390 plus grown-ups 320/640). Text spacing
  overrides (`line-height: 1.5`, `letter-spacing: 0.12em`,
  `word-spacing: 0.16em`, paragraph spacing `2em`) produced no horizontal
  overflow or clipped panels at 1280×800 or 390×844. Phase 2 hardens the
  640×400/320×568 compact layout so the hotspot stacks below the story panel
  and caption, and commits reflow/text-spacing checks in the accessibility E2E
  suite (F1 resolved).
- **Semantics, landmarks, names, roles, live regions:** every route has
  `lang="en"`, one visible `h1`, no duplicate IDs, a `main` landmark, page
  titles set per route, named regions on every view (including library and
  not-found after F3), and accessible names on all interactive controls.
  Story pages expose `nav` named "Page navigation", `aria-describedby` hotspot
  captions, a polite atomic live region for hotspot updates, and narration
  controls named by action/state. Both narration loading and error messages use
  a single `role="status"` with `aria-atomic="true"` (F2 resolved).
- **Audio controls and reduced motion:** narration never autoplays; Listen,
  Pause/Resume, Replay, and Sound toggle are keyboard operable and expose
  pressed/disabled/busy states; Sound Off disables playback/replay and is
  persisted. Calm mode and `prefers-reduced-motion` disable control
  transitions, painted art drift, hotspot glow/shimmer, and decorative overlay
  animations.
- **Consistent navigation/help/errors/pointer alternatives:** library, cover,
  and ending share the For grown-ups entry link and calm toggle; story pages
  retain Back/Next, calm toggle, and narration controls and reach the library
  via Back/Home (accepted reading-chrome pattern, F5). Error copy explains the
  recovery action ("Tap Listen to try again"). Pointer swipe gestures have
  keyboard/button alternatives; hotspots are native buttons with click/tap
  activation; pointer cancellation is supported through native button
  activation.

Artifacts: `.conductor/evidence/manual-browser-audit.json`,
`.conductor/evidence/manual-browser-audit.mjs`,
`.conductor/evidence/viewport-overlap-audit.json`,
`.conductor/evidence/viewport-overlap-audit.mjs`, and screenshots under
`.conductor/evidence/screenshots/`.

### Limitations and manual handoff (RM-19)

- This baseline is **not** a certification or legal conformance statement.
  Automated axe rules cover only a subset of WCAG 2.2 and cannot judge reading
  order meaning in every AT, caption quality, or all contrast over artwork.
- axe `color-contrast` was `incomplete` where text sits over the painted stage
  or panel shadows; computed flat-background contrast passed, and screenshots
  were visually reviewed, but contrast over painted art (library wordmark and
  the hotspot cue ring) should be rechecked by a human on calibrated displays.
- Browser checks used Chromium and WebKit via Playwright. **RM-19 handoff:**
  before claiming conformance, perform manual testing with real assistive
  technology and hardware — VoiceOver on macOS/iOS (including rotor navigation,
  live-region announcements for hotspot/narration states, and focus movement),
  NVDA or JAWS on Windows, TalkBack on Android, and physical keyboard-only,
  switch-control, and touch devices at 200% and 400% zoom. Verify audio
  playback, voiced pronunciation, and reduced-motion settings on hardware.
- Offline verification was exercised in Chromium only; WebKit offline behavior
  is intentionally outside the existing automated suite and is a manual
  handoff item.
- Zoom was emulated by CSS viewport sizing (640×400 for 200% and 320×200 for
  400% of 1280×800) rather than a browser UI zoom control; real browser zoom
  chrome and OS text-size settings may expose additional wrapping differences.
- No user testing with children, disabled readers, or caregivers was performed
  in Phase 1; Phase 2 verified with automated browser checks only.

## Findings and resolutions

Findings F1–F5 were recorded in the Phase 1 baseline with file/state evidence;
Phase 2 fixes F1–F3 and records accepted design decisions for F4–F5.

### F1 — High: Hotspot overlaps story panel and caption at 200% zoom and narrow reflow

- **Criteria affected:** 1.4.10 Reflow, 1.4.4 Resize text (200% zoom),
  and content-obscuration review for 2.4.11 adjacent focus visibility.
- **States:** story pages 1, 3, 5, 6, 7, and 8 at 640×400 (200% zoom
  equivalent of 1280×800) and 320×568 narrow reflow; absent at 1280×800 and
  390×844. At 320×568 page 3, the 72×72 hotspot button spans x 210–282,
  y 488–560 and the caption spans x 39–281, y 488–528, so the hotspot cue sits
  over the caption text and inside the `.story-panel` bounds; similar overlap
  occurs on pages 1, 5, 6, 7, and 8. At 640×400, pages 1, 3, 5, 6, 7, and 8
  overlap the caption (x 45–595, y 316–357 vs hotspot boxes around x 545–624 or
  x 26–98/373–445, y 308–392).
- **Evidence:** `.conductor/evidence/viewport-overlap-audit.json`,
  `.conductor/evidence/screenshots/story-page-3-320x568-400pct.png`;
  layout rules in `src/styles/reader.css` and hotspot positioning in
  `src/components/reader/TapHotspot.svelte` / `src/lib/reader/hotspots.ts`.
- **Resolution (fixed):** `src/components/reader/TapHotspot.svelte` keeps the
  existing safe-candidate placement at 1280×800, 1024×768, and 390×844, and
  adds a fallback that stacks the hotspot below the lowest avoided panel/topbar
  edge (with cue-radius clearance and viewport margins). `src/styles/reader.css`
  adds a compact/short-viewport media rule (`max-height: 480px` or
  `max-width: 360px`) that reserves bottom scroll padding for the stacked cue,
  target, and focus ring on story pages. The overlap audit now returns
  `results: []`. Regression coverage:
  `tests/e2e/reader-accessibility.spec.ts` ("stacks compact-viewport hotspots
  clear of the story panel and caption while keeping them keyboard reachable")
  checks pages 1–8 at 640×400 and 320×568 with no button/cue intersection with
  `.story-panel` or `.story-tap-caption`, 72×72 target inside horizontal
  viewport bounds, keyboard reachability, visible focus outline, Enter
  activation, and axe on page 3 idle/responding; unit coverage in
  `tests/unit/painted-hotspot.test.ts`; and the committed reflow test covers
  640×400, 320×568, and 320×200. The existing 28 Chromium visual baselines pass
  without refresh.

### F2 — Medium: Narration loading status is not announced as a live status

- **Criterion affected:** 4.1.3 Status Messages.
- **Evidence:** `src/components/reader/NarrationStatus.svelte` line 19 renders
  the error paragraph with `role="status"`, but line 23 renders the loading
  paragraph (`UI_STRINGS.narration.loading`, "Getting the narration ready…")
  as a plain `<p class="reader-caption narration-status">` with no
  `role="status"` or `aria-live`. The loading text appears visually after
  activation and is not guaranteed to be announced to screen-reader users.
- **Resolution (fixed):** `src/components/reader/NarrationStatus.svelte` now
  renders the loading message as a single polite status live region
  (`role="status"` and `aria-atomic="true"`), matching the error message,
  which also carries `aria-atomic="true"`. Only one narration status region is
  rendered per state, and the hotspot's separate `aria-live="polite"`
  announcement remains distinct. Regression coverage:
  `tests/unit/audio-ui.test.ts` asserts `role="status"`, `aria-atomic="true"`,
  and a single status region for loading and error;
  `tests/e2e/reader-hotspots.spec.ts` ("activates during narration loading
  without pausing, restarting or ducking narration") asserts the loading
  status is exposed via `getByRole('status')`, is atomic, stays single after
  hotspot activation, and leaves existing error behavior intact.

### F3 — Low: Library and not-found view sections lack accessible names

- **Criteria affected:** 1.3.1 Info and Relationships, 2.4.1 Bypass Blocks /
  landmark navigation quality (best-practice consistency; not an automated
  axe violation because `main` is present).
- **Evidence:** `src/components/reader/LibraryView.svelte:37` and
  `src/components/reader/NotFoundView.svelte:22` render
  `<section class="reader-view ...">` without `aria-label`/`aria-labelledby`,
  whereas cover, story pages, ending, and grown-ups sections are named. Manual
  landmark inventory shows only `main` and an unnamed topbar `<header>` on
  library, and only `main` on not-found; the header is scoped inside `main`
  rather than a banner landmark.
- **Resolution (fixed):** `src/components/reader/LibraryView.svelte` now has
  `aria-label={UI_STRINGS.library.regionLabel}` ("Little Library bookshelf")
  and `src/components/reader/NotFoundView.svelte` has
  `aria-label={UI_STRINGS.notFound.regionLabel}` ("Page not found"), matching
  the labelled cover, story, ending, and grown-ups regions without visible
  layout change. Regression coverage:
  `tests/e2e/reader-accessibility.spec.ts` ("names every reader view as a
  labelled region landmark") asserts a unique named `region` with `.reader-view`
  for all 13 routes; unit tests in `tests/unit/reader-library-render.test.ts`,
  `tests/unit/painted-views.test.ts`, and `tests/unit/motion-ui.test.ts` assert
  the section labels.

### F4 — Low/observation: Forced-system calm explanation hidden on phones

- **Criteria affected:** 1.3.1 / 1.4.1 review (not a failure; accessible name
  retains the text).
- **Evidence:** `src/styles/reader.css:1651-1653` hides
  `.reader-calm-toggle__meta` with `display: none` at phone widths, so sighted
  phone users do not see the "Reduced motion from device settings" explanation
  while the button's `aria-label` still includes it
  (`UI_STRINGS.calmMode.actionLabel`). The calm state remains communicated by
  the pressed state and label.
- **Resolution (accepted design decision — not a failure):** the compact phone
  presentation intentionally keeps `.reader-calm-toggle__meta` hidden to
  protect the narrow calm topbar, 64px touch target, and calm visual layout
  budgets. The forced-system explanation remains available in the toggle's
  accessible name ("Calm mode on/off — Reduced motion from device settings"),
  and the visible button label plus `aria-pressed` communicates the calm state
  without relying on colour alone. Regression coverage:
  `tests/e2e/reader-accessibility.spec.ts` ("keeps compact phone calm-toggle
  semantics and the reading-chrome navigation pattern consistent") asserts at
  320×568 with reduced motion that the accessible name/pressed state retain the
  explanation, the meta line is intentionally `display: none`, and controls
  remain at least 64×64; desktop keeps the meta visible, and existing calm
  toggle tests cover all routes/modes. Criteria 1.3.1 and 1.4.1 remain
  Supports/Pass with this rationale.

### F5 — Observation: Library/cover/ending expose For grown-ups, story pages do not

- **Criteria affected:** 3.2.3 Consistent Navigation review (not an automated
  failure; navigation is available via library and Back).
- **Evidence:** `LibraryView.svelte`, `CoverView.svelte`, and `EndView.svelte`
  include the `.grown-ups-entry-link`; `StoryPageView.svelte` has only the calm
  toggle and page navigation. Existing tests already assert the entry link
  appears on Library, Cover, and End only.
- **Resolution (accepted design decision — not a failure):** the For grown-ups
  entry remains on Library, Cover, and Ending only. Story pages intentionally
  use a focused reading chrome (Calm mode, read-aloud controls, Back/Next page
  navigation, and Back to library through Back or the ending), avoiding an
  extra topbar link that would crowd compact layouts and calm visual budgets;
  the existing entry-link contract is preserved. Regression coverage:
  `tests/unit/grown-ups-view.test.ts` asserts the entry link ships on
  Library/Cover/End only; `tests/e2e/reader-accessibility.spec.ts` compact test
  asserts no For grown-ups link on story pages while read-aloud controls and
  Page navigation remain visible. Criterion 3.2.3 remains Supports/Pass with
  this documented reading-chrome pattern.

## WCAG 2.2 A/AA criterion table

Legend: **Pass (Phase 2)** means the criterion was rechecked in Phase 2 with
committed axe/regression coverage plus the earlier manual baseline; **Pass
(baseline)** means the Phase 1 audit found no gap and Phase 2 did not change
the behaviour (Phase 3 finalizes the conformance record); **N/A** states why
the criterion does not apply; **Manual handoff** requires RM-19 real-AT/
hardware verification before any conformance claim. Accepted design decisions
are recorded under F4 and F5. WCAG 2.2 additions are marked **(2.2)**.

| Criterion | Name                                                 | Applicability and baseline result | Evidence / rationale                                                                                                                                                                                                                                                                                                                                                                                     |
| --------- | ---------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.1     | Non-text Content                                     | Pass (baseline)                   | Painted stages, decorative SVG, and painted-art fallback are `aria-hidden="true"` / empty-alt; interactive hotspot is a named native button; tested across all routes.                                                                                                                                                                                                                                   |
| 1.2.1     | Audio-only and Video-only (Prerecorded)              | Pass (baseline)                   | Narration is user-initiated page audio; the full story text is displayed as the transcript on the same page; no video-only content.                                                                                                                                                                                                                                                                      |
| 1.2.2     | Captions (Prerecorded)                               | Pass (baseline)                   | No video; narration speech is synchronized with the visible read-aloud words, which are the on-screen caption/transcript with active-word highlight.                                                                                                                                                                                                                                                     |
| 1.2.3     | Audio Description or Media Alternative (Prerecorded) | N/A                               | No prerecorded video content; story narration is text-synchronized audio-only.                                                                                                                                                                                                                                                                                                                           |
| 1.2.4     | Captions (Live)                                      | N/A                               | No live audio or synchronized live media.                                                                                                                                                                                                                                                                                                                                                                |
| 1.2.5     | Audio Description (Prerecorded)                      | N/A                               | No prerecorded video content.                                                                                                                                                                                                                                                                                                                                                                            |
| 1.3.1     | Info and Relationships                               | Pass (Phase 2)                    | Semantic headings, `main`, `nav`, `aside`, named sections on every view (F3 fixed in `LibraryView.svelte`/`NotFoundView.svelte`), lists/description lists in grown-ups, and hotspot `aria-describedby` verified by the named-region E2E test and unit SSR tests. F4 accepted: compact phone hides visible forced-system meta while the button accessible name and pressed state retain the relationship. |
| 1.3.2     | Meaningful Sequence                                  | Pass (baseline)                   | DOM order matches visual reading order on all views; keyboard Tab order matches control order (existing focus-order tests and manual check).                                                                                                                                                                                                                                                             |
| 1.3.3     | Sensory Characteristics                              | Pass (baseline)                   | Instructions and labels do not rely on shape, colour, size, or location alone (e.g. "Tap Listen", "Sound Off", calm mode name/state).                                                                                                                                                                                                                                                                    |
| 1.3.4     | Orientation                                          | Pass (baseline)                   | No orientation lock; portrait and landscape viewports both reflow without horizontal overflow.                                                                                                                                                                                                                                                                                                           |
| 1.3.5     | Identify Input Purpose                               | N/A                               | No form fields collecting user data; only toggle/button controls and reading progress in local storage.                                                                                                                                                                                                                                                                                                  |
| 1.4.1     | Use of Color                                         | Pass (Phase 2)                    | Active word uses background + underline, calm toggle exposes text/pressed state and visible label plus dot, hotspot updates are text and live announcements, error copy is textual not colour-only. F4 accepted: the visible Calm mode label and pressed state communicate state on phone without colour alone.                                                                                          |
| 1.4.2     | Audio Control                                        | Pass (baseline)                   | Narration never autoplays; Listen starts audio, Sound toggle mutes, Pause/Replay controls provided.                                                                                                                                                                                                                                                                                                      |
| 1.4.3     | Contrast (Minimum)                                   | Pass (baseline; see limitations)  | Computed text contrast 0 failures across 13 routes (examples 15.15:1 ink/surface, 8.75:1 soft ink/surface, 7.83:1 cue/paper); axe color-contrast incomplete on painted backgrounds was reviewed visually and requires RM-19 display/AT handoff (see limitations).                                                                                                                                        |
| 1.4.4     | Resize Text                                          | Pass (Phase 2)                    | Text scales and reflows at 200%/400% zoom without page horizontal overflow; compact regression tests at 640×400 and 320×568 confirm the hotspot stacks below and never intersects the story panel/caption on pages 1–8, with keyboard focus and activation (F1 fixed).                                                                                                                                   |
| 1.4.5     | Images of Text                                       | Pass (baseline)                   | UI text is HTML/CSS; painted story art is illustration, not text required for function; decorative SVG tests assert no `<text>` elements.                                                                                                                                                                                                                                                                |
| 1.4.10    | Reflow                                               | Pass (Phase 2)                    | No horizontal scroll or clipped panels at 320×200, 320×568, 640×400, or wider in normal/calm; committed reflow tests cover 640×400, 320×568, 320×200, 1280×800, 1024×768, and 390×844, and the compact hotspot fallback removes caption obstruction (F1 fixed).                                                                                                                                          |
| 1.4.11    | Non-text Contrast                                    | Pass (baseline; see limitations)  | Control text/borders and focus ring meet 3:1 on solid surfaces (focus `#1f5fa8` 5.84:1 on paper, 6.19:1 on surface; accent/surface/ink ratios checked); hotspot cue ring over painted art needs manual display check (RM-19).                                                                                                                                                                            |
| 1.4.12    | Text Spacing                                         | Pass (Phase 2)                    | Committed E2E test injects line-height 1.5, letter/word spacing 0.12em/0.16em, and paragraph spacing 2em at 1280×800 and 390×844 across all reader views: no horizontal overflow or clipping; manual scripted audit agrees; manual AT recheck in RM-19.                                                                                                                                                  |
| 1.4.13    | Content on Hover or Focus                            | N/A / Pass                        | No hover-only or focus-only content; captions and controls remain visible; no dismissible hover popovers.                                                                                                                                                                                                                                                                                                |
| 2.1.1     | Keyboard                                             | Pass (Phase 2)                    | All controls are native links/buttons reachable by Tab with Enter/Space; story navigation also supports arrow keys; compact E2E test Tabs to the stacked hotspot and activates with Enter; calm toggle, narration, hotspot, and grown-ups links keyboard operable (Chromium + WebKit tests).                                                                                                             |
| 2.1.2     | No Keyboard Trap                                     | Pass (baseline)                   | Manual Tab walkthrough exits every view; no focus-trapping code; navigation regains main focus and Tab moves into page controls.                                                                                                                                                                                                                                                                         |
| 2.1.4     | Character Key Shortcuts                              | Pass (Phase 2)                    | Arrow-key shortcuts are non-character keys limited to story pages; `resolveKeyboardNavigation` ignores Ctrl/Meta/Alt/Shift modifiers, prevented events, and editable targets (input/textarea/select/contenteditable), covered by unit `reader-input` tests and E2E `reader-shell` modifier/editable checks. No single-character letter/punctuation shortcuts.                                            |
| 2.2.1     | Timing Adjustable                                    | Pass (baseline)                   | No time limits or expiry on reading, hotspots, narration, or controls; hotspot caption remains available after activation.                                                                                                                                                                                                                                                                               |
| 2.2.2     | Pause, Stop, Hide                                    | Pass (baseline)                   | Decorative infinite animation stops under calm mode/reduced motion; narration has Pause/Stop and no autoplay; no moving content blocks interaction.                                                                                                                                                                                                                                                      |
| 2.3.1     | Three Flashes or Below Threshold                     | Pass (baseline)                   | No flashing content; decorative motion is excluded by reduced-motion/calm rules.                                                                                                                                                                                                                                                                                                                         |
| 2.4.1     | Bypass Blocks                                        | Pass (Phase 2)                    | Each route has a single `main` landmark and named view region (F3 fixed); headings provide structure; no repeated block to bypass across routes; named-region test asserts all 13 views.                                                                                                                                                                                                                 |
| 2.4.2     | Page Titled                                          | Pass (baseline)                   | `App.svelte` sets per-route document titles; existing title tests cover all routes; verified in manual inventory.                                                                                                                                                                                                                                                                                        |
| 2.4.3     | Focus Order                                          | Pass (baseline; observation)      | Tab order follows DOM/visual order across views; hotspot is a late Tab stop after page navigation and is described by its caption; no illogical jumps found.                                                                                                                                                                                                                                             |
| 2.4.4     | Link Purpose (In Context)                            | Pass (baseline)                   | Links use descriptive names (Back to library, Open + story title, For grown-ups, Back/Next, Start story); library cover link includes title/action text.                                                                                                                                                                                                                                                 |
| 2.4.5     | Multiple Ways                                        | Pass (baseline)                   | Routes are reachable via library/cover/end links, browser history, direct deep links, and service-worker offline shell; story pages via Back/Next and arrow keys.                                                                                                                                                                                                                                        |
| 2.4.6     | Headings and Labels                                  | Pass (Phase 2)                    | One visible `h1` per route, semantic heading hierarchy in views/grown-ups, descriptive labels on controls and regions; section naming gap F3 is fixed and asserted on every view.                                                                                                                                                                                                                        |
| 2.4.7     | Focus Visible                                        | Pass (Phase 2)                    | 4px solid `#1f5fa8` focus outline on all controls, 3px+ verified in tests; main focus visible after navigation; compact hotspot test asserts a solid >=3px non-transparent focus outline while focused; manual focus audit found no missing/invisible rings.                                                                                                                                             |
| 2.4.11    | Focus Not Obscured (Minimum) **(2.2)**               | Pass (Phase 2)                    | Manual focus check across all routes found no focused control clipped or covered at its centre at 1280×800; compact regression tests at 640×400/320×568 confirm the stacked hotspot is clear of the panel/caption, scrolls into the viewport when focused, and keeps its focus ring (F1 fixed).                                                                                                          |
| 2.5.1     | Pointer Gestures                                     | Pass (baseline)                   | Swipe gestures are shortcuts only; Back/Next buttons and arrow keys provide single-pointer/keyboard alternatives for every gesture path.                                                                                                                                                                                                                                                                 |
| 2.5.2     | Pointer Cancellation                                 | Pass (baseline)                   | Activation uses native click/button semantics rather than down-event-only actions; swipe handlers can be completed/cancelled through button alternatives.                                                                                                                                                                                                                                                |
| 2.5.3     | Label in Name                                        | Pass (baseline)                   | Accessible names include visible labels for Calm mode, Listen, Replay, Sound On/Off, Back/Next, Start story, For grown-ups, Back to library.                                                                                                                                                                                                                                                             |
| 2.5.4     | Motion Actuation                                     | N/A                               | No device-motion or user-motion actuated functionality; painting motion is decorative only.                                                                                                                                                                                                                                                                                                              |
| 2.5.7     | Dragging Movements **(2.2)**                         | Pass (baseline)                   | No draggable UI requiring drag; story swipe gestures have button/arrow alternatives and hotspot is click/tap.                                                                                                                                                                                                                                                                                            |
| 2.5.8     | Target Size (Minimum) **(2.2)**                      | Pass (Phase 2)                    | Existing tests verify visible links/buttons are at least 64×64 CSS px (>= 24×24 minimum), hotspot 72×72; compact 640×400/320×568 E2E regression asserts minimum target sizes and hotspot dimensions; manual inventory checked all routes.                                                                                                                                                                |
| 3.1.1     | Language of Page                                     | Pass (baseline)                   | `index.html` sets `<html lang="en">`; manual inventory verified `lang="en"` on all routes.                                                                                                                                                                                                                                                                                                               |
| 3.1.2     | Language of Parts                                    | Pass (baseline)                   | Story/narration/UI copy is English throughout; no foreign-language passages in the current story content.                                                                                                                                                                                                                                                                                                |
| 3.2.1     | On Focus                                             | Pass (baseline)                   | Focus alone does not trigger navigation, narration, or context changes; controls activate on Enter/Space/click.                                                                                                                                                                                                                                                                                          |
| 3.2.2     | On Input                                             | Pass (baseline)                   | The calm toggle changes presentation state in place without navigation or context change; narration controls update media state only.                                                                                                                                                                                                                                                                    |
| 3.2.3     | Consistent Navigation                                | Pass (Phase 2)                    | Repeated navigation appears in consistent relative order on library/cover/ending (wordmark, grown-ups entry, calm) and story pages (calm, read-aloud controls, Back/Next); F5 accepted the focused story reading-chrome pattern with no grown-ups link on story pages, documented and covered by entry-link/compact E2E tests.                                                                           |
| 3.2.4     | Consistent Identification                            | Pass (baseline)                   | Same controls use consistent labels, icons/text, and roles across routes (Calm mode, Listen/Replay/Sound, Back to library, For grown-ups).                                                                                                                                                                                                                                                               |
| 3.2.6     | Consistent Help **(2.2)**                            | N/A / Pass                        | No help mechanism (contact/self-help) is presented across multiple pages; For grown-ups entry is consistently placed where offered (see accepted F5 rationale); no authentication/forms.                                                                                                                                                                                                                 |
| 3.3.1     | Error Identification                                 | N/A / Pass                        | No user-entered data forms; narration playback error is surfaced with descriptive text in a `role="status"` message.                                                                                                                                                                                                                                                                                     |
| 3.3.2     | Labels or Instructions                               | N/A / Pass                        | No form inputs requiring labels; controls are self-labelled and narration error instructs "Tap Listen to try again."                                                                                                                                                                                                                                                                                     |
| 3.3.3     | Error Suggestion                                     | N/A / Pass                        | No form validation errors; narration error provides recovery suggestion.                                                                                                                                                                                                                                                                                                                                 |
| 3.3.4     | Error Prevention (Legal, Financial, Data)            | N/A                               | No legal, financial, or user-data transactions or destructive submissions.                                                                                                                                                                                                                                                                                                                               |
| 3.3.7     | Redundant Entry **(2.2)**                            | N/A                               | No multi-step forms or data-entry flows; reading progress is stored automatically without re-entry.                                                                                                                                                                                                                                                                                                      |
| 3.3.8     | Accessible Authentication (Minimum) **(2.2)**        | N/A                               | No authentication or login; content is public and local-only.                                                                                                                                                                                                                                                                                                                                            |
| 4.1.2     | Name, Role, Value                                    | Pass (Phase 2)                    | Native buttons/links with accessible names, pressed/disabled/busy states, named groups/regions/navigation (including F3 fixed library/not-found regions), described hotspots, and loading/error narration status roles; axe WCAG 2.2 A/AA tagged checks pass on all routes/states in Chromium and WebKit.                                                                                                |
| 4.1.3     | Status Messages                                      | Pass (Phase 2)                    | Narration loading and error each render a single polite atomic `role="status"` message (F2 fixed); hotspot updates use a separate polite atomic `aria-live` region without duplicating narration status; unit `audio-ui` and E2E hotspot/narration tests assert the contracts; no other unannounced asynchronous status found.                                                                           |

## Phase 1 and Phase 2 verification

- Phase 1 automated WCAG 2.2 A/AA axe tags were green across Chromium and
  WebKit in `tests/e2e/reader-accessibility.spec.ts`,
  `tests/e2e/grown-ups.spec.ts`, and `tests/e2e/painted-cover.spec.ts`; the
  Phase 1 baseline audit and manual checks are recorded in
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md`.
- Phase 2 resolved F1, F2, and F3 in application code/styles and documented
  F4 and F5 as accepted design decisions with regression assertions. Committed
  coverage adds compact 640×400/320×568 hotspot/panel-obstruction checks for
  pages 1–8, narration loading status semantics, named region landmarks,
  compact calm-toggle/navigation checks, and reflow/text-spacing checks.
- Phase 2 targeted verification included the affected unit tests, Chromium
  accessibility/hotspot E2E suites, WebKit new-test focus, the full E2E visual
  baseline suite (28 Chromium tests, no baseline changes), and the overlap
  evidence script (now zero overlaps). Exact commands, exit codes, and the
  `pnpm verify` gate result are recorded in
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-2.md`.
- Phase 3 remains responsible for the full `pnpm verify:full` pass
  (Chromium + WebKit E2E and visual), final conformance wording, and the
  outstanding RM-19 manual hardware/VoiceOver/real-zoom checks listed under
  limitations.
