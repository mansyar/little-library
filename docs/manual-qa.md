# Manual QA runbook

**Status: all manual checks are `pending — not yet executed`.** No item in this runbook has
been executed, passed or waived. Automation (`pnpm verify`, `pnpm verify:full`, CI)
covers the scripted browser checks, but it does **not** replace real-device,
real-assistive-technology or hardware checks. This runbook is the single unified
manual QA handoff for real iPad Safari, Android Chrome, real AT/hardware, zoom/text
size, audio listening and reduced-motion checks.

**Human sign-off / merge gate:** A human tester must execute each item, record the
evidence and sign off below before launch. Until then every item stays
`pending — not yet executed`. The track can complete and reach `awaiting-merge` with
these manual results still pending; the PR/merge note must surface this gate explicitly
and **must not claim any manual check passed**; the canonical handoff summary is recorded at
`conductor/archive/20261221-launch-readiness-hardening/verification/manual-qa-handoff.md`.
The automated accessibility record is in [docs/accessibility.md](./accessibility.md);
its RM-19 limitations map onto the items below. The deployment runbook is in
[docs/deployment.md](./deployment.md), and narration/SFX listening approvals are also
still pending ([narration voice](./audio/narration.md),
[story audio listening review](./audio/listening-review.md)).

## How to use this runbook

1. Use the **built production preview** (`pnpm build` then `pnpm preview`, or a deployed
   PR preview/production URL) on the target device/browser. Note the build commit and URL
   in the evidence.
2. For each item, record: **date**, **tester**, **device / OS / browser / AT version**,
   **result** and **notes / artifact link** (screenshots, screen recordings, logs).
3. Result values: `pending — not yet executed`, `pass`, `fail`, or `blocked`. Only a
   human tester changes an item from `pending — not yet executed`; a failure needs a
   linked issue/notes and re-test. Never mark an unexecuted item as `pass` or `N/A`.
4. Attach artifacts under `.conductor/evidence/manual-qa/` (gitignored) or link the
   artifact in the PR/verification notes; do not commit large media unless asked.
5. Update the sign-off table only after all items in a group are executed or explicitly
   deferred by a human decision.

## Pending item summary

| ID    | Item                                      | Device / AT                        | Status                     |
| ----- | ----------------------------------------- | ---------------------------------- | -------------------------- |
| QA-01 | iPad Safari (real device)                 | iPad + Safari (iPadOS)             | pending — not yet executed |
| QA-02 | Android Chrome (real device)              | Android phone/tablet + Chrome      | pending — not yet executed |
| QA-03 | VoiceOver                                 | macOS + Safari; iOS + Safari       | pending — not yet executed |
| QA-04 | NVDA                                      | Windows + Firefox/Chrome           | pending — not yet executed |
| QA-05 | JAWS                                      | Windows + Chrome/Edge              | pending — not yet executed |
| QA-06 | TalkBack                                  | Android + Chrome                   | pending — not yet executed |
| QA-07 | Keyboard / switch / touch navigation      | Desktop keyboard; switch; touch    | pending — not yet executed |
| QA-08 | 200% and 400% zoom + OS/browser text size | Desktop browser + OS text settings | pending — not yet executed |
| QA-09 | Hardware audio / pronunciation / ducking  | Real speaker + headphones          | pending — not yet executed |
| QA-10 | Reduced motion / calm mode                | OS reduced-motion + in-app toggle  | pending — not yet executed |

---

## QA-01 — iPad Safari (real iPad)

**Preconditions / device / AT:** Physical iPad (landscape required reading orientation; note model and
iPadOS version), Safari, built preview or production URL on the local network/HTTPS.
Clean or documented Safari state; note whether installed to Home Screen. No assistive
technology required for this item (VoiceOver is QA-03).

**Numbered steps:**

1. Open the URL in iPad Safari, rotate to **landscape tablet**, and confirm the library
   entry screen renders without clipping, overlap or console errors.
