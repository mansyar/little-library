import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BookManifestSchema,
  MAX_STORY_PAGE_WORDS,
  MIN_STORY_PAGE_WORDS,
  NarrationManifestSchema,
  STORY_PAGE_COUNT,
  composeCoverReadAloud,
  countWords,
  sceneKeyForPage,
} from '../../src/lib/book/index.ts';
import type { BookManifest, NarrationManifest } from '../../src/lib/book/index.ts';

export interface BookValidationResult {
  readonly directory: string;
  readonly file: string;
  readonly storyId: string;
  readonly errors: string[];
}

export interface ContentValidationResult {
  readonly ok: boolean;
  readonly books: BookValidationResult[];
  readonly errors: string[];
  readonly summary: string;
}

export interface CliIo {
  log: (message: string) => void;
  error: (message: string) => void;
}

interface SchemaIssueLike {
  readonly code: string;
  readonly message: string;
  readonly path: ReadonlyArray<PropertyKey>;
  readonly keys?: readonly string[];
}

interface ParsedTapMoment {
  readonly accessibleLabel: string;
  readonly caption: string;
  readonly cue: string;
  readonly response: string;
}

interface ParsedTapMomentResult {
  readonly errors: string[];
  readonly value?: ParsedTapMoment;
}

interface ManuscriptSection {
  readonly label: string;
  readonly fields: ReadonlyMap<string, readonly string[]>;
}

interface ParsedManuscript {
  readonly errors: string[];
  readonly title?: string;
  readonly tagline?: string;
  readonly credit?: string;
  readonly sections: readonly ManuscriptSection[];
}

const PAGE_LABELS: readonly string[] = [
  'Cover',
  ...Array.from({ length: STORY_PAGE_COUNT }, (_, index) => `Story Page ${index + 1}`),
  'End Page',
];

function isFile(path: string): boolean {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

function isDirectory(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readTextFile(path: string): string | undefined {
  if (!isFile(path)) {
    return undefined;
  }
  try {
    return readFileSync(path, 'utf8');
  } catch {
    return undefined;
  }
}

function relativeDisplayPath(root: string, path: string): string {
  return relative(root, path).replace(/\\/g, '/');
}

function normalizeWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function stripMarkdownEmphasis(value: string): string {
  let result = value.trim();
  let previous: string;
  do {
    previous = result;
    result = result
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/_([^_]+)_/g, '$1');
  } while (result !== previous);
  return normalizeWhitespace(result);
}

function formatIssuePath(path: ReadonlyArray<PropertyKey>): string {
  return path.length === 0 ? '<root>' : path.map((segment) => String(segment)).join('.');
}

function formatSchemaIssues(file: string, issues: readonly SchemaIssueLike[]): string[] {
  const errors: string[] = [];
  for (const issue of issues) {
    const basePath = formatIssuePath(issue.path);
    if (issue.code === 'unrecognized_keys' && issue.keys !== undefined && issue.keys.length > 0) {
      for (const key of issue.keys) {
        const keyPath = basePath === '<root>' ? key : `${basePath}.${key}`;
        errors.push(`${file}: ${keyPath}: Unrecognized key: "${key}"`);
      }
      continue;
    }
    errors.push(`${file}: ${basePath}: ${issue.message}`);
  }
  return errors;
}

function parseFields(body: string): Map<string, string[]> {
  const fields = new Map<string, string[]>();
  const lines = body.split('\n');
  const fieldPattern = /^\*\*([^*]+?)\*\*\s*:?\s*(.*)$/;
  let currentLabel: string | undefined;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length === 0) {
      currentLabel = undefined;
      continue;
    }
    const fieldMatch = fieldPattern.exec(line);
    if (fieldMatch !== null) {
      const label = (fieldMatch[1] ?? '').replace(/:\s*$/, '').trim();
      const value = (fieldMatch[2] ?? '').trim();
      const values = fields.get(label) ?? [];
      values.push(value);
      fields.set(label, values);
      currentLabel = label;
      continue;
    }
    if (line.startsWith('#')) {
      currentLabel = undefined;
      continue;
    }
    if (currentLabel !== undefined) {
      const values = fields.get(currentLabel);
      if (values !== undefined && values.length > 0) {
        const lastIndex = values.length - 1;
        const previous = values[lastIndex] ?? '';
        values[lastIndex] = previous.length === 0 ? line : `${previous} ${line}`;
      }
    }
  }
  return fields;
}

