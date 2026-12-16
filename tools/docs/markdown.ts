export interface MarkdownHeading {
  readonly text: string;
  readonly line: number;
}

export interface MarkdownLink {
  readonly target: string;
  readonly line: number;
  readonly kind: 'link' | 'image' | 'reference';
}

export interface MarkdownIssue {
  readonly line: number;
  readonly message: string;
}

export interface MarkdownScan {
  readonly headings: MarkdownHeading[];
  readonly links: MarkdownLink[];
  readonly issues: MarkdownIssue[];
}

interface Fence {
  readonly char: string;
  readonly length: number;
}

interface ParsedInlineTarget {
  readonly target: string;
  readonly endIndex: number;
  readonly issue?: string;
}

function isEscaped(text: string, index: number): boolean {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === '\\'; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function openingFence(line: string): Fence | null {
  const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if (match === null) {
    return null;
  }
  const marker = match[1] ?? '';
  const rest = match[2] ?? '';
  const char = marker[0];
  if (char === undefined) {
    return null;
  }
  if (char === '`' && rest.includes('`')) {
    return null;
  }
  return { char, length: marker.length };
}

function closesFence(line: string, fence: Fence): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
  if (match === null) {
    return false;
  }
  const marker = match[1] ?? '';
  return marker[0] === fence.char && marker.length >= fence.length;
}

/** Blanks inline code spans while keeping character positions and line numbers intact. */
export function maskInlineCode(line: string): string {
  let result = '';
  let i = 0;
  while (i < line.length) {
    const char = line[i];
    if (char === '`' && !isEscaped(line, i)) {
      let openingRun = 0;
      while (line[i + openingRun] === '`') {
        openingRun += 1;
      }
      let j = i + openingRun;
      let closingEnd = -1;
      while (j < line.length) {
        if (line[j] === '`') {
          let closingRun = 0;
          while (line[j + closingRun] === '`') {
            closingRun += 1;
          }
          if (closingRun === openingRun) {
            closingEnd = j + closingRun;
            break;
          }
          j += closingRun;
        } else {
          j += 1;
        }
      }
      if (closingEnd !== -1) {
        result += ' '.repeat(closingEnd - i);
        i = closingEnd;
        continue;
      }
      result += line.slice(i, i + openingRun);
      i += openingRun;
      continue;
    }
    result += char ?? '';
    i += 1;
  }
  return result;
}

function parseInlineDestination(line: string, openParen: number): ParsedInlineTarget {
  const length = line.length;
  let i = openParen + 1;
  while (i < length && /\s/.test(line[i] ?? '')) {
    i += 1;
  }
  if (i >= length) {
    return { target: '', endIndex: length, issue: 'malformed link: missing closing ")"' };
  }
  if (line[i] === ')') {
    return { target: '', endIndex: i, issue: 'empty link target' };
  }

  let target = '';
  if (line[i] === '<') {
    const close = line.indexOf('>', i + 1);
    if (close === -1) {
      return {
        target: '',
        endIndex: length,
        issue: 'malformed link: unterminated angle-bracket destination',
      };
    }
    target = line.slice(i + 1, close);
    i = close + 1;
  } else {
    const start = i;
    let depth = 0;
    while (i < length) {
      const char = line[i];
      if (char === undefined || /\s/.test(char)) {
        break;
      }
      if (char === '(') {
        depth += 1;
        i += 1;
        continue;
      }
      if (char === ')') {
        if (depth === 0) {
          break;
        }
        depth -= 1;
        i += 1;
        continue;
      }
      i += 1;
    }
    target = line.slice(start, i);
  }

  if (target.length === 0) {
    return { target: '', endIndex: i, issue: 'empty link target' };
  }

  while (i < length && /\s/.test(line[i] ?? '')) {
    i += 1;
  }
  if (i >= length) {
    return { target, endIndex: length, issue: 'malformed link: missing closing ")"' };
  }

  const char = line[i];
  if (char === ')') {
    return { target, endIndex: i };
  }

  if (char === '"' || char === "'") {
    const quote = char;
    i += 1;
    let closed = false;
    while (i < length) {
      if (line[i] === '\\') {
        i += 2;
        continue;
      }
      if (line[i] === quote) {
        closed = true;
        i += 1;
        break;
      }
      i += 1;
    }
    if (!closed) {
      return { target, endIndex: length, issue: 'malformed link: unterminated title' };
    }
  } else if (char === '(') {
    i += 1;
    let closed = false;
    while (i < length) {
      if (line[i] === '\\') {
        i += 2;
        continue;
      }
      if (line[i] === ')') {
        closed = true;
        i += 1;
        break;
      }
      i += 1;
    }
    if (!closed) {
      return { target, endIndex: length, issue: 'malformed link: unterminated title' };
    }
  } else {
    return { target, endIndex: i, issue: 'malformed link: unexpected text after destination' };
  }

  while (i < length && /\s/.test(line[i] ?? '')) {
    i += 1;
  }
  if (i >= length) {
    return { target, endIndex: length, issue: 'malformed link: missing closing ")"' };
  }
  if (line[i] !== ')') {
    return { target, endIndex: i, issue: 'malformed link: expected ")" after title' };
  }
  return { target, endIndex: i };
}