2. Check **safe areas** (notch/home-indicator and rounded corners): in landscape, the top
   bar, calm toggle, `For grown-ups` link, reading panel, Back/Next controls and hotspot
   cue stay inside visible, tappable areas. Rotate to portrait and confirm every route
   shows the calm rotate-to-landscape gate (no clipped gate, no horizontal scroll), the
   underlying reader is inert/unfocusable, narration pauses, and rotating back restores
   route, progress, calm/sound preferences, hotspot response and narration position without
   a reload (playback remains under the explicit Listen control).
3. Open a story with **touch** (`Open` / `Start story`), turn pages with **tap and
   horizontal swipe** (swipe left = Next, swipe right = Back); confirm swipes starting
   on buttons/panels do not navigate and vertical scrolling is not hijacked.
4. Tap each Story Page hotspot and confirm the cue is visible on page open, the response
   is repeatable with no fail state, captions are readable and the hotspot target is
   comfortable to tap (≥64 px).
5. Use **PWA install**: add Little Library to the Home Screen (Share → Add to Home
   Screen), launch it from the icon, and confirm standalone display and the library
   screen load.
6. Put the device in **offline/airplane mode** after first load and replay library →
   cover → Story Pages 1–8 → end, a painted deep link, and a refresh; confirm narration
   and ambience/music load from precache where supported.
7. Test **PWA update**: with a waiting service-worker update (or a fresh deploy), confirm
   the calm `App update` notice shows `Refresh` and `Dismiss`, never auto-reloads
   mid-story, and `Refresh` reloads once while `Dismiss` keeps the session working.
8. Confirm **audio unlock after a gesture**: nothing plays on load; tapping `Start story`
   or `Listen` unlocks narration/audio within the gesture; cover and end require an
   explicit Listen tap; Sound off silences everything; hidden-tab switch pauses audio.
9. Open the screen with the iPad's **muted/silent switch** in both positions and note
   whether audio plays; record the behaviour in notes.
10. Check **recovery states**: simulate a slow/failed image (network throttling or blocked
    WebP) and confirm the polite loading status, token fallback, "Picture unavailable. Try
    again or keep reading." message and `Retry` recovery; confirm an unexpected render error
    would show the focused fallback with `Reload` and `Back to library`; confirm no audio
    or next-page prefetch request fires before a gesture, and after `Start story` the next
    painted WebP and first narration clip warm quietly without blocking reading.

**Expected pass criteria:** All views fit the landscape tablet safe area and portrait shows
the calm rotate gate with state preserved; touch targets and swipe/Back/Next work as
specified; PWA installs and launches standalone; offline replay and deep links work after
first load; update notice behaves calmly and never auto-reloads mid-story; audio unlocks
only after gesture and stops when off/hidden; loading/retry and error-boundary recovery are
usable and prefetch never fires before a gesture.

**Evidence:** Date: ____ · Tester: ____ · Device/iPadOS/Safari version: ____ ·
Installed (Home Screen yes/no): ____ · Result (pending — not yet executed): ____ ·
Notes / artifact link (screenshots, screen recording, console log): ____

---

## QA-02 — Android Chrome (real device)

**Preconditions / device / AT:** Physical Android phone or tablet (note model, Android
version, Chrome version), built preview or production URL over HTTPS. Clean or documented
Chrome profile; note installed/standalone or browser tab.

**Numbered steps:**

1. Open the URL in Android Chrome in portrait; confirm every route shows the calm
   rotate-to-landscape gate with no horizontal scroll and no portrait reading layout.
   Rotate to landscape and confirm the library, cover, Story Pages 1–8, end and
   `/grown-ups` lay out cleanly on the compact phone landscape screen (and tablet landscape
   if applicable) without clipping or horizontal scroll; check the compact landscape
   layout and state preservation across rotation.
2. Navigate with **touch**: tap Open/Start story/Back/Next and horizontal swipes;
   confirm panels/controls are reachable and the hotspot target is comfortably tappable.
3. Exercise **PWA install** (Chrome menu → Install app / Add to Home screen): confirm the
   Library `Install app` control appears only when the browser offers installation, the
   install prompt works, and the installed app launches standalone.
