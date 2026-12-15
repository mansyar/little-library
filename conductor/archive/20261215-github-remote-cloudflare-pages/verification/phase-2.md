# Phase 2 Verification — Cross-OS Visual Regression Portability

- **Track:** 20261215-github-remote-cloudflare-pages — Connect the GitHub Remote and Cloudflare Workers Builds with PR Previews and Production Deploys
- **Phase:** 2 — Cross-OS Visual Regression Portability
- **Date:** 2026-12-15
- **Branch:** `chore/20261215-github-remote-cloudflare-pages`
- **Base commit:** `46caf04db8da11683e51d3b716b41a6f48a51533`
- **Implementation head:** `a3c2104` (evidence committed separately)
- **Result:** verified

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| environment | `docker pull mcr.microsoft.com/playwright:v1.66.0-noble` | 0 | Pulled pinned Playwright 1.66.0 Linux image (`linux/amd64`, digest recorded below). |
| environment | Container: install Node `v24.22.2` into `/opt/node24` and `pnpm@12.21.0` globally | 0 | Container default Node `v26.15.0` is outside `engines`/`.nvmrc` (Node 24, `engine-strict=true`), so Node `v24.22.2` (same as host and Node 24 line) was installed inside the container. |
| environment | Container: `pnpm install --frozen-lockfile` in isolated `/work` copy of `HEAD` | 0 | `pnpm v12.21.0`, lockfile up to date; no Windows `node_modules` touched. |
| baseline generation | Container: `pnpm test:visual -- -u` | 0 | Wrote Linux baseline `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png` (78,720 bytes, SHA-256 `D333F0C9469D1B694C913A2D3D0D369C8CE3884FDA23936F6DED8EC22D471133`). Copied to host and committed in `57198eb`. |
| visual (pre-tolerance) | Host Windows: `pnpm test:visual` (before config change, `maxDiffPixels: 0`) | 1 | Failed with 1609 differing pixels (ratio 0.001571 = 0.157% of 1,024,000 pixels). Confirms exact match is not portable across OSes. |
| visual (post-tolerance) | Host Windows: `pnpm test:visual` (with `threshold: 0.2`, `maxDiffPixelRatio: 0.002`) | 0 | Passed; 1 test passed. |
| visual (Linux) | Container: `pnpm test:visual` against committed Linux baseline and updated config | 0 | Passed; 1 test passed. |
| negative check | Host Windows: temporarily change `--color-accent` `#a6432a` → `#0057d9` in `src/styles/tokens.css`, run `pnpm test:visual` | 1 | Failed as expected with 2863 differing pixels (ratio 0.002796 = 0.28% > allowed 0.2%). Token restored to `#a6432a`; not committed. |
| full gate | Host Windows: `pnpm verify:full` | 0 | `format:check`, `lint`, `check`, `test:coverage` (22 tests, 98.36% statements), `validate:assets`, `build`, `test:e2e` (20 passed, 2 skipped), `test:visual` (1 passed). |

## Acceptance Criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-4 | Visual job uses a Linux-canonical committed baseline and smallest measured tolerance so `pnpm test:visual` passes on Windows and Ubuntu. | Baseline regenerated inside pinned Playwright Linux container (`57198eb`); tolerance configured in `playwright.config.visual.ts` (`a3c2104`); Windows and Linux visual runs pass. | met |
| NFR-3 | Toolchain parity across local, CI, and container. | Node `v24.22.2` (`.nvmrc` Node 24), pnpm `12.21.0` (`packageManager`), `@playwright/test` 1.66.0 matching `mcr.microsoft.com/playwright:v1.66.0-noble`. | met |
| NFR-4 | Existing quality gates stay intact. | `pnpm verify:full` exit 0 including E2E/axe on Chromium + WebKit and visual. | met |
| AC-4 | Committed baseline is Linux-canonical; visual check passes Windows and Ubuntu CI; explicit documented tolerance (or exact match if identical); temporary visible token change fails. | Linux baseline `57198eb`; config comment + tolerance `a3c2104`; Windows pass, Linux pass, negative check failed with 0.28% diff then restored and passed via `pnpm verify:full`. | met |

