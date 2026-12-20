# Complete the PWA: manifest, icons, precache budget, offline replay, install hint, quiet updates, and CSP headers - Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Complete the production PWA so the whole _Sunny Meadow Race_ experience —
shell, 11 painted WebPs, 32 narration clips, and 13 ambience/music beds — is
available offline after first load, with finalised icons/manifest, a quiet
browser-prompt-driven install control on the Library plus static
Add-to-Home-Screen guidance on `/grown-ups`, a calm waiting-worker refresh
notice, and enforcing CSP/security headers on the static Cloudflare asset host.
Existing reader, motion/calm, narration, hotspot, and offline painted behavior
remain intact.

## Problem / Motivation

The reader shell and painted WebPs are already precached offline, but narration
clips and ambience/music beds stream only on demand, so the read-aloud
experience fails offline. Install and update behavior is minimal or invisible
(silent auto-update can swap versions without warning), the icon/manifest set
has not been audited for install/home-screen completeness, and the deployed
static site has no Content-Security-Policy or security headers. This leaves the
PWA promise and portfolio-quality hardening incomplete before device QA and
showcase packaging.

## Goals & Success Metrics

- **Goal:** After one online load/install, the complete story — including
  narration and audio beds — works offline; install and update affordances are
  quiet, accessible, and predictable; production assets ship with an enforcing
  CSP and standard security headers.
- **Metric:** Production precache contains all 45 audio MP3s, 11 WebPs, shell,
  fonts and icons (70 entries) within a **≤5.5 MiB** total budget; offline
  Playwright verification plays narration and a bed with network disabled
  (Chromium + WebKit where supported); an enforced-CSP production run has zero
  CSP violations; `pnpm verify:full` passes.

## Scope

### In Scope

- Full precache of all 45 committed audio MP3s (32 narration ~1.29 MB + 13
  ambience/music beds ~1.63 MB) alongside the existing shell/font/icon and 11
  painted WebP entries; explicit precache budget and membership guards.
- Offline replay verification for narration and ambience/music beds including
  existing gesture-unlock, Sound preference, ducking, and calm error behavior.
- Manifest/icon audit and completion including a 180×180 `apple-touch-icon`
  linked from `index.html`, icon/manifest validation, and theme/background
  token synchronization.
- Quiet Library install control shown only when `beforeinstallprompt` is
  available, plus static Add-to-Home-Screen guidance on `/grown-ups` for
  browsers without a programmatic prompt (including iOS Safari); no popups, no
  story-page controls, no new storage key.
- Waiting-service-worker update UX: calm dismissible "new version ready —
  Refresh" notice; never auto-reload mid-story; Refresh activates the waiting
  worker and reloads.
- Enforcing Content-Security-Policy plus security headers via static
  `_headers` emitted into `dist/` for Cloudflare Workers static assets
  (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
  `frame-ancestors`/`X-Frame-Options`), with minimal documented allowances.
- Docs, unit/E2E/axe/visual tests, budget checks, and coverage for all changes.

### Out of Scope

- The WCAG 2.2 AA audit/remediation track (RM-17) beyond accessibility of the
  new PWA UI itself.
- Performance/device QA, real iPad/Android testing (RM-19).
- New audio assets, voice re-selection, or narration/bed content changes.
- Backend/accounts, analytics, multi-book catalog management, or new external
  services.
- Cleanup of unrelated stale post-art-approval docs and roadmap/doctor debt
  (handled by a separate fast-track chore).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Workbox precaches the complete app shell, fonts, manifest/icons, all 11 painted WebPs, and all 45 audio MP3s (32 narration + 13 beds) — 70 entries total — with no docs, audition, raw, or review artifacts. | must |