4. Go **offline** (airplane mode) after first load and replay library → cover → Story
   Pages 1–8 → end, deep link and reload; confirm painted WebPs, narration and
   ambience/music load offline where supported.
5. Trigger/observe a **PWA update** scenario (new deploy or waiting worker): confirm the
   calm `App update` notice with `Refresh`/`Dismiss`, no auto-reload mid-story, and
   single reload on Refresh.
6. Confirm **audio gesture unlock**: no audio before first gesture; `Start story` or
   `Listen` unlocks narration; story audio follows Sound, pauses when the tab is hidden
   and stops on navigation; note any Chrome autoplay/silent-mode behaviour.
7. Check the Android hardware/gesture **Back** button/gesture retraces routes cleanly and
   does not trap the reader.
8. Check a **failed painted image** shows the polite status/fallback and `Retry` recovery;
   confirm no audio or prefetch before the first gesture, and confirm next-page prefetch
   stays quiet and non-blocking after `Start story`.

**Expected pass criteria:** Portrait shows the rotate gate; landscape layout is usable and
free of clipping/horizontal scroll on the device with state preserved across rotation;
touch and system Back navigation work; install/standalone launch succeeds when offered;
offline replay and deep links work after first load; update notice is calm and correct;
audio unlocks only after gesture and respects Sound/hidden-tab/navigation rules; loading
and retry recovery are usable and prefetch stays post-gesture.

**Evidence:** Date: ____ · Tester: ____ · Device/Android/Chrome version: ____ ·
Installed or browser tab: ____ · Result (pending — not yet executed): ____ ·
Notes / artifact link: ____

---

## QA-03 — VoiceOver (macOS and iOS)

**Preconditions / device / AT:** macOS with Safari + VoiceOver (`Cmd+F5`), and/or
iPhone/iPad with Safari + VoiceOver; note OS and browser versions. Built preview or
production URL; built production preview is preferred on macOS. Audio available for
narration playback checks.

**Numbered steps:**

1. Turn on VoiceOver and load the library. Move through the page with the screen-reader
   navigation (VO+arrow / rotor / swipe on iOS) and confirm **reading order** matches the
   visual order and landmarks/headings are announced.
2. Check **names, roles and states** on Library, Cover, all story pages, End,
   `/grown-ups` and not-found: `Calm mode` toggle (pressed/not pressed and forced-by-OS
   explanation), `For grown-ups`, `Start story`, `Continue reading`, `Back`, `Next`,
   `Read again`, `Listen`/`Pause`/`Resume`, `Replay`, `Sound On`/`Sound Off`, hotspots.
3. Activate narration (`Start story` or `Listen`) and a hotspot; confirm **narration
   loading/error status** and **hotspot live-region feedback** are announced politely and
   do not steal or duplicate each other; confirm the active read-along word is
   understandable and does not flood announcements.
4. Operate the reader with the screen reader alone: change pages with the controls and
   story keyboard arrows where supported, toggle Calm mode, toggle Sound, replay, and
   activate a hotspot; confirm focus moves sensibly after navigation (`#reader-main`), is
   never lost, and visible/announced states stay in sync.
5. On iOS Safari + VoiceOver, repeat the core journey (library → cover → story pages →
   end), swipe/tap operation, hotspot activation and audio unlock after gesture.
6. Open `/grown-ups`, confirm the credits, narration disclosure, illustration provenance,
   privacy note and licence ledger read in order with no unlabelled controls or external
   links.

**Expected pass criteria:** Reading order is logical; every control and region has a
clear accessible name, role and state; live regions announce narration and hotspot
updates appropriately; the reader is operable with VoiceOver on macOS and iOS; no
unlabelled or unreachable interactive controls; focus and state stay coherent.

**Evidence:** Date: ____ · Tester: ____ · Device/OS/Browser/VoiceOver version: ____ ·
Result (pending — not yet executed): ____ · Notes / artifact link (screen-reader
transcripts/recordings): ____