## Linux Baseline Provenance

- **Container image:** `mcr.microsoft.com/playwright:v1.66.0-noble`
- **Image ID:** `sha256:4a2f204daed3246485dcb89b1acf670414e59dbd51aa4e8a49471e9eebcf15bd`
- **Repo digest:** `mcr.microsoft.com/playwright@sha256:34fd38488e4367bb217f88795119f8f07eb2822ee8684d7f24d3430945319bbe`
- **Platform:** Linux x86_64 (`linux/amd64`), Ubuntu Noble, WSL2 kernel `5.15.167.4-microsoft-standard-WSL2`
- **Playwright:** `@playwright/test` 1.66.0 (Chromium from image: `chromium-1259` / `chromium_headless_shell-1259`)
- **Node:** `v24.22.2` (installed in container to satisfy `.nvmrc`/`engines` `>=24 <25`; container default was `v26.15.0`)
- **pnpm:** `12.21.0`
- **Baseline file:** `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png`
  - Size: 78,720 bytes
  - SHA-256: `D333F0C9469D1B694C913A2D3D0D369C8CE3884FDA23936F6DED8EC22D471133`
  - Viewport: 1280×800, deviceScaleFactor 1, Chromium only
- **Exact regeneration command (inside container with repo at `/work`):**
  ```sh
  PATH=/opt/node24/bin:$PATH pnpm test:visual -- -u
  ```
  Run from `/work` after `pnpm install --frozen-lockfile`.
- **Reproducible container recipe used:**
  ```sh
  docker pull mcr.microsoft.com/playwright:v1.66.0-noble
  docker create --name ll-visual -w /work mcr.microsoft.com/playwright:v1.66.0-noble sleep infinity
  docker start ll-visual
  docker exec ll-visual sh -c 'curl -fsSL https://nodejs.org/dist/v24.22.2/node-v24.22.2-linux-x64.tar.gz -o /tmp/node.tar.gz && mkdir -p /opt/node24 && tar -xzf /tmp/node.tar.gz --strip-components=1 -C /opt/node24 && PATH=/opt/node24/bin:$PATH npm install -g pnpm@12.21.0'
  # copy an isolated checkout (without host node_modules) to /work, then:
  docker exec ll-visual sh -c 'cd /work && PATH=/opt/node24/bin:$PATH pnpm install --frozen-lockfile && pnpm test:visual -- -u'
  ```

## Measured Windows Comparison Diff / Tolerance

- **Baseline (Linux):** 1280×800, 1,024,000 pixels.
- **Windows pre-tolerance failure:** Playwright reported `1609 pixels (ratio 0.01 of all image pixels) are different` using its default per-pixel YIQ `threshold: 0.2`. Exact ratio: `1609 / 1024000 = 0.0015713` (0.157%).
- **Raw RGBA difference analysis (Python/PIL):** 6,965 pixels differ by any channel amount (0.680%), bounding box `[406, 426]–[877, 554]`, entirely within the title/tagline text area (glyph antialiasing), with no layout shift. Difference magnitude is concentrated in text glyph edges; max channel delta 210.
- **Configured tolerance in `playwright.config.visual.ts`:**
  - `threshold: 0.2` (Playwright per-pixel YIQ threshold, explicit default)
  - `maxDiffPixelRatio: 0.002` (0.2%, allows 2,048 pixels)
  - Removed `maxDiffPixels: 0`.
- **Rationale:** 0.2% is the smallest clean round ratio above the measured 0.157% cross-OS glyph antialiasing difference, well under the 0.5% target, leaves ~439 pixels of headroom over measured noise, and still fails an intentional accent-color change (2,863 pixels = 0.28%).
- **Windows post-tolerance:** pass (`pnpm test:visual` exit 0, then `pnpm verify:full` exit 0).
- **Linux post-config:** pass (`pnpm test:visual` exit 0).

