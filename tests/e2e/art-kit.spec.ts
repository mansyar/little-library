import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import type { KitManifest } from '../../src/lib/art/kit-schema.ts';
import {
  KIT_GALLERY_CSS_PATH,
  KIT_GALLERY_DIR,
  KIT_GALLERY_INDEX_PATH,
  KIT_MANIFEST_PATH,
  KIT_ROOT,
} from '../../tools/assets/validate-assets.ts';

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), KIT_MANIFEST_PATH), 'utf8'),
) as KitManifest;
const parts = manifest.parts;
const screenshotDir = resolve(process.cwd(), '.conductor/evidence/art-kit/e2e');

interface PageTracker {
  readonly consoleErrors: string[];
  readonly externalRequests: string[];
  readonly localFailures: string[];
}

function trackPage(page: import('@playwright/test').Page, documentUrl: string): PageTracker {
  const consoleErrors: string[] = [];
  const externalRequests: string[] = [];
  const localFailures: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => consoleErrors.push(error.message));
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('file://') && !url.startsWith('data:')) {
      externalRequests.push(url);
    }
  });
  page.on('requestfailed', (request) => {
    localFailures.push(`${request.url()} (${request.failure()?.errorText ?? 'failed'})`);
  });
  page.on('response', (response) => {
    if (response.url() !== documentUrl && !response.ok()) {
      localFailures.push(`${response.url()} (HTTP ${response.status()})`);
    }
  });

  return { consoleErrors, externalRequests, localFailures };
}

for (const part of parts) {
  test(`renders kit SVG ${part.id} without console errors or external requests`, async ({
    page,
  }, testInfo) => {
    const filePath = resolve(process.cwd(), KIT_ROOT, part.file);
    const documentUrl = pathToFileURL(filePath).href;
    const tracker = trackPage(page, documentUrl);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(documentUrl, { waitUntil: 'load' });

    const svg = page.locator('svg');
    await expect(svg).toBeVisible();
    const box = await svg.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThan(0);
    expect(box?.height ?? 0).toBeGreaterThan(0);
    expect(tracker.consoleErrors).toEqual([]);
    expect(tracker.externalRequests).toEqual([]);
    expect(tracker.localFailures).toEqual([]);

    mkdirSync(screenshotDir, { recursive: true });
    const screenshotPath = join(screenshotDir, `${testInfo.project.name}-${part.id}.png`);
    await page.screenshot({ path: screenshotPath, clip: { height: 800, width: 1280, x: 0, y: 0 } });
  });
}