---

## QA-04 — NVDA (Windows)

**Preconditions / device / AT:** Windows desktop with NVDA (latest stable; note version)
and Chrome or Firefox (note browser/version). Built production preview served locally
(and/or deployed URL); keyboard available; audio on.

**Numbered steps:**

1. Start NVDA and load the library; use browse mode and Tab navigation to confirm
   **reading order**, landmarks/headings, skip-free flow and no unexpected announcements.
2. Inspect **names, roles and states** for the top bar, Calm mode, Grown-ups link, story
   cards/Open, Start story, Continue reading, story page controls and narration controls;
   press `Enter`/`Space` on buttons and confirm state changes (pressed/Sound on/off,
   disabled/busy) are announced.
3. Start narration and activate a hotspot; confirm the polite narration status and
   hotspot live status are announced distinctly, and read-along updates do not overwhelm
   speech.
4. Complete the reader journey with the keyboard + NVDA: library → cover → Story Pages
   1–8 → end, Back/Next, arrows, Calm mode toggle, Sound toggle, Read again, `/grown-ups`.
5. Refresh or deep-link to a story page with NVDA running and confirm the page title,
   heading and focus are sensible; confirm no console errors.
6. Record any NVDA speech-viewer/transcript excerpts for issues or confirmations.

**Expected pass criteria:** NVDA announces readable reading order and correct names,
roles and states; live regions behave politely; the full reader journey is operable with
keyboard + NVDA; no unlabelled controls, focus traps or unexpected page changes.

**Evidence:** Date: ____ · Tester: ____ · Device/Windows/Browser/NVDA version: ____ ·
Result (pending — not yet executed): ____ · Notes / artifact link (speech viewer log or
recording): ____

---

## QA-05 — JAWS (Windows)

**Preconditions / device / AT:** Windows desktop with JAWS (note version) and Chrome or
Edge (note browser/version). Built production preview served locally (and/or deployed
URL); keyboard available; audio on.

**Numbered steps:**

1. Start JAWS and load the library; use virtual cursor and Tab to check **reading
   order**, headings/landmarks, form-control/button mode and no missing labels.
2. Inspect **names, roles and states** across the routes (same controls as QA-04);
   toggle Calm mode and Sound, verify pressed/disabled/busy announcements.
3. Play narration and activate a hotspot; confirm narration status and hotspot live
   status announce without overlapping or repeating excessively, and the read-along
   highlight has an understandable non-visual cue.
4. Complete the reader journey with keyboard + JAWS: library → cover → Story Pages 1–8
   → end → `/grown-ups`; confirm focus lands on `#reader-main` after navigation and
   Back/Forward behave.
5. Note any JAWS-specific verbosity or mode-switch issues and capture the speech history
   or screen recording.

**Expected pass criteria:** JAWS exposes correct names, roles and states; reading order
and navigation are coherent; live regions are polite and non-duplicative; the full
reader journey is operable with keyboard + JAWS; no unlabelled controls or traps.

**Evidence:** Date: ____ · Tester: ____ · Device/Windows/Browser/JAWS version: ____ ·
Result (pending — not yet executed): ____ · Notes / artifact link (speech history or
recording): ____

---

## QA-06 — TalkBack (Android)

**Preconditions / device / AT:** Physical Android device (note model, Android version),
Chrome (note version) and TalkBack enabled; built preview or production URL. Audio on.

**Numbered steps:**

1. Enable TalkBack, open the URL in Chrome, and swipe through the library; confirm
   **reading order**, headings/landmarks and that decorative art is not announced.
2. Check **names, roles and states** across Library, Cover, Story Pages 1–8, End and
   `/grown-ups`: Calm mode, Grown-ups link, Open, Start story, Continue reading, Back,
   Next, Listen/Pause/Resume, Replay, Sound, hotspots.
3. Start narration and activate a hotspot; confirm narration status and hotspot live
   status announce politely and distinctly; check read-along and page-change focus
   behaviour.