function parseManuscript(source: string): ParsedManuscript {
  const normalized = source.replace(/\r\n?/g, '\n');
  const errors: string[] = [];
  const headingPattern = /^##(?!#)\s+(.+?)\s*$/gm;
  const headings: { label: string; bodyStart: number; start: number }[] = [];
  let headingMatch = headingPattern.exec(normalized);
  while (headingMatch !== null) {
    headings.push({
      bodyStart: headingMatch.index + headingMatch[0].length,
      label: (headingMatch[1] ?? '').trim(),
      start: headingMatch.index,
    });
    headingMatch = headingPattern.exec(normalized);
  }

  if (headings.length === 0) {
    errors.push(
      `page headings: expected ${PAGE_LABELS.length} "##" page headings (${PAGE_LABELS.slice(0, 2).join(', ')}, ..., ${PAGE_LABELS.at(-1) ?? ''}), found none`,
    );
  } else {
    if (headings.length !== PAGE_LABELS.length) {
      errors.push(
        `page headings: expected exactly ${PAGE_LABELS.length} "##" page headings, found ${headings.length}`,
      );
    }
    const compareCount = Math.max(headings.length, PAGE_LABELS.length);
    for (let index = 0; index < compareCount; index += 1) {
      const expected = PAGE_LABELS[index];
      const actual = headings[index]?.label;
      if (expected !== undefined && actual === undefined) {
        errors.push(`page heading ${index + 1}: missing "## ${expected}"`);
      } else if (expected === undefined && actual !== undefined) {
        errors.push(
          `page heading ${index + 1}: unexpected heading "## ${actual}" (expected only ${PAGE_LABELS.length} pages)`,
        );
      } else if (expected !== undefined && actual !== undefined && actual !== expected) {
        errors.push(`page heading ${index + 1}: expected "## ${expected}" (found "## ${actual}")`);
      }
    }
  }

  const firstHeadingStart = headings[0]?.start ?? normalized.length;
  const topText = normalized.slice(0, firstHeadingStart);
  const h1Match = /^#(?!#)\s+(.+?)\s*$/m.exec(topText);
  const title = h1Match?.[1] === undefined ? undefined : stripMarkdownEmphasis(h1Match[1]);
  if (title === undefined || title.length === 0) {
    errors.push('missing "# Title" heading');
  }

  const topLines = topText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const h3Line = topLines.find((line) => /^###(?!#)\s+/.test(line));
  let tagline: string | undefined;
  if (h3Line !== undefined) {
    tagline = stripMarkdownEmphasis(h3Line.replace(/^###(?!#)\s+/, ''));
  }
  const plainLines = topLines.filter((line) => !line.startsWith('#') && !line.startsWith('**'));
  let credit: string | undefined;
  if (tagline === undefined && plainLines.length >= 2) {
    tagline = stripMarkdownEmphasis(plainLines[0] ?? '');
    credit = stripMarkdownEmphasis(plainLines[1] ?? '');
  } else if (plainLines.length > 0) {
    credit = stripMarkdownEmphasis(plainLines[0] ?? '');
  }

  const sections: ManuscriptSection[] = headings.map((heading, index) => {
    const end = headings[index + 1]?.start ?? normalized.length;
    const body = normalized.slice(heading.bodyStart, end);
    return { fields: parseFields(body), label: heading.label };
  });

  return { credit, errors, sections, tagline, title };
}

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith('“') && trimmed.endsWith('”')))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function parseTapMomentField(text: string): ParsedTapMomentResult {
  const errors: string[] = [];
  const markers = {
    cue: 'Cue:',
    response: 'Tap response:',
    caption: 'On-screen text:',
    accessible: 'Accessible alternative:',
  };
  const positions = {
    accessible: text.indexOf(markers.accessible),
    caption: text.indexOf(markers.caption),
    cue: text.indexOf(markers.cue),
    response: text.indexOf(markers.response),
  };
  const missing = (Object.keys(markers) as Array<keyof typeof markers>).filter(
    (key) => positions[key] < 0,
  );
  if (missing.length > 0) {
    return {
      errors: [
        `Tap moment must include "Cue:", "Tap response:", "On-screen text:" and "Accessible alternative:" (missing ${missing.map((key) => `"${markers[key]}"`).join(', ')})`,
      ],
    };
  }
  if (
    positions.cue >= positions.response ||
    positions.response >= positions.caption ||
    positions.caption >= positions.accessible
  ) {
    return {
      errors: [
        'Tap moment segments must appear in order: Cue, Tap response, On-screen text, Accessible alternative',
      ],
    };
  }

  const cue = normalizeWhitespace(
    text.slice(positions.cue + markers.cue.length, positions.response),
  );
  const response = normalizeWhitespace(
    text.slice(positions.response + markers.response.length, positions.caption),
  );
  const caption = stripWrappingQuotes(
    normalizeWhitespace(
      text.slice(positions.caption + markers.caption.length, positions.accessible),
    ),
  );
  const accessibleAlternative = normalizeWhitespace(
    text.slice(positions.accessible + markers.accessible.length),
  );
  const labelMatch = /["“]([^"”]+)["”]/.exec(accessibleAlternative);
  const accessibleLabel = normalizeWhitespace(labelMatch?.[1] ?? accessibleAlternative);

  const segments: Array<[string, string]> = [
    ['cue', cue],
    ['response', response],
    ['caption', caption],
    ['accessibleLabel', accessibleLabel],
  ];
  for (const [name, value] of segments) {
    if (value.length === 0) {
      errors.push(`Tap moment "${name}" must not be empty`);
    }
  }
  if (errors.length > 0) {
    return { errors };
  }
  return { errors: [], value: { accessibleLabel, caption, cue, response } };
}

function singleField(
  section: ManuscriptSection,
  label: string,
  file: string,
  errors: string[],
): string | undefined {
  const values = section.fields.get(label) ?? [];
  if (values.length === 0) {
    errors.push(`${file}: ${section.label}: missing required field "${label}"`);
    return undefined;
  }
  if (values.length > 1) {
    errors.push(
      `${file}: ${section.label}: field "${label}" must appear once (found ${values.length})`,
    );
  }
  const value = normalizeWhitespace(values[0] ?? '');
  if (value.length === 0) {
    errors.push(`${file}: ${section.label}: field "${label}" must not be empty`);
    return undefined;
  }
  return value;
}

function rejectUnsupportedTapMoment(
  section: ManuscriptSection,
  manuscriptFile: string,
  errors: string[],
): void {
  const values = section.fields.get('Tap moment') ?? [];
  if (values.some((value) => normalizeWhitespace(value).length > 0)) {
    errors.push(
      `${manuscriptFile}: ${section.label}: field "Tap moment" is not supported on Cover or End Page sections in schemaVersion 1`,
    );
  }
}

function coverValue(
  section: ManuscriptSection,
  label: string,
  fallback: string | undefined,
  file: string,
  errors: string[],
): string | undefined {
  const values = section.fields.get(label) ?? [];
  if (values.length > 0) {
    if (values.length > 1) {
      errors.push(
        `${file}: ${section.label}: field "${label}" must appear once (found ${values.length})`,
      );
    }
    const value = stripMarkdownEmphasis(values[0] ?? '');
    if (value.length === 0) {
      errors.push(`${file}: ${section.label}: field "${label}" must not be empty`);
      return undefined;
    }
    return value;
  }
  if (fallback === undefined || fallback.length === 0) {
    errors.push(`${file}: ${section.label}: missing required cover field "${label}"`);
    return undefined;
  }
  return fallback;
}

function validateBookSemantics(book: BookManifest, file: string): string[] {
  const errors: string[] = [];
  book.pages.forEach((page, index) => {
    const expectedSceneKey = sceneKeyForPage(book.id, page.id);
    if (page.sceneKey !== expectedSceneKey) {
      errors.push(
        `${file}: pages.${index}.sceneKey: must be "${expectedSceneKey}" (found "${page.sceneKey}")`,
      );
    }
  });

  const coverIndex = book.pages.findIndex((page) => page.kind === 'cover');
  const cover = book.pages[coverIndex];
  if (cover?.kind === 'cover') {
    if (cover.title !== book.title) {
      errors.push(
        `${file}: pages.${coverIndex}.title: must match manifest title "${book.title}" (found "${cover.title}")`,
      );
    }
    if (book.subtitle !== undefined && cover.tagline !== book.subtitle) {
      errors.push(
        `${file}: pages.${coverIndex}.tagline: must match manifest subtitle "${book.subtitle}" (found "${cover.tagline}")`,
      );
    }
    if (cover.credit !== book.credit) {
      errors.push(
        `${file}: pages.${coverIndex}.credit: must match manifest credit "${book.credit}" (found "${cover.credit}")`,
      );
    }
    const expectedReadAloud = composeCoverReadAloud(cover.title, cover.tagline, cover.credit);
    if (cover.readAloud !== expectedReadAloud) {
      errors.push(
        `${file}: pages.${coverIndex}.readAloud: must be "${expectedReadAloud}" (found "${cover.readAloud}")`,
      );
    }
  }

  const endIndex = book.pages.findIndex((page) => page.kind === 'end');
  const end = book.pages[endIndex];
  if (
    end?.kind === 'end' &&
    !normalizeWhitespace(end.readAloud).includes(normalizeWhitespace(end.moral))
  ) {
    errors.push(`${file}: pages.${endIndex}.readAloud: must include the moral line "${end.moral}"`);
  }

  return errors;
}

function validateManuscript(
  book: BookManifest,
  root: string,
  storyDir: string,
  bookFile: string,
): string[] {
  const manuscriptPath = join(storyDir, 'manuscript.md');
  const manuscriptFile = relativeDisplayPath(root, manuscriptPath);
  if (!isFile(manuscriptPath)) {
    return [`${manuscriptFile}: missing manuscript file for ${bookFile}`];
  }
  const text = readTextFile(manuscriptPath);
  if (text === undefined) {
    return [`${manuscriptFile}: cannot read manuscript file`];
  }
  const parsed = parseManuscript(text);
  if (parsed.errors.length > 0) {
    return parsed.errors.map((error) => `${manuscriptFile}: ${error}`);
  }

  const errors: string[] = [];
  const coverSection = parsed.sections[0];
  const coverPage = book.pages[0];
  if (coverSection !== undefined && coverPage?.kind === 'cover') {
    const title = coverValue(coverSection, 'Title', parsed.title, manuscriptFile, errors);
    const tagline = coverValue(coverSection, 'Tagline', parsed.tagline, manuscriptFile, errors);
    const credit = coverValue(coverSection, 'Credit', parsed.credit, manuscriptFile, errors);
    singleField(coverSection, 'Illustration brief', manuscriptFile, errors);
    singleField(coverSection, 'Narration & sound', manuscriptFile, errors);
    rejectUnsupportedTapMoment(coverSection, manuscriptFile, errors);

    if (title !== undefined && normalizeWhitespace(coverPage.title) !== title) {
      errors.push(
        `${bookFile}: pages.0.title: must match manuscript title "${title}" (found "${coverPage.title}")`,
      );
    }
    if (tagline !== undefined && normalizeWhitespace(coverPage.tagline) !== tagline) {
      errors.push(
        `${bookFile}: pages.0.tagline: must match manuscript tagline "${tagline}" (found "${coverPage.tagline}")`,
      );
    }
    if (credit !== undefined && normalizeWhitespace(coverPage.credit) !== credit) {
      errors.push(
        `${bookFile}: pages.0.credit: must match manuscript credit "${credit}" (found "${coverPage.credit}")`,
      );
    }
  }

  for (let pageNumber = 1; pageNumber <= STORY_PAGE_COUNT; pageNumber += 1) {
    const section = parsed.sections[pageNumber];
    const page = book.pages[pageNumber];
    if (section === undefined || page?.kind !== 'story') {
      continue;
    }

    const readAloud = singleField(section, 'Read-aloud', manuscriptFile, errors);
    singleField(section, 'Illustration brief', manuscriptFile, errors);
    singleField(section, 'Narration & sound', manuscriptFile, errors);

    if (readAloud !== undefined) {
      const wordCount = countWords(readAloud);
      if (wordCount < MIN_STORY_PAGE_WORDS || wordCount > MAX_STORY_PAGE_WORDS) {
        errors.push(
          `${manuscriptFile}: ${section.label} Read-aloud: must contain ${MIN_STORY_PAGE_WORDS}-${MAX_STORY_PAGE_WORDS} whitespace-delimited words (found ${wordCount})`,
        );
      }
      if (normalizeWhitespace(page.readAloud) !== readAloud) {
        errors.push(
          `${bookFile}: pages.${pageNumber}.readAloud: must match manuscript read-aloud text "${readAloud}" (found "${page.readAloud}")`,
        );
      }
    }

    const tapValues = section.fields.get('Tap moment') ?? [];
    if (tapValues.length === 0) {
      errors.push(`${manuscriptFile}: ${section.label}: missing required field "Tap moment"`);
    } else if (tapValues.length > 1) {
      errors.push(
        `${manuscriptFile}: ${section.label}: field "Tap moment" must appear once (found ${tapValues.length})`,
      );
    } else {
      const parsedTap = parseTapMomentField(tapValues[0] ?? '');
      for (const tapError of parsedTap.errors) {
        errors.push(`${manuscriptFile}: ${section.label}: ${tapError}`);
      }
      if (parsedTap.value !== undefined) {
        const fields: Array<[keyof ParsedTapMoment, string]> = [
          ['cue', page.tapMoment.cue],
          ['response', page.tapMoment.response],
          ['caption', page.tapMoment.caption],
          ['accessibleLabel', page.tapMoment.accessibleLabel],
        ];
        for (const [field, bookValue] of fields) {
          const manuscriptValue = parsedTap.value[field];
          if (normalizeWhitespace(bookValue) !== manuscriptValue) {
            errors.push(
              `${bookFile}: pages.${pageNumber}.tapMoment.${field}: must match manuscript Tap moment ${field} "${manuscriptValue}" (found "${bookValue}")`,
            );
          }
        }
      }
    }
  }

  const endSection = parsed.sections[PAGE_LABELS.length - 1];
  const endPage = book.pages[book.pages.length - 1];
  if (endSection !== undefined && endPage?.kind === 'end') {
    const closing = singleField(endSection, 'Read-aloud', manuscriptFile, errors);
    const moral = singleField(endSection, 'Moral', manuscriptFile, errors);
    singleField(endSection, 'Illustration brief', manuscriptFile, errors);
    singleField(endSection, 'Narration & sound', manuscriptFile, errors);
    rejectUnsupportedTapMoment(endSection, manuscriptFile, errors);

    if (closing !== undefined && moral !== undefined) {
      const normalizedClosing = normalizeWhitespace(closing);
      const normalizedMoral = normalizeWhitespace(moral);
      const expectedReadAloud = normalizedClosing.endsWith(normalizedMoral)
        ? normalizedClosing
        : `${normalizedClosing} ${normalizedMoral}`;
      if (normalizeWhitespace(endPage.readAloud) !== expectedReadAloud) {
        errors.push(
          `${bookFile}: pages.${book.pages.length - 1}.readAloud: must match manuscript end read-aloud text "${expectedReadAloud}" (found "${endPage.readAloud}")`,
        );
      }
      if (normalizeWhitespace(endPage.moral) !== normalizedMoral) {
        errors.push(
          `${bookFile}: pages.${book.pages.length - 1}.moral: must match manuscript moral "${normalizedMoral}" (found "${endPage.moral}")`,
        );
      }
    }
  }

  return errors;
}

function validateNarration(
  book: BookManifest,
  root: string,
  storyDir: string,
  bookFile: string,
): string[] {
  const declaredManifest = book.narration?.manifest;
  let narrationPath: string;
  if (declaredManifest !== undefined) {
    narrationPath = resolve(storyDir, declaredManifest);
    if (!isFile(narrationPath)) {
      const expectedFile = relativeDisplayPath(root, narrationPath);
      return [
        `${bookFile}: narration.manifest: declared narration manifest "${declaredManifest}" does not exist (expected ${expectedFile})`,
      ];
    }
  } else {
    narrationPath = join(storyDir, 'narration.json');
    if (!isFile(narrationPath)) {
      return [];
    }
  }

  const narrationFile = relativeDisplayPath(root, narrationPath);
  const text = readTextFile(narrationPath);
  if (text === undefined) {
    return [`${narrationFile}: <root>: cannot read narration manifest`];
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return [`${narrationFile}: <root>: invalid JSON (${detail})`];
  }
  const parsed = NarrationManifestSchema.safeParse(raw);
  if (!parsed.success) {
    return formatSchemaIssues(narrationFile, parsed.error.issues);
  }

  const narration: NarrationManifest = parsed.data;
  const errors: string[] = [];
  if (narration.storyId !== book.id) {
    errors.push(
      `${narrationFile}: storyId: must match book id "${book.id}" (found "${narration.storyId}")`,
    );
  }

  const pageOrder = new Map<string, number>();
  book.pages.forEach((page, index) => pageOrder.set(page.id, index));
  const pageSentenceTexts = new Map<string, string[]>();
  let lastPageOrder = -1;

  narration.sentences.forEach((sentence, sentenceIndex) => {
    const order = pageOrder.get(sentence.pageId);
    if (order === undefined) {
      errors.push(
        `${narrationFile}: sentences.${sentenceIndex}.pageId: unknown page id "${sentence.pageId}"`,
      );
    } else {
      if (order < lastPageOrder) {
        errors.push(
          `${narrationFile}: sentences.${sentenceIndex}.pageId: sentence for page "${sentence.pageId}" is out of page order`,
        );
      }
      lastPageOrder = Math.max(lastPageOrder, order);
      const texts = pageSentenceTexts.get(sentence.pageId) ?? [];
      texts.push(normalizeWhitespace(sentence.text));
      pageSentenceTexts.set(sentence.pageId, texts);
    }

    const wordReconstruction = normalizeWhitespace(
      sentence.words.map((word) => word.text).join(' '),
    );
    if (wordReconstruction !== normalizeWhitespace(sentence.text)) {
      errors.push(
        `${narrationFile}: sentences.${sentenceIndex}.words: word tokens must reconstruct sentence text "${normalizeWhitespace(sentence.text)}" (found "${wordReconstruction}")`,
      );
    }

    const expectedClipPrefix = `audio/${book.id}/`;
    if (!sentence.clip.startsWith(expectedClipPrefix)) {
      errors.push(
        `${narrationFile}: sentences.${sentenceIndex}.clip: clip path must stay under "public/audio/${book.id}/" (found "${sentence.clip}")`,
      );
    } else {
      const clipPath = resolve(root, 'public', sentence.clip);
      if (!isFile(clipPath)) {
        errors.push(
          `${narrationFile}: sentences.${sentenceIndex}.clip: clip file "public/${sentence.clip}" does not exist`,
        );
      }
    }
  });

  book.pages.forEach((page, pageIndex) => {
    const texts = pageSentenceTexts.get(page.id) ?? [];
    const expected = normalizeWhitespace(page.readAloud);
    const reconstructed = normalizeWhitespace(texts.join(' '));
    if (reconstructed !== expected) {
      if (texts.length === 0) {
        errors.push(
          `${narrationFile}: sentences: missing sentences for page "${page.id}" (expected "${expected}")`,
        );
      } else {
        errors.push(
          `${narrationFile}: sentences: sentences for page "${page.id}" (book page ${pageIndex}) must reconstruct read-aloud text "${expected}" (found "${reconstructed}")`,
        );
      }
    }
  });

  return errors;
}

function validateBookDirectory(
  root: string,
  storyDir: string,
  bookPath: string,
  directoryDisplay: string,
  fileDisplay: string,
): BookValidationResult {
  const text = readTextFile(bookPath);
  if (text === undefined) {
    return {
      directory: directoryDisplay,
      errors: [`${fileDisplay}: <root>: cannot read book manifest`],
      file: fileDisplay,
      storyId: '',
    };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return {
      directory: directoryDisplay,
      errors: [`${fileDisplay}: <root>: invalid JSON (${detail})`],
      file: fileDisplay,
      storyId: '',
    };
  }
  const parsed = BookManifestSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      directory: directoryDisplay,
      errors: formatSchemaIssues(fileDisplay, parsed.error.issues),
      file: fileDisplay,
      storyId: '',
    };
  }

  const book = parsed.data;
  const errors = [
    ...validateBookSemantics(book, fileDisplay),
    ...validateManuscript(book, root, storyDir, fileDisplay),
    ...validateNarration(book, root, storyDir, fileDisplay),
  ];
  return { directory: directoryDisplay, errors, file: fileDisplay, storyId: book.id };
}

