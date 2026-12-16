import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  KIT_LAYERS,
  KIT_PART_KINDS,
  KitManifestSchema,
  formatKitIssues,
} from '../../src/lib/art/kit-schema.ts';
import type { KitLayer, KitManifest, KitPart, KitPartKind } from '../../src/lib/art/kit-schema.ts';

export const KIT_ROOT = 'src/lib/art/kits/tortoise-and-hare';
export const KIT_MANIFEST_PATH = `${KIT_ROOT}/kit.json`;
export const KIT_GALLERY_DIR = 'docs/art/gallery';
export const KIT_GALLERY_INDEX_PATH = `${KIT_GALLERY_DIR}/index.html`;
export const KIT_GALLERY_CSS_PATH = `${KIT_GALLERY_DIR}/gallery.css`;

const GALLERY_TOKENS = [
  '--art-depth-foreground',
  '--art-depth-sky-low',
  '--art-light-shadow-soft',
  '--art-meadow-buttercup',
  '--art-meadow-cream',
  '--art-meadow-paper',
  '--art-meadow-paper-deep',
  '--art-ui-accent',
  '--art-ui-accent-strong',
  '--art-ui-cue',
  '--art-ui-focus',
  '--art-ui-ink',
  '--art-ui-ink-soft',
  '--art-ui-on-accent',
  '--art-ui-surface',
] as const;

const KIND_LABELS: Record<KitPartKind, string> = {
  character: 'Characters',
  prop: 'Props and landmarks',
  layer: 'Layers and lighting',
};

const LAYER_LABELS: Record<KitLayer, string> = {
  sky: 'Sky',
  far: 'Far distance',
  mid: 'Midground',
  cast: 'Cast and plants',
  interactive: 'Interactive props',
  foreground: 'Foreground framing',
  'light-atmosphere': 'Light and atmosphere',
};

export interface GalleryFile {
  readonly path: string;
  readonly contents: string;
}

export interface GalleryOutput {
  readonly files: readonly GalleryFile[];
  readonly indexHtml: string;
  readonly css: string;
}

