# Project Workflow

Little Library is a static, tablet-landscape-first painted/hybrid storybook PWA. This workflow keeps the inner loop fast while protecting the craft bar: every phase passes a quick deterministic gate, and every UI, scene, audio or asset phase also passes the full browser, accessibility and visual-frame gate before its PR opens.

## Guiding Principles

1. **The plan is the source of truth.** Every phase, task, result, checkpoint, and evidence link lives in `plan.md`.
2. **The tech stack is deliberate.** A change to the stack is recorded in `tech-stack.md` before the implementation depends on it.
3. **Verification is agent-executed.** The phase subagent runs the configured checks and writes evidence. The user is not asked to manually verify routine work.
4. **Evidence over assertion.** A phase is complete only when the configured checks pass and the evidence file exists.
5. **No silent debt.** A finding is fixed, explicitly accepted with a reason, or tracked as an issue. It is never quietly ignored.
6. **Stay inside the phase contract.** `Touches` defines the expected blast radius. A required deviation is allowed, recorded, and reviewed.
7. **Non-interactive and CI-aware.** Prefer commands that terminate. Use `CI=true` where the ecosystem supports it, and never leave a watch process running at the end of a step.

## Workflow Config

```yaml
project:
  type: "static-spa-pwa"
  languages: ["TypeScript", "Svelte", "HTML/CSS", "Python"]
commands:
  setup: "pnpm install"
  dev: "pnpm dev"
  test: "pnpm test"
  coverage: "pnpm test:coverage"
  lint: "pnpm lint"
  format: "pnpm format:check"
  typecheck: "pnpm check"
  validate_content: "pnpm validate:content"
  check_docs: "pnpm check:docs"
  build: "pnpm build"
  verify_phase: "pnpm verify"
  test_perf: "pnpm test:perf"
  verify_full: "pnpm verify:full"
coverage:
  gate: 80
  scope: "new-code"
verification:
  layers: ["static", "unit", "asset", "content", "docs", "e2e", "a11y", "performance", "visual"]
  retry: 2
  manual_exceptions: ["real iPad Safari QA", "Android Chrome real-device QA", "real AT/hardware and zoom manual QA (docs/manual-qa.md)", "Cloudflare Workers Builds project/domain dashboard setup", "narration voice approval", "SFX/music listening approval"]
git:
  base_branch: "main"
  fetch: true
  commit_style: "conventional"
  task_commits: true
  phase_squash: true
review:
  strict: false
  issues:
    enabled: true
    auto_create: true
    min_severity: "medium"
    group_low: true
    labels: ["tech-debt", "conductor"]
pr:
  enabled: true
  tool: "gh"
  base: "main"
  media: "always"
  watch_ci: false
  watch_timeout_minutes: 15
  merge_method: "merge"
agents:
  phase: "inherit"
  reviewer: "antigravity:gemini-4-neon"
tower:
  enabled: true
  max_parallel: 3
  report_mode: "queue"
  impl_model: "inherit"
```

## Development Commands

> **Command contract.** The repository is pre-scaffold at setup time. These pnpm scripts are the agreed interface; the first scaffolding track must wire them into `package.json` exactly as named. Until a script exists, a phase that needs it reports the gap rather than improvising a substitute.

### Setup

```bash
pnpm install
```

Python narration tooling lives in `tools/narrate/` with its own local virtual environment. It is build-time only and is never required for app development, `pnpm verify`, or `pnpm verify:full`. Narration audio and timing manifests are committed outputs.

### Daily Development

