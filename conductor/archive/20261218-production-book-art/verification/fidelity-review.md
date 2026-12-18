# Production book art — per-view fidelity review (Phase 4, P4.T2)

- **Reviewer:** Phase 4 executor (agent review of committed deterministic renders; human final-art approval remains pending at the merge gate — see §5)
- **Date:** 2026-12-18
- **Branch / base:** `t3/production-book-art`, renders generated from the built app at Phase 3 base `37cfe3c` plus the review-render tooling in `a3cd45d`
- **Viewports and engines:** Chromium captures at 1280×800 from the built `dist/` app (review-render tooling); WebKit behaviour is covered by the automated Chromium+WebKit E2E suite in `pnpm verify:full` (Phase 3 gate green, rerun for the final Phase 4 gate), not by additional stills in this record
- **Captures:** `review-renders/` in this directory — 40 PNGs (every production view at rest and calm, Pages 1–8 with activated hotspot in normal and calm, plus the not-found fallback in normal and calm), `contact-sheet.html`, and `contact-sheet.png`
- **Regeneration:** `pnpm build && node tools/assets/render-art-plates.ts --review-renders`
- **Calm-mode captures:** the `*-calm.png` and `*-hotspot-calm-activated.png` files in `review-renders/` (`prefers-reduced-motion: reduce` context; the calm toggle copy reads "Reduced motion from device settings" in the calm captures)
- **Bar:** [fidelity checklist](../../../docs/art/fidelity-checklist.md) dimensions 1–12 and the [style bible](../../../docs/art/style-bible.md) beat maps. Baseline-matching alone was not treated as a fidelity review: every normal-rest render and every normal-activated render was actually inspected full-size, the contact sheet was inspected as a whole, and calm rest/activated renders were inspected in full size for representative views (Library-cover pair, Page 3 activated, Page 8) and against the contact sheet for the rest.

## 1. Cross-cutting findings (all views)

1. **Framing / layers / light.** Every production view renders the seven ordered layers (`sky → far → mid → cast → interactive → foreground → light-atmosphere`) with consistent warm gouache/paper-cut texture, one warm key light (soft sun disc and light shafts visible on Library, Pages 2–7 and End), violet-leaning soft shadows, and no pure black. Pages 1–7 read as bright midday; Page 8 and End shift correctly to golden hour (warm sky, low sun) following the story arc. Foreground foliage frames the edges without covering faces or cues.
2. **Cast consistency.** Tortoise (domed terracotta/ochre plate shell, leaf-green skin, calm smile) and Hare (sand fur, cream belly, pink inner ears, cheerful/grateful expressions, yawning on Page 4, sleepy on Page 5) match the approved models and do not drift between pages. Supporting friends (squirrel, tall and small rabbits, robin, bluebird, butterfly, snail) keep consistent silhouettes and palettes wherever they appear. No shaming, menace or mockery imagery anywhere.
3. **Text pocket.** All copy sits in accessible HTML panels over a quiet sky area at the left of story pages; the SVG art contains no baked story text. Body text renders dark-on-cream at tablet size and is legible in every capture. Token contrast pairs are enforced by `pnpm validate:assets` (wired into `pnpm verify`).
4. **Cues and captions.** On every story page the tap cue is visible at rest as a ring/glow marker anchored to its beat prop (butterfly, signpost/bluebird, daisy patch, oak canopy, snail leaf, bell flower, daisy basket, clover), the caption is visible before any tap, and activation reveals the page-specific production response at the same anchor (fluttering butterfly, bluebird with notes, swaying daisies, drifting oak leaves, peeking snail, bell flower, daisy basket, clover glow). Cue hit targets, safe-zone/alignment rules and accessible names are enforced by the automated E2E/visual suites.
5. **Calm equivalence.** Calm captures keep the identical composition, cast and cue placement with motion held: activated calm responses show the static/held variant (for example the Page 3 calm-activated daisies hold a steady glow instead of swaying) and captions remain visible. No must-pass calm-equivalence failure was found.
6. **Motion quality (stills limitation).** Review renders freeze animation at rest for determinism, so gesture quality itself is assessed from the automated rig/calm suites (single concurrently animated rig group via `data-rig-active`, calm held pose, hidden-tab suspend — Phase 3 E2E green) rather than from these stills. Live motion should be confirmed by the human approver using the PR preview steps in §4.
7. **Performance budgets (Phase 3 measured, enforced by `tests/e2e/deploy-artifacts.spec.ts`).** Per-scene raw SVG ≤ 600 KB, ≤ 1,500 elements, ≤ 6 animated placements, ≤ 1 concurrently animated rig group: Library 19,817 B / 149 el / 1 animated; Cover 144,410 B / 1,115 el / 4; Page 1 138,804 B / 1,067 el / 5; Page 2 153,303 B / 1,209 el / 5; Page 3 174,644 B / 1,338 el / 6 (30 animated rig groups of 36); Page 4 118,617 B / 918 el / 2; Page 5 124,842 B / 972 el / 5; Page 6 145,960 B / 1,138 el / 4; Page 7 160,737 B / 1,247 el / 5; Page 8 131,033 B / 1,025 el / 3; End 138,005 B / 1,088 el / 3. Build: JS 87.53 KB gzip, CSS 6.30 KB gzip, precache exactly 14 entries. No scripts, rasters, external resources or `<text>` in production SVG (validator + E2E enforced).