4. Navigate the reader with double-tap/actions and story controls; check Back/Forward
   gestures and that controls meet comfortable touch target sizes.
5. Test audio unlock after gesture on Android (Start story/Listen), Sound off and hidden
   tab/app switch; note any Chrome/TalkBack interaction.

**Expected pass criteria:** TalkBack reading order and labels are clear; names, roles and
states are exposed; live regions are polite; the reader is operable with TalkBack swipe
and double-tap; focus and states stay in sync.

**Evidence:** Date: ____ · Tester: ____ · Device/Android/Chrome/TalkBack version: ____ ·
Result (pending — not yet executed): ____ · Notes / artifact link (screen recording or
transcript): ____

---

## QA-07 — Keyboard / switch / touch navigation

**Preconditions / device / AT:** Desktop browser (built production preview; note OS,
browser/version), physical keyboard, a switch-access or switch-simulation method
documented by the tester (or state if none is available), and a touch device (or touch
emulation noted as such). Do not mark switch checks passed without an actual switch
method; record if unavailable.

**Numbered steps:**

1. From the library, press `Tab` repeatedly and record the **focus order** on every
   view; confirm it follows visual order and every interactive control receives
   **visible focus** (clear outline, never clipped/obscured).
2. Operate the reader with the keyboard only: `Enter`/`Space` on library cards, `Start
   story`, `Continue reading`, `Back`, `Next`, `Read again`, Listen/Pause/Resume, Replay,
   Sound, Calm mode, Grown-ups, hotspots; on story pages use `ArrowLeft` = Back and
   `ArrowRight` = Next; confirm modifiers and editable fields are ignored and no control
   is a keyboard trap.
3. Confirm `Enter`/`Space`/touch activation of each **hotspot** works once, leaves focus
   on the button and is repeatable; confirm swipes/touch on story stages work without
   hijacking vertical scroll or activating controls.
4. With a **switch** (or documented switch access method), scan through controls and
   activate the key flow (Start story, Next, Sound, Calm mode, hotspot); record the
   method/version. If no switch hardware/software is available, record result as
   `blocked` with notes instead of claiming a pass.
5. Measure or inspect **target sizes**: confirm primary controls (Back/Next, Start story,
   Listen/Pause/Replay, Sound, Calm mode, Grown-ups, Open, Read again) are at least
   **64 px** and the hotspot button meets its ≥72 px projected target where applicable;
   note any target that is smaller or obscured.
6. Confirm `Escape` closes any transient UI where present and browser Back/Forward
   return through visited routes without focus loss (`#reader-main`).

**Expected pass criteria:** Focus order is logical and visible; all controls are operable
by keyboard and switch (or switch check recorded blocked with reason); arrows/Enter/
Escape/Back/Next behave as specified; hotspots are reachable and repeatable; touch
gestures are not hijacked; targets meet the 64 px minimum.

**Evidence:** Date: ____ · Tester: ____ · Device/OS/Browser version: ____ · Switch
method/version: ____ · Result (pending — not yet executed): ____ · Notes / artifact
link (focus-order list, screenshots): ____

---

## QA-08 — 200% and 400% zoom and OS/browser text size

**Preconditions / device / AT:** Desktop browser (note OS, browser/version) on the built
production preview; ability to set browser zoom and OS/browser text size; and a way to
apply WCAG text-spacing overrides (user stylesheet or bookmarklet). This item extends
the automated compact-viewport/reflow checks documented in
[docs/accessibility.md](./accessibility.md) to real browser zoom and OS text size.

**Numbered steps:**

1. At **200% browser zoom** (equivalent to `640×400` on a `1280×800` reference), visit
   library, cover, all eight story pages, end, `/grown-ups` and not-found. Confirm
   **reflow**: content stacks, no clipped text/controls, **no horizontal scrolling**, and
   all controls remain reachable and readable.
2. At **400% browser zoom** (equivalent to `320×200` reference), repeat the route sweep
   for reflow, hotspot stacking and keyboard reachability; confirm panels, captions and
   Back/Next remain usable and nothing is clipped.