test.describe('kit gallery', () => {
  test('renders every catalog part with accessible metadata and all lead expression states', async ({
    page,
  }, testInfo) => {
    const documentUrl = pathToFileURL(resolve(process.cwd(), KIT_GALLERY_INDEX_PATH)).href;
    const tracker = trackPage(page, documentUrl);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(documentUrl, { waitUntil: 'load' });

    await expect(page.getByRole('heading', { level: 1 })).toContainText(manifest.title);
    await expect(page.locator('.part-card')).toHaveCount(parts.length);

    const duplicateDocumentIds = await page.evaluate(() => {
      const ids = Array.from(document.querySelectorAll('[id]'), (element) => element.id);
      return ids.filter((id, index) => ids.indexOf(id) !== index);
    });
    expect(duplicateDocumentIds).toEqual([]);

    const cards = await page.locator('.part-card').evaluateAll((elements) =>
      elements.map((element) => {
        const card = element as HTMLElement;
        const preview = card.querySelector('.preview-frame');
        const svg = card.querySelector('svg');
        const rect = svg?.getBoundingClientRect();
        return {
          ariaLabel: preview?.getAttribute('aria-label') ?? '',
          caption: card.querySelector('figcaption')?.textContent?.trim() ?? '',
          expressionGroups: Array.from(card.querySelectorAll('svg [data-expression]')).map(
            (group) => ({
              display: getComputedStyle(group).display,
              id: group.getAttribute('data-expression') ?? '',
            }),
          ),
          expressionRadios: Array.from(
            card.querySelectorAll<HTMLInputElement>('input[type="radio"]'),
          ).map((radio) => ({ checked: radio.checked, name: radio.name, value: radio.value })),
          headingId: card.querySelector('h4')?.id ?? '',
          headingText: card.querySelector('h4')?.textContent?.trim() ?? '',
          kind: card.getAttribute('data-kind') ?? '',
          layer: card.getAttribute('data-layer') ?? '',
          meta: Array.from(card.querySelectorAll('.part-meta > div')).map((row) => ({
            label: row.querySelector('dt')?.textContent?.trim() ?? '',
            value: row.querySelector('dd')?.textContent?.trim() ?? '',
          })),
          partId: card.getAttribute('data-part-id') ?? '',
          pivots: Array.from(card.querySelectorAll('.pivot-list li')).map(
            (item) => item.textContent?.trim() ?? '',
          ),
          svgHeight: rect?.height ?? 0,
          svgWidth: rect?.width ?? 0,
          tags: Array.from(card.querySelectorAll('.tag-list li')).map(
            (item) => item.textContent?.trim() ?? '',
          ),
          text: card.textContent ?? '',
        };
      }),
    );

    for (const part of parts) {
      const matches = cards.filter((card) => card.partId === part.id);
      expect(matches).toHaveLength(1);
      const card = matches[0];
      if (card === undefined) {
        throw new Error(`missing gallery card for ${part.id}`);
      }
      expect(card.headingId).toBe(`part-${part.id}`);
      expect(card.headingText).toBe(part.title);
      expect(card.kind).toBe(part.kind);
      expect(card.layer).toBe(part.layer);
      expect(card.ariaLabel).toBe(part.summary);
      expect(card.caption).toBe(part.summary);
      expect(card.text).toContain(part.id);
      expect(card.svgWidth).toBeGreaterThan(0);
      expect(card.svgHeight).toBeGreaterThan(0);
      for (const tag of part.tags) {
        expect(card.tags.some((item) => item.includes(tag))).toBe(true);
      }
      expect(card.pivots).toHaveLength(part.pivots.length);
      for (const pivot of part.pivots) {
        expect(
          card.pivots.some(
            (item) => item.includes(pivot.part) && item.includes(`${pivot.x}, ${pivot.y}`),
          ),
        ).toBe(true);
      }
      if (part.ground !== undefined) {
        expect(card.meta).toContainEqual({
          label: 'Ground',
          value: `${part.ground.x}, ${part.ground.y}`,
        });
      }
      if (part.parallax !== undefined) {
        expect(card.meta).toContainEqual({ label: 'Parallax', value: String(part.parallax) });
      }
      if (part.lighting !== undefined) {
        expect(card.meta).toContainEqual({ label: 'Lighting', value: part.lighting });
      }
      const expressions = part.expressions ?? [];
      expect(card.expressionRadios).toHaveLength(expressions.length);
      expect(card.expressionGroups).toHaveLength(expressions.length);
      for (const expression of expressions) {
        expect(card.expressionRadios.find((radio) => radio.value === expression.id)).toEqual({
          checked: expression.default,
          name: `expression-${part.id}`,
          value: expression.id,
        });
        expect(
          card.expressionGroups.find((group) => group.id === expression.id)?.display === 'none',
        ).toBe(!expression.default);
      }
    }

    const leadParts = parts.filter((part) => part.expressions !== undefined);
    expect(leadParts.map((part) => part.id)).toEqual(['char-tortoise', 'char-hare']);

    for (const part of leadParts) {
      const expressions = part.expressions ?? [];
      const card = page.locator(`.part-card[data-part-id="${part.id}"]`);
      for (const expression of expressions) {
        const radio = card.locator(
          `input[type="radio"][name="expression-${part.id}"][value="${expression.id}"]`,
        );
        await radio.check();
        await expect(radio).toBeChecked();
        await expect(card.locator('.expression-status')).toContainText(expression.id);
        const displays = await card.locator('svg [data-expression]').evaluateAll((groups) =>
          groups.map((group) => ({
            display: getComputedStyle(group).display,
            id: group.getAttribute('data-expression') ?? '',
          })),
        );
        for (const other of expressions) {
          expect(displays.find((entry) => entry.id === other.id)?.display === 'none').toBe(
            other.id !== expression.id,
          );
        }
      }
    }

    expect(tracker.consoleErrors).toEqual([]);
    expect(tracker.externalRequests).toEqual([]);
    expect(tracker.localFailures).toEqual([]);

    mkdirSync(screenshotDir, { recursive: true });
    const screenshotPath = join(screenshotDir, `${testInfo.project.name}-gallery.png`);
    await page.screenshot({ path: screenshotPath, clip: { height: 800, width: 1280, x: 0, y: 0 } });
    await testInfo.attach('kit gallery', { contentType: 'image/png', path: screenshotPath });
  });

  test('supports keyboard search, kind and layer filters, reset and empty state', async ({
    page,
  }) => {
    const documentUrl = pathToFileURL(resolve(process.cwd(), KIT_GALLERY_INDEX_PATH)).href;
    const tracker = trackPage(page, documentUrl);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(documentUrl, { waitUntil: 'load' });

    const visibleCards = page.locator('.part-card:not([hidden])');
    const status = page.locator('#gallery-status');
    const empty = page.locator('#gallery-empty');
    const search = page.getByLabel('Search parts', { exact: true });
    const kind = page.getByLabel('Kind', { exact: true });
    const layer = page.getByLabel('Layer', { exact: true });
    const reset = page.getByRole('button', { name: 'Clear filters', exact: true });

    await expect(visibleCards).toHaveCount(parts.length);
    await expect(status).toHaveText(`Showing ${parts.length} of ${parts.length} parts.`);
    await expect(empty).toBeHidden();

    await search.focus();
    await page.keyboard.type('char-butterfly');
    await expect(visibleCards).toHaveCount(1);
    await expect(page.locator('.part-card[data-part-id="char-butterfly"]')).toBeVisible();
    await expect(status).toHaveText(`Showing 1 of ${parts.length} parts.`);

    await reset.focus();
    await page.keyboard.press('Enter');
    await expect(visibleCards).toHaveCount(parts.length);
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();

    const characterCount = parts.filter((part) => part.kind === 'character').length;
    const propCount = parts.filter((part) => part.kind === 'prop').length;
    await kind.focus();
    await page.keyboard.press('ArrowDown');
    await expect(kind).toHaveValue('character');
    await expect(visibleCards).toHaveCount(characterCount);
    await expect(status).toHaveText(`Showing ${characterCount} of ${parts.length} parts.`);

    await page.keyboard.press('ArrowDown');
    await expect(kind).toHaveValue('prop');
    await expect(visibleCards).toHaveCount(propCount);
    await expect(status).toHaveText(`Showing ${propCount} of ${parts.length} parts.`);

    await layer.focus();
    await page.keyboard.press('ArrowDown');
    await expect(layer).toHaveValue('sky');
    await expect(visibleCards).toHaveCount(0);
    await expect(empty).toBeVisible();
    await expect(status).toHaveText(`Showing 0 of ${parts.length} parts.`);

    await reset.focus();
    await page.keyboard.press('Enter');
    await expect(visibleCards).toHaveCount(parts.length);
    await expect(empty).toBeHidden();

    const castProps = parts.filter((part) => part.kind === 'prop' && part.layer === 'cast').length;
    await kind.selectOption('prop');
    await layer.selectOption('cast');
    await expect(visibleCards).toHaveCount(castProps);
    await expect(status).toHaveText(`Showing ${castProps} of ${parts.length} parts.`);

    await search.focus();
    await page.keyboard.type('grass');
    await expect(visibleCards).toHaveCount(1);
    await expect(page.locator('.part-card[data-part-id="prop-grass-tuft"]')).toBeVisible();
    await expect(status).toHaveText(`Showing 1 of ${parts.length} parts.`);

    expect(tracker.consoleErrors).toEqual([]);
    expect(tracker.externalRequests).toEqual([]);
    expect(tracker.localFailures).toEqual([]);
  });
});