export interface GalleryCliIo {
  readonly log: (message: string) => void;
  readonly error: (message: string) => void;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function parseArtTokens(css: string): Map<string, string> {
  const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const values = new Map<string, string>();
  for (const match of withoutComments.matchAll(/(--art-[a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    const name = match[1]?.toLowerCase();
    const value = match[2]?.trim().replace(/\s+/g, ' ');
    if (name !== undefined && value !== undefined && !values.has(name)) {
      values.set(name, value);
    }
  }
  return values;
}

function requireGalleryTokens(tokens: ReadonlyMap<string, string>): string[] {
  const lines: string[] = [];
  for (const name of GALLERY_TOKENS) {
    const value = tokens.get(name);
    if (value === undefined) {
      throw new Error(`missing art token ${name} in src/styles/art-tokens.css`);
    }
    lines.push(`  ${name}: ${value};`);
  }
  return lines;
}

function readRequiredFile(path: string, label: string): string {
  try {
    if (!statSync(path).isFile()) {
      throw new Error(`not a file`);
    }
    return readFileSync(path, 'utf8');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`missing ${label}: ${message}`, { cause: error });
  }
}

function resolveKitFile(root: string, kitDir: string, part: KitPart): string {
  const candidate = resolve(kitDir, part.file);
  const rel = relative(kitDir, candidate);
  if (rel.length === 0 || rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error(`kit part "${part.id}" file "${part.file}" escapes ${KIT_ROOT}`);
  }
  try {
    if (!statSync(candidate).isFile()) {
      throw new Error('not a file');
    }
    return readFileSync(candidate, 'utf8');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `missing SVG for kit part "${part.id}" (${KIT_ROOT}/${part.file}): ${message}`,
      { cause: error },
    );
  }
}

function toInlineSvg(source: string): string {
  return source
    .replace(/^\s*<\?xml[^>]*\?>\s*/i, '')
    .replace(/<svg\b/, '<svg aria-hidden="true" focusable="false"')
    .trim();
}

function formatPoint(x: number, y: number): string {
  return `${x}, ${y}`;
}

function renderExpressionControls(part: KitPart): string {
  if (part.expressions === undefined) {
    return '';
  }
  const defaultExpression = part.expressions.find((expression) => expression.default);
  const options = part.expressions
    .map(
      (expression) =>
        `          <label class="expression-option"><input type="radio" name="expression-${escapeHtml(part.id)}" value="${escapeHtml(expression.id)}"${expression.default ? ' checked' : ''}><span>${escapeHtml(expression.label)} <code>${escapeHtml(expression.id)}</code></span></label>`,
    )
    .join('\n');
  return [
    '      <fieldset class="expression-controls" data-expression-controls>',
    '        <legend>Preview expression</legend>',
    '        <div class="expression-options">',
    options,
    '        </div>',
    `        <p class="expression-status" aria-live="polite">Showing <code>${escapeHtml(defaultExpression?.id ?? '')}</code></p>`,
    '      </fieldset>',
  ].join('\n');
}

function renderPartCard(part: KitPart, svgSource: string): string {
  const searchText = [
    part.id,
    part.title,
    part.summary,
    part.kind,
    part.layer,
    part.file,
    ...part.tags,
    ...part.pivots.map((pivot) => `${pivot.part} ${pivot.x} ${pivot.y}`),
    ...(part.expressions ?? []).flatMap((expression) => [expression.id, expression.label]),
  ]
    .join(' ')
    .toLowerCase();

  const metadata: string[] = [
    `        <div><dt>Kind</dt><dd>${escapeHtml(part.kind)}</dd></div>`,
    `        <div><dt>Layer</dt><dd>${escapeHtml(part.layer)}</dd></div>`,
    `        <div><dt>File</dt><dd><code>${escapeHtml(part.file)}</code></dd></div>`,
  ];
  if (part.lighting !== undefined) {
    metadata.push(`        <div><dt>Lighting</dt><dd>${escapeHtml(part.lighting)}</dd></div>`);
  }
  if (part.parallax !== undefined) {
    metadata.push(
      `        <div><dt>Parallax</dt><dd>${escapeHtml(String(part.parallax))}</dd></div>`,
    );
  }
  if (part.ground !== undefined) {
    metadata.push(
      `        <div><dt>Ground</dt><dd>${escapeHtml(formatPoint(part.ground.x, part.ground.y))}</dd></div>`,
    );
  }
  const pivots =
    part.pivots.length === 0
      ? '        <div><dt>Pivots</dt><dd>None</dd></div>'
      : `        <div><dt>Pivots</dt><dd><ul class="pivot-list">${part.pivots
          .map(
            (pivot) =>
              `<li><code>${escapeHtml(pivot.part)}</code> (${escapeHtml(formatPoint(pivot.x, pivot.y))})</li>`,
          )
          .join('')}</ul></dd></div>`;

  return [
    `      <article class="part-card" data-part-id="${escapeHtml(part.id)}" data-kind="${escapeHtml(part.kind)}" data-layer="${escapeHtml(part.layer)}" data-search="${escapeHtml(searchText)}" aria-labelledby="part-${escapeHtml(part.id)}">`,
    '        <header class="card-header">',
    `          <h4 id="part-${escapeHtml(part.id)}">${escapeHtml(part.title)}</h4>`,
    `          <p class="part-id"><code>${escapeHtml(part.id)}</code></p>`,
    `          <ul class="tag-list" aria-label="Tags">${part.tags.map((tag) => `<li>${escapeHtml(tag)}</li>`).join('')}</ul>`,
    '        </header>',
    '        <figure class="preview">',
    `          <div class="preview-frame" role="img" aria-label="${escapeHtml(part.summary)}">`,
    `            ${toInlineSvg(svgSource)}`,
    '          </div>',
    `          <figcaption>${escapeHtml(part.summary)}</figcaption>`,
    '        </figure>',
    renderExpressionControls(part),
    '        <dl class="part-meta">',
    ...metadata,
    pivots,
    '        </dl>',
    '      </article>',
  ]
    .filter((line) => line.length > 0)
    .join('\n');
}

const GALLERY_SCRIPT = `(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('.part-card'));
  var search = document.getElementById('gallery-search');
  var kind = document.getElementById('filter-kind');
  var layer = document.getElementById('filter-layer');
  var reset = document.getElementById('filter-reset');
  var status = document.getElementById('gallery-status');
  var empty = document.getElementById('gallery-empty');
  if (!search || !kind || !layer || !reset || !status || !empty) return;

  function applyFilters() {
    var query = search.value.trim().toLowerCase();
    var kindValue = kind.value;
    var layerValue = layer.value;
    var visible = 0;
    cards.forEach(function (card) {
      var haystack = card.getAttribute('data-search') || '';
      var matchesQuery = query.length === 0 || haystack.indexOf(query) !== -1;
      var matchesKind = kindValue.length === 0 || card.getAttribute('data-kind') === kindValue;
      var matchesLayer = layerValue.length === 0 || card.getAttribute('data-layer') === layerValue;
      var show = matchesQuery && matchesKind && matchesLayer;
      card.hidden = !show;
      if (show) visible += 1;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-part-group]'), function (group) {
      var hasVisible = Array.prototype.some.call(group.querySelectorAll('.part-card'), function (card) {
        return !card.hidden;
      });
      group.hidden = !hasVisible;
    });
    status.textContent = 'Showing ' + visible + ' of ' + cards.length + ' parts.';
    empty.hidden = visible !== 0;
  }

  search.addEventListener('input', applyFilters);
  kind.addEventListener('change', applyFilters);
  layer.addEventListener('change', applyFilters);
  reset.addEventListener('click', function () {
    search.value = '';
    kind.value = '';
    layer.value = '';
    applyFilters();
    search.focus();
  });

  cards.forEach(function (card) {
    var controls = card.querySelector('[data-expression-controls]');
    if (!controls) return;
    var svg = card.querySelector('svg');
    var statusEl = card.querySelector('.expression-status');
    if (!svg) return;
    controls.addEventListener('change', function (event) {
      var input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== 'radio') return;
      Array.prototype.forEach.call(svg.querySelectorAll('[data-expression]'), function (group) {
        var active = group.getAttribute('data-expression') === input.value;
        group.style.display = active ? 'inline' : 'none';
      });
      if (statusEl) {
        statusEl.textContent = 'Showing ' + input.value;
      }
    });
  });
})();`;

function renderGalleryHtml(
  manifest: KitManifest,
  svgByPartId: ReadonlyMap<string, string>,
): string {
  const kindCounts = new Map<KitPartKind, number>();
  const layerCounts = new Map<KitLayer, number>();
  for (const part of manifest.parts) {
    kindCounts.set(part.kind, (kindCounts.get(part.kind) ?? 0) + 1);
    layerCounts.set(part.layer, (layerCounts.get(part.layer) ?? 0) + 1);
  }

  const kindOptions = [
    '<option value="">All kinds</option>',
    ...KIT_PART_KINDS.map(
      (kind) =>
        `<option value="${escapeHtml(kind)}">${escapeHtml(KIND_LABELS[kind])} (${kindCounts.get(kind) ?? 0})</option>`,
    ),
  ];
  const layerOptions = [
    '<option value="">All layers</option>',
    ...KIT_LAYERS.map(
      (layer) =>
        `<option value="${escapeHtml(layer)}">${escapeHtml(LAYER_LABELS[layer])} (${layerCounts.get(layer) ?? 0})</option>`,
    ),
  ];

  const sections = KIT_PART_KINDS.map((kind) => {
    const kindParts = manifest.parts.filter((part) => part.kind === kind);
    if (kindParts.length === 0) {
      return '';
    }
    const layerGroups = KIT_LAYERS.map((layer) => {
      const layerParts = kindParts
        .filter((part) => part.layer === layer)
        .toSorted((left, right) => left.id.localeCompare(right.id, 'en'));
      if (layerParts.length === 0) {
        return '';
      }
      const cards = layerParts
        .map((part) => renderPartCard(part, svgByPartId.get(part.id) ?? ''))
        .join('\n');
      const headingId = `kind-${kind}-layer-${layer}`;
      return [
        `      <section class="layer-group" data-part-group aria-labelledby="${headingId}">`,
        `        <h3 id="${headingId}">${escapeHtml(LAYER_LABELS[layer])} <span class="layer-slug">${escapeHtml(layer)}</span></h3>`,
        '        <div class="card-grid">',
        cards,
        '        </div>',
        '      </section>',
      ].join('\n');
    }).join('\n');
    const kindHeadingId = `kind-${kind}`;
    return [
      `    <section class="kind-section" data-part-group aria-labelledby="${kindHeadingId}">`,
      `      <h2 id="${kindHeadingId}">${escapeHtml(KIND_LABELS[kind])} <span class="kind-count">${kindParts.length} parts</span></h2>`,
      layerGroups,
      '    </section>',
    ].join('\n');
  }).join('\n');

  const { stage } = manifest;
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    `  <meta name="description" content="${escapeHtml(`Docs-only generated gallery for ${manifest.title}.`)}">`,
    `  <title>${escapeHtml(manifest.title)} — kit gallery</title>`,
    '  <link rel="stylesheet" href="gallery.css">',
    '</head>',
    '<body>',
    '  <a class="skip-link" href="#gallery-main">Skip to gallery parts</a>',
    '  <header class="page-header">',
    '    <p class="eyebrow">Docs-only generated gallery · not bundled or precached</p>',
    `    <h1>${escapeHtml(manifest.title)}</h1>`,
    `    <p class="lede">Modular SVG art kit for the <code>${escapeHtml(manifest.storyId)}</code> story. Browse every catalog part with its layer, pivots, ground point, tags and expression states. This gallery is a documentation surface generated from <code>${escapeHtml(KIT_MANIFEST_PATH)}</code>.</p>`,
    '    <dl class="kit-facts">',
    `      <div><dt>Kit ID</dt><dd><code>${escapeHtml(manifest.id)}</code></dd></div>`,
    `      <div><dt>Parts</dt><dd>${manifest.parts.length}</dd></div>`,
    `      <div><dt>Stage</dt><dd>${escapeHtml(String(stage.width))} × ${escapeHtml(String(stage.height))} · safe zone ${escapeHtml(formatPoint(stage.safeZone.x, stage.safeZone.y))} ${escapeHtml(String(stage.safeZone.width))} × ${escapeHtml(String(stage.safeZone.height))}</dd></div>`,
    `      <div><dt>Bleed</dt><dd>${escapeHtml(formatPoint(stage.bleed.x, stage.bleed.y))} ${escapeHtml(String(stage.bleed.width))} × ${escapeHtml(String(stage.bleed.height))}</dd></div>`,
    '    </dl>',
    '    <section class="legend" aria-labelledby="legend-heading">',
    '      <h2 id="legend-heading">About this generated gallery</h2>',
    '      <p>Everything here is generated from the kit catalog and SVG masters. It is documentation only: never import it from the app or include it in the production build or PWA precache. Open <code>index.html</code> directly from disk — it works offline and makes no network requests.</p>',
    '      <ul>',
    '        <li><code>pnpm gallery:assets</code> — regenerate this gallery from the kit catalog and SVGs.</li>',
    '        <li><code>pnpm optimize:assets</code> — rewrite kit SVG masters into canonical form.</li>',
    '        <li><code>pnpm validate:assets</code> — validate the catalog, SVGs, rigs, layers, optimizer state and gallery freshness.</li>',
    '      </ul>',
    '    </section>',
    '    <section class="filters" aria-labelledby="filters-heading">',
    '      <h2 id="filters-heading">Filter the kit</h2>',
    '      <div class="filter-grid">',
    '        <label for="gallery-search">Search parts</label>',
    '        <input id="gallery-search" type="search" name="q" placeholder="Name, tag, pivot, expression…" autocomplete="off" spellcheck="false">',
    '        <label for="filter-kind">Kind</label>',
    `        <select id="filter-kind" name="kind">${kindOptions.join('')}</select>`,
    '        <label for="filter-layer">Layer</label>',
    `        <select id="filter-layer" name="layer">${layerOptions.join('')}</select>`,
    '        <button id="filter-reset" type="button">Clear filters</button>',
    '      </div>',
    `      <p id="gallery-status" class="status" role="status" aria-live="polite">Showing ${manifest.parts.length} of ${manifest.parts.length} parts.</p>`,
    '    </section>',
    '  </header>',
    '  <main id="gallery-main">',
    `    <p id="gallery-empty" class="empty-note" hidden>No kit parts match those filters. Clear the filters or search for another part.</p>`,
    sections,
    '  </main>',
    '  <footer class="page-footer">',
    `    <p>Generated by <code>pnpm gallery:assets</code> from <code>${escapeHtml(KIT_MANIFEST_PATH)}</code>. Docs-only; not part of the app bundle or service worker precache.</p>`,
    '  </footer>',
    '  <script>',
    GALLERY_SCRIPT,
    '  </script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

function renderGalleryCss(tokenLines: readonly string[]): string {
  return `/* Generated by tools/assets/build-kit-gallery.ts — do not edit by hand. */
:root {
${tokenLines.join('\n')}
  --gallery-font: ui-rounded, "Segoe UI", system-ui, -apple-system, sans-serif;
  --gallery-mono: ui-monospace, "Cascadia Mono", "Consolas", monospace;
}

*,
*::before,
*::after {
  box-sizing: border-box;
}

[hidden] {
  display: none !important;
}

html {
  background: var(--art-meadow-paper);
}

body {
  margin: 0;
  background: var(--art-meadow-paper);
  color: var(--art-ui-ink);
  font-family: var(--gallery-font);
  font-size: 1rem;
  line-height: 1.5;
}

code {
  font-family: var(--gallery-mono);
  font-size: 0.9em;
  overflow-wrap: anywhere;
}

a {
  color: var(--art-ui-accent-strong);
}

.skip-link {
  position: absolute;
  left: 1rem;
  top: -4rem;
  z-index: 10;
  background: var(--art-ui-accent);
  color: var(--art-ui-on-accent);
  padding: 0.75rem 1rem;
  border-radius: 0.75rem;
  font-weight: 700;
}

.skip-link:focus {
  top: 1rem;
}

:focus-visible {
  outline: 3px solid var(--art-ui-focus);
  outline-offset: 2px;
}

.page-header,
main,
.page-footer {
  width: min(100% - 2rem, 1180px);
  margin-inline: auto;
}

.page-header {
  padding-block: 2rem 1rem;
}

.eyebrow {
  margin: 0 0 0.5rem;
  color: var(--art-ui-accent-strong);
  font-size: 0.9rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

h1 {
  margin: 0 0 0.75rem;
  font-size: clamp(2rem, 5vw, 3.25rem);
  line-height: 1.08;
  letter-spacing: -0.02em;
}

.lede {
  max-width: 72ch;
  margin: 0 0 1.25rem;
  color: var(--art-ui-ink-soft);
  font-size: 1.08rem;
}

.kit-facts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: 0.75rem 1.25rem;
  margin: 0 0 1.25rem;
  padding: 1rem 1.25rem;
  background: var(--art-ui-surface);
  border: 2px solid var(--art-meadow-paper-deep);
  border-radius: 1rem;
}

.kit-facts dt {
  color: var(--art-ui-ink-soft);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.kit-facts dd {
  margin: 0.15rem 0 0;
}

.legend,
.filters {
  margin-block: 1rem 1.25rem;
  padding: 1rem 1.25rem;
  background: var(--art-ui-surface);
  border: 2px solid var(--art-meadow-paper-deep);
  border-radius: 1rem;
}

.legend h2,
.filters h2 {
  margin: 0 0 0.5rem;
  font-size: 1.25rem;
}

.legend p,
.legend ul {
  margin-block: 0.5rem;
}

.legend ul {
  padding-left: 1.25rem;
}

.legend li + li {
  margin-top: 0.25rem;
}

.filter-grid {
  display: grid;
  grid-template-columns: auto minmax(12rem, 1.4fr) auto minmax(9rem, 1fr) auto minmax(9rem, 1fr) auto;
  gap: 0.75rem;
  align-items: center;
}

.filter-grid label {
  font-weight: 700;
}

.filter-grid input,
.filter-grid select,
.filter-grid button {
  min-height: 44px;
  font: inherit;
  border-radius: 0.75rem;
}

.filter-grid input,
.filter-grid select {
  width: 100%;
  padding: 0.5rem 0.75rem;
  color: var(--art-ui-ink);
  background: var(--art-meadow-cream);
  border: 2px solid var(--art-ui-ink-soft);
}

.filter-grid button {
  padding: 0.55rem 1rem;
  color: var(--art-ui-on-accent);
  background: var(--art-ui-accent);
  border: 2px solid var(--art-ui-accent-strong);
  font-weight: 700;
  cursor: pointer;
}

.filter-grid button:hover {
  background: var(--art-ui-accent-strong);
}

.status {
  margin: 0.75rem 0 0;
  color: var(--art-ui-ink-soft);
  font-weight: 600;
}

main {
  padding-bottom: 2rem;
}

.kind-section {
  margin-top: 2rem;
}

.kind-section > h2 {
  margin: 0 0 1rem;
  padding-bottom: 0.5rem;
  border-bottom: 3px solid var(--art-meadow-buttercup);
  font-size: clamp(1.5rem, 3vw, 2rem);
}

.kind-count,
.layer-slug {
  color: var(--art-ui-ink-soft);
  font-size: 0.85rem;
  font-weight: 600;
}

.layer-group {
  margin-top: 1.5rem;
}

.layer-group > h3 {
  margin: 0 0 0.75rem;
  font-size: 1.2rem;
}

.card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 310px), 1fr));
  gap: 1rem;
}

.part-card {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  background: var(--art-ui-surface);
  border: 2px solid var(--art-meadow-paper-deep);
  border-radius: 1rem;
}

.card-header h4 {
  margin: 0;
  font-size: 1.2rem;
  line-height: 1.25;
}

.part-id {
  margin: 0.2rem 0 0.5rem;
  color: var(--art-ui-ink-soft);
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0;
  padding: 0;
  list-style: none;
}

.tag-list li {
  padding: 0.12rem 0.55rem;
  color: var(--art-ui-ink-soft);
  background: var(--art-meadow-paper);
  border: 1px solid var(--art-meadow-paper-deep);
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 600;
}

.preview {
  margin: 0;
}

.preview-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 4 / 3;
  padding: 0.5rem;
  overflow: hidden;
  background: var(--art-meadow-cream);
  border: 2px solid var(--art-meadow-paper-deep);
  border-radius: 0.85rem;
}

.preview-frame svg {
  display: block;
  width: 100%;
  height: 100%;
}

.preview figcaption {
  margin-top: 0.5rem;
  color: var(--art-ui-ink-soft);
  font-size: 0.95rem;
}

.expression-controls {
  min-width: 0;
  margin: 0;
  padding: 0.65rem 0.75rem 0.75rem;
  border: 2px solid var(--art-meadow-paper-deep);
  border-radius: 0.85rem;
}

.expression-controls legend {
  padding-inline: 0.25rem;
  font-weight: 700;
}

.expression-options {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.65rem;
}

.expression-option {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  min-height: 40px;
  padding: 0.2rem 0.5rem;
  border: 2px solid transparent;
  border-radius: 0.65rem;
  cursor: pointer;
}

.expression-option input {
  width: 1.1rem;
  height: 1.1rem;
  margin: 0;
  accent-color: var(--art-ui-accent);
}

.expression-option:has(input:checked) {
  color: var(--art-ui-ink);
  background: var(--art-meadow-buttercup);
  border-color: var(--art-ui-ink-soft);
  font-weight: 700;
}

.expression-option:has(input:focus-visible) {
  outline: 3px solid var(--art-ui-focus);
  outline-offset: 2px;
}

.expression-status {
  margin: 0.45rem 0 0;
  color: var(--art-ui-ink-soft);
  font-size: 0.9rem;
}

.part-meta {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 0.3rem 0.75rem;
  margin: 0;
  font-size: 0.92rem;
}

.part-meta > div {
  display: contents;
}

.part-meta dt {
  color: var(--art-ui-ink-soft);
  font-weight: 700;
}

.part-meta dd {
  margin: 0;
  min-width: 0;
}

.pivot-list {
  margin: 0;
  padding-left: 1.1rem;
}

.pivot-list li + li {
  margin-top: 0.15rem;
}

.empty-note {
  padding: 1rem 1.25rem;
  background: var(--art-ui-surface);
  border: 2px dashed var(--art-ui-ink-soft);
  border-radius: 1rem;
  font-weight: 600;
}

.page-footer {
  padding-block: 1rem 2.5rem;
  color: var(--art-ui-ink-soft);
  font-size: 0.9rem;
}

@media (max-width: 900px) {
  .filter-grid {
    grid-template-columns: auto minmax(0, 1fr);
  }

  .filter-grid button {
    grid-column: 1 / -1;
    justify-self: start;
  }
}

@media (max-width: 560px) {
  .filter-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .part-meta {
    grid-template-columns: minmax(0, 1fr);
  }

  .part-meta dt {
    margin-top: 0.35rem;
  }
}
`;
}

/** Reads the kit catalog, SVG masters and art tokens and renders deterministic gallery files. */
export function buildKitGallery(root = process.cwd()): GalleryOutput {
  const manifestPath = join(root, KIT_MANIFEST_PATH);
  let rawManifest: string;
  try {
    if (!statSync(manifestPath).isFile()) {
      throw new Error('not a file');
    }
    rawManifest = readFileSync(manifestPath, 'utf8');
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`missing kit catalog ${KIT_MANIFEST_PATH}: ${message}`, { cause: error });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawManifest);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`invalid kit catalog ${KIT_MANIFEST_PATH}: not valid JSON (${message})`, {
      cause: error,
    });
  }
  const validated = KitManifestSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error(
      `invalid kit catalog ${KIT_MANIFEST_PATH}: ${formatKitIssues(validated.error).join('; ')}`,
    );
  }
  const manifest = validated.data;

  const tokensCss = readRequiredFile(
    join(root, 'src/styles/art-tokens.css'),
    'art token source src/styles/art-tokens.css',
  );
  const tokenLines = requireGalleryTokens(parseArtTokens(tokensCss));

  const kitDir = join(root, KIT_ROOT);
  const svgByPartId = new Map<string, string>();
  for (const part of manifest.parts) {
    svgByPartId.set(part.id, resolveKitFile(root, kitDir, part));
  }

  const indexHtml = renderGalleryHtml(manifest, svgByPartId);
  const css = renderGalleryCss(tokenLines);
  const files: GalleryFile[] = [
    { contents: indexHtml, path: KIT_GALLERY_INDEX_PATH },
    { contents: css, path: KIT_GALLERY_CSS_PATH },
  ];
  return { css, files, indexHtml };
}

/** Builds completely in memory before writing both generated gallery files. */
export function writeKitGallery(root = process.cwd()): GalleryOutput {
  const output = buildKitGallery(root);
  mkdirSync(join(root, KIT_GALLERY_DIR), { recursive: true });
  for (const file of output.files) {
    writeFileSync(join(root, file.path), file.contents, 'utf8');
  }
  return output;
}

const USAGE = 'Usage: node tools/assets/build-kit-gallery.ts [root]';

export function main(
  argv: readonly string[] = process.argv,
  io: GalleryCliIo = { error: console.error, log: console.log },
): number {
  const args = argv.slice(2);
  if (args.includes('--help') || args.includes('-h')) {
    io.log(USAGE);
    return 0;
  }
  if (args.some((arg) => arg.startsWith('-')) || args.length > 1) {
    io.error(`Unknown or extra arguments. ${USAGE}`);
    return 1;
  }
  const root = resolve(args[0] ?? process.cwd());
  try {
    const output = writeKitGallery(root);
    io.log(`Generated kit gallery (${output.files.length} files) in ${KIT_GALLERY_DIR}.`);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    io.error(`Gallery generation failed: ${message}`);
    return 1;
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  process.exitCode = main();
}