```bash
# Start the app (Vite + HMR)
pnpm dev

# Fast unit-test watch loop
pnpm test:watch

# Run unit tests once
pnpm test

# Run coverage with the 80% changed-code gate
pnpm test:coverage

# Lint, format check / apply, typecheck
pnpm lint
pnpm format:check
pnpm format
pnpm check

# Validate app/art tokens, contrast pairs, static reference plates, painted manifest/masters/WebPs/provenance/budgets, manifest, icons, fonts and licenses
pnpm validate:assets

# Deterministically encode painted runtime WebPs from docs/art/masters/** / check parity without writing
pnpm optimize:art
pnpm optimize:art:check

# Regenerate the deterministic painted review pack (after pnpm build)
pnpm review:art

# Validate story book manifests, manuscript cross-checks and optional narration manifests
pnpm validate:content

# Check internal Markdown file links and heading anchors offline (excludes node_modules/, coverage/, dist/, .conductor/, conductor/archive/, conductor/tracks/)
pnpm check:docs

# Browser and runtime budget checks
pnpm test:e2e        # Playwright E2E + axe on Chromium, WebKit and Firefox (8 service-worker/offline/update tests skipped on WebKit/Firefox, run on Chromium)
pnpm test:perf       # runtime performance budgets on Chromium (production preview, port 4175; see docs/performance.md)
pnpm test:visual     # deterministic frame snapshots on Chromium

# Preview and production build
pnpm preview
pnpm build
```

Fast inner loop while working:

- Targeted unit tests: `pnpm test -- <pattern>`
- One Chromium spec: `pnpm test:e2e -- --project=chromium <spec>`
- Update visual baselines only after reviewing intentional art changes: `pnpm test:visual -- -u`

### Before Committing

```bash
pnpm verify
```

### Verification Tiers

| Tier | Command | Contains | When |
| --- | --- | --- | --- |
| Inner loop | targeted scripts (`pnpm test:watch`, filtered unit/E2E/visual runs) | only what is being edited | continuously while working |
| Phase gate | `pnpm verify` | `pnpm format:check` → `pnpm lint` → `pnpm check` → `pnpm test:coverage` → `pnpm validate:assets` → `pnpm optimize:art:check` → `pnpm validate:content` → `pnpm check:docs` → `pnpm build` | every phase, no exceptions |
| Track / PR gate | `pnpm verify:full` | `pnpm verify` + `pnpm test:perf` + `pnpm test:e2e` + `pnpm test:visual` | UI, scene, audio, asset or performance phases; primary runs it before opening the PR; reviewer relies on its results |

- The fast phase gate is designed to finish in seconds on a small storybook. The heavier browser and visual layers are reserved for the phases that can break them and for the full track gate, so logic, tooling and documentation phases stay quick.
- `pnpm verify` is the non-negotiable phase gate. If a UI/scene/audio/asset phase's `Verification` command in `plan.md` differs from it, that phase runs both.
- Playwright starts and stops its own preview server; no long-running process is left behind.
- Visual snapshots run on Chromium only to avoid cross-engine font and anti-aliasing drift. E2E and accessibility checks run on Chromium, WebKit and Firefox. Documented browser skip inventory: **8 Playwright service-worker/offline/update tests are skipped on WebKit and Firefox** (16 skips) with Chromium-only automation reasons and **run on Chromium** — `tests/e2e/csp.spec.ts:307`, `tests/e2e/grown-ups.spec.ts:407`, `tests/e2e/pwa-update.spec.ts:99` and `:161`, `tests/e2e/pwa.spec.ts:439`, `:482`, `:562`, `:861`.
- Runtime performance budgets (`pnpm test:perf`) run on Chromium against the production preview on owned port 4175 with `retries: 0`; thresholds, methodology, baseline and governance live in [docs/performance.md](../docs/performance.md). Thresholds/waivers are never loosened silently.
- `pnpm test:visual -- -u` rewrites baselines. It is a deliberate review action, never a way to make a failing check pass; snapshot diffs and refreshed renders are attached as evidence.
- Hooks are kept light: formatting, linting and typechecking live in `pnpm verify` rather than slow pre-commit hooks, so commits stay instant.

## Phase & Task Workflow

