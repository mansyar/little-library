import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const rootDir = process.cwd();
const distDir = join(rootDir, 'dist');

test.describe('deploy artifacts', () => {
  test('wrangler config targets the static-assets Worker with SPA fallback and Previews block', () => {
    const configPath = join(rootDir, 'wrangler.jsonc');
    expect(existsSync(configPath)).toBe(true);
    const config = JSON.parse(readFileSync(configPath, 'utf8')) as {
      name?: string;
      main?: string;
      compatibility_date?: string;
      assets?: { directory?: string; not_found_handling?: string };
      previews?: Record<string, unknown>;
    };

    expect(config.name).toBe('little-library');
    expect(config.compatibility_date).toBe('2026-12-15');
    expect(config.main).toBeUndefined();
    expect(config.assets?.directory).toBe('./dist');
    expect(config.assets?.not_found_handling).toBe('single-page-application');
    expect(config.previews).toEqual({});
  });

  test('build emits required dist artifacts and built asset paths', async ({ page }) => {
    const indexPath = join(distDir, 'index.html');
    const manifestPath = join(distDir, 'manifest.webmanifest');
    expect(existsSync(indexPath)).toBe(true);
    expect(existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      icons: Array<{ src: string }>;
    };
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      expect(existsSync(join(distDir, icon.src))).toBe(true);
    }
    expect(existsSync(join(distDir, 'sw.js'))).toBe(true);

    const html = readFileSync(indexPath, 'utf8');
    const assetPaths = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(assetPaths.length).toBeGreaterThan(0);
    for (const assetPath of assetPaths) {
      expect(existsSync(join(distDir, assetPath))).toBe(true);
      const response = await page.request.get(`/${assetPath}`);
      expect(response.status()).toBe(200);
    }

    // `vite preview` serves built app HTML for unknown paths; Workers
    // `assets.not_found_handling` is verified on the live preview/production.
    const deepLink = await page.request.get('/some/unknown/deep-link');
    expect(deepLink.status()).toBe(200);
    expect(await deepLink.text()).toContain('Little Library');
  });

  test('keeps built JavaScript and CSS bundles within gzip budgets', () => {
    const assetsDir = join(distDir, 'assets');
    const files = readdirSync(assetsDir);
    const jsFiles = files.filter((file) => file.endsWith('.js'));
    const cssFiles = files.filter((file) => file.endsWith('.css'));
    expect(jsFiles.length).toBeGreaterThan(0);
    expect(cssFiles.length).toBeGreaterThan(0);

    const gzipBytes = (names: string[]) =>
      names.reduce(
        (total, name) => total + gzipSync(readFileSync(join(assetsDir, name))).byteLength,
        0,
      );
    const jsGzip = gzipBytes(jsFiles);
    const cssGzip = gzipBytes(cssFiles);

    expect(jsGzip, `JavaScript gzip ${jsGzip} bytes`).toBeLessThanOrEqual(100 * 1024);
    expect(cssGzip, `CSS gzip ${cssGzip} bytes`).toBeLessThanOrEqual(30 * 1024);
  });
});
