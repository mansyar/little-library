# Little Library Content Schema

**Status:** v1 contributor contract (`schemaVersion: 1`)
**Companions:** [README](../README.md) · [Workflow](../conductor/workflow.md) · [Tech stack](../conductor/tech-stack.md) · [Tracks](../conductor/tracks.md)

This document is the authoritative contract for Little Library story content: the book manifest (`book.json`), its optional narration manifest (`narration.json`), and the manuscript cross-checks enforced by the content validator. The schemas live in `src/lib/book/`; the validator lives in `tools/content/validate-books.ts` and runs as `pnpm validate:content`.

All objects are **strict**: unknown keys are rejected at every level of both manifests. Both manifests require `schemaVersion` to be the integer literal `1`; unsupported versions are rejected with an explicit unsupported-version error. Validation is deterministic and offline and makes no network calls.

## File layout

```text
stories/<story-id>/
  book.json                         # required manifest
  manuscript.md                     # required sibling authoring manuscript
  narration.json                    # optional sibling narration manifest
public/audio/<story-id>/<sentence-id>.mp3
```

`book.json` may instead point at a narration manifest with `narration: { "manifest": "<relative-path>" }`. The path is resolved relative to the story directory. If no `narration.manifest` is declared, a sibling `narration.json` is used automatically when it exists; if neither exists, the story passes without narration checks.

## Shared primitive rules

| Rule                                                                | Contract                                                                                                                                                    |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`                                                     | Integer literal `1`. Missing, future, string, or any other value is rejected.                                                                               |
| Slug (`id`, `storyId`, page IDs, scene keys, tap IDs, sentence IDs) | Lowercase letters, digits, and single hyphens only: `^[a-z0-9]+(?:-[a-z0-9]+)*$`.                                                                           |
| Non-empty string                                                    | At least one character, and not whitespace-only after trimming.                                                                                             |
| `language`                                                          | BCP 47-shaped tag matching `^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$` (for example `en-US`). The real story uses `en-US` in both manifests.                       |
| Strict relative path                                                | Forward slashes only; non-empty; no backslashes, leading `/`, Windows drive path, URL scheme, `.` or `..` segments, consecutive slashes, or trailing slash. |
| Whitespace normalization                                            | Used for manuscript and narration text comparisons: trim, then collapse any whitespace run to one space. Case, punctuation, and spelling are preserved.     |

## `book.json` — `BookManifest`

The module exports `BookManifestSchema` and the inferred TypeScript type `BookManifest`.

### Top-level fields

| Field           | Required | Rule                                                                                                                                                   |
| --------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `schemaVersion` | yes      | Integer literal `1`.                                                                                                                                   |
| `id`            | yes      | Slug story ID (for example `tortoise-and-hare`).                                                                                                       |
| `title`         | yes      | Non-empty string.                                                                                                                                      |
| `subtitle`      | no       | Non-empty string when present.                                                                                                                         |
| `credit`        | yes      | Non-empty plain-text credit string; no Markdown emphasis.                                                                                              |
| `language`      | yes      | Language tag such as `en-US`.                                                                                                                          |
| `source`        | no       | Strict provenance object: `fable` (non-empty string), `attribution` (non-empty string), `publicDomain` (boolean), optional `notes` (non-empty string). |
| `narration`     | no       | Strict object with one field, `manifest`: a strict relative path to a narration manifest. A declared manifest that does not exist is an error.         |
| `pages`         | yes      | Ordered array of exactly 10 pages: `cover`, `page-1` through `page-8`, then `end`.                                                                     |

### Pages and page order

`pages` is discriminated by `kind` (`cover`, `story`, `end`). The schema requires exactly 10 entries with the exact `kind` and `id` at each position:

| Position | `kind`  | Required `id`       | Kind-specific fields                                                  |
| -------- | ------- | ------------------- | --------------------------------------------------------------------- |
| 1        | `cover` | `cover`             | `title`, `tagline`, `credit` (all non-empty strings). No `tapMoment`. |
| 2–9      | `story` | `page-1` … `page-8` | `tapMoment` (exactly one strict object; see below).                   |
| 10       | `end`   | `end`               | `moral` (non-empty string). No `tapMoment`.                           |

Every page also has:

| Field       | Required | Rule                                                                                                                                                                                                                                                                  |
| ----------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kind`      | yes      | `cover`, `story`, or `end`.                                                                                                                                                                                                                                           |
| `id`        | yes      | Stable page ID; must match the prescribed position table and be unique.                                                                                                                                                                                               |
| `sceneKey`  | yes      | Slug, unique across pages. Validator semantics require it to equal `<book.id>-<page.id>` (for example `tortoise-and-hare-page-1`). Scene keys are reserved strings for future scene components and are not checked against art assets.                                |
| `readAloud` | yes      | Non-empty read-aloud text. On `story` pages it must contain 12–24 whitespace-delimited words inclusive (trimmed text split on whitespace; contractions, hyphenated words, and onomatopoeia count as written). The word-count rule does not apply to `cover` or `end`. |