3. Increase **OS/browser text size** (and/or minimum font size) to the largest supported
   setting and repeat library, a story page and `/grown-ups`; confirm text does not
   overlap controls or get cut off, and line height remains readable.
4. Apply **WCAG text-spacing overrides** (line height 1.5, paragraph spacing 2×, letter
   spacing 0.12em, word spacing 0.16em) and repeat a story page and `/grown-ups`;
   confirm no loss of content or controls.
5. At each zoom level, tab to a control and confirm focus is visible and the focused
   element is not obscured; verify the hotspot stacks below the story panel when space is
   tight and remains keyboard reachable (accepted decision F1/F4 context in
   [docs/accessibility.md](./accessibility.md)).

**Expected pass criteria:** At 200% and 400% zoom and enlarged text size every route
reflows without clipping or horizontal scroll; text spacing overrides cause no content
loss; controls remain visible, focusable and ≥64 px where applicable; hotspots stack and
stay reachable; no console errors.

**Evidence:** Date: ____ · Tester: ____ · Device/OS/Browser version: ____ · Zoom/text
settings tested: ____ · Result (pending — not yet executed): ____ · Notes / artifact
link (screenshots at 200%/400%/text-spacing): ____

---

## QA-09 — Hardware audio / pronunciation / ducking

**Preconditions / device / AT:** Target device(s) with a **real speaker** and
**headphones** (wired or Bluetooth), built production preview or production URL; note
device, OS, browser and volume settings. Use the committed narration and beds (default
provisional `af_heart`; see [narration audio](./audio/narration.md) and
[story audio](./audio/story-audio.md)). This item checks hardware audio behaviour and
the listening/pronunciation gate; it does not by itself approve the narration voice or
SFX/music mix (those approvals remain explicitly pending).

**Numbered steps:**

1. Load the cover with Sound on: confirm **nothing plays before a gesture**. Tap
   `Start story` (or `Listen`) and confirm narration/audio **unlocks within the gesture**
   on the first attempt; repeat after a fresh reload.
2. Play through cover, Story Pages 1–8 and end on the device speaker, then again on
   headphones. Confirm narration is clear, every sentence is audible in order, the
   read-along highlight tracks speech, and the end/cover narrator does not auto-play.
3. Toggle **ambience/music beds** with narration: confirm beds sit gently underneath,
   **duck under narration**, and restore gently when narration pauses, ends or stops.
   Check loop seams (play a looping bed across at least two cycles) and that nothing
   sounds startling, racing or like a fanfare.
4. Activate each Story Page **hotspot** with Sound on: confirm the tap sound plays,
   never interrupts/restarts/ducks narration, and matches the page mood; repeat with
   Sound off and confirm silence.
5. Toggle **Sound off**: confirm narration, beds and tap sounds stop together and nothing
   restarts on unmute/reload. Hide/switch tabs and confirm audio pauses; return and
   confirm behaviour matches the spec (bed resumes, narration stays paused).
6. Listen for **pronunciation/voice quality** of story words and names across all
   pages; write down any mispronounced words, clipping, distortion, volume imbalance or
   loudness issues, and note the default `af_heart` voice against the audition samples.
7. Record whether the chosen narration voice and SFX/music mix should be approved or
   revised; remember those approval decisions are recorded separately and remain
   pending until a human records them.

**Expected pass criteria:** Audio unlocks only after a gesture and works on real speaker
and headphones; narration/beds/tap sounds follow Sound; ducking/restoration is clearly
audible; hidden-tab and stop rules hold; tap sounds never interrupt narration; no
startling or broken sounds; pronunciation issues are recorded for the pending voice
decision.

**Evidence:** Date: ____ · Tester: ____ · Device/OS/Browser version: ____ ·
Speaker/headphones used: ____ · Result (pending — not yet executed): ____ · Notes /
artifact link (pronunciation list, recordings): ____

---

## QA-10 — Reduced motion / calm mode