Implementation is executed one phase at a time by a phase subagent. The primary agent owns `plan.md`, `metadata.json`, the registry, and review artifacts.

### Task Lifecycle

1. Read the phase contract in `plan.md`, the relevant requirements in `spec.md`, `conductor/tech-stack.md`, `conductor/workflow.md`, the applicable style guides, and — for art, motion, story or audio work — the "Permission to Create" and relevant principles in `conductor/product-guidelines.md`.
2. Work through the phase's tasks in order.
3. Tests accompany every behavior change: write or update the failing test first where practical (TDD is encouraged, not dogma). For visual/scene tasks, add or update a deterministic frame check or screenshot evidence.
4. Implement the smallest change that satisfies the task.
5. Run the targeted checks for the task. For art, motion and sound, iterate visibly: render or capture → critique against the guidelines and the story's fidelity checklist → revise → re-test.
6. Commit the task with a conventional commit message.
7. Report the task's status and commit SHA to the primary agent.

The subagent does **not** edit `plan.md`. The primary marks tasks complete after it accepts the phase.

### Deviations

- If the phase goal requires a file outside `Touches`, make the smallest necessary change and record it in the report under `deviations`.
- If the work requires a product or design decision, stop and report `blocked`.
- Do not silently expand scope, add a dependency, or migrate unrelated code.

### Phase Completion

1. Run the phase's `Verification` command exactly as written in `plan.md`.
2. Run `verify_phase` (`pnpm verify`) too when it is configured and different from the phase command.
3. Write the evidence file using the configured evidence path.
4. Return the structured report to the primary agent.
5. Do not merge, rebase, reset, push, open a PR, or edit Conductor state files.

## Verification Strategy

### Layers

- **Static:** `pnpm format:check`, `pnpm lint` (oxlint), `pnpm check` (svelte-check), `pnpm build`. Because oxlint does not lint Svelte templates, template correctness leans on svelte-check, axe and Playwright.
- **Unit (Vitest):** manifest and Zod schema validation, cue/timing helpers, `AudioController` state logic, path/motion utilities, asset validators.
- **Asset:** `pnpm validate:assets` runs 8 checks: design tokens, `--art-*` token groups and WCAG contrast pairs, static docs-only reference plates/previews and token fallbacks (`art-plates`), the painted art pipeline (`painted-art`: complete 11-scene manifest, Story Page 1–8 anchors, masters, runtime WebPs/dimensions, provenance external-link rejection, ≤450 KB per scene / ≤4.5 MB total budgets), the manifest, icons, fonts and license files. It is pure Node and needs no Python environment. `pnpm optimize:art` deterministically encodes painted runtime WebPs from `docs/art/masters/**` with dev-only `sharp` (all-or-nothing, idempotent); `pnpm optimize:art:check` is non-writing and wired into `pnpm verify`. The legacy SVG kit/scene/gallery validator checks were retired in Phase 3.
- **Content:** `pnpm validate:content` checks `stories/*/book.json` against strict Zod book schemas, semantic rules and its sibling `manuscript.md`, and validates optional/explicit `narration.json` cross-checks including clip files under `public/audio/<story-id>/`. It is deterministic, offline, pure Node/TypeScript, and the contract is documented in [docs/content-schema.md](../docs/content-schema.md).
- **Docs:** `pnpm check:docs` is a deterministic, offline Node/TypeScript checker under `tools/docs/` that scans in-scope repository Markdown (excluding `node_modules/`, `coverage/`, `dist/`, `.conductor/`, `conductor/archive/` and `conductor/tracks/`) for broken internal file links and `#fragment` heading anchors. It ignores external URLs and code blocks/spans; spelling and external-link checking are out of scope. Tool details are in [tools/docs/README.md](../tools/docs/README.md).
- **E2E (Playwright, Chromium + WebKit + Firefox):** cover → story → end walkthrough, page navigation, hotspot discoveries, pause/replay/sound controls, first-tap audio unlock, offline reload after first load (Chromium), painted views/hotspot/calm/fallback journeys for all 11 painted views, painted motion/calm/lifecycle journeys, and static docs-only reference-plate rendering in all three engines (clean consoles, no external requests/failed loads, visible non-zero bounds, and non-shipping from `dist/`/`sw.js`). Deploy checks verify the 70-entry precache (shell, fonts, icons, 11 painted WebPs, and 45 audio MP3s), the 5.5 MiB budget guard, WebP budgets, absence of inline legacy production scenes and shell JS/CSS gzip caps. Skip inventory: 8 service-worker/offline/update tests skip on WebKit and Firefox (16 skips) and run on Chromium — see Verification Tiers above.
- **Accessibility (axe-core inside Playwright):** library, cover, all eight story pages, end, grown-ups and not-found views; keyboard-only path; focus visibility; 64 px+ hit areas; reduced-motion ("calm mode") behavior; narration/hotspot states, across Chromium, WebKit and Firefox. Zero critical or serious violations.
- **Performance (Playwright, Chromium only):** `pnpm test:perf` asserts committed budgets at 1280×800 on the built production preview (LCP ≤2500 ms, CLS ≤0.05, longest long task ≤200 ms, painted-motion frame p95 ≤34 ms, initial library view ≤819,200 bytes), with fresh context per measurement, fonts loaded, audio stubbed, fixed warm-up/sampling windows, `retries: 0`, owned server port 4175 and zero audio-before-gesture / zero external requests. See [docs/performance.md](../docs/performance.md).
- **Visual (Playwright, Chromium only):** deterministic frames with fonts loaded, animations paused at fixed times and audio stubbed; pixel baselines for every reader view and key interaction state (forty reader baselines capturing painted stages plus two static grown-ups baselines).