#### Tap moment

Each `story` page has exactly one `tapMoment` object; it is required, so missing or additional tap moments fail strict validation. `tapMoment` is strict with all fields required:

| Field             | Rule                                                                   |
| ----------------- | ---------------------------------------------------------------------- |
| `id`              | Slug, unique across the book's tap moments (for example `page-1-tap`). |
| `cue`             | Non-empty string describing the discoverable visual cue.               |
| `response`        | Non-empty string describing the gentle, repeatable response.           |
| `caption`         | Non-empty on-screen text.                                              |
| `accessibleLabel` | Non-empty accessible label / screen-reader name.                       |

#### Cover read-aloud and metadata

The validator enforces consistency between top-level metadata and the cover page:

- `cover.title` must equal `book.title`.
- When `book.subtitle` is present, `cover.tagline` must equal `book.subtitle`.
- `cover.credit` must equal `book.credit`.
- `cover.readAloud` must equal the composed read-aloud from `composeCoverReadAloud(title, tagline, credit)`: each of the three values has a terminal `.` added when it does not already end in `.`, `!`, or `?`, and the three strings are joined with single spaces. Example: `<title>. <tagline>. <credit>`.

The cover credit is plain text: Markdown emphasis used in the manuscript is stripped when comparing the credit, and must not appear in `book.json`.

#### End page read-aloud and moral

The end page carries the closing line followed by the moral. The validator requires `end.readAloud` to include the normalized `moral` text, and the manuscript cross-check requires the normalized read-aloud to equal the closing line followed by the moral, without appending the moral twice when the closing line already ends with it.

#### Runtime content only

Runtime `book.json` excludes authoring-only notes. The manuscript's `Illustration brief` and `Narration & sound` fields stay in `manuscript.md`; putting them in `book.json` fails strict unknown-key rejection.

## `narration.json` — `NarrationManifest`

The module exports `NarrationManifestSchema` and the inferred TypeScript type `NarrationManifest`.

### Top-level fields

| Field           | Required | Rule                                                                                                          |
| --------------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| `schemaVersion` | yes      | Integer literal `1`.                                                                                          |
| `storyId`       | yes      | Slug. Validator semantics require it to match `book.id`.                                                      |
| `language`      | yes      | Language tag such as `en-US`.                                                                                 |
| `voice`         | yes      | Non-empty voice identifier.                                                                                   |
| `model`         | yes      | Strict object with `id`, `version`, `revision`, `runtime`, and `license`; all are required non-empty strings. |
| `sentences`     | yes      | Non-empty array of strict sentence objects; sentence IDs are unique.                                          |

### Sentence fields

| Field          | Required | Rule                                                                                                                                                                                                                                 |
| -------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`           | yes      | Slug, unique across the manifest.                                                                                                                                                                                                    |
| `pageId`       | yes      | Slug; validator semantics require an existing `book.json` page ID.                                                                                                                                                                   |
| `text`         | yes      | Non-empty exact sentence text.                                                                                                                                                                                                       |
| `clip`         | yes      | Strict relative path and **exactly** `audio/<story-id>/<sentence-id>.mp3` (built by `clipPathForSentence`). The validator additionally requires the file `public/<clip>` to exist on disk and stay under `public/audio/<story-id>/`. |
| `durationMs`   | yes      | Positive integer (`> 0`).                                                                                                                                                                                                            |
| `timingSource` | yes      | One of `model` or `estimated`.                                                                                                                                                                                                       |
| `words`        | yes      | Non-empty array of strict word objects.                                                                                                                                                                                              |

Each word object must contain:

| Field     | Required | Rule                                                                                                                                                                 |
| --------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`    | yes      | Non-empty string containing no whitespace (a single word token). Word tokens joined with single spaces (whitespace-normalized) must reconstruct the sentence `text`. |
| `startMs` | yes      | Non-negative integer.                                                                                                                                                |
| `endMs`   | yes      | Non-negative integer, strictly greater than `startMs`, and no greater than `durationMs`.                                                                             |

Word timings must be nondecreasing and non-overlapping: each word's `startMs` must be greater than or equal to the previous word's `endMs` (starting from `0`), and every timing lies within `[0, durationMs]`.