## 2. Per-view record

| View | Framing / light / layers | Cast / props observed | Cue & response | Calm | Verdict |
| ---- | ------------------------ | --------------------- | -------------- | ---- | ------- |
| Library (`/`) | Warm nook interior, shelf, potted plant framing left, sun disc top-left; cover thumbnail centred on shelf | Cover art on the book: winding path, Tortoise at path start, Hare at right edge of the thumbnail, daisies/buttercup foreground | No tap beat (correct) | Calm capture identical composition | **Approve** |
| Cover (`/stories/tortoise-and-hare`) | Midday meadow, diagonal path, oak right, HTML title panel left | Hare large and cheerful right of panel; bluebird near oak; butterfly top-centre. **Deviation D1:** Tortoise sits behind the HTML title panel at 1280×800 and is not visible on the cover route (visible in the Library thumbnail and on Page 1) | No tap beat (correct) | Calm capture identical composition | **Approve with deviation D1** — human approver to accept panel occlusion or request a nudge |
| Story Page 1 | Midday, path diagonal, oak right, quiet sky pocket behind panel | Tortoise bottom-left (shell and smiling head visible below the panel edge), Hare hopping right of panel with motion trails, robin under oak | Cue ring centre-right at rest; activated butterfly flutters at the anchor; caption "A butterfly flutters by!" visible at rest | Identical composition; calm-activated butterfly held | **Approve** |
| Story Page 2 | Midday, signpost and start garland, oak right | Friends lined along the path (squirrel, tall rabbit, small rabbit, robin by Tortoise), Tortoise centre, Hare right with the signpost post crossing the frame edge of the cast group but face clear | Cue on the signpost board; activated bluebird bobs with music notes; caption "Tweet, tweet! Ready, set, go!" visible at rest | Identical composition; calm bluebird held | **Approve** |
| Story Page 3 | Midday with speed trails/petals, warm sun shafts | Hare zoomed ahead sitting in the oak canopy top-right, Tortoise steady bottom-left (head and shell below panel edge, humming expression), butterfly mid-frame, daisy patch centre | Cue below the daisies; activated daisies sway with petals; caption "The daisies wave hello!" visible at rest | Calm-activated daisies hold a static glow, captions/cue remain | **Approve** |
| Story Page 4 | Dappled oak shade, big oak centre behind panel edge | Yawning Hare bottom-centre below the panel (sleepy face readable), Tortoise walking right, butterfly on path. **Deviation D2 (minor):** the cue glow sits against the panel's right edge over the canopy; the ring and hit target remain fully legible and automated alignment checks pass | Cue in the oak canopy; activated leaves drift at the anchor; caption "Shh... the big oak tree keeps the shade cool and cozy." visible at rest | Identical composition; calm leaves held | **Approve with deviation D2** |
| Story Page 5 | Dappled shade, sun shafts, music notes by Tortoise | Sleepy Hare bottom-left below panel edge, Tortoise calm and steady right (humming), butterfly top-centre | Cue ring on the broad-leaf plant centre; activated snail peeks out inside the ring; caption "Hello, little snail!" visible at rest. The snail itself is revealed by the response, by design | Identical composition; calm snail held in ring | **Approve** |
| Story Page 6 | Bright midday, finish-line garland right | Stretching Hare left below panel edge, squirrel and small rabbit cheering centre, Tortoise near the finish centre-right with robin | Cue at the bell flower by the finish post; activated bell flower blooms in the ring; caption "Ding! The meadow bell rings hello!" visible at rest | Identical composition; calm bell held | **Approve** |
| Story Page 7 | Midday celebration, finish garland, oak right | Tortoise crossed the line centre (face visible right of the tall rabbit), clapping Hare right, friends cheering left (bluebird, squirrel, tall rabbit), robin right | Cue over the daisy basket bottom-centre; activated basket shows its daisy shower at the anchor; caption "Hooray for Tortoise!" visible at rest | Identical composition; calm basket held | **Approve** |
| Story Page 8 | Golden hour, low sun right, warm sky | Hare beaming centre, squirrel right, small rabbit left. **Deviation D3:** Tortoise is mostly behind the HTML panel at 1280×800 — shell and the side of the head (with robin) peek out at the panel's lower-right edge; the pair's shared-clover beat still reads through Hare, the clover cue and the caption | Cue at the clover bottom-centre (anchor inside the safe zone); activated clover glows; caption "Sweet clover and a new friend." visible at rest | Identical composition (inspected full-size) | **Approve with deviation D3** — human approver to accept or request a nudge |
| End (`/end`) | Golden hour, low sun right, quiet sky behind moral panel | Hare peeking at the panel's right edge, squirrel and tall rabbit walking right. **Deviation D4:** Tortoise is occluded by the HTML panel at 1280×800 and not visible on the End route, although the closing copy names both friends walking home together | No tap beat (correct); moral callout and Read again actions clear of faces | Calm capture identical composition | **Approve with deviation D4** — human approver to accept or request a nudge |
| Not found (fallback, `/stories/tortoise-and-hare/page-9`) | Simple shelf scene, no production scene | Typographic HTML panel ("That page is not on the shelf") with Back to library and calm toggle; no placeholder cast and no hidden content | No cue (correct for a fallback) | Calm capture identical | **Approve** (fallback as specified; not a production scene) |