Integration, contract and smoke are not separate layers: the app has no backend, and the E2E walkthrough plus unit tests cover module boundaries and startup. Real iPad Safari, Android Chrome, real assistive-technology/hardware and zoom manual QA is a human-only exception consolidated in the single unified runbook [docs/manual-qa.md](../docs/manual-qa.md) (all items `pending — not yet executed`).

### Commands

| Layer | Command | Required |
| --- | --- | --- |
| static | `pnpm verify` (runs format check, lint, typecheck, validate:assets, optimize:art:check, validate:content, check:docs, build) | yes — every phase |
| unit | `pnpm test:coverage` (inside `pnpm verify`) | yes — every phase |
| asset | `pnpm validate:assets` and `pnpm optimize:art:check` (inside `pnpm verify`) | yes — every phase |
| content | `pnpm validate:content` (inside `pnpm verify`) | yes — every phase |
| docs | `pnpm check:docs` (inside `pnpm verify`) | yes — every phase |
| e2e | `pnpm test:e2e` | yes — UI/scene/audio/asset phases and `pnpm verify:full` before PR |
| a11y | `pnpm test:e2e` (axe assertions included) | yes — same as E2E |
| performance | `pnpm test:perf` | yes — runtime/asset/dependency changes and `pnpm verify:full` before PR |
| visual | `pnpm test:visual` | yes — visual/scene phases and `pnpm verify:full` before PR |

### Services and Fixtures

- **Services:** none at runtime; no backend, database or containers. Playwright's `webServer` starts and stops `pnpm preview` (or dev server) automatically.
- **Containers:** none.
- **Database:** none. Story content and audio live in Git; reader preferences are local-only.
- **Fixtures/seed data:** small manifest fixtures and synthetic silent audio clips under the test fixtures; fake timers or an injected clock for narration-sync tests.
- **Environment variables:** none expected for app development or tests. Account tokens for GitHub/Cloudflare are never committed.
- **Start/stop commands:** `pnpm dev` for human development; E2E/visual tests manage their own server.

### Pass Criteria

