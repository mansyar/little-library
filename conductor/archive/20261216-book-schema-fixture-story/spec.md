# Define the typed book.json story schema, content validation, and fixture story — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

This track defines Little Library's first typed story-content contract. It introduces strict Zod schemas for a book manifest (`book.json`) and its sibling narration manifest (`narration.json`), a deterministic content validator wired into `pnpm verify`, the real `stories/tortoise-and-hare/book.json` parsed from the approved manuscript, and a set of valid and invalid fixture books for unit tests. The contract becomes the shared boundary for the reader shell, narration pipeline, read-along audio, hotspots, and vertical-slice work.

## Problem / Motivation

The manuscript exists only as Markdown, and the app has no structured story manifest yet. Reader, narration, audio, and hotspot tracks would otherwise invent competing shapes for page text, scene keys, tap moments, and timing data. Without a strict contract and a manuscript-to-JSON cross-check, page text, word counts, IDs, and narration timings can silently drift. Parallel narration work also needs a written `narration.json` shape it can target before the schema code lands on `main`.

## Goals & Success Metrics

- **Goal:** Provide one versioned, strict, fully typed content contract for stories and narration manifests, exercised by the real story and deterministic fixtures, and enforced by `pnpm validate:content` inside `pnpm verify`.
- **Metric:** `pnpm validate:content` passes on the real story and all valid fixtures, and rejects every invalid fixture with a non-zero exit and file/field-specific messages. `pnpm verify` runs the new check after `validate:assets`.
- **Goal:** Produce a real `stories/tortoise-and-hare/book.json` that matches the manuscript exactly for title, tagline, credit, page order, and read-aloud copy.
- **Metric:** The manuscript cross-check confirms 10 pages in order, read-aloud equality on all pages, and 12–24 words on each of Story Pages 1–8.

## Scope

### In Scope

- Add exactly pinned `zod` as a runtime dependency and update `pnpm-lock.yaml` and `docs/dependency-licenses.md`.
- Add typed schema modules under `src/lib/book/` exporting Zod schemas and inferred TypeScript types for `BookManifest` (`book.json`) and `NarrationManifest` (`narration.json`), plus stable page/sentence ID helpers as needed.
- Add `tools/content/validate-books.ts` with reusable validation functions and a CLI entry point, exposed as `pnpm validate:content`.
- Generate `stories/tortoise-and-hare/book.json` from `stories/tortoise-and-hare/manuscript.md` following the stable conventions in `stories/tortoise-and-hare/story-brief.md`.
- Add valid and invalid fixture books under `tests/fixtures/books/` and unit tests for schema parsing, manuscript cross-checks, narration cross-checks, and CLI/error behavior.
- Wire `validate:content` into `pnpm verify` after `validate:assets`; synchronize `conductor/workflow.md`, `conductor/tech-stack.md`, `README.md`, and product open questions where the schema resolves assumptions.
- Document the `book.json` and `narration.json` contract for downstream tracks in a concise doc under `docs/` (for example `docs/content-schema.md`).

### Out of Scope