### Narration cross-checks

When narration is validated (declared or auto-detected), the validator also checks:

- `storyId` equals `book.id`.
- Every sentence `pageId` exists in `book.pages`.
- Sentence page order is nondecreasing in book page order; a sentence for an earlier page after a later page fails.
- For every book page—including cover and end—the page's sentences in order, whitespace-normalized and joined with single spaces, must equal the normalized page `readAloud`. Missing pages, extra text, wrong text, or out-of-order sentences fail.
- Each sentence's word tokens reconstruct its sentence `text` after whitespace normalization (preserving case and punctuation).
- Word timing invariants and clip paths above are enforced; a missing clip file on disk fails with the file and field named.
- `schemaVersion` and all other schema rules apply to narration exactly as they do to `book.json`.

A declared `narration.manifest` that is missing or unreadable is an error. An absent optional narration manifest is valid and passes.

## Manuscript cross-check — `manuscript.md`

For every discovered `stories/*/book.json`, the validator requires a readable sibling `manuscript.md` in the same story directory. A missing or unreadable manuscript is an error. Missing/malformed structure is reported with the manuscript file and section/field context.

### Required structure

1. **Title:** one `#` title heading before the first `##` page heading.
2. **Page headings:** exactly 10 `##` page headings, in this exact order with these exact labels:
   `## Cover`, `## Story Page 1` through `## Story Page 8`, `## End Page`.
   Missing, extra, duplicated, or reordered headings fail.
3. **Fields:** each section uses bold field labels (`**Label:** content`, with continuation lines folded into the current field). Required fields must appear exactly once and be non-empty; duplicates or empty values fail.

### Cover

- The `## Cover` section accepts `Title`, `Tagline`, and `Credit` (falling back to the top title block when those fields are absent) and requires exactly one non-empty `Illustration brief` and one non-empty `Narration & sound`.
- Manuscript cover title, tagline, and credit must match the manifest/cover after stripping Markdown emphasis from cover values and normalizing whitespace, preserving case and punctuation.
- Cover pages have no tap moment in `schemaVersion: 1`; a non-empty `Tap moment` field in the `## Cover` section is rejected by the validator.

### Story Pages 1–8

Each `## Story Page N` section requires exactly one non-empty `Read-aloud`, `Illustration brief`, `Tap moment`, and `Narration & sound`.

- The manuscript `Read-aloud` must contain 12–24 whitespace-delimited words and match `pages[N].readAloud` after whitespace normalization (case, punctuation, and spelling must match).
- The `Tap moment` body must contain the markers in this order: `Cue:`, `Tap response:`, `On-screen text:`, `Accessible alternative:`. Each segment must be non-empty.
- Parsed `cue`, `response`, `caption`, and `accessibleLabel` must match the corresponding `tapMoment` fields after whitespace normalization. Wrapping straight or curly quotes around `On-screen text` are stripped; `accessibleLabel` is taken from the first quoted name in `Accessible alternative` (or the whole alternative when no quoted name is present).

### End Page

The `## End Page` section requires exactly one non-empty `Read-aloud`, `Moral`, `Illustration brief`, and `Narration & sound`.

- The page `moral` must match the manuscript moral after whitespace normalization.
- The page `readAloud` must match the normalized manuscript closing line followed by the moral (with no duplicate moral when the closing line already ends with it).
- End pages have no tap moment in `schemaVersion: 1`; a non-empty `Tap moment` field in the `## End Page` section is rejected by the validator.

## Downstream usage and reuse

### Schema module

Import schemas, inferred types, and helpers from `src/lib/book/index.ts` (the `src/lib/book/` module):

- `book-schema.ts`: `BookManifestSchema`, `BookManifest`, `BookPageSchema`, `BookPage`, `TapMomentSchema`, `TapMoment`, `BookSourceSchema`, `BookSource`, `BookNarrationReferenceSchema`, `BookNarrationReference`, `CoverPageSchema`, `CoverPage`, `StoryPageSchema`, `StoryPage`, `EndPageSchema`, `EndPage`.
- `narration-schema.ts`: `NarrationManifestSchema`, `NarrationManifest`, `NarrationSentenceSchema`, `NarrationSentence`, `NarrationWordSchema`, `NarrationWord`, `NarrationModelSchema`, `NarrationModel`.
- `primitives.ts`: `schemaVersionSchema`, `nonEmptyString`, `slugSchema`, `languageSchema`, `relativePathSchema`.
- `helpers.ts`: `COVER_PAGE_ID`, `END_PAGE_ID`, `STORY_PAGE_COUNT` (`8`), `TOTAL_PAGE_COUNT` (`10`), `MIN_STORY_PAGE_WORDS` (`12`), `MAX_STORY_PAGE_WORDS` (`24`), `STORY_PAGE_IDS`, `storyPageId`, `sceneKeyForPage`, `clipPathForSentence`, `countWords`, `composeCoverReadAloud`, `strictRelativePathError`.