**Preconditions / device / AT:** Real device or desktop browser (note OS, browser,
version) with access to the OS **reduce motion** setting and the in-app **Calm mode**
toggle; built production preview or production URL. Preconditions: start with OS
reduced-motion **off** and in-app Calm **off**, then change each. Observe painted stages
(library, cover, Story Pages 1–8, end), overlays, page transitions, pointer parallax
(fine pointer) and hotspot responses. The automated calm/reduced-motion coverage is in
[docs/accessibility.md](./accessibility.md) and `tests/e2e/reader-motion.spec.ts`.

**Numbered steps:**

1. With OS reduced-motion off and in-app Calm off, confirm gentle painted motion is
   visible (overscan drift, decorative overlays, fine-pointer parallax where applicable)
   and page transitions play; confirm hotspot responses animate.
2. Turn on the **in-app Calm mode** toggle on each view; confirm painted drift, pointer
   parallax, overlays and page transitions **freeze or become immediate/short opacity**,
   transforms clear, the toggle shows pressed state, and no interactive control jumps.
3. Activate a hotspot in Calm mode: confirm the calm equivalent (steady cue glow,
   single gentle fade, held pose or static notes/sparkles) plays, the caption stays
   visible and the cue remains discoverable; toggle Calm mid-response and confirm no
   auto-replay/stale callback.
4. Turn in-app Calm off, then enable **OS reduced-motion**; reload and confirm Calm is
   **forced by the OS** (`Reduced motion from device settings` visible, toggle reflects
   forced state) and all painted/overlay motion is frozen; change the OS setting live and
   confirm the app updates without reload.
5. On a real tablet/device, repeat the painted story page checks, confirm no flashing,
   strobing, rapid zoom or camera shake, and that reading, narration and hotspots work
   with all motion frozen.
6. Restore both settings to their original values and note the observed behaviour.

**Expected pass criteria:** Both in-app Calm and OS reduced-motion freeze all painted and
overlay motion with no control jump; calm hotspot equivalents are complete and cues stay
discoverable; forced-by-OS state is clearly indicated; live OS changes apply; the story
remains fully readable/playable in calm mode; no discomfort-inducing motion.

**Evidence:** Date: ____ · Tester: ____ · Device/OS/Browser version: ____ · Motion
settings tested: ____ · Result (pending — not yet executed): ____ · Notes / artifact
link (screenshots/recordings before/after): ____

---

## Sign-off table

All items are **pending — not yet executed** until a human tester records a result.
No manual QA has been executed by this track's automated phases.

| Item  | Group                        | Tester | Date | Result                     | Notes / artifact link |
| ----- | ---------------------------- | ------ | ---- | -------------------------- | --------------------- |
| QA-01 | iPad Safari                  | —      | —    | pending — not yet executed | —                     |
| QA-02 | Android Chrome               | —      | —    | pending — not yet executed | —                     |
| QA-03 | VoiceOver                    | —      | —    | pending — not yet executed | —                     |
| QA-04 | NVDA                         | —      | —    | pending — not yet executed | —                     |
| QA-05 | JAWS                         | —      | —    | pending — not yet executed | —                     |
| QA-06 | TalkBack                     | —      | —    | pending — not yet executed | —                     |
| QA-07 | Keyboard / switch / touch    | —      | —    | pending — not yet executed | —                     |
| QA-08 | Zoom / text size / reflow    | —      | —    | pending — not yet executed | —                     |
| QA-09 | Hardware audio/pronunciation | —      | —    | pending — not yet executed | —                     |
| QA-10 | Reduced motion / calm mode   | —      | —    | pending — not yet executed | —                     |

**Human sign-off / merge gate:** Human QA lead: ____________________ · Date:
____________ · Decision (approve to merge with manual results recorded / hold): ____.
Until this sign-off is complete, the PR/merge note must state that manual QA is
**pending — not yet executed** and must not claim a pass. Separate pending approvals:
narration voice listening ([docs/audio/narration.md](./audio/narration.md)) and
SFX/music listening ([docs/audio/listening-review.md](./audio/listening-review.md)).