- Reader UI, page rendering, Svelte scene components, routing, or styling changes.
- Runtime loading of `book.json` in the app bundle (schema modules are not imported by the start screen; production JS/CSS size stays unchanged).
- Generating narration audio, TTS tooling, or audio assets (owned by the parallel narration track).
- Switching the validator to Python, adding a backend/database, or introducing network calls.
- Defining production art kits or scene components (scene keys are reserved strings only).
- Authoring new story prose or changing the manuscript.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | `src/lib/book/` exports strict Zod schemas and inferred TypeScript types for `BookManifest` (`schemaVersion: 1`) and `NarrationManifest` (`schemaVersion: 1`), usable without Node built-ins for schema definitions. | must |
| FR-2 | `book.json` contains `schemaVersion`, `id`, `title`, `subtitle` (optional), `credit`, `language`, optional `source` provenance, optional `narration: { manifest: <relative-path> }`, and an ordered non-empty `pages` array. Page entries are discriminated by `kind` (`cover`, `story`, `end`) with stable `id`, unique `sceneKey`, `readAloud`, and kind-specific fields; every `story` page has exactly one `tapMoment` (`id`, `cue`, `response`, `caption`, `accessibleLabel`). | must |
| FR-3 | `narration.json` contains `schemaVersion`, `storyId`, `language`, `voice`, `model` (`id`, `version`, `revision`, `runtime`, `license`), and `sentences`; every sentence has unique `id`, `pageId`, exact `text`, `clip` (`audio/<story-id>/<sentence-id>.mp3`), positive integer `durationMs`, `timingSource` (`model` or `estimated`), and non-empty `words` (`text`, `startMs`, `endMs`). | must |
| FR-4 | `stories/tortoise-and-hare/book.json` is generated from the manuscript with 10 pages in order: `cover`, `page-1`..`page-8`, `end`. Cover carries title, tagline, and plain-text credit plus a composed read-aloud string (`<title>. <tagline>. <credit>`); story pages carry exact manuscript read-aloud text and parsed tap-moment copy; the end page carries the closing read-aloud plus the moral line. Scene keys follow `tortoise-and-hare-<page-id>`. | must |
| FR-5 | `tools/content/validate-books.ts` discovers `stories/*/book.json`, validates strict schema and semantic rules (unique IDs/scene keys, page order/kinds, strict relative paths, unknown keys rejected, unsupported `schemaVersion` rejected), and prints clear file/field-specific errors with exit code 1 on failure. | must |
| FR-6 | Content validation cross-checks each story's `book.json` against its sibling `manuscript.md`: exactly 10 pages in the prescribed order, cover title/tagline/credit match, story and end read-aloud text matches after whitespace normalization, Story Pages 1–8 contain 12–24 whitespace-delimited words, and required fields are non-empty. | must |
| FR-7 | When a sibling `narration.json` exists (or `book.json` declares `narration.manifest`), validation checks the narration schema and cross-checks it: every `pageId` exists, sentences per page reconstruct the page's normalized `readAloud` in order, word tokens reconstruct each sentence, timings are nondecreasing and within `[0, durationMs]`, clip paths stay under `public/audio/<story-id>/` and exist, and `storyId` matches. A declared manifest that is missing is an error; an absent optional manifest is allowed. | must |
| FR-8 | Add `validate:content` to `package.json` (`node tools/content/validate-books.ts`) and chain it into `pnpm verify` after `validate:assets`; keep `pnpm verify:full` and all existing verification layers working. | must |
| FR-9 | Valid and invalid fixture books under `tests/fixtures/books/` and unit tests cover: valid real/fixture book, strict unknown key, wrong page count/order, missing/duplicate tap moment, word-count out of range, read-aloud mismatch, invalid path/escape, valid narration manifest, bad narration page/sentence/text/word/timing/clip cases, and missing declared manifest. | must |
| FR-10 | Update docs (`docs/content-schema.md`, `conductor/workflow.md`, `conductor/tech-stack.md`, `README.md`, `conductor/product.md` open questions as appropriate) to describe the schema, validator command, and resolved assumptions; keep dependency licence documentation current. | should |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Schema modules are pure TypeScript with zero Node-only imports and zero browser globals; validator-only code under `tools/content/` may use Node built-ins. |
| NFR-2 | Validation is deterministic, offline, and fast: the real story plus fixtures validate in well under 2 seconds on the local machine. |
| NFR-3 | Every validation failure names the source file and the JSON path or field involved; no bare stack trace is the sole output for expected content errors. |
| NFR-4 | No new runtime network requests, tracking, backend, or database; `zod` is MIT-licensed and exact-pinned, and all direct dependencies stay exact-pinned. |
| NFR-5 | Existing start-screen behavior, visual baseline, accessibility checks, and bundle budgets are unchanged (schema code is not imported by the app entry yet). |
| NFR-6 | New/changed TypeScript logic meets the workflow's 80% coverage gate; formatting, lint, typecheck, asset validation, content validation, tests, and build all pass. |
| NFR-7 | Error handling is explicit for missing/malformed manuscripts, missing story directories, no-manifest roots, invalid JSON, and unsupported schema versions. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Importing `src/lib/book/` in TypeScript compiles under strict settings and accepts a valid book and narration fixture. | FR-1, FR-2, FR-3 |
| AC-2 | Real `stories/tortoise-and-hare/book.json` validates with 10 pages in order, matching title/tagline/credit/read-aloud text, one tap moment per story page, unique scene keys, and 12–24 words on every story page. | FR-2, FR-3, FR-4, FR-6 |
| AC-3 | `pnpm validate:content` exits 0 on the repository and reports file/field errors with exit 1 for each invalid fixture or mutated copy. | FR-5, FR-6, FR-9, NFR-3 |
| AC-4 | Valid fixture narration manifests pass; each invalid narration case fails with a clear error, and a missing declared manifest fails while an absent optional manifest passes. | FR-7, FR-9 |
| AC-5 | `pnpm verify` runs `validate:content` after `validate:assets`; `pnpm verify` and `pnpm verify:full` pass. | FR-8, NFR-6 |
| AC-6 | `docs/content-schema.md` documents both JSON contracts and downstream usage; `README.md`, workflow, tech-stack, licence doc, and product open questions are synchronized. | FR-10 |
| AC-7 | Production build output for the start screen is unchanged in behavior and remains within existing JS/CSS gzip budgets; existing unit/E2E/visual tests pass. | NFR-5 |