| FR-2 | With network disabled after first production load/install, narration sentence clips and ambience/music beds load and play from precache across the story flow while preserving Sound preference, ducking, pause/stop, and calm error behavior. | must |
| FR-3 | Automated precache guards assert exact required membership (including all audio and painted WebPs), total byte budget, and absence of unwanted files; they fail when audio is omitted or the budget is exceeded. | must |
| FR-4 | Manifest and icon set are audited/completed: installability fields remain valid, an `apple-touch-icon` (180×180) is linked in `index.html`, maskable/any icons validate, and theme/background colors stay synced to tokens. | must |
| FR-5 | Library shows a quiet, accessible Install control only when the browser exposes `beforeinstallprompt`; activation calls the prompt, installation hides it, and dismissal hides it for the session without adding a storage key. Story pages never show it. `/grown-ups` shows static Add-to-Home-Screen guidance (no external links). | must |
| FR-6 | Updates use a waiting-service-worker flow with a calm, accessible, dismissible notice offering a Refresh action; no automatic mid-story reload; Refresh activates the waiting worker and reloads; dismissal keeps the current session working. | must |
| FR-7 | Production build emits `_headers` applying an enforcing CSP and security headers on Cloudflare's static asset host; the app runs under the enforced policy with zero CSP violations in Chromium and WebKit, allowing only minimal documented inline style needs and no `unsafe-eval`. | must |
| FR-8 | Existing PWA/reader behavior is preserved: offline deep links for all 11 painted views, dev-mode no-SW/no-manifest, 100 KB JS / 30 KB CSS gzip caps, existing three storage keys, no new network origins/analytics, and existing reader/motion/audio/hotspot/grown-ups behavior. | must |
| FR-9 | Documentation, tests (unit, E2E, axe, visual), budgets, and coverage (≥80% on new/changed code) are updated; `pnpm check:docs` and `pnpm verify:full` pass. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Total Workbox precache ≤ 5.5 MiB (5,767,168 bytes), with per-file limits respected; audio precaching runs during/after service-worker install without blocking first interaction. |
| NFR-2 | New install/update/guidance UI is keyboard-operable, screen-reader named, ≥64 px targets, AA contrast, calm/reduced-motion friendly, and axe clean (zero serious/critical) in Chromium and WebKit. |
| NFR-3 | CSP is enforcing (`default-src 'self'`), without `unsafe-eval`; any inline style allowance is minimal and documented; fonts, images, audio, service worker, manifest, and app scripts work under the policy; no third-party origins. |
| NFR-4 | Chromium and WebKit production/offline behavior verified where the browser supports service workers/audio cache; capability detection (install prompt) degrades gracefully, including iOS Safari guidance. |
| NFR-5 | No new runtime dependency or storage key is added unless strictly required, exact-pinned, licence-recorded, and documented; no analytics or extra network requests. |
| NFR-6 | Tests are deterministic and maintainable; docs accurately describe precache scope/budget, install/update UX, CSP policy, and deployment header behavior. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Production precache contains all 45 audio MP3s, 11 WebPs, shell/font/icon entries (70 total) and stays ≤5.5 MiB; membership/size guard tests fail on omission or budget breach. | FR-1, FR-3, NFR-1 |
| AC-2 | Offline production E2E with network disabled plays a narration clip and an ambience/music bed and covers all 11 painted deep links and navigation. | FR-2, FR-8 |
| AC-3 | Manifest validates with required icons plus linked 180×180 apple-touch-icon; token sync remains green. | FR-4 |
| AC-4 | Install control tests cover supported prompt event, click calling `prompt()`, `appinstalled` hide, session dismissal with no new storage key, absent control on story pages/unsupported browsers; `/grown-ups` guidance is accessible with no external links. | FR-5, NFR-2 |
| AC-5 | Update notice tests cover waiting-worker detection, calm notice with Refresh/Dismiss, Refresh activating and reloading, dismissal retaining the session, and no automatic reload. | FR-6, NFR-2 |
| AC-6 | `_headers` tests validate the emitted policy/headers; an enforced-CSP production run in Chromium and WebKit reports zero CSP violations and all app features work. | FR-7, NFR-3, NFR-4 |
| AC-7 | Regression gates pass: offline painted deep links, dev no-SW, bundle gzip caps, untouched three storage keys, no new network origins/analytics. | FR-8, NFR-5 |
| AC-8 | Docs, accessibility/axe, visual baselines, and coverage updates pass `pnpm verify:full` (existing tests plus new coverage). | FR-9, NFR-6 |

## Edge Cases

- First visit while offline (no precache yet): existing offline/error handling
  remains calm; no broken install/update UI.
- Service worker update becomes available while user is mid-story, mid-narration,
  or with calm mode on: notice is quiet, does not interrupt playback/focus,
  does not auto-reload, and dismissal keeps current session working.
- Multiple updates or repeated `updatefound` events: only one notice/action.
- Browser lacks `beforeinstallprompt` or user dismisses/installs: no dead button,
  graceful hidden state or static guidance; no storage key added.
- iOS Safari has no programmatic install prompt: `/grown-ups` static guidance
  remains clear and link-free.
- Audio files missing/corrupt or playback blocked: existing calm retryable
  narration error and Sound behavior continue; precache guard catches missing
  committed audio at test time.
- Workbox precache install fails or quota exceeded: app still functions online;
  tests cover budget guard.
- CSP with inline styles (dynamic hotspot coordinates) and service worker
  registration: policy uses only minimal documented allowance; no inline
  script requirement; verified zero violations in both engines.
- Headers on SPA deep links/assets: `_headers` applies site-wide; Cloudflare
  asset serving remains functional; SPA fallback unaffected.
- Phone portrait/clipped UI: new Library/grown-ups/notice elements wrap and do
  not cover critical controls.

## Dependencies

- **Tracks:** `20261215-scaffold-pwa-foundation`,
  `20261215-github-remote-cloudflare-pages`, `20261216-reader-shell`,
  `20261218-production-book-art`, `20261218-audio-sfx-music-ducking`,
  `20261218-grown-ups-panel`, `20261220-painted-book-art-rework` (all complete
  and merged).
- **External:** none; Cloudflare Workers static-assets hosting already exists.
  `sharp` (existing dev dependency) may generate the apple-touch-icon.

## Open Questions & Assumptions

- **Assumption (approved):** Full audio precache is preferred over runtime
  caching, with total precache budget ≤5.5 MiB (current estimate ~5.1 MiB).
- **Assumption (approved):** Update UX uses a waiting service worker with a
  quiet dismissible Refresh notice and never auto-reloads mid-story.
- **Assumption (approved):** Install control appears only on Library when
  `beforeinstallprompt` is available; `/grown-ups` carries static
  Add-to-Home-Screen guidance; no new storage key is introduced.
- **Assumption (approved):** CSP is enforcing via static `_headers`, with
  minimal documented inline-style allowance if required; no `unsafe-eval`.
- **Assumption:** Cloudflare Workers static assets honors `_headers` in the
  asset directory; local tests validate both emitted file and served behavior.
- **Assumption:** Hardware/real-device verification (iPad Safari home-screen
  install, offline audio on device) remains part of RM-19 manual QA; local
  Chromium/WebKit tests cover behavior.

## References

- Product offline/PWA goals and guidelines: `conductor/product.md`,
  `conductor/product-guidelines.md`, `conductor/tech-stack.md`.
- Current PWA/offline and audio contracts: `docs/reader-shell.md`,
  `docs/audio/story-audio.md`, `docs/deployment.md`, `README.md`.
- Existing PWA tests and config: `vite.config.ts`, `tools/assets/manifest.json`,
  `tests/e2e/pwa.spec.ts`, `tests/e2e/deploy-artifacts.spec.ts`.
- Roadmap item: `RM-16`.
