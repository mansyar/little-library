# Accessibility audit and WCAG 2.2 AA conformance record

> **Status:** Finalized self-assessment conformance record (non-certification).
> Findings F1–F5 are fixed or recorded as accepted design decisions below.
> **This document is not a legal conformance claim, certification, or
> independent accessibility audit.** Automated, scripted, and manual browser
> evidence covers the audited routes and states; real assistive-technology and
> hardware checks remain pending — not yet executed under RM-19, now consolidated
> in the unified manual QA runbook [manual-qa.md](manual-qa.md) (see
> [limitations and manual handoff](#limitations-and-manual-handoff-rm-19)).
> No manual check has been marked passed.

Little Library is a Svelte single-page reader with a calm mode, optional
page narration, and tap-to-discover story hotspots. This record covers the
reader shell, calm mode, narration, interactive hotspots, overlays, the
For grown-ups panel, and the service-worker offline fallback across the routes
and states listed below. Product contracts live in
[the reader shell contract](reader-shell.md) and
[the For grown-ups panel contract](grown-ups.md).

## Record metadata

- **Record date:** 2026-12-21
- **Track / branch:** `20261221-wcag-22-aa-audit` on
  `feat/20261221-wcag-22-aa-audit`; orientation, loading/retry/error-boundary and
  responsive landscape updates recorded by
  `20261221-reader-edge-case-hardening` on
  `feat/20261221-reader-edge-case-hardening` (2026-12-21)
- **Target standard:** WCAG 2.2 Levels A and AA (55 criteria, including the six
  WCAG 2.2 additions marked **(2.2)** in the criterion table)
- **Application version:** Little Library `0.1.0` (Svelte 5.61.1 reader PWA)
- **Record owner:** Little Library maintainers (accessibility track
  `20261221-wcag-22-aa-audit`)
- **Methods:** automated `axe-core` scans on the production build; committed
  unit and Playwright E2E regression tests in Chromium, WebKit and Firefox (8
  service-worker/offline/update tests skip on WebKit and Firefox and run on
  Chromium); scripted and
  manual browser audits for contrast, focus, reflow, text spacing, landmarks,
  and overlap; visual review of screenshots. No independent auditor or
  real-device assistive-technology test was performed (RM-19; see
  [manual-qa.md](manual-qa.md)).
- **Tools:** `@axe-core/playwright` 4.14.1 / `axe-core` 4.14.1, Playwright
  1.66.0 (Chromium, WebKit and Firefox), Vitest 5.1.2, `pnpm check:docs`, and the
  evidence scripts under `.conductor/evidence/` (gitignored local artifacts).
- **Scope:** reader shell, calm mode, narration, interactive hotspots,
  overlays, For grown-ups panel, and service-worker offline fallback across the
  routes and states listed below.
- **Evidence:** committed tests under `tests/unit/` and `tests/e2e/`,
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md`,
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-2.md`,
  and Phase 3 full-gate verification (`pnpm verify:full`) in
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-3.md`.
  Current orientation, landscape responsive, loading/retry and error-boundary
  evidence is in
  `conductor/tracks/20261221-reader-edge-case-hardening/verification/phase-1.md`
  through `phase-4.md` and `phase-R1.md`.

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
Chromium by `tests/e2e/grown-ups.spec.ts`; the equivalent WebKit and Firefox
offline tests remain intentionally skipped by the existing suite as part of the
documented Chromium-only service-worker/offline inventory: 8 tests skipped on
WebKit and Firefox, 16 skips; real-device offline behaviour is verified manually
under the unified [manual QA runbook](manual-qa.md) (QA-01 iPad Safari and QA-02 Android Chrome), pending — not yet
executed).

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
  Sound Off with response. Hotspot pages are exercised at landscape `1280×800`,
  `1024×768`, `844×390` and `667×375` in both modes, plus deterministic
  compact-landscape `640×400` and `667×375` checks on all eight pages with the
  hotspot stacked below the story panel and caption.
- **Keyboard/focus states:** initial main-region focus after route changes,
  Tab order across every interactive control on every route, visible focus
  ring on links/buttons/hotspot, Enter/Space operation, arrow-key navigation
  with modifier and editable-target exclusions, and no keyboard trap. Compact
  viewport tests also Tab to the stacked hotspot, activate it with Enter, and
  assert the focus ring is visible and not overlapped.
- **Viewports and reflow:** landscape reading viewports `1280×800` desktop,
  `1024×768` tablet, `844×390` phone landscape, `667×375` compact phone
  landscape, `640×400` (equivalent 200% browser zoom of `1280×800`) and
  `320×200` (equivalent 400% zoom of `1280×800`). Text spacing overrides are
  applied at `1280×800` and `844×390`. Portrait viewports (`390×844` and
  `768×1024`) do not render the reader: they show the calm rotate-to-landscape
  gate, which is axe-checked in normal and calm modes.
- **Pointer/touch:** tap/click buttons and swipe gestures on story pages;
  every swipe action has Back/Next button and arrow-key equivalents.
- **Offline/fallback:** service-worker precache shell, offline `/grown-ups`
  deep link, and painted-art `onerror` fallback in
  `src/components/reader/PaintedStage.svelte` (decorative, `aria-hidden`).

## Audit method

### Automated axe-core coverage

- Tool: `@axe-core/playwright` 4.14.1 / `axe-core` 4.14.1 against the production
  build served by `vite preview`.
- Browsers: Chromium, WebKit and Firefox (the three Playwright projects
  configured in `playwright.config.ts`).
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
- Phase 2 pre-landscape-gate regression coverage committed in
  `tests/e2e/reader-accessibility.spec.ts` (historical; the portrait
  `320×568`/`390×844` reading checks below are superseded by the landscape-only
  gate and landscape matrix recorded in the next bullet): named region
  landmarks on all views; compact 640×400 and 320×568 hotspot
  stacking/non-obscuration/keyboard reachability on pages 1–8 (with axe on
  page 3 idle and responding); compact calm-toggle semantics and
  reading-chrome navigation; reflow at 640×400, 320×568, and 320×200 plus WCAG
  text-spacing overrides at 1280×800 and 390×844. Current landscape suites
  exercise compact `640×400`/`667×375`, landscape `844×390`/`1024×768`/`1280×800`
  and text spacing at `1280×800`/`844×390`, while portrait viewports show the
  rotate gate. `tests/e2e/reader-hotspots.spec.ts`
  asserts the narration loading `role="status"` contract during hotspot
  activation. Unit coverage was added in `tests/unit/audio-ui.test.ts`,
  `tests/unit/painted-hotspot.test.ts`, `tests/unit/reader-library-render.test.ts`,
  `tests/unit/painted-views.test.ts`, and `tests/unit/motion-ui.test.ts`.
- Phase 2 targeted results: Chromium `reader-accessibility.spec.ts` +
  `reader-hotspots.spec.ts` = 85 passed; WebKit targeted new/loading tests = 5
  passed; Chromium visual baselines = 28 passed with no baseline changes;
  `.conductor/evidence/viewport-overlap-audit.json` now reports `results: []`.
- Orientation and landscape responsive hardening (2026-12-21,
  `20261221-reader-edge-case-hardening`): `tests/e2e/reader-orientation.spec.ts`
  covers the calm accessible rotate gate on every route at `390×844` and
  `768×1024` (inert/unfocusable underlying content, focus on the gate heading,
  no horizontal overflow, state preserved across rotation, narration paused
  under Listen control), and the landscape route/state matrix at `667×375`,
  `844×390`, `1024×768` and `1280×800`. `tests/e2e/reader-accessibility.spec.ts`
  adds gate axe checks in normal and calm modes at both portrait viewports and
  runs axe, target-size, overflow, hotspot and text-spacing checks over the
  landscape matrix; Phase 1 recorded 593 E2E passed / 16 skipped and 28 visual
  tests / 42 existing baselines unchanged.
- Firefox parity (2026-12-21, `20261221-launch-readiness-hardening` Phase 1):
  the Desktop Firefox project was added so E2E and axe WCAG A/AA checks run on
  Chromium, WebKit and Firefox. Final E2E totals: 548 passed / 16 skipped /
  0 failed (Chromium 188, WebKit 180 passed + 8 skipped, Firefox 180 passed + 8
  skipped); 28 Chromium visual baselines passed. The 8 skipped tests are the
  documented service-worker/offline/update tests: `tests/e2e/csp.spec.ts:307`,
  `tests/e2e/grown-ups.spec.ts:407`, `tests/e2e/pwa-update.spec.ts:99` and
  `:161`, `tests/e2e/pwa.spec.ts:439`, `:482`, `:562` and `:861`; Chromium runs
  all of them. Evidence:
  `conductor/archive/20261221-launch-readiness-hardening/verification/phase-1.md`.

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
- **Zoom 200%/400%, reflow, and text spacing:** current landscape suites assert
  no horizontal overflow on every route in normal or calm mode at `1280×800`,
  `1024×768`, `844×390`, `667×375` and `640×400`; the scripted pre-gate audit
  also covered `320×200` (104 layout combinations). Text spacing overrides
  (`line-height: 1.5`, `letter-spacing: 0.12em`, `word-spacing: 0.16em`,
  paragraph spacing `2em`) produce no horizontal overflow or clipped panels at
  `1280×800` or `844×390`. Compact landscape rules
  (`@media (orientation: landscape) and (max-height: 480px)`) narrow the story
  panel to leave room beside it for the hotspot cue/target, and bottom
  scroll-padding applies at `@media (max-width: 360px)`; the committed
  reflow/text-spacing checks cover the landscape matrix (F1 resolved). Portrait
  viewports now show the rotate gate instead of a reading layout.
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

- **Not a certification.** This record is a maintainer self-assessment, not a
  legal conformance statement, third-party certification, or independent
  audit. Automated axe rules cover only a subset of WCAG 2.2 and cannot judge
  reading-order meaning in every assistive technology, caption/transcript
  quality, or all contrast over artwork.
- **Contrast over painted art.** axe `color-contrast` was `incomplete` where
  text sits over the painted stage or panel shadows; computed flat-background
  contrast passed, and screenshots were visually reviewed, but contrast over
  painted art (library wordmark and the hotspot cue ring) must be rechecked by
  a human on calibrated displays before any external conformance claim.
- **RM-19 manual real-AT and hardware handoff (not yet executed).** Owner: the
  maintainer responsible for the next device and assistive-technology QA pass,
  before any external conformance claim. Next step: execute the unified
  actionable runbook in [docs/manual-qa.md](manual-qa.md) — every item is marked
  `pending — not yet executed` (QA-01 iPad Safari, QA-02 Android Chrome,
  QA-03–06 VoiceOver/NVDA/JAWS/TalkBack, QA-07 keyboard/switch/touch, QA-08
  zoom/text size, QA-09 hardware audio/pronunciation, QA-10 reduced motion/calm)
  — record date, tester, device/OS/browser/AT version, result and notes/artifact
  link there, and update the affected rows of this record. The pending manual
  checklist covers:
  - VoiceOver on macOS and iOS (Safari): rotor navigation, landmarks and
    headings, control and region names, narration loading/error `role="status"`
    announcements, hotspot `aria-live` updates, and focus movement after
    Back/Next/Start story.
  - NVDA (Firefox/Chrome) and JAWS (Chrome/Edge) on Windows, and TalkBack on
    Android (Chrome): the same landmark, name/role/state, status-announcement,
    and focus-order checks.
  - Physical keyboard-only and switch-control passes across all 13 route/mode
    combinations, plus touch testing for target sizes and pointer alternatives.
  - Real browser UI zoom at 200% and 400% and OS text-size settings; confirm no
    clipping or wrapping regressions beyond the CSS-viewport equivalents
    (640×400 and 320×200).
  - Audio playback, voiced pronunciation, and reduced-motion settings on
    hardware.
    Until this handoff is executed, criteria with a genuine unverified real-AT,
    display, or zoom aspect are marked **Partially Supports** below rather than
    claimed as fully verified.
- **Offline verification.** Offline behavior was exercised in Chromium only;
  WebKit and Firefox offline behavior is intentionally outside the existing
  automated suite (8 service-worker/offline/update tests skip on WebKit and
  Firefox, 16 skips; Chromium runs them) and is covered by real-device offline
  steps in [docs/manual-qa.md](manual-qa.md) (pending — not yet executed).
- **Zoom emulation.** Zoom was emulated by CSS viewport sizing (640×400 for
  200% and 320×200 for 400% of 1280×800) rather than a browser UI zoom control
  or OS text-size setting; real browser zoom chrome and OS text-size settings
  may expose additional wrapping differences.
- **User testing.** No user testing with children, disabled readers, or
  caregivers was performed; verification used automated browser tests,
  scripted audits, and reviewer inspection only.

## Findings and resolutions

Findings F1–F5 were recorded in the Phase 1 baseline with file/state evidence;
Phase 2 fixes F1–F3 and records accepted design decisions for F4–F5.

### F1 — High: Hotspot overlaps story panel and caption at 200% zoom and narrow reflow

- **Criteria affected:** 1.4.10 Reflow, 1.4.4 Resize text (200% zoom),
  and content-obscuration review for 2.4.11 adjacent focus visibility.
- **Historical pre-landscape-gate states:** story pages 1, 3, 5, 6, 7, and 8 at
  640×400 (200% zoom equivalent of 1280×800) and 320×568 narrow reflow; absent
  at 1280×800 and 390×844. At 320×568 page 3, the 72×72 hotspot button spans
  x 210–282, y 488–560 and the caption spans x 39–281, y 488–528, so the
  hotspot cue sits over the caption text and inside the `.story-panel` bounds;
  similar overlap occurs on pages 1, 5, 6, 7, and 8. At 640×400, pages 1, 3, 5,
  6, 7, and 8 overlap the caption (x 45–595, y 316–357 vs hotspot boxes around
  x 545–624 or x 26–98/373–445, y 308–392). Portrait 390×844 is no longer a
  reading layout; it shows the rotate gate and is covered by the historical
  screenshot/command evidence only.
- **Evidence:** `.conductor/evidence/viewport-overlap-audit.json`,
  `.conductor/evidence/screenshots/story-page-3-320x568-400pct.png`;
  layout rules in `src/styles/reader.css` and hotspot positioning in
  `src/components/reader/TapHotspot.svelte` / `src/lib/reader/hotspots.ts`.
- **Resolution (fixed):** `src/components/reader/TapHotspot.svelte` keeps the
  existing safe-candidate placement across landscape `1280×800`, `1024×768`,
  `844×390` and `667×375`, and adds a fallback that stacks the hotspot below
  the lowest avoided panel/topbar edge (with cue-radius clearance and viewport
  margins). `src/styles/reader.css` adds compact-landscape media rules
  (`@media (orientation: landscape) and (max-height: 480px)`) that narrow the
  story panel to leave room beside it for the hotspot cue/target, while bottom
  scroll-padding applies at `@media (max-width: 360px)` for the stacked cue,
  target, and focus ring on narrow viewports.
  The overlap audit returns `results: []`. Regression coverage:
  `tests/e2e/reader-accessibility.spec.ts` ("stacks compact-viewport hotspots
  clear of the story panel and caption while keeping them keyboard reachable")
  checks pages 1–8 at compact landscape 640×400 and 667×375 with no button/cue
  intersection with `.story-panel` or `.story-tap-caption`, 72×72 target inside
  horizontal viewport bounds, keyboard reachability, visible focus outline,
  Enter activation, and axe on page 3 idle/responding; unit coverage in
  `tests/unit/painted-hotspot.test.ts`; and the committed reflow test covers
  landscape 640×400/667×375/844×390/1024×768/1280×800. The existing 28 visual
  tests / 42 baselines passed without refresh at the Phase 1 gate.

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
  for the 12 `.reader-view` routes (library, cover, pages 1–8, end, not-found),
  while `/grown-ups` (`.grown-ups-view`) is covered by
  `tests/e2e/grown-ups.spec.ts`; unit tests in
  `tests/unit/reader-library-render.test.ts`,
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
  `tests/e2e/reader-accessibility.spec.ts` ("keeps compact landscape calm-toggle
  semantics and the reading-chrome navigation pattern consistent") asserts at
  667×375 with reduced motion that the accessible name/pressed state retain the
  explanation, the meta line is intentionally `display: none`, and controls
  remain at least 64×64; desktop keeps the meta visible, and existing calm
  toggle tests cover all routes/modes. Criteria 1.3.1 and 1.4.1 remain
  **Supports** with this rationale.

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
  Page navigation remain visible. Criterion 3.2.3 remains **Supports** with
  this documented reading-chrome pattern.

## WCAG 2.2 A/AA criterion table

Legend: **Supports** means the criterion is met for the audited routes/states
by committed axe/unit/E2E coverage and/or scripted/manual browser checks, with
any residual evidence gap noted in the rationale; **Partially Supports** means
the criterion is met for the evidence exercised but a genuine unverified aspect
remains (named in the rationale and tracked under RM-19); **Does Not Apply**
means the criterion has no applicable content or mechanism in this app, with
the reason stated. Accepted design decisions are recorded under F4 and F5;
WCAG 2.2 additions are marked **(2.2)**. Every row references committed
evidence tests under `tests/` plus the audit method above.

| Criterion | Name                                                 | Status             | Evidence / rationale                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------- | ---------------------------------------------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1.1     | Non-text Content                                     | Supports           | Painted stages, decorative SVG, and painted-art fallback are `aria-hidden="true"` / empty-alt; the interactive hotspot is a named native button. Verified across all 13 routes by axe WCAG 2.2 A/AA scans in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [grown-ups.spec.ts](../tests/e2e/grown-ups.spec.ts), [painted-cover.spec.ts](../tests/e2e/painted-cover.spec.ts), and unit SSR tests in [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts) and [painted-views.test.ts](../tests/unit/painted-views.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1.2.1     | Audio-only and Video-only (Prerecorded)              | Supports           | Narration is user-initiated page audio; the full story text is displayed as the transcript on the same page; there is no video-only content. `tests/unit/narration.test.ts` and [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts) cover the transcript/narration contract.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 1.2.2     | Captions (Prerecorded)                               | Supports           | No video; narration speech is synchronized with the visible read-aloud words, which are the on-screen caption/transcript with active-word highlight. Covered by [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts), [story-audio.test.ts](../tests/unit/story-audio.test.ts), and [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) (active-word state).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1.2.3     | Audio Description or Media Alternative (Prerecorded) | Does Not Apply     | No prerecorded video content; story narration is text-synchronized audio-only with the full story text present on the page ([reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts), [story-audio.test.ts](../tests/unit/story-audio.test.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 1.2.4     | Captions (Live)                                      | Does Not Apply     | No live audio or synchronized live media exists in the app; the 13-route inventory in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) contains no live media.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 1.2.5     | Audio Description (Prerecorded)                      | Does Not Apply     | No prerecorded video content exists in the app; the audited routes/states in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) contain no video.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 1.3.1     | Info and Relationships                               | Supports           | Semantic headings, `main`, `nav`, `aside`, named sections on every view (F3 fixed in `LibraryView.svelte`/`NotFoundView.svelte`), lists/description lists in grown-ups, and hotspot `aria-describedby` are verified by the named-region E2E test ("names every reader view as a labelled region landmark") in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) and unit SSR tests in [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts), [painted-views.test.ts](../tests/unit/painted-views.test.ts), and [motion-ui.test.ts](../tests/unit/motion-ui.test.ts). F4 accepted: compact phone hides visible forced-system meta while the button accessible name and pressed state retain the relationship.                                                                                                                                                                                                                                                                                                                        |
| 1.3.2     | Meaningful Sequence                                  | Supports           | DOM order matches visual reading order on all views; keyboard Tab order matches control order as checked by the scripted focus audit and the focus/navigation assertions in [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts) and [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 1.3.3     | Sensory Characteristics                              | Supports           | Instructions and labels do not rely on shape, colour, size, or location alone (for example "Tap Listen", "Sound Off", calm mode name/state); copy contracts are pinned in [reader-ui-strings.test.ts](../tests/unit/reader-ui-strings.test.ts) and [reader-copy.test.ts](../tests/unit/reader-copy.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 1.3.4     | Orientation                                          | Supports           | Landscape is an essential display orientation for this illustrated storybook (WCAG 1.3.4 essential-orientation exception): the PWA manifest declares `"orientation": "landscape"`, the app makes a best-effort one-shot Screen Orientation API `lock('landscape')` in installed/standalone mode, and portrait viewports (`height > width`) show a calm, accessible rotate-to-landscape gate on every route with the underlying reader inert/unfocusable, no horizontal overflow, focus on the gate heading, and active narration paused. Returning to landscape restores route, progress, preferences, hotspot response and narration position without reload; playback stays under Listen control. Covered by [reader-orientation.spec.ts](../tests/e2e/reader-orientation.spec.ts), gate axe tests in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), and `tests/unit/pwa-orientation-lock.test.ts` / `tests/unit/pwa-orientation-manifest.test.ts`. Landscape layouts reflow without horizontal overflow at 667×375, 844×390, 1024×768 and 1280×800. |
| 1.3.5     | Identify Input Purpose                               | Does Not Apply     | No form fields collect user data; the app has only toggle/button controls and locally stored reading progress, verified across all views in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) and [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 1.4.1     | Use of Color                                         | Supports           | Active word uses background plus underline; the calm toggle exposes text/pressed state and a visible label plus dot; hotspot updates are text and live announcements; error copy is textual, not colour-only. Covered by [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [motion-ui.test.ts](../tests/unit/motion-ui.test.ts), and [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts). F4 accepted: the visible Calm mode label and pressed state communicate state on phone without colour alone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 1.4.2     | Audio Control                                        | Supports           | Narration never autoplays; Listen starts audio, the Sound toggle mutes, and Pause/Replay controls are provided. Covered by [audio-ui.test.ts](../tests/unit/audio-ui.test.ts) and [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 1.4.3     | Contrast (Minimum)                                   | Partially Supports | Scripted computed text contrast reported 0 failures across 13 routes (examples 15.15:1 ink/surface, 8.75:1 soft ink/surface, 7.83:1 cue/paper), and axe WCAG 2.2 A/AA scans pass on all routes/states ([reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts)). Gap: axe `color-contrast` is `incomplete` where text sits over painted backgrounds (44 of 52 baseline runs); screenshots were reviewed but contrast over painted art (library wordmark and hotspot cue) requires human recheck on calibrated displays under RM-19 (see [limitations](#limitations-and-manual-handoff-rm-19)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 1.4.4     | Resize Text                                          | Partially Supports | Text reflows with no page horizontal overflow at the landscape compact/zoom-equivalent viewports (`640×400`, `667×375`, plus pre-gate `320×200`), and compact regression tests confirm the hotspot stacks below and never intersects the story panel/caption on pages 1–8 with keyboard focus and activation (F1 fixed). Evidence: "stacks compact-viewport hotspots clear of the story panel and caption while keeping them keyboard reachable" and reflow/text-spacing tests in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), plus [painted-hotspot.test.ts](../tests/unit/painted-hotspot.test.ts). Gap: real browser UI zoom and OS text-size settings were not executed; RM-19 manual pass remains.                                                                                                                                                                                                                                                                                                                                              |
| 1.4.5     | Images of Text                                       | Supports           | UI text is HTML/CSS; painted story art is illustration, not text required for function; decorative SVG tests assert no `<text>` elements. Covered by [painted-art-assets.test.ts](../tests/unit/painted-art-assets.test.ts) and [painted-views.test.ts](../tests/unit/painted-views.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 1.4.10    | Reflow                                               | Supports           | No horizontal scroll or clipped panels at landscape `667×375`, `844×390`, `1024×768`, `1280×800` or compact `640×400` in normal/calm mode (pre-gate scripted audit also covered `320×200`); committed reflow tests cover the landscape matrix and text-spacing overrides cover `1280×800` and `844×390`, and the compact hotspot fallback removes caption obstruction (F1 fixed). Portrait viewports intentionally show the rotate gate. Evidence: [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [reader-orientation.spec.ts](../tests/e2e/reader-orientation.spec.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), and [painted-hotspot.test.ts](../tests/unit/painted-hotspot.test.ts).                                                                                                                                                                                                                                                                                                                                              |
| 1.4.11    | Non-text Contrast                                    | Partially Supports | Control text/borders and the focus ring meet 3:1 on solid surfaces (focus `#1f5fa8` is 5.84:1 on paper `#fbf3e4` and 6.19:1 on surface `#fffaf1`; sampled accent/surface/ink ratios checked); focus outline thickness/visibility is asserted in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts). Gap: the hotspot cue ring over painted art needs a human display check under RM-19.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1.4.12    | Text Spacing                                         | Supports           | Committed E2E test in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) injects line-height 1.5, letter/word spacing 0.12em/0.16em, and paragraph spacing 2em at landscape `1280×800` and `844×390` across all reader views: no horizontal overflow or clipping; the pre-gate scripted manual audit agrees. Real AT recheck remains in RM-19.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 1.4.13    | Content on Hover or Focus                            | Does Not Apply     | No hover-only or focus-only content exists; captions and controls remain visible and there are no dismissible hover popovers. Focus does not reveal additional content (covered by [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 2.1.1     | Keyboard                                             | Supports           | All controls are native links/buttons reachable by Tab with Enter/Space; story navigation also supports arrow keys; the compact E2E test Tabs to the stacked hotspot and activates with Enter; calm toggle, narration, hotspot, and grown-ups links are keyboard operable in Chromium, WebKit and Firefox tests ([reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts), [grown-ups.spec.ts](../tests/e2e/grown-ups.spec.ts)). Physical keyboard/switch hardware remains RM-19 (see the unified [manual QA runbook](manual-qa.md), pending — not yet executed).                                                                                                                                                                                                                                                                                                                                                                     |
| 2.1.2     | No Keyboard Trap                                     | Supports           | Scripted Tab walkthrough exits every view; no focus-trapping code; navigation regains main focus and Tab moves into page controls. Covered by the scripted focus audit and [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2.1.4     | Character Key Shortcuts                              | Supports           | Arrow-key shortcuts are non-character keys limited to story pages; `resolveKeyboardNavigation` ignores Ctrl/Meta/Alt/Shift modifiers, prevented events, and editable targets (input/textarea/select/contenteditable), covered by [reader-input.test.ts](../tests/unit/reader-input.test.ts) and modifier/editable checks in [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts). No single-character letter/punctuation shortcuts.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.2.1     | Timing Adjustable                                    | Supports           | No time limits or expiry on reading, hotspots, narration, or controls; the hotspot caption remains available after activation ([reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2.2.2     | Pause, Stop, Hide                                    | Supports           | Decorative infinite animation stops under calm mode/reduced motion; narration has Pause/Stop and no autoplay; no moving content blocks interaction. Covered by [motion-ui.test.ts](../tests/unit/motion-ui.test.ts), [motion-calm.test.ts](../tests/unit/motion-calm.test.ts), [reader-motion.spec.ts](../tests/e2e/reader-motion.spec.ts), and [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2.3.1     | Three Flashes or Below Threshold                     | Supports           | No flashing content; decorative motion is excluded by reduced-motion/calm rules ([motion-calm.test.ts](../tests/unit/motion-calm.test.ts), [reader-motion.spec.ts](../tests/e2e/reader-motion.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.4.1     | Bypass Blocks                                        | Supports           | Each route has a single `main` landmark and named view region (F3 fixed); headings provide structure; no repeated block needs bypassing across routes. The named-region test ("names every reader view as a labelled region landmark") in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) asserts the 12 `.reader-view` routes (library, cover, pages 1–8, end, not-found), while `/grown-ups` (`.grown-ups-view`) is covered by [grown-ups.spec.ts](../tests/e2e/grown-ups.spec.ts), backed by [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts) and [painted-views.test.ts](../tests/unit/painted-views.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.4.2     | Page Titled                                          | Supports           | `App.svelte` sets per-route document titles; existing title tests in [reader-routes.test.ts](../tests/unit/reader-routes.test.ts) and [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts) cover all routes; verified in the scripted route inventory.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2.4.3     | Focus Order                                          | Supports           | Tab order follows DOM/visual order across views; the hotspot is a late Tab stop after page navigation and is described by its caption; no illogical jumps found in the scripted focus audit or [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts)/[reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2.4.4     | Link Purpose (In Context)                            | Supports           | Links use descriptive names (Back to library, Open + story title, For grown-ups, Back/Next, Start story); the library cover link includes title/action text. Covered by [grown-ups-view.test.ts](../tests/unit/grown-ups-view.test.ts), [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts), and [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2.4.5     | Multiple Ways                                        | Supports           | Routes are reachable via library/cover/end links, browser history, direct deep links, and the service-worker offline shell; story pages via Back/Next and arrow keys ([reader-routes.test.ts](../tests/unit/reader-routes.test.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [pwa.spec.ts](../tests/e2e/pwa.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.4.6     | Headings and Labels                                  | Supports           | One visible `h1` per route, semantic heading hierarchy in views/grown-ups, descriptive labels on controls and regions; the section-naming gap F3 is fixed and asserted on every view by the named-region test in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) and unit tests [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts)/[grown-ups-view.test.ts](../tests/unit/grown-ups-view.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2.4.7     | Focus Visible                                        | Supports           | 4px solid `#1f5fa8` focus outline on all controls (3px+ verified in tests); main focus is visible after navigation; the compact hotspot test asserts a solid >=3px non-transparent focus outline while focused; the scripted focus audit found no missing/invisible rings. Evidence: [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2.4.11    | Focus Not Obscured (Minimum) **(2.2)**               | Supports           | Scripted focus check across all routes found no focused control clipped or covered at its centre at 1280×800; compact landscape regression tests at 640×400/667×375 confirm the stacked hotspot is clear of the panel/caption, scrolls into the viewport when focused, and keeps its focus ring (F1 fixed). Evidence: "stacks compact-viewport hotspots clear of the story panel and caption while keeping them keyboard reachable" in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) and [painted-hotspot.test.ts](../tests/unit/painted-hotspot.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2.5.1     | Pointer Gestures                                     | Supports           | Swipe gestures are shortcuts only; Back/Next buttons and arrow keys provide single-pointer/keyboard alternatives for every gesture path ([reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [reader-input.test.ts](../tests/unit/reader-input.test.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2.5.2     | Pointer Cancellation                                 | Supports           | Activation uses native click/button semantics rather than down-event-only actions; swipe handlers can be completed/cancelled through button alternatives ([reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2.5.3     | Label in Name                                        | Supports           | Accessible names include visible labels for Calm mode, Listen, Replay, Sound On/Off, Back/Next, Start story, For grown-ups, and Back to library; pinned by [reader-ui-strings.test.ts](../tests/unit/reader-ui-strings.test.ts), [reader-render tests](../tests/unit/reader-library-render.test.ts), and E2E role/name queries in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) and [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2.5.4     | Motion Actuation                                     | Does Not Apply     | No device-motion or user-motion actuated functionality; decorative motion and calm equivalents are covered by [reader-motion.spec.ts](../tests/e2e/reader-motion.spec.ts) and [motion-calm.test.ts](../tests/unit/motion-calm.test.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2.5.7     | Dragging Movements **(2.2)**                         | Supports           | No draggable UI requires dragging; story swipe gestures have button/arrow alternatives and the hotspot is click/tap ([reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2.5.8     | Target Size (Minimum) **(2.2)**                      | Supports           | Existing viewport tests verify visible links/buttons are at least 64×64 CSS px (>= 24×24 minimum) and the hotspot is 72×72; compact landscape 640×400/667×375 E2E regression asserts minimum target sizes and hotspot dimensions; the scripted route inventory checked all routes. Evidence: [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 3.1.1     | Language of Page                                     | Supports           | `index.html` sets `<html lang="en">`; the scripted route inventory verified `lang="en"` on all routes, and axe checks (`html-has-lang`) cover the same views in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3.1.2     | Language of Parts                                    | Supports           | Story/narration/UI copy is English throughout; the current story content contains no foreign-language passages ([reader-copy.test.ts](../tests/unit/reader-copy.test.ts), content validation).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 3.2.1     | On Focus                                             | Supports           | Focus alone does not trigger navigation, narration, or context changes; controls activate on Enter/Space/click ([reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 3.2.2     | On Input                                             | Supports           | The calm toggle changes presentation state in place without navigation or context change; narration controls update media state only ([reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts), [reader-motion.spec.ts](../tests/e2e/reader-motion.spec.ts), [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 3.2.3     | Consistent Navigation                                | Supports           | Repeated navigation appears in consistent relative order on library/cover/ending (wordmark, grown-ups entry, calm) and story pages (calm, read-aloud controls, Back/Next). F5 accepted the focused story reading-chrome pattern with no grown-ups link on story pages, covered by the compact test "keeps compact landscape calm-toggle semantics and the reading-chrome navigation pattern consistent" in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [grown-ups-view.test.ts](../tests/unit/grown-ups-view.test.ts), and [grown-ups.spec.ts](../tests/e2e/grown-ups.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 3.2.4     | Consistent Identification                            | Supports           | Same controls use consistent labels, icons/text, and roles across routes (Calm mode, Listen/Replay/Sound, Back to library, For grown-ups), asserted by [reader-ui-strings.test.ts](../tests/unit/reader-ui-strings.test.ts), [reader-library-render.test.ts](../tests/unit/reader-library-render.test.ts), and [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 3.2.6     | Consistent Help **(2.2)**                            | Does Not Apply     | No help mechanism (contact/self-help) is presented across multiple pages; the For grown-ups entry is an information link consistently placed where offered (see accepted F5 rationale, [grown-ups.spec.ts](../tests/e2e/grown-ups.spec.ts), [reader-shell.spec.ts](../tests/e2e/reader-shell.spec.ts)). No authentication or forms exist.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 3.3.1     | Error Identification                                 | Does Not Apply     | No user-entered data forms exist; the narration playback error is still surfaced with descriptive text in a `role="status"` message ([audio-ui.test.ts](../tests/unit/audio-ui.test.ts), [reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3.3.2     | Labels or Instructions                               | Does Not Apply     | No form inputs require labels; controls are self-labelled and the narration error instructs "Tap Listen to try again." ([reader-ui-strings.test.ts](../tests/unit/reader-ui-strings.test.ts), [audio-ui.test.ts](../tests/unit/audio-ui.test.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 3.3.3     | Error Suggestion                                     | Does Not Apply     | No form validation errors exist; the narration error still provides the recovery suggestion "Tap Listen to try again." ([audio-ui.test.ts](../tests/unit/audio-ui.test.ts), [reader-narration.spec.ts](../tests/e2e/reader-narration.spec.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 3.3.4     | Error Prevention (Legal, Financial, Data)            | Does Not Apply     | No legal, financial, or user-data transactions or destructive submissions exist in the app; the 13-route inventory in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts) contains no such flow.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 3.3.7     | Redundant Entry **(2.2)**                            | Does Not Apply     | No multi-step forms or data-entry flows exist; reading progress is stored automatically without re-entry ([reader-progress.test.ts](../tests/unit/reader-progress.test.ts)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 3.3.8     | Accessible Authentication (Minimum) **(2.2)**        | Does Not Apply     | No authentication or login exists; content is public and local-only, with no auth route in [reader-routes.test.ts](../tests/unit/reader-routes.test.ts) or the audited views in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 4.1.2     | Name, Role, Value                                    | Supports           | Native buttons/links with accessible names, pressed/disabled/busy states, named groups/regions/navigation (including F3-fixed library/not-found regions), described hotspots, and loading/error narration status roles. axe WCAG 2.2 A/AA tagged checks pass on all routes/states in Chromium, WebKit and Firefox, and role/name/state contracts are asserted in [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts), [reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts), [audio-ui.test.ts](../tests/unit/audio-ui.test.ts), and [motion-ui.test.ts](../tests/unit/motion-ui.test.ts). Real screen-reader spot-check remains in RM-19.                                                                                                                                                                                                                                                                                                                                                                                                         |
| 4.1.3     | Status Messages                                      | Partially Supports | Narration loading and error each render a single polite atomic `role="status"` message (F2 fixed); hotspot updates use a separate polite atomic `aria-live` region without duplicating narration status; unit [audio-ui.test.ts](../tests/unit/audio-ui.test.ts) and E2E [reader-hotspots.spec.ts](../tests/e2e/reader-hotspots.spec.ts) ("activates during narration loading without pausing, restarting or ducking narration") assert the DOM/role contracts, and no other unannounced asynchronous status was found. Gap: real screen-reader announcement behaviour (VoiceOver, NVDA, JAWS, TalkBack) was not executed; RM-19 manual verification remains.                                                                                                                                                                                                                                                                                                                                                                                                                      |

## Verification history

- **Phase 1 baseline:** expanded WCAG 2.2 A/AA axe tags were green across
  Chromium and WebKit in
  [reader-accessibility.spec.ts](../tests/e2e/reader-accessibility.spec.ts),
  [grown-ups.spec.ts](../tests/e2e/grown-ups.spec.ts), and
  [painted-cover.spec.ts](../tests/e2e/painted-cover.spec.ts); the baseline
  audit, scripted manual checks, and F1–F5 record are in
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-1.md`.
- **Phase 2 remediation and regression:** F1, F2, and F3 were resolved in
  application code/styles; F4 and F5 are documented accepted design decisions
  with regression assertions. Phase 2 historically added compact 640×400/320×568
  hotspot/panel-obstruction checks for pages 1–8; current landscape coverage
  uses 640×400/667×375 and the portrait viewports are gate-only. Narration
  loading status semantics, named region landmarks, compact calm-toggle/navigation checks,
  and reflow/text-spacing checks remain committed. Commands, exit codes, and the `pnpm verify`
  result are recorded in
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-2.md`.
- **Phase 3 finalization and full gate:** the conformance record was finalized
  and synced into reader-shell, grown-ups, and README docs
  (docs-only; no in-app accessibility section, runtime dependency, storage
  key, or network call was added). The full gate `pnpm verify:full` — format,
  lint, type/Svelte check, Vitest coverage thresholds, asset/art/content
  validation, docs link check, production build, all Chromium + WebKit E2E
  suites including WCAG 2.2 A/AA axe tags, and the 28 Chromium visual baselines
  — passed; exact sub-command results are recorded in
  `conductor/tracks/20261221-wcag-22-aa-audit/verification/phase-3.md`.
- **Firefox parity and unified manual handoff (2026-12-21, launch-readiness
  hardening):** E2E + axe were extended to Chromium, WebKit and Firefox (548
  passed / 16 skipped / 0 failed; the 8 service-worker/offline/update tests skip
  on WebKit and Firefox and run on Chromium), and runtime performance budgets
  were committed in [performance.md](performance.md). The RM-19 manual handoff
  is consolidated in the single unified runbook [docs/manual-qa.md](manual-qa.md),
  linked from README, deployment and product guidelines; every item is
  `pending — not yet executed`, and this record does not claim real
  assistive-technology, hardware, zoom or real-device verification. The earlier
  Phase 3 record above is preserved as the historical `20261221-wcag-22-aa-audit`
  evidence.
- **Outstanding manual handoff:** the RM-19 checks listed under
  [limitations and manual handoff](#limitations-and-manual-handoff-rm-19)
  remain not yet executed; see the unified [docs/manual-qa.md](manual-qa.md)
  runbook and the handoff summary at
  `conductor/archive/20261221-launch-readiness-hardening/verification/manual-qa-handoff.md`
  (human merge gate; no manual check is marked passed).