- Every required command exits `0`.
- Coverage is at least 80% on changed/new code (scope: `new-code`).
- Every acceptance criterion has a test or a documented evidence artifact.
- No new Critical or High review findings remain. Medium findings are fixed or tracked as GitHub issues (see Review policy); Low findings are grouped at most five per review.
- For UI/scene phases: E2E, axe and visual layers pass, console is clean, and refreshed screenshots are attached for review.
- **Docs check:** automatic internal Markdown link and heading-anchor checks are wired into `pnpm verify` via `pnpm check:docs` for in-scope Markdown; spelling and external URL checking remain out of scope/manual.

### Evidence

Write a report to:

```text
conductor/tracks/<track-id>/verification/phase-<n>.md
```

Include: title; track, phase, date, branch, base and head commits; result (`verified`, `failed`, `blocked`, or `partial`); a commands table (layer, command, exit, summary); an acceptance-criteria table (ID, criterion, evidence, status); evidence paths; deviations; and notes. Put binaries, screenshots, videos and large reports under `.conductor/evidence/`; that directory is gitignored. The report itself is committed with the track.

### Fallback Ladder

1. Run the full configured layer.
2. If a service is missing, start it with the documented command (`pnpm preview`).
3. If a browser engine or tool cannot run, run the narrowest reliable subset (for example Chromium-only E2E) and mark the phase `partial` with the reason. A missing static, unit or asset check is never waived.
4. Stop and ask the user (via the question tool) only for human-only exceptions: credentials/account setup, real hardware, manual QA in [docs/manual-qa.md](../docs/manual-qa.md), or narration voice and SFX/music listening approval.

### Retry Policy

- A failed check may be fixed and re-run at most **2** times.
- If it still fails, report `failed` with the command and output.
- Never mark a phase `verified` when a required check did not run.

### Human-Only Exceptions

- **Manual QA (real devices, real AT, hardware/zoom/calm):** all pending — not yet executed in the single unified runbook [docs/manual-qa.md](../docs/manual-qa.md): iPad Safari (real device), Android Chrome (real device), VoiceOver (macOS/iOS), NVDA, JAWS, TalkBack, keyboard/switch/touch navigation, 200%/400% zoom and OS/browser text size, hardware audio/pronunciation, and reduced motion/calm mode. The canonical handoff summary is recorded at `conductor/archive/20261221-launch-readiness-hardening/verification/manual-qa-handoff.md`; the track may complete and reach awaiting-merge with these results pending, but the PR/merge note must surface the gate without claiming a pass.
- **Account setup:** creating the GitHub remote and connecting the Cloudflare Workers Builds Worker, custom domain and any rollback in the Cloudflare dashboard.
- **Pending listening approvals:** auditioning Kokoro voice clips (narration voice approval) and listening approval of SFX/music beds ([narration](../docs/audio/narration.md), [listening review](../docs/audio/listening-review.md)). Final art approval was already granted by a human on 2026-12-21 ([approval record](archive/20261220-painted-book-art-rework/verification/final-art-approval.md)) and is no longer a pending human exception.

## Quality Gates

Before a phase is accepted:

- [ ] Required tests pass
- [ ] Coverage gate (80% on changed/new code) is met
- [ ] Format check, lint and typecheck pass
- [ ] `pnpm validate:assets` passes
- [ ] `pnpm validate:content` passes
- [ ] `pnpm check:docs` passes
- [ ] Build passes
- [ ] E2E + axe (Chromium + WebKit + Firefox) and visual frames pass for UI/scene/audio/asset phases
- [ ] `pnpm test:perf` runtime budgets pass for runtime/asset/dependency changes and the full track gate
- [ ] Code follows the applicable `conductor/code_styleguides/`
- [ ] Art, story and audio respect the non-restrictive guardrails in `conductor/product-guidelines.md`
- [ ] No secrets, credentials, or PII are introduced
- [ ] Public behavior is documented when it changed
- [ ] Evidence is written and linked in `plan.md`

