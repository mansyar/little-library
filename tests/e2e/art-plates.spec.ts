import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { PLATE_HEIGHT, PLATE_WIDTH, REQUIRED_PLATES } from '../../tools/assets/validate-assets.ts';

const referenceDir = resolve(process.cwd(), 'docs/art/reference');
const screenshotDir = resolve(process.cwd(), '.conductor/evidence/art-plates');

for (const plate of REQUIRED_PLATES) {
  test(`renders ${plate.file} without console errors or external requests`, async ({
    page,
  }, testInfo) => {
    const consoleErrors: string[] = [];
    const externalRequests: string[] = [];
    const localFailures: string[] = [];
    const documentUrl = pathToFileURL(join(referenceDir, plate.file)).href;
    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    page.on('request', (request) => {
      const url = request.url();
      if (!url.startsWith('file://')) {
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

    await page.setViewportSize({ width: PLATE_WIDTH, height: PLATE_HEIGHT });
    await page.goto(documentUrl, { waitUntil: 'load' });

    const svg = page.locator('svg');
    await expect(svg).toBeVisible();
    const box = await svg.boundingBox();
    expect(box).not.toBeNull();
    if (box !== null) {
      expect(box.width).toBeGreaterThan(0);
      expect(box.height).toBeGreaterThan(0);
    }
    expect(consoleErrors).toEqual([]);
    expect(externalRequests).toEqual([]);
    expect(localFailures).toEqual([]);

    mkdirSync(screenshotDir, { recursive: true });
    const screenshotPath = join(
      screenshotDir,
      `${testInfo.project.name}-${plate.file.replace(/\.svg$/, '.png')}`,
    );
    await page.screenshot({
      path: screenshotPath,
      clip: { x: 0, y: 0, width: PLATE_WIDTH, height: PLATE_HEIGHT },
    });
    await testInfo.attach('plate render', { contentType: 'image/png', path: screenshotPath });
  });
}

test('keeps art plates and previews out of dist and the PWA precache', () => {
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

  const plateNames = REQUIRED_PLATES.flatMap((plate) => [plate.file, plate.preview]);
  expect(
    distFiles.filter(
      (file) =>
        file.includes('docs/art') ||
        file.includes('previews/') ||
        file.includes('plate-') ||
        plateNames.some((name) => file.endsWith(name)),
    ),
  ).toEqual([]);

  const sw = readFileSync(join(distDir, 'sw.js'), 'utf8');
  const swLower = sw.toLowerCase();
  for (const name of plateNames) {
    expect(sw).not.toContain(name);
  }
  expect(swLower).not.toContain('docs/art');
  expect(swLower).not.toContain('previews/');
  expect(swLower).not.toContain('plate-');
});
