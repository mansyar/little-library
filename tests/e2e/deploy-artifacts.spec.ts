import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import {
  PRECACHE_EXPECTED_ENTRIES,
  PRECACHE_GLOB_PATTERNS,
  PRECACHE_MAX_TOTAL_BYTES,
  readRequiredPrecacheUrls,
  parseHeadersFile,
  resolveHeadersForPath,
  validatePrecachePolicy,
  validateSecurityHeaders,
} from '../../vite.config.ts';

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

  test('build emits the enforcing _headers policy verbatim from public/_headers', () => {
    const publicHeadersPath = join(rootDir, 'public', '_headers');
    const distHeadersPath = join(distDir, '_headers');
    expect(existsSync(publicHeadersPath)).toBe(true);
    expect(existsSync(distHeadersPath)).toBe(true);
    const publicHeaders = readFileSync(publicHeadersPath, 'utf8');
    const distHeaders = readFileSync(distHeadersPath, 'utf8');
    expect(distHeaders).toBe(publicHeaders);
    expect(validateSecurityHeaders(distHeaders)).toEqual([]);

    const rules = parseHeadersFile(distHeaders);
    expect(rules.some((rule) => rule.pattern === '/*')).toBe(true);
    for (const pathname of [
      '/',
      '/stories/tortoise-and-hare/page-4',
      '/assets/index.js',
      '/sw.js',
    ]) {
      const headers = new Map(
        resolveHeadersForPath(rules, pathname).map((header) => [
          header.name.toLowerCase(),
          header.value,
        ]),
      );
      expect(headers.get('x-content-type-options')).toBe('nosniff');
      expect(headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(headers.get('x-frame-options')).toBe('DENY');
      expect(headers.get('permissions-policy')).toContain('camera=()');
      expect(headers.get('content-security-policy')).toContain("script-src 'self'");
    }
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
    expect(existsSync(join(distDir, 'icons', 'apple-touch-icon-180.png'))).toBe(true);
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

    const grownUpsLink = await page.request.get('/grown-ups');
    expect(grownUpsLink.status()).toBe(200);
    expect(await grownUpsLink.text()).toContain('Little Library');
  });

  test('ships no inline legacy production scenes and emits all 11 painted WebPs within budgets', () => {
    const html = readFileSync(join(distDir, 'index.html'), 'utf8');
    const indexBytes = Buffer.byteLength(html, 'utf8');
    expect(indexBytes).toBeLessThanOrEqual(2 * 1024 * 1024);
    expect(indexBytes).toBeLessThanOrEqual(64 * 1024);
    expect(html).not.toContain('data-production-scene-template');
    expect(html).not.toContain('data-production-scene-meta');
    expect(html).not.toContain('production-scene');
    expect(html).not.toContain('data-scene-layer');
    expect(html).not.toContain('<template');
    expect(html).not.toContain('kit.json');
    expect(html).not.toContain('docs/art/gallery');

    const manifest = JSON.parse(
      readFileSync(join(rootDir, 'stories', 'tortoise-and-hare', 'art.json'), 'utf8'),
    ) as { scenes: Array<{ image: string }> };
    expect(manifest.scenes).toHaveLength(11);
    const artFiles = readdirSync(join(distDir, 'art', 'tortoise-and-hare')).toSorted();
    expect(artFiles).toEqual(
      manifest.scenes.map((scene) => scene.image.split('/').at(-1) ?? '').toSorted(),
    );
    let totalBytes = 0;
    for (const scene of manifest.scenes) {
      const filePath = join(distDir, ...scene.image.slice(1).split('/'));
      expect(existsSync(filePath), scene.image).toBe(true);
      const bytes = readFileSync(filePath).byteLength;
      expect(bytes, scene.image).toBeGreaterThan(0);
      expect(bytes, scene.image).toBeLessThanOrEqual(450 * 1024);
      totalBytes += bytes;
    }
    expect(totalBytes, 'painted art WebP total bytes').toBeLessThanOrEqual(4.5 * 1024 * 1024);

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
          file.endsWith('.svg') ||
          file.includes('docs/art') ||
          file.includes('gallery') ||
          file.includes('kits') ||
          file.endsWith('kit.json') ||
          file.includes('masters/') ||
          file.includes('audition/') ||
          file.includes('review-renders/'),
      ),
    ).toEqual([]);

    const readerCss = readFileSync(join(rootDir, 'src', 'styles', 'reader.css'), 'utf8');
    expect(readerCss).not.toContain('.production-scene');
    expect(readerCss).not.toContain('data-rig-group');
    expect(readerCss).toContain('.painted-stage {');
    expect(readerCss).toContain('.painted-stage__image {');
  });

  test('precaches all 45 audio MP3s, 11 painted WebPs, the shell, fonts and icons within the 5.5 MiB budget', () => {
    const viteConfig = readFileSync(join(rootDir, 'vite.config.ts'), 'utf8');
    expect((viteConfig.match(/globPatterns/g) ?? []).length).toBe(1);
    expect(viteConfig).toContain('globPatterns: [...PRECACHE_GLOB_PATTERNS]');
    expect(PRECACHE_GLOB_PATTERNS).toEqual([
      '**/*.{js,css,html,woff2,txt}',
      'art/**/*.webp',
      'audio/**/*.mp3',
    ]);

    const sw = readFileSync(join(distDir, 'sw.js'), 'utf8');
    const precacheUrls = [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1] ?? '');
    expect(precacheUrls.length).toBe(PRECACHE_EXPECTED_ENTRIES);
    expect(new Set(precacheUrls).size).toBe(PRECACHE_EXPECTED_ENTRIES);
    expect(precacheUrls).toContain('index.html');
    expect(precacheUrls).toContain('icons/apple-touch-icon-180.png');
    expect(precacheUrls).toContain('manifest.webmanifest');
    expect(precacheUrls).not.toContain('registerSW.js');
    const expectedPainted = [
      'library',
      'cover',
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => `page-${pageNumber}`),
      'end',
    ].map((suffix) => `art/tortoise-and-hare/${suffix}.webp`);
    for (const paintedUrl of expectedPainted) {
      expect(precacheUrls).toContain(paintedUrl);
      expect(existsSync(join(distDir, ...paintedUrl.split('/')))).toBe(true);
    }
    const expectedAudio = readRequiredPrecacheUrls(rootDir).filter((url) => url.endsWith('.mp3'));
    expect(expectedAudio).toHaveLength(45);
    expect(expectedAudio.filter((url) => /\/(?:ambience|music)\//.test(url))).toHaveLength(13);
    for (const audioUrl of expectedAudio) {
      expect(precacheUrls).toContain(audioUrl);
      expect(existsSync(join(distDir, ...audioUrl.split('/')))).toBe(true);
    }
    const allowedPrecache =
      /^(?:index\.html|manifest\.webmanifest|fonts\/licenses\/[^/]+\.txt|assets\/[^/]+\.(?:css|js|woff2)|icons\/icon(?:-maskable)?-(?:192|512)\.png|icons\/apple-touch-icon-180\.png|art\/tortoise-and-hare\/(?:library|cover|page-[1-8]|end)\.webp|audio\/tortoise-and-hare\/(?:(?:cover|end|page-[1-8])-[0-9]+|ambience\/[a-z-]+|music\/[a-z-]+)\.mp3)$/;
    expect(precacheUrls.filter((url) => !allowedPrecache.test(url))).toEqual([]);
    expect(
      precacheUrls.filter((url) =>
        /\.(svg|wav|ogg|m4a|aac)$|\/(?:kits|audition|raw|review)\/|kit\.json|gallery|docs\/art/i.test(
          url,
        ),
      ),
    ).toEqual([]);

    const sizes = new Map<string, number>();
    let totalBytes = 0;
    for (const url of precacheUrls) {
      const filePath = join(distDir, ...url.split('/'));
      expect(existsSync(filePath), url).toBe(true);
      const bytes = readFileSync(filePath).byteLength;
      sizes.set(url, bytes);
      totalBytes += bytes;
    }
    expect(totalBytes).toBeGreaterThan(0);
    expect(totalBytes).toBeLessThanOrEqual(PRECACHE_MAX_TOTAL_BYTES);
    expect(PRECACHE_MAX_TOTAL_BYTES).toBe(5_767_168);
    expect(
      validatePrecachePolicy({
        bytesByUrl: sizes,
        precacheUrls,
        requiredUrls: readRequiredPrecacheUrls(rootDir),
      }).errors,
    ).toEqual([]);
  });

  test('pins runtime dependencies exactly, records motion MIT license and keeps CSS keyframe loops to transform/opacity', () => {
    const pkg = JSON.parse(readFileSync(join(rootDir, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    expect(pkg.dependencies).toEqual({
      motion: '15.0.3',
      svelte: '5.61.1',
      zod: '4.6.7',
    });

    const motionPkg = JSON.parse(
      readFileSync(join(rootDir, 'node_modules', 'motion', 'package.json'), 'utf8'),
    ) as { version?: string; license?: string };
    expect(motionPkg.version).toBe('15.0.3');
    expect(motionPkg.license).toBe('MIT');
    expect(existsSync(join(rootDir, 'node_modules', 'motion', 'LICENSE.md'))).toBe(true);

    const readerCss = readFileSync(join(rootDir, 'src', 'styles', 'reader.css'), 'utf8');
    const keyframePattern = /@keyframes\s+[\w-]+\s*\{/g;
    const properties = new Set<string>();
    let declarationCount = 0;
    let match = keyframePattern.exec(readerCss);
    while (match !== null) {
      let depth = 1;
      let index = keyframePattern.lastIndex;
      const start = index;
      while (index < readerCss.length && depth > 0) {
        const character = readerCss[index];
        if (character === '{') {
          depth += 1;
        } else if (character === '}') {
          depth -= 1;
        }
        index += 1;
      }
      expect(depth, 'unbalanced CSS keyframes block').toBe(0);
      const body = readerCss.slice(start, index - 1);
      for (const declaration of body.matchAll(/([a-z-]+)\s*:/g)) {
        const property = declaration[1];
        if (property !== undefined) {
          properties.add(property);
          declarationCount += 1;
        }
      }
      match = keyframePattern.exec(readerCss);
    }

    expect(declarationCount).toBeGreaterThan(0);
    for (const property of properties) {
      expect(['opacity', 'transform']).toContain(property);
    }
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