## Edge Cases

- No `book.json` found under `stories/` when validating a repository root: report a clear error so misconfigured scans do not silently pass.
- A story directory with `book.json` but no sibling `manuscript.md`, or malformed/missing page headings: fail with file-specific messages.
- Unsupported `schemaVersion` values (future or non-integer): fail with an explicit unsupported-version message.
- Duplicate page IDs, duplicate scene keys, duplicate tap IDs, or duplicate sentence IDs: reject.
- Relative paths containing `..`, absolute paths, backslashes, or paths outside the allowed story/public roots: reject.
- `narration.json` with extra/missing pages, sentences out of order, mismatched text, word tokens that do not reconstruct the sentence, zero/negative durations, non-monotonic or out-of-range word times: reject.
- Missing `narration.json` when `book.json` does not declare one: pass (real story before narration lands). Declared manifest missing: fail.
- Whitespace differences around read-aloud text: normalize whitespace before comparison but preserve punctuation, case, and spelling; Markdown emphasis around the credit is stripped for the plain-text manifest value.
- Invalid fixture roots used in tests: validator accepts a root argument so tests never mutate repository content.

## Dependencies

- **Tracks:** `20261215-scaffold-pwa-foundation` (complete), `20261216-fable-selection-manuscript` (complete). Both are merged into `main`.
- **External:** npm registry for exact-pinned `zod` (MIT); no services, credentials, or network at validation runtime.

## Open Questions & Assumptions

- **Assumption:** `schemaVersion` is the integer `1`; future breaking changes require a new version.
- **Assumption:** Runtime `book.json` excludes authoring-only notes (`Illustration brief`, `Narration & sound`) and keeps only runtime content; production notes remain in the manuscript.
- **Assumption:** The real story's `book.json` omits the optional `narration` reference until the narration manifest exists; validation auto-detects a sibling `narration.json` when present, so the parallel narration branch can add it without editing `book.json`.
- **Assumption:** Cover read-aloud is composed from title, subtitle, and plain-text credit with sentence punctuation; the end page read-aloud is the closing line followed by the moral.
- **Assumption:** `language` uses the BCP 47 tag `en-US` in both manifests.
- **Assumption:** `sceneKey` values are reserved strings for future scene components and are not checked against art assets in this track.
- **Question:** none blocking.

## References

- [Product definition](../../conductor/product.md)
- [Tech stack](../../conductor/tech-stack.md)
- [Manuscript](../../stories/tortoise-and-hare/manuscript.md)
- [Story brief](../../stories/tortoise-and-hare/story-brief.md)
- [Asset conventions](../../docs/art/asset-conventions.md)
- [Existing asset validator](../../tools/assets/validate-assets.ts)
