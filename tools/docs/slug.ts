function stripInlineMarkdown(value: string): string {
  let result = value;
  let previous: string;
  do {
    previous = result;
    result = result
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/!\[([^\]]*)\]\[[^\]]*\]/g, '$1')
      .replace(/\[([^\]]*)\]\[[^\]]*\]/g, '$1')
      .replace(/(`+)([^`]*?)\1/g, '$2')
      .replace(/<[^>]+>/g, '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/\*(.*?)\*/g, '$1')
      .replace(/(^|[^\p{L}\p{N}_])(__?)(?=\S)(.+?)(?<=\S)\2(?![\p{L}\p{N}_])/gu, '$1$3')
      .replace(/\\([\\`*{}[\]()#+\-.!_>~|])/g, '$1');
  } while (result !== previous);
  return result;
}

/** Flattens inline Markdown formatting (links, emphasis, code, HTML) to plain heading text. */
export function flattenInlineMarkdown(value: string): string {
  return stripInlineMarkdown(value);
}

/** Generates a GitHub-compatible heading slug, preserving Unicode letters and numbers. */
export function slugifyHeading(value: string): string {
  return flattenInlineMarkdown(value)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** Builds the set of heading anchors for a document, adding `-1`, `-2`, ... suffixes for duplicates. */
export function collectHeadingAnchors(headings: readonly string[]): Set<string> {
  const anchors = new Set<string>();
  const counts = new Map<string, number>();
  for (const heading of headings) {
    const base = slugifyHeading(heading);
    if (base.length === 0) {
      continue;
    }
    let slug = base;
    if (anchors.has(slug)) {
      let count = counts.get(base) ?? 0;
      do {
        count += 1;
        slug = `${base}-${count}`;
      } while (anchors.has(slug));
      counts.set(base, count);
    } else if (!counts.has(base)) {
      counts.set(base, 0);
    }
    anchors.add(slug);
  }
  return anchors;
}
