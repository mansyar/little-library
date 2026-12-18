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

    const grownUpsLink = await page.request.get('/grown-ups');
    expect(grownUpsLink.status()).toBe(200);
    expect(await grownUpsLink.text()).toContain('Little Library');
  });

  test('keeps every inline production scene within raw SVG, element and animation budgets', () => {
    const html = readFileSync(join(distDir, 'index.html'), 'utf8');
    const indexBytes = Buffer.byteLength(html, 'utf8');
    const expectedSceneKeys = [
      'tortoise-and-hare-library',
      'tortoise-and-hare-cover',
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => `tortoise-and-hare-page-${pageNumber}`),
      'tortoise-and-hare-end',
    ];

    const templates = new Map<string, string>();
    for (const match of html.matchAll(
      /<template[^>]*data-production-scene-template[^>]*>([\s\S]*?)<\/template>/g,
    )) {
      const svg = match[1] ?? '';
      const sceneKey = /data-production-scene="([^"]+)"/.exec(svg)?.[1] ?? '';
      expect(sceneKey, 'inline production template carries a scene key').not.toBe('');
      expect(templates.has(sceneKey), `duplicate inline template for ${sceneKey}`).toBe(false);
      templates.set(sceneKey, svg);
    }
    expect([...templates.keys()].sort()).toEqual([...expectedSceneKeys].sort());

    const metas = new Map<string, { metrics?: Record<string, number>; rigGroups?: unknown[] }>();
    for (const match of html.matchAll(
      /<script id="production-scene-([^"]+)-meta"[^>]*>([\s\S]*?)<\/script>/g,
    )) {
      metas.set(
        match[1] ?? '',
        JSON.parse(match[2] ?? '{}') as {
          metrics?: Record<string, number>;
          rigGroups?: unknown[];
        },
      );
    }
    expect([...metas.keys()].sort()).toEqual([...expectedSceneKeys].sort());

    let inlineSceneBytes = 0;
    for (const sceneKey of expectedSceneKeys) {
      const svg = templates.get(sceneKey) ?? '';
      const rawBytes = Buffer.byteLength(svg, 'utf8');
      inlineSceneBytes += rawBytes;
      expect(rawBytes, `${sceneKey} raw SVG bytes`).toBeGreaterThan(0);
      expect(rawBytes, `${sceneKey} raw SVG bytes`).toBeLessThanOrEqual(600 * 1024);
      const openingTags = svg.match(/<(?![!/])[A-Za-z][^>]*>/g) ?? [];
      expect(openingTags.length, `${sceneKey} SVG element count`).toBeLessThanOrEqual(1500);
      const animatedPlacements = svg.match(/data-scene-animated="true"/g) ?? [];
      expect(animatedPlacements.length, `${sceneKey} animated placements`).toBeLessThanOrEqual(6);
      const rigGroupsInSvg = svg.match(/data-rig-group="/g) ?? [];
      expect(rigGroupsInSvg.length, `${sceneKey} total rig groups`).toBeGreaterThan(0);
      expect(svg, `${sceneKey} ships no active rig state`).not.toContain('data-rig-active');

      const meta = metas.get(sceneKey);
      expect(meta, `${sceneKey} inline meta`).toBeDefined();
      expect(meta?.metrics?.animatedPlacementCount, sceneKey).toBe(animatedPlacements.length);
      expect(meta?.metrics?.animatedPlacementCount, sceneKey).toBeLessThanOrEqual(6);
      expect(meta?.metrics?.rigGroupCount, sceneKey).toBe(rigGroupsInSvg.length);
      expect(meta?.metrics?.rigGroupCount, sceneKey).toBe(meta?.rigGroups?.length ?? -1);
      const animatedRigGroups = (meta?.rigGroups ?? []).filter(
        (group) => (group as { animated?: boolean }).animated === true,
      ).length;
      expect(meta?.metrics?.animatedRigGroupCount, sceneKey).toBe(animatedRigGroups);
      expect(meta?.metrics?.animatedRigGroupCount, sceneKey).toBeLessThanOrEqual(
        meta?.metrics?.rigGroupCount ?? 0,
      );
      expect(meta?.metrics?.maxConcurrentAnimatedGroups, sceneKey).toBe(1);
      if (sceneKey === 'tortoise-and-hare-page-3') {
        expect(meta?.metrics?.animatedRigGroupCount).toBe(30);
        expect(meta?.rigGroups).toHaveLength(36);
      }
      expect(svg).toContain(`data-production-scene="${sceneKey}"`);
      expect(svg).toContain('aria-hidden="true"');
      expect(svg).toContain('focusable="false"');
      expect(svg).toContain('role="presentation"');
      expect(svg).not.toMatch(/<text|<image|<script|data:image|<foreignObject/i);
      expect(svg).not.toMatch(/\son[a-z]+=/i);
    }

    // Aggregate inline growth guard: all 11 scenes + shell must stay within
    // 2 MiB of index.html so precache payload cannot drift unbounded.
    expect(
      indexBytes,
      `index.html bytes ${indexBytes}; inline scene SVG bytes ${inlineSceneBytes}`,
    ).toBeLessThanOrEqual(2 * 1024 * 1024);
    // eslint-disable-next-line no-console
    console.log(
      `production budgets: index.html=${indexBytes} bytes, inline scenes=${inlineSceneBytes} bytes across ${expectedSceneKeys.length} scenes`,
    );

    const readerCss = readFileSync(join(rootDir, 'src', 'styles', 'reader.css'), 'utf8');
    expect(readerCss).toContain(".production-scene [data-rig-group][data-rig-active='true']");
    expect(readerCss).not.toMatch(/\.production-scene \[data-rig-group\]\s*\{/);
  });

  test('keeps the shell-only precache entries and glob unchanged', () => {
    const viteConfig = readFileSync(join(rootDir, 'vite.config.ts'), 'utf8');
    expect((viteConfig.match(/globPatterns/g) ?? []).length).toBe(1);
    expect(viteConfig).toMatch(/globPatterns:\s*\['\*\*\/\*\.\{js,css,html,woff2,txt\}'\]/);

    const sw = readFileSync(join(distDir, 'sw.js'), 'utf8');
    const precacheUrls = [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1] ?? '');
    expect(precacheUrls.length).toBe(14);
    expect(new Set(precacheUrls).size).toBe(14);
    expect(precacheUrls).toContain('index.html');
    expect(precacheUrls).toContain('registerSW.js');
    expect(precacheUrls).toContain('manifest.webmanifest');
    const allowedPrecache =
      /^(?:registerSW\.js|index\.html|manifest\.webmanifest|fonts\/licenses\/[^/]+\.txt|assets\/[^/]+\.(?:css|js|woff2)|icons\/icon(?:-maskable)?-(?:192|512)\.png)$/;
    expect(precacheUrls.filter((url) => !allowedPrecache.test(url))).toEqual([]);
    expect(
      precacheUrls.filter((url) =>
        /\.(svg|mp3|wav|ogg|m4a|aac)$|\/kits\/|kit\.json|gallery/i.test(url),
      ),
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