test('keeps kit sources and generated gallery out of dist and the service worker', () => {
  const distDir = resolve(process.cwd(), 'dist');
  expect(statSync(distDir).isDirectory()).toBe(true);

  const distFiles: string[] = [];
  const walk = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const fullPath = join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else {
        distFiles.push(fullPath.slice(distDir.length + 1).replaceAll('\\', '/'));
      }
    }
  };
  walk(distDir);

  expect(
    distFiles.filter(
      (file) =>
        file.includes('docs/art') ||
        file.includes('gallery') ||
        file.includes('kits') ||
        file.endsWith('.svg'),
    ),
  ).toEqual([]);

  expect(readFileSync(join(distDir, 'index.html'), 'utf8')).toContain(
    'data-production-scene-template',
  );
  const needles = [
    KIT_MANIFEST_PATH,
    KIT_GALLERY_DIR,
    KIT_GALLERY_INDEX_PATH,
    KIT_GALLERY_CSS_PATH,
    'kit.json',
    'gallery.css',
    KIT_ROOT,
    ...parts.flatMap((part) => [part.file, basename(part.file)]),
  ];
  const partIdPatterns = parts.map((part) => ({
    id: part.id,
    pattern: new RegExp(`(?<![\\w-])${part.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`),
  }));
  const leaks: string[] = [];
  for (const relativePath of distFiles) {
    if (
      !relativePath.endsWith('.js') &&
      !relativePath.endsWith('.css') &&
      !relativePath.endsWith('.html') &&
      !relativePath.endsWith('.webmanifest')
    ) {
      continue;
    }
    const contents = readFileSync(join(distDir, relativePath), 'utf8');
    for (const needle of needles) {
      if (contents.includes(needle)) {
        leaks.push(`${relativePath}: ${needle}`);
      }
    }
    // Strip every inline production scene (template + meta script) so the
    // part ids legitimately inside those blocks are not reported as leaks.
    const inlineSceneContents =
      relativePath === 'index.html'
        ? contents
            .replace(/<template[^>]*data-production-scene-template[^>]*>[\s\S]*?<\/template>/g, '')
            .replace(/<script[^>]*data-production-scene-meta[^>]*>[\s\S]*?<\/script>/g, '')
        : contents;
    for (const { id, pattern } of partIdPatterns) {
      if (pattern.test(inlineSceneContents)) {
        leaks.push(`${relativePath}: ${id}`);
      }
    }
  }
  expect(leaks).toEqual([]);

  const sw = readFileSync(join(distDir, 'sw.js'), 'utf8');
  const swLeaks = needles.filter((needle) => sw.includes(needle));
  expect(swLeaks).toEqual([]);
  expect(partIdPatterns.filter(({ pattern }) => pattern.test(sw)).map(({ id }) => id)).toEqual([]);
});