## Negative Token-Change Check

- **Change:** `src/styles/tokens.css` line 16 `--color-accent: #a6432a;` → `--color-accent: #0057d9;`
- **Command:** `pnpm test:visual` (webServer rebuilds production bundle via `pnpm build`).
- **Expected:** test fails because visible accent border/spine color changes.
- **Actual:** exit 1, `2863 pixels (ratio 0.01 of all image pixels) are different` (0.28% > 0.2% tolerance). Failure diff saved at `.conductor/evidence/phase-2-negative-accent-diff.png`.
- **Restore:** `--color-accent: #a6432a;` restored; `git diff` clean for `src/styles/tokens.css`; `pnpm verify:full` later passed exit 0. Temporary change not committed.

## Deterministic Capture

`tests/visual/start-screen.spec.ts` already awaits `document.fonts.ready`, asserts document font status `loaded`, checks both Fredoka and Andika via `document.fonts.check` and loaded-font list, forces `animation: none`/`transition: none` on all elements, asserts `.start-screen__emblem` computed `animationName === 'none'`, waits two animation frames, and passes `animations: 'disabled'`/`caret: 'hide'` to `toHaveScreenshot`. No spec change was necessary.

## Evidence Paths

- `conductor/archive/20261215-github-remote-cloudflare-pages/verification/phase-2.md` (this file)
- `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png` (Linux-canonical baseline, committed)
- `playwright.config.visual.ts` (tolerance and rationale comment, committed)
- `.conductor/evidence/phase-2-negative-accent-diff.png` (gitignored negative-check diff)
- `.conductor/evidence/phase-2-negative-accent-actual.png` (gitignored negative-check actual capture)

## Deviations

- None. No files outside Touches were changed.
- Note: in the container, Node `v24.22.2` was installed into `/opt/node24` because the image's bundled Node is `v26.15.0` and the repo enforces `engines` `>=24 <25` with `engine-strict=true`. This matches local/CI Node 24 parity and the brief's toolchain requirement.

## Notes

- The `pnpm test:visual -- -u` run inside the container initially left a stale Vite preview command-lock directory (`node_modules/.vite/lock`, PID pointing to a dead process); removing it inside the isolated container allowed the subsequent non-update run to pass. This is a container/orphaned-process artifact, not a repo change; CI runs a fresh job.
- `pnpm verify:full` passed synchronously on Windows host at implementation head `a3c2104`.
- No `plan.md`, `spec.md`, `metadata.json`, `tracks.md`, `conductor/index.md`, product docs, `review.md`, or `pr.md` files were edited by this phase.

## Primary verification

- **Command:** `pnpm verify:full`
- **Exit code:** 0
- **Result:** pass — format check, oxlint, svelte-check (0 errors/warnings), Vitest 22/22 (98.36% statements / 94.95% branches), asset validation 5/5, Vite build, E2E 20 passed / 2 skipped (Chromium + WebKit), visual 1 passed (Chromium against Linux baseline on Windows host).
- **Baseline hash checked:** `tests/visual/__screenshots__/start-screen.spec.ts/start-screen.png` is 78,720 bytes with SHA-256 `D333F0C9469D1B694C913A2D3D0D369C8CE3884FDA23936F6DED8EC22D471133`, matching the recorded Linux-canonical provenance.
- **Reviewed:** `playwright.config.visual.ts` adds explicit `maxDiffPixelRatio: 0.002` and `threshold: 0.2` with rationale comment (0.2% <= 0.5% target, above 0.157% measured Windows AA diff, below 0.28% negative token change); `tests/visual/start-screen.spec.ts` unchanged and already deterministic; only Touches files changed; tree clean.
