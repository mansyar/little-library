import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const distDir = join(process.cwd(), 'dist');

test.describe('deploy artifacts', () => {
  test('build emits the SPA fallback rule for Cloudflare Pages', () => {
    const redirectsPath = join(distDir, '_redirects');
    expect(existsSync(redirectsPath)).toBe(true);
    const lines = readFileSync(redirectsPath, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    expect(lines).toContain('/* /index.html 200');
  });

  test('SPA fallback preserves PWA artifacts and built asset paths', async ({ page }) => {
    const manifestPath = join(distDir, 'manifest.webmanifest');
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      icons: Array<{ src: string }>;
    };
    expect(manifest.icons.length).toBeGreaterThan(0);
    for (const icon of manifest.icons) {
      expect(existsSync(join(distDir, icon.src))).toBe(true);
    }
    expect(existsSync(join(distDir, 'sw.js'))).toBe(true);

    const html = readFileSync(join(distDir, 'index.html'), 'utf8');
    const assetPaths = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(assetPaths.length).toBeGreaterThan(0);
    for (const assetPath of assetPaths) {
      expect(existsSync(join(distDir, assetPath))).toBe(true);
      const response = await page.request.get(`/${assetPath}`);
      expect(response.status()).toBe(200);
    }

    // `vite preview` supplies its own SPA fallback; Cloudflare `_redirects`
    // rewrite semantics are verified on production (and the PR preview).
    const deepLink = await page.request.get('/some/unknown/deep-link');
    expect(deepLink.status()).toBe(200);
    expect(await deepLink.text()).toContain('Little Library');
  });
});