/** Validates every story manifest discovered under the stories directory for a repository root. */
export function runValidation(root: string = process.cwd()): ContentValidationResult {
  const resolvedRoot = resolve(root);
  const discoveryErrors: string[] = [];
  const books: BookValidationResult[] = [];
  const storiesDir = join(resolvedRoot, 'stories');

  if (!isDirectory(storiesDir)) {
    discoveryErrors.push('stories: missing stories directory "stories"');
  } else {
    let names: string[];
    try {
      names = readdirSync(storiesDir)
        .filter((name) => isDirectory(join(storiesDir, name)))
        .toSorted();
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      names = [];
      discoveryErrors.push(`stories: cannot read stories directory "stories" (${detail})`);
    }

    let discovered = 0;
    for (const name of names) {
      const storyDir = join(storiesDir, name);
      const bookPath = join(storyDir, 'book.json');
      if (!isFile(bookPath)) {
        continue;
      }
      discovered += 1;
      books.push(
        validateBookDirectory(
          resolvedRoot,
          storyDir,
          bookPath,
          `stories/${name}`,
          `stories/${name}/book.json`,
        ),
      );
    }
    if (discovered === 0 && discoveryErrors.length === 0) {
      discoveryErrors.push(
        'stories: no book manifests found under "stories" (expected stories/*/book.json)',
      );
    }
  }

  const errors = [...discoveryErrors, ...books.flatMap((book) => book.errors)];
  const ok = errors.length === 0;
  const summary = ok
    ? `Content validation passed: ${books.length} story manifest${books.length === 1 ? '' : 's'} validated (${books.map((book) => book.file).join(', ')}).`
    : `Content validation failed: ${errors.length} issue(s) across ${books.length} story manifest${books.length === 1 ? '' : 's'}.`;
  return { books, errors, ok, summary };
}

export function main(argv: readonly string[] = process.argv, io: CliIo = console): number {
  const rootArg = argv[2];
  const root = rootArg !== undefined && rootArg.length > 0 ? resolve(rootArg) : process.cwd();
  const result = runValidation(root);
  if (result.ok) {
    io.log(result.summary);
    return 0;
  }
  io.error(result.summary);
  for (const error of result.errors) {
    io.error(`  - ${error}`);
  }
  return 1;
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) {
    return false;
  }
  return import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  process.exitCode = main();
}