function extractInlineLinks(
  line: string,
  lineNumber: number,
  links: MarkdownLink[],
  issues: MarkdownIssue[],
): void {
  const masked = maskInlineCode(line);
  let i = 0;
  while (i < masked.length) {
    const char = masked[i];
    let bracketIndex = -1;
    let kind: 'link' | 'image' | null = null;
    if (char === '!' && masked[i + 1] === '[' && !isEscaped(masked, i + 1)) {
      bracketIndex = i + 1;
      kind = 'image';
    } else if (char === '[' && !isEscaped(masked, i)) {
      bracketIndex = i;
      kind = 'link';
    }
    if (kind === null || bracketIndex === -1) {
      i += 1;
      continue;
    }

    let depth = 0;
    let close = -1;
    for (let j = bracketIndex; j < masked.length; j += 1) {
      if (isEscaped(masked, j)) {
        continue;
      }
      const candidate = masked[j];
      if (candidate === '[') {
        depth += 1;
      } else if (candidate === ']') {
        depth -= 1;
        if (depth === 0) {
          close = j;
          break;
        }
      }
    }
    if (close === -1) {
      i += 1;
      continue;
    }
    if (masked[close + 1] !== '(') {
      i = bracketIndex + 1;
      continue;
    }

    const parsed = parseInlineDestination(masked, close + 1);
    if (parsed.issue !== undefined) {
      issues.push({ line: lineNumber, message: parsed.issue });
      i = Math.max(parsed.endIndex + 1, close + 2);
      continue;
    }
    links.push({ target: parsed.target, line: lineNumber, kind });
    i = parsed.endIndex + 1;
  }
}

function parseReferenceTarget(
  label: string,
  rest: string,
): { readonly target: string } | { readonly issue: string } {
  const value = rest.trim();
  if (value.length === 0) {
    return { issue: `malformed reference definition "${label}": missing link target` };
  }
  if (value.startsWith('<')) {
    const close = value.indexOf('>', 1);
    if (close === -1) {
      return {
        issue: `malformed reference definition "${label}": unterminated angle-bracket destination`,
      };
    }
    const target = value.slice(1, close);
    if (target.length === 0) {
      return { issue: `empty link target in reference definition "${label}"` };
    }
    return { target };
  }
  const whitespace = value.search(/[ \t]/);
  const target = whitespace === -1 ? value : value.slice(0, whitespace);
  if (target.length === 0) {
    return { issue: `empty link target in reference definition "${label}"` };
  }
  return { target };
}

/** Scans Markdown for headings, inline/reference links, and malformed link syntax. */
export function scanMarkdown(source: string): MarkdownScan {
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  const headings: MarkdownHeading[] = [];
  const links: MarkdownLink[] = [];
  const issues: MarkdownIssue[] = [];
  let fence: Fence | null = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const lineNumber = index + 1;

    if (fence !== null) {
      if (closesFence(line, fence)) {
        fence = null;
      }
      continue;
    }
    const opened = openingFence(line);
    if (opened !== null) {
      fence = opened;
      continue;
    }
    if (/^(?: {4}|\t)/.test(line)) {
      continue;
    }

    const headingMatch = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?[ \t]*$/.exec(line);
    if (headingMatch !== null) {
      const content = (headingMatch[2] ?? '').replace(/[ \t]+#+[ \t]*$/, '').trim();
      headings.push({ text: content, line: lineNumber });
    }

    const definitionMatch = /^ {0,3}\[([^\]]+)\]:[ \t]*(.*)$/.exec(line);
    if (definitionMatch !== null) {
      const label = definitionMatch[1] ?? '';
      if (!label.startsWith('^')) {
        const parsed = parseReferenceTarget(label, definitionMatch[2] ?? '');
        if ('issue' in parsed) {
          issues.push({ line: lineNumber, message: parsed.issue });
        } else {
          links.push({ target: parsed.target, line: lineNumber, kind: 'reference' });
        }
        continue;
      }
    }

    extractInlineLinks(line, lineNumber, links, issues);
  }

  return { headings, links, issues };
}