Panel-adjacent cast note (Pages 1, 3, 5, 6): leads positioned along the path pass behind the HTML panel's lower edge at 1280×800 by composition design; faces remain visible below the panel in each inspected capture, so these are recorded as observations, not deviations.

## 3. Dimension summary (checklist §2)

| # | Dimension | Result |
| - | --------- | ------ |
| 1 | Silhouette/readability | Pass, with D1/D3/D4 panel occlusions recorded for the human approver |
| 2 | Character consistency | Pass |
| 3 | Line/shape/texture | Pass |
| 4 | Palette/light/contrast | Pass (token pairs enforced by `pnpm validate:assets`) |
| 5 | Depth/occlusion/bleed | Pass, with D2 cue-at-panel-edge noted |
| 6 | Composition/safe zones | Pass |
| 7 | Motion & calm equivalence | Pass on calm stills + automated rig/calm evidence; live gesture quality left to human preview (§4) |
| 8 | Tap-cue visibility/response | Pass on all eight pages (rest and activated, normal and calm) |
| 9 | Accessibility | Pass on inspection (legible panels, visible captions, ≥64 px targets enforced by E2E; axe zero serious/critical in the full gate) |
| 10 | Performance/budgets | Pass (measured budgets in §1.7) |
| 11 | Originality/provenance | Pass (original kit compositions; no external resources in renders) |
| 12 | Documentation/consistency | Pass subject to the Phase 4 docs sync (P4.T3/P4.T4) landing with this record |

No must-pass blocker was found: contrast pairs pass the validator, every cue is visible, ≥ 64 px, captioned and accessible; calm equivalents exist for every animated/activated capture; there are no scripts, external requests or rasters in production art; captions carry meaning without colour or sound; evidence for every view is attached in `review-renders/`.

## 4. PR preview steps for the human approver

1. On the pull request for this track, open the committed renders under `conductor/archive/20261218-production-book-art/verification/review-renders/` — start with `contact-sheet.png` (or open `contact-sheet.html` from a checkout for full-size linked thumbnails), then open the per-view PNGs. Normal-rest and activated pages were the primary inspection set for this record.
2. For live motion and interaction, run from a clean checkout of the PR branch:

   ```bash
   pnpm install
   pnpm build
   pnpm exec vite preview --host 127.0.0.1 --port 4173
   ```

   Then open <http://127.0.0.1:4173/> and walk Library → Cover → Pages 1–8 → End, tapping each page's cue, and repeat with calm mode on (toggle, or OS reduced-motion). The not-found fallback is at <http://127.0.0.1:4173/stories/tortoise-and-hare/page-9>.
3. To regenerate the review artifacts deterministically (for example after an art nudge): `pnpm build && node tools/assets/render-art-plates.ts --review-renders`, then re-inspect the updated PNGs. Regenerated files must stay out of `dist/`/precache (they are written under track verification only).

## 5. Approval status

- Agent fidelity verdict: **Approve with documented deviations D1–D4** (all panel-occlusion notes at 1280×800 for the human approver to accept or send back for a nudge; none is a must-pass blocker).
- **Final art approval: pending human approval at the merge gate.** This track must not merge until a human explicitly approves the final art. Narration voice approval likewise remains pending human listening and is unchanged by this track.