The schema modules are pure TypeScript with **zero Node-only imports and zero browser globals**; their only dependency is the exact-pinned `zod` runtime package. They are imported by `src/lib/reader/library.ts` (manifest discovery via Vite eager glob, validated with `BookManifestSchema`) and by the Node content validator, with zero Node-only imports in the schema modules. Runtime discovery reads bundled `book.json` modules; runtime fetching of manifests is not used. See [Reader shell](./reader-shell.md).

### Validator CLI and API

- **Command:** `pnpm validate:content` runs `node tools/content/validate-books.ts` against the current repository root. It is wired into `pnpm verify` after `validate:assets` and before `build`:

  `format:check` → `lint` → `check` → `test:coverage` → `validate:assets` → `validate:content` → `check:docs` → `build`

  `pnpm verify:full` runs that chain plus `pnpm test:e2e` and `pnpm test:visual`.

- **Root option:** `node tools/content/validate-books.ts [root]` validates a repository root containing `stories/*/book.json`; `root` defaults to `process.cwd()`. Tests pass temporary roots so fixtures never mutate repository content.
- **Exit codes:** `0` when all discovered manifests pass; `1` when discovery, schema, semantic, manuscript, or narration validation fails.
- **Output:** success prints `Content validation passed: <count> story manifest validated (<relative files>).` (plural `manifests` for counts other than 1). Failure prints `Content validation failed: <count> issue(s) across <count> story manifest(s).` followed by one indented line per issue in the form `<relative-file>: <json.path.or.field>: <message>` (for example `stories/<id>/book.json: pages.0.title: ...`, `stories/<id>/manuscript.md: Story Page 1 Read-aloud: ...`, or `stories: no book manifests found ...`). Unknown keys are reported per key, e.g. `...: foo: Unrecognized key: "foo"`. Expected content failures are reported as data, never as a bare stack trace.
- **API:** `tools/content/validate-books.ts` exports `runValidation(root = process.cwd())`, returning `{ ok, books, errors, summary }` (`ContentValidationResult`, with per-book `BookValidationResult` entries), and `main(argv = process.argv, io = console)`, returning the exit code. Validator-only code may use Node built-ins; it is deterministic, offline, and fast.
- **Discovery:** scans sorted directories under `<root>/stories/` and validates every directory containing `book.json`. A missing `stories/` directory or no `book.json` files is an explicit error.

### Adding or changing a story

1. Add `stories/<story-id>/book.json` with `schemaVersion: 1`, metadata, optional `source` provenance, and exactly 10 ordered pages (`cover`, `page-1`…`page-8`, `end`). Keep authoring notes out of the manifest.
2. Add or update the sibling `stories/<story-id>/manuscript.md` with the 10 prescribed headings and required fields; keep its cover text, read-alouds, tap-moment copy, moral, and 12–24-word story pages aligned with the manifest.
3. Optionally add narration: place a sibling `narration.json` (auto-detected) or declare `book.narration.manifest`, provide all sentence clips at `public/audio/<story-id>/<sentence-id>.mp3`, and keep sentence text, page order, word timings, and clips consistent with the book. The real story omits the optional `book.json` narration reference and relies on sibling auto-detection of `narration.json`.
4. Run `pnpm validate:content`, then `pnpm verify` (or `pnpm verify:full` before a PR).

### Reference examples

- Real story: [`stories/tortoise-and-hare/book.json`](../stories/tortoise-and-hare/book.json), its [`manuscript.md`](../stories/tortoise-and-hare/manuscript.md), and [`story-brief.md`](../stories/tortoise-and-hare/story-brief.md). It has 10 pages, reserved `tortoise-and-hare-<page-id>` scene keys, a composed cover read-aloud, a moral end page, and a sibling `narration.json` manifest with 32 committed sentence clips (auto-detected and validated).
- Valid fixture with narration: `tests/fixtures/books/fixture-pond/` (`book.json`, `manuscript.md`, `narration.json`, and synthetic clips under `public/audio/fixture-pond/`).
- Invalid fixtures: `tests/fixtures/books/invalid/`.
- Unit tests: `tests/unit/book-schema.test.ts` and `tests/unit/validate-books.test.ts`.
- Implementation: `src/lib/book/` and `tools/content/validate-books.ts`; script wiring in `package.json`.