## Commit Guidelines

### Message Format

```text
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

- `feat`: new feature
- `fix`: bug fix
- `docs`: documentation only
- `style`: formatting
- `refactor`: behavior-preserving change
- `test`: tests only
- `chore`: maintenance

### Examples

```bash
git commit -m "feat(scene): add forest parallax depth layers"
git commit -m "fix(narration): keep word highlight aligned after replay"
git commit -m "test(assets): reject SVG parts with duplicate ids"
```

Conventional commits are required; a scope is encouraged. Task-level commits are made by the phase subagent. The primary squashes them into one phase commit on acceptance, unless a foreign commit landed in the range. The plan update is a separate state commit.

## Definition of Done

A track is complete when:

1. Every phase is `verified` with a checkpoint and evidence.
2. The integrated verification on the track branch passes (`pnpm verify:full` for any track touching the reader experience).
3. Review is `PASS`, or every finding is fixed, accepted with a reason, or tracked as an issue. No Critical or High finding remains unresolved without an explicit user override recorded in `review.md`.
4. Post-review documentation sync is complete: affected `conductor/` docs, `README.md`, and art/style-bible or asset-kit docs are updated in a docs commit.
5. The registry and `metadata.json` show the track as complete.
6. When a remote exists, the branch is pushed. When `pr.enabled` is true, a PR is open (`pr_url` is set) and merged with a merge commit once checks/review pass; if PR creation could not run, `pr_url` is null and the failure is reported in the completion message. When `pr.enabled` is false, no PR is expected.

## Emergency Procedures

### Critical Bug in Production

1. Create a hotfix branch from `main`.
2. Write a failing regression test.
3. Implement the minimal fix.
4. Run `pnpm verify:full`.
5. Open a PR immediately; do not batch unrelated work. After merge, confirm the Cloudflare Workers Builds build/deploy and that the PWA update notice delivers the fix via the waiting-worker Refresh notice (or on next launch after existing tabs close); if a broken service worker is stuck, ask the user to roll back the deployment in Workers Version History/Deployments.

### Data Loss

1. Stop edits and inspect `git status` / `git reflog`.
2. Restore from the latest committed state; committed narration, manifests and painted art masters are the source of truth.
3. Regenerate derived assets with the documented tools if needed and verify with `pnpm verify:full`.
4. Document what was lost and update the recovery notes.

### Security Breach

1. The runtime has no backend, accounts, analytics or secrets; if a GitHub/Cloudflare credential is exposed, ask the user to rotate it immediately.
2. Audit `package.json`, lockfile and workflow changes for unexpected network calls or dependencies.
3. Patch, run `pnpm verify:full`, and document the incident.

## Deployment

Cloudflare Workers Builds is Git-connected to the public GitHub repository [`mansyar/little-library`](https://github.com/mansyar/little-library) as the static-assets Worker `little-library` (no Worker script) and serves production from `main` at the authoritative custom domain <https://little-library.ansyar.dev/>. Root `wrangler.jsonc` configures `assets.directory: "./dist"` and `assets.not_found_handling: "single-page-application"`, plus the required top-level `"previews": {}` block for `wrangler preview` (empty for this static-assets Worker; `assets` and `compatibility_date` stay top-level; asserted by the deploy-artifact test), with no `_redirects` file. GitHub Actions (`.github/workflows/ci.yml`) runs parallel `verify`, `e2e` (Chromium, WebKit and Firefox), `performance` (`pnpm test:perf` on Chromium) and `visual` (Chromium) jobs on pull requests to `main`, pushes to `main`, and `workflow_dispatch`. The complete runbook — prerequisites, remote setup, Workers Builds dashboard settings, preview flow, branch protection, rollback and troubleshooting — lives in [docs/deployment.md](../docs/deployment.md). Production was originally uploaded manually as Worker versions before the repository was Git-connected, and the first Workers Build for PR #1 failed; the preview failure was fixed by adding the top-level `previews` block. Workers Builds production deploys and Worker Preview builds are now live and run on subsequent pushes.

### Pre-Deployment Checklist

- [ ] PR is approved and `pnpm verify:full` passes locally; PR CI checks `verify`, `e2e`, `performance` and `visual` are green
- [ ] Coverage gate met
- [ ] Offline Worker validation passes: `pnpm build && pnpm exec wrangler deploy --dry-run`; `wrangler.jsonc` has the required top-level `"previews": {}` block for `wrangler preview` (asserted by the deploy-artifact test)
- [ ] PR Worker Preview deployment verified manually at the preview URL Cloudflare reports for the PR/branch: HTTP 200 start screen, assets 200, deep link returns app HTML, console clean
- [ ] Workers Builds dashboard settings confirmed: Worker `little-library` (static-assets, no Worker script), Git connected to `mansyar/little-library`, production branch `main`, root directory blank, build command `pnpm build`, deploy command `pnpm exec wrangler deploy`, preview command `pnpm exec wrangler preview`, preview builds enabled; Workers Builds image defaults Node `24.22.1` reading `.nvmrc` `24` and `packageManager` pnpm `12.21.0`, no `NODE_VERSION`/`PNPM_VERSION` build variables
- [ ] Branch protection on `main` active (required checks `verify`, `e2e`, `visual`; force pushes and deletions blocked; no required approving review) — applied with user approval after checks exist and pass; Workers build/preview verified manually at merge gate
- [ ] No secrets or runtime environment variables required; no third-party runtime requests introduced
- [ ] PWA precache/version updated so returning readers receive the quiet update via the waiting-worker Refresh notice (or on next launch after existing tabs close)
- [ ] Rollback path confirmed (Workers Version History/Deployments and `wrangler deployments`/`versions`)

### Deployment Steps

1. Merge the track PR into `main` with a merge commit once CI checks and review pass.
2. Workers Builds runs `pnpm build` and deploys `main` with `pnpm exec wrangler deploy`. Pull requests get Worker Previews via `pnpm exec wrangler preview` when preview builds are enabled; `wrangler.jsonc` must keep the required top-level `"previews": {}` block (empty is valid; `assets` and `compatibility_date` stay top-level). Locate the real preview URL from the Cloudflare PR check/comment/log or dashboard (never guess a hostname).
3. Verify the PR preview and production deployment against the post-merge checklist in [docs/deployment.md](../docs/deployment.md#post-merge-production-verification-checklist): production URL HTTP 200, Little Library start screen, asset responses 200, deep-link fallback returns app HTML, clean console.
4. Check the production URL on desktop; the physical iPad Safari, Android Chrome, real AT/hardware and zoom checks follow the unified manual QA runbook [docs/manual-qa.md](../docs/manual-qa.md) and remain pending — not yet executed until a human records them.
5. Share the URL; no tag or manual upload is required.

### Post-Deployment

1. Ask the user to complete the pending manual QA in [docs/manual-qa.md](../docs/manual-qa.md) (including real iPad Safari QA) and the family walkthrough.
2. Gather feedback in the walkthrough; record follow-ups as roadmap items or new tracks.
3. No analytics or error-tracking service is used; observations are manual and private.

### Rollback

Use Workers Version History/Deployments (or authenticated `wrangler deployments`/`versions`/`rollback`) to roll back to the last known-good production version, then re-run the production verification checklist; follow up with a `git revert` PR so repository history matches what is deployed. Details and hotfix steps are in [docs/deployment.md](../docs/deployment.md#rollback).

## Continuous Improvement

- Review this workflow after each track.
- Update commands and verification layers when the tooling changes.
- Record recurring review findings as process improvements.
- Keep the process as small as the project allows; speed of the inner loop is a feature.
