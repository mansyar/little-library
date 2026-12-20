import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import type { BrowserContext, Page } from '@playwright/test';
import sharp from 'sharp';
import {
  PaintedArtManifestSchema,
  type PaintedArtScene,
} from '../../src/lib/art/painted-art-schema.ts';
import {
  ART_PREVIEW_DIR,
  ART_REFERENCE_DIR,
  PLATE_HEIGHT,
  PLATE_WIDTH,
} from './validate-assets.ts';

/**
 * Lists the SVG master plates in deterministic filename order.
 */
export function listPlateFiles(referenceDir: string): string[] {
  return readdirSync(referenceDir)
    .filter((name) => name.endsWith('.svg'))
    .toSorted();
}

/**
 * Renders every reference plate SVG to a committed PNG preview with Chromium.
 */
export async function renderArtPlates(root: string): Promise<string[]> {
  const referenceDir = resolve(root, ART_REFERENCE_DIR);
  const previewDir = resolve(root, ART_PREVIEW_DIR);
  mkdirSync(previewDir, { recursive: true });

  const plates = listPlateFiles(referenceDir);
  if (plates.length === 0) {
    throw new Error(`No SVG reference plates found in ${ART_REFERENCE_DIR}.`);
  }

  const browser = await chromium.launch();
  const written: string[] = [];

  try {
    const context = await browser.newContext({
      viewport: { width: PLATE_WIDTH, height: PLATE_HEIGHT },
      deviceScaleFactor: 1,
    });

    for (const plate of plates) {
      const svgPath = join(referenceDir, plate);
      const pngName = plate.replace(/\.svg$/, '.png');
      const pngPath = join(previewDir, pngName);
      const page = await context.newPage();

      try {
        await page.goto(pathToFileURL(svgPath).href, { waitUntil: 'load' });
        await page.locator('svg').waitFor({ state: 'visible' });
        await page.screenshot({
          path: pngPath,
          clip: { x: 0, y: 0, width: PLATE_WIDTH, height: PLATE_HEIGHT },
        });
        written.push(join(ART_PREVIEW_DIR, pngName));
      } finally {
        await page.close();
      }
    }

    await context.close();
  } finally {
    await browser.close();
  }

  return written;
}

export const PAINTED_REVIEW_DIR =
  'conductor/tracks/20261220-painted-book-art-rework/verification/review-renders';

export const PAINTED_CONTACT_SHEET_HTML = 'contact-sheet.html';
export const PAINTED_CONTACT_SHEET_PNG = 'contact-sheet.png';
export const PAINTED_REVIEW_MANIFEST = 'manifest.json';
export const PAINTED_REVIEW_WEBP_OPTIONS = {
  effort: 6,
  quality: 85,
  smartSubsample: false,
} as const;

export const PAINTED_REVIEW_VIEWPORTS = [
  { height: 800, id: '1280x800', width: 1280 },
  { height: 768, id: '1024x768', width: 1024 },
] as const;

export interface PaintedReviewRender {
  readonly file: string;
  readonly storyId: string;
  readonly sceneKey: string;
  readonly label: string;
  readonly route: string;
  readonly viewportId: string;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly state: 'normal' | 'calm';
  readonly activated: boolean;
}

function findPaintedArtManifestPaths(root: string): string[] {
  const storiesRoot = join(root, 'stories');
  if (!existsSync(storiesRoot)) {
    return [];
  }
  const entries = readdirSync(storiesRoot, { withFileTypes: true }).toSorted((left, right) =>
    left.name.localeCompare(right.name, 'en'),
  );
  const manifests: string[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const relativePath = `stories/${entry.name}/art.json`;
    if (existsSync(join(root, ...relativePath.split('/')))) {
      manifests.push(relativePath);
    }
  }
  return manifests;
}

function sceneSuffix(storyId: string, sceneKey: string): string {
  const prefix = `${storyId}-`;
  if (!sceneKey.startsWith(prefix)) {
    throw new Error(`Painted scene "${sceneKey}" does not belong to story "${storyId}".`);
  }
  return sceneKey.slice(prefix.length);
}

function paintedSceneRoute(storyId: string, sceneKey: string): string {
  const suffix = sceneSuffix(storyId, sceneKey);
  if (suffix === 'library') {
    return '/';
  }
  if (suffix === 'cover') {
    return `/stories/${storyId}`;
  }
  if (suffix === 'end') {
    return `/stories/${storyId}/end`;
  }
  if (/^page-[1-8]$/.test(suffix)) {
    return `/stories/${storyId}/${suffix}`;
  }
  throw new Error(`Painted scene "${sceneKey}" has no known reader route.`);
}

function paintedSceneLabel(storyId: string, sceneKey: string): string {
  const suffix = sceneSuffix(storyId, sceneKey);
  if (suffix === 'library') {
    return 'Library';
  }
  if (suffix === 'cover') {
    return 'Cover';
  }
  if (suffix === 'end') {
    return 'End';
  }
  if (suffix.startsWith('page-')) {
    return `Story Page ${suffix.slice('page-'.length)}`;
  }
  return `${storyId} ${suffix}`;
}

function readPaintedReviewScenes(
  root: string,
): Array<{ readonly storyId: string; readonly scene: PaintedArtScene }> {
  const manifestPaths = findPaintedArtManifestPaths(root);
  if (manifestPaths.length === 0) {
    throw new Error('No painted art manifests found under stories/*/art.json.');
  }
  const entries: Array<{ readonly storyId: string; readonly scene: PaintedArtScene }> = [];
  for (const relativePath of manifestPaths) {
    const raw = readFileSync(join(root, ...relativePath.split('/')), 'utf8');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`Painted art manifest ${relativePath} is not valid JSON (${detail})`, {
        cause: error,
      });
    }
    const manifest = PaintedArtManifestSchema.parse(parsed);
    for (const scene of manifest.scenes) {
      entries.push({ scene, storyId: manifest.storyId });
    }
  }
  return entries;
}

/**
 * Builds the deterministic painted review-render plan: every declared painted
 * scene at 1280x800 and 1024x768, normal and calm rest, plus normal/calm
 * activated hotspot states when the scene declares a Story Page anchor.
 */
export function buildPaintedReviewPlan(root: string = process.cwd()): PaintedReviewRender[] {
  const plan: PaintedReviewRender[] = [];
  for (const { storyId, scene } of readPaintedReviewScenes(root)) {
    const suffix = sceneSuffix(storyId, scene.sceneKey);
    const hasStoryHotspot = scene.hotspot !== undefined && /^page-[1-8]$/.test(suffix);
    const route = paintedSceneRoute(storyId, scene.sceneKey);
    const label = paintedSceneLabel(storyId, scene.sceneKey);
    for (const viewport of PAINTED_REVIEW_VIEWPORTS) {
      for (const state of ['normal', 'calm'] as const) {
        for (const activated of hasStoryHotspot ? [false, true] : [false]) {
          const suffixPart = activated
            ? state === 'calm'
              ? '-hotspot-calm-activated'
              : '-hotspot-activated'
            : state === 'calm'
              ? '-calm'
              : '';
          plan.push({
            activated,
            file: `${scene.sceneKey}-${viewport.id}${suffixPart}.webp`,
            label: activated ? `${label} — hotspot activated (${state})` : `${label} (${state})`,
            route,
            sceneKey: scene.sceneKey,
            state,
            storyId,
            viewportHeight: viewport.height,
            viewportId: viewport.id,
            viewportWidth: viewport.width,
          });
        }
      }
    }
  }
  return plan;
}

async function capturePaintedRender(
  context: BrowserContext,
  baseURL: string,
  render: PaintedReviewRender,
  outputPath: string,
): Promise<void> {
  const page = await context.newPage();
  try {
    await page.goto(`${baseURL}${render.route}`, { waitUntil: 'load' });
    await waitForFonts(page);
    const stage = page.locator(`[data-painted-stage="${render.sceneKey}"]`);
    if ((await stage.count()) !== 1) {
      throw new Error(
        `Expected one painted stage "${render.sceneKey}" at ${render.route} for ${render.file}.`,
      );
    }
    const image = stage.locator('.painted-stage__image');
    if ((await image.count()) !== 1) {
      throw new Error(`Expected one painted image at ${render.route} for ${render.file}.`);
    }
    await image.evaluate(async (node) => {
      if (!(node instanceof HTMLImageElement)) {
        throw new Error('Painted stage image is not an HTMLImageElement');
      }
      if (!node.complete) {
        await new Promise<void>((resolvePromise) => {
          node.addEventListener('load', () => resolvePromise(), { once: true });
          node.addEventListener('error', () => resolvePromise(), { once: true });
        });
      }
      if (typeof node.decode === 'function') {
        await node.decode().catch(() => {});
      }
      if (node.naturalWidth === 0) {
        throw new Error('Painted stage image failed to load during review capture');
      }
    });
    await freezeMotion(page);
    if (render.activated) {
      await freezeHotspotTimers(page);
      const hotspot = page.locator('[data-hotspot-button]');
      if ((await hotspot.count()) !== 1) {
        throw new Error(`Expected one hotspot button at ${render.route} for ${render.file}.`);
      }
      await hotspot.click();
      await page
        .locator('[data-hotspot-button][data-hotspot-active="true"]')
        .waitFor({ state: 'visible' });
      await page.locator('[data-hotspot-response]').waitFor({ state: 'visible' });
    }
    const screenshot = await page.screenshot({
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
    await sharp(screenshot).removeAlpha().webp(PAINTED_REVIEW_WEBP_OPTIONS).toFile(outputPath);
  } finally {
    await page.close();
  }
}

function buildPaintedReviewContactSheetHtml(plan: readonly PaintedReviewRender[]): string {
  const sections = PAINTED_REVIEW_VIEWPORTS.flatMap((viewport) => [
    {
      activated: false,
      state: 'normal' as const,
      title: `${viewport.id} — normal motion, at rest`,
      viewportId: viewport.id,
    },
    {
      activated: true,
      state: 'normal' as const,
      title: `${viewport.id} — normal motion, hotspot activated`,
      viewportId: viewport.id,
    },
    {
      activated: false,
      state: 'calm' as const,
      title: `${viewport.id} — calm mode, at rest`,
      viewportId: viewport.id,
    },
    {
      activated: true,
      state: 'calm' as const,
      title: `${viewport.id} — calm mode, hotspot activated`,
      viewportId: viewport.id,
    },
  ])
    .map((group) => {
      const figures = plan
        .filter(
          (render) =>
            render.viewportId === group.viewportId &&
            render.state === group.state &&
            render.activated === group.activated,
        )
        .map(
          (render) =>
            `      <figure><img src="${render.file}" alt="${render.label}"><figcaption>${render.label} — ${render.route}</figcaption></figure>`,
        )
        .join('\n');
      return `    <section>\n      <h2>${group.title}</h2>\n${figures}\n    </section>`;
    })
    .join('\n');
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <title>Little Library — painted book art review pack</title>',
    '  <style>',
    '    body { font-family: sans-serif; margin: 24px; background: #fff8ee; color: #3a2a1a; }',
    '    section { margin-bottom: 24px; }',
    '    figure { display: inline-block; width: 320px; margin: 0 12px 16px 0; vertical-align: top; }',
    '    img { width: 100%; border: 1px solid #b9a888; display: block; }',
    '    figcaption { font-size: 13px; line-height: 1.35; padding-top: 4px; }',
    '  </style>',
    '</head>',
    '<body>',
    '  <h1>Little Library — painted book art review pack</h1>',
    '  <p>Deterministic captures of all 11 painted reader views (library, cover, Story Pages 1–8, end) at 1280x800 and 1024x768 in normal and calm rest, plus hotspot-activated states for Story Pages 1–8. Final-art approval status: pending human approval at the merge gate. Regenerate with: pnpm build &amp;&amp; node tools/assets/render-art-plates.ts --painted-review</p>',
    sections,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

function buildPaintedReviewManifest(plan: readonly PaintedReviewRender[]): string {
  const manifest = {
    schemaVersion: 1,
    generatedBy: 'pnpm build && node tools/assets/render-art-plates.ts --painted-review',
    ordering: [
      'painted manifest scene order (library, cover, page-1..page-8, end)',
      'viewport 1280x800 then 1024x768',
      'state normal then calm',
      'hotspot inactive then activated for Story Pages 1-8',
    ],
    contactSheet: {
      html: PAINTED_CONTACT_SHEET_HTML,
      png: PAINTED_CONTACT_SHEET_PNG,
    },
    totals: {
      renders: plan.length,
      viewports: PAINTED_REVIEW_VIEWPORTS.length,
      scenes: new Set(plan.map((render) => render.sceneKey)).size,
    },
    renders: plan.map((render) => ({
      activated: render.activated,
      file: render.file,
      label: render.label,
      route: render.route,
      sceneKey: render.sceneKey,
      state: render.state,
      storyId: render.storyId,
      viewportHeight: render.viewportHeight,
      viewportId: render.viewportId,
      viewportWidth: render.viewportWidth,
    })),
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/**
 * Renders deterministic review captures of every painted manifest scene at
 * 1280x800 and 1024x768 (normal and calm rest, plus hotspot-activated states
 * for Story Pages 1-8), and writes the sorted review pack plus an HTML/PNG
 * contact sheet and manifest.json under track verification. Review artifacts
 * never enter `dist/` or the PWA precache.
 */
export async function renderPaintedReviewRenders(
  root: string,
  outputDir: string = PAINTED_REVIEW_DIR,
): Promise<string[]> {
  const resolvedOutput = resolve(root, outputDir);
  const plan = buildPaintedReviewPlan(root);
  if (plan.length === 0) {
    throw new Error(`No painted scenes found for ${PAINTED_REVIEW_DIR}.`);
  }
  rmSync(resolvedOutput, { force: true, recursive: true });
  mkdirSync(resolvedOutput, { recursive: true });

  const { server, baseURL } = await serveDist(root);
  const browser = await chromium.launch();
  const written: string[] = [];
  const contextCache = new Map<string, BrowserContext>();

  const contextFor = async (
    viewportWidth: number,
    viewportHeight: number,
    state: 'normal' | 'calm',
  ): Promise<BrowserContext> => {
    const key = `${viewportWidth}x${viewportHeight}-${state}`;
    const existing = contextCache.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const created = await browser.newContext({
      colorScheme: 'light',
      deviceScaleFactor: 1,
      reducedMotion: state === 'calm' ? 'reduce' : 'no-preference',
      serviceWorkers: 'block',
      viewport: { height: viewportHeight, width: viewportWidth },
    });
    contextCache.set(key, created);
    return created;
  };

  try {
    for (const render of plan) {
      const context = await contextFor(render.viewportWidth, render.viewportHeight, render.state);
      const outputPath = join(resolvedOutput, render.file);
      await capturePaintedRender(context, baseURL, render, outputPath);
      written.push(
        outputDir === PAINTED_REVIEW_DIR
          ? join(PAINTED_REVIEW_DIR, render.file)
          : join(outputDir, render.file),
      );
    }

    const htmlPath = join(resolvedOutput, PAINTED_CONTACT_SHEET_HTML);
    writeFileSync(htmlPath, buildPaintedReviewContactSheetHtml(plan));
    written.push(
      outputDir === PAINTED_REVIEW_DIR
        ? join(PAINTED_REVIEW_DIR, PAINTED_CONTACT_SHEET_HTML)
        : join(outputDir, PAINTED_CONTACT_SHEET_HTML),
    );

    const sheetContext = await contextFor(1280, 800, 'normal');
    const sheetPage = await sheetContext.newPage();
    try {
      await sheetPage.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
      await sheetPage.evaluate(async () => {
        await Promise.all(
          Array.from(document.images).map((image) =>
            image.complete
              ? Promise.resolve()
              : new Promise<void>((resolvePromise) => {
                  image.addEventListener('load', () => resolvePromise(), { once: true });
                  image.addEventListener('error', () => resolvePromise(), { once: true });
                }),
          ),
        );
        await new Promise<void>((resolvePromise) => {
          requestAnimationFrame(() => {
            requestAnimationFrame(() => resolvePromise());
          });
        });
      });
      const sheetScreenshot = await sheetPage.screenshot({
        animations: 'disabled',
        caret: 'hide',
        fullPage: true,
      });
      await sharp(sheetScreenshot)
        .removeAlpha()
        .png({ compressionLevel: 9, effort: 10 })
        .toFile(join(resolvedOutput, PAINTED_CONTACT_SHEET_PNG));
      written.push(
        outputDir === PAINTED_REVIEW_DIR
          ? join(PAINTED_REVIEW_DIR, PAINTED_CONTACT_SHEET_PNG)
          : join(outputDir, PAINTED_CONTACT_SHEET_PNG),
      );
    } finally {
      await sheetPage.close();
    }

    const manifestPath = join(resolvedOutput, PAINTED_REVIEW_MANIFEST);
    writeFileSync(manifestPath, buildPaintedReviewManifest(plan));
    written.push(
      outputDir === PAINTED_REVIEW_DIR
        ? join(PAINTED_REVIEW_DIR, PAINTED_REVIEW_MANIFEST)
        : join(outputDir, PAINTED_REVIEW_MANIFEST),
    );
  } finally {
    for (const context of contextCache.values()) {
      await context.close();
    }
    await browser.close();
    await new Promise<void>((resolvePromise) => {
      server.close(() => resolvePromise());
    });
  }

  return written;
}

export const REVIEW_RENDER_DIR =
  'conductor/archive/20261218-production-book-art/verification/review-renders';

export const REVIEW_CONTACT_SHEET_HTML = 'contact-sheet.html';
export const REVIEW_CONTACT_SHEET_PNG = 'contact-sheet.png';

export interface ReviewView {
  readonly id: string;
  readonly label: string;
  readonly route: string;
  readonly sceneKeys: readonly string[];
  readonly hasHotspot: boolean;
}

export interface ReviewRender {
  readonly file: string;
  readonly viewId: string;
  readonly label: string;
  readonly state: 'normal' | 'calm';
  readonly activated: boolean;
  readonly route: string;
  readonly sceneKeys: readonly string[];
}

const STORY_PATH = '/stories/tortoise-and-hare';

export const REVIEW_VIEWS: readonly ReviewView[] = [
  {
    id: 'library',
    label: 'Library',
    route: '/',
    sceneKeys: ['tortoise-and-hare-library', 'tortoise-and-hare-cover'],
    hasHotspot: false,
  },
  {
    id: 'cover',
    label: 'Cover',
    route: STORY_PATH,
    sceneKeys: ['tortoise-and-hare-cover'],
    hasHotspot: false,
  },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => ({
    id: `page-${pageNumber}`,
    label: `Story Page ${pageNumber}`,
    route: `${STORY_PATH}/page-${pageNumber}`,
    sceneKeys: [`tortoise-and-hare-page-${pageNumber}`],
    hasHotspot: true,
  })),
  {
    id: 'end',
    label: 'End',
    route: `${STORY_PATH}/end`,
    sceneKeys: ['tortoise-and-hare-end'],
    hasHotspot: false,
  },
  {
    id: 'not-found',
    label: 'Not found (fallback)',
    route: `${STORY_PATH}/page-9`,
    sceneKeys: [],
    hasHotspot: false,
  },
];

/**
 * Builds the deterministic review-render plan in stable order: normal rest,
 * normal activated hotspots, calm rest, then calm activated hotspots.
 */
export function buildReviewRenderPlan(): ReviewRender[] {
  const plan: ReviewRender[] = [];
  const add = (view: ReviewView, state: 'normal' | 'calm', activated: boolean): void => {
    const suffix = activated
      ? state === 'calm'
        ? '-hotspot-calm-activated'
        : '-hotspot-activated'
      : state === 'calm'
        ? '-calm'
        : '';
    plan.push({
      file: `${view.id}${suffix}.png`,
      viewId: view.id,
      label: activated
        ? `${view.label} — hotspot activated (${state})`
        : `${view.label} (${state})`,
      state,
      activated,
      route: view.route,
      sceneKeys: view.sceneKeys,
    });
  };

  for (const view of REVIEW_VIEWS) {
    add(view, 'normal', false);
  }
  for (const view of REVIEW_VIEWS.filter((entry) => entry.hasHotspot)) {
    add(view, 'normal', true);
  }
  for (const view of REVIEW_VIEWS) {
    add(view, 'calm', false);
  }
  for (const view of REVIEW_VIEWS.filter((entry) => entry.hasHotspot)) {
    add(view, 'calm', true);
  }
  return plan;
}

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

function serveDist(root: string): Promise<{ server: Server; baseURL: string }> {
  const distDir = resolve(root, 'dist');
  const indexPath = join(distDir, 'index.html');
  if (!existsSync(indexPath)) {
    throw new Error(
      'No dist/index.html found. Run `pnpm build` before regenerating review renders.',
    );
  }
  const server = createServer((request: IncomingMessage, response: ServerResponse) => {
    const rawPathname = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    let pathname = rawPathname;
    try {
      pathname = decodeURIComponent(rawPathname);
    } catch {
      // Malformed percent-encoding: fall back to the raw path (serves index).
    }
    const relative = pathname.replace(/^\/+/, '');
    const candidate = relative.length === 0 ? indexPath : resolve(distDir, relative);
    const insideDist = candidate === distDir || candidate.startsWith(`${distDir}${sep}`);
    const filePath =
      insideDist && existsSync(candidate) && statSync(candidate).isFile() ? candidate : indexPath;
    const body = readFileSync(filePath);
    response.writeHead(200, {
      'content-length': body.length,
      'content-type': CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream',
    });
    response.end(body);
  });
  return new Promise((resolvePromise, rejectPromise) => {
    server.once('error', rejectPromise);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (address === null || typeof address === 'string') {
        rejectPromise(new Error('Review-render server did not bind to a TCP port.'));
        return;
      }
      resolvePromise({ server, baseURL: `http://127.0.0.1:${address.port}` });
    });
  });
}

async function waitForFonts(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((resolvePromise) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolvePromise());
      });
    });
  });
}

async function freezeMotion(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '*, *::before, *::after { animation: none !important; transition: none !important; }',
  });
  await page.evaluate(async () => {
    for (const animation of document.getAnimations()) {
      try {
        animation.cancel();
      } catch {
        // Already-cancelled animations need no further action.
      }
    }
    await new Promise<void>((resolvePromise) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => resolvePromise());
      });
    });
  });
}

async function freezeHotspotTimers(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.setTimeout = ((_handler: TimerHandler, _timeout?: number, ..._args: unknown[]) =>
      0) as unknown as typeof setTimeout;
    window.clearTimeout = (() => {}) as typeof clearTimeout;
  });
}

async function captureRender(
  context: BrowserContext,
  baseURL: string,
  render: ReviewRender,
  outputPath: string,
): Promise<void> {
  const page = await context.newPage();
  try {
    await page.goto(`${baseURL}${render.route}`, { waitUntil: 'load' });
    await waitForFonts(page);
    await freezeMotion(page);
    for (const sceneKey of render.sceneKeys) {
      const scene = page.locator(`.production-scene-art[data-production-scene="${sceneKey}"]`);
      if ((await scene.count()) !== 1) {
        throw new Error(
          `Expected one production scene "${sceneKey}" at ${render.route} for ${render.file}.`,
        );
      }
    }
    if (render.activated) {
      await freezeHotspotTimers(page);
      const hotspot = page.locator('[data-hotspot-button]');
      if ((await hotspot.count()) !== 1) {
        throw new Error(`Expected one hotspot button at ${render.route} for ${render.file}.`);
      }
      await hotspot.click();
      await page
        .locator('[data-hotspot-button][data-hotspot-active="true"]')
        .waitFor({ state: 'visible' });
      await page.locator('[data-hotspot-response]').waitFor({ state: 'visible' });
    }
    await page.screenshot({
      path: outputPath,
      animations: 'disabled',
      caret: 'hide',
      fullPage: true,
    });
  } finally {
    await page.close();
  }
}

function contactSheetHtml(plan: readonly ReviewRender[]): string {
  const groups: readonly {
    readonly title: string;
    readonly state: 'normal' | 'calm';
    readonly activated: boolean;
  }[] = [
    { title: 'Normal motion — at rest', state: 'normal', activated: false },
    { title: 'Normal motion — hotspot activated', state: 'normal', activated: true },
    { title: 'Calm mode — at rest', state: 'calm', activated: false },
    { title: 'Calm mode — hotspot activated', state: 'calm', activated: true },
  ];
  const sections = groups
    .map((group) => {
      const figures = plan
        .filter((render) => render.state === group.state && render.activated === group.activated)
        .map(
          (render) =>
            `      <figure><img src="${render.file}" alt="${render.label}"><figcaption>${render.label} — ${render.route}</figcaption></figure>`,
        )
        .join('\n');
      return `    <section>\n      <h2>${group.title}</h2>\n${figures}\n    </section>`;
    })
    .join('\n');
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8">',
    '  <title>Little Library — production book art review renders</title>',
    '  <style>',
    '    body { font-family: sans-serif; margin: 24px; background: #fff8ee; color: #3a2a1a; }',
    '    figure { display: inline-block; width: 400px; margin: 0 12px 16px 0; vertical-align: top; }',
    '    img { width: 100%; border: 1px solid #b9a888; }',
    '    figcaption { font-size: 14px; }',
    '  </style>',
    '</head>',
    '<body>',
    '  <h1>Little Library — production book art review renders</h1>',
    '  <p>Deterministic captures of every production view (library, cover, Story Pages 1–8, end) plus the not-found fallback, in normal and calm states with activated hotspots. Regenerate with: pnpm build &amp;&amp; node tools/assets/render-art-plates.ts --review-renders</p>',
    sections,
    '</body>',
    '</html>',
    '',
  ].join('\n');
}

/**
 * Renders deterministic review captures of every production view from the
 * built app in `dist/` and writes them, plus an HTML/PNG contact sheet, to
 * the track verification directory. Review artifacts never enter `dist/` or
 * the PWA precache.
 */
export async function renderReviewRenders(root: string): Promise<string[]> {
  const outputDir = resolve(root, REVIEW_RENDER_DIR);
  const plan = buildReviewRenderPlan();
  rmSync(outputDir, { force: true, recursive: true });
  mkdirSync(outputDir, { recursive: true });

  const { server, baseURL } = await serveDist(root);
  const browser = await chromium.launch();
  const written: string[] = [];

  try {
    const contexts: Record<'normal' | 'calm', BrowserContext> = {
      normal: await browser.newContext({
        colorScheme: 'light',
        deviceScaleFactor: 1,
        reducedMotion: 'no-preference',
        serviceWorkers: 'block',
        viewport: { width: 1280, height: 800 },
      }),
      calm: await browser.newContext({
        colorScheme: 'light',
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
        serviceWorkers: 'block',
        viewport: { width: 1280, height: 800 },
      }),
    };

    try {
      for (const render of plan) {
        const outputPath = join(outputDir, render.file);
        await captureRender(contexts[render.state], baseURL, render, outputPath);
        written.push(join(REVIEW_RENDER_DIR, render.file));
      }

      const htmlPath = join(outputDir, REVIEW_CONTACT_SHEET_HTML);
      writeFileSync(htmlPath, contactSheetHtml(plan));
      written.push(join(REVIEW_RENDER_DIR, REVIEW_CONTACT_SHEET_HTML));

      const sheetPage = await contexts.normal.newPage();
      try {
        await sheetPage.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
        await sheetPage.evaluate(async () => {
          await Promise.all(
            Array.from(document.images).map((image) =>
              image.complete
                ? Promise.resolve()
                : new Promise((resolvePromise) => {
                    image.addEventListener('load', resolvePromise, { once: true });
                    image.addEventListener('error', resolvePromise, { once: true });
                  }),
            ),
          );
        });
        await sheetPage.screenshot({
          path: join(outputDir, REVIEW_CONTACT_SHEET_PNG),
          animations: 'disabled',
          caret: 'hide',
          fullPage: true,
        });
        written.push(join(REVIEW_RENDER_DIR, REVIEW_CONTACT_SHEET_PNG));
      } finally {
        await sheetPage.close();
      }
    } finally {
      await contexts.normal.close();
      await contexts.calm.close();
    }
  } finally {
    await browser.close();
    await new Promise<void>((resolvePromise) => {
      server.close(() => resolvePromise());
    });
  }

  return written;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const positional = args.filter((arg) => !arg.startsWith('-'));
  const root = positional[0] ? resolve(positional[0]) : process.cwd();
  if (!statSync(root).isDirectory()) {
    throw new Error(`Repository root is not a directory: ${root}`);
  }

  if (args.includes('--painted-review')) {
    const written = await renderPaintedReviewRenders(root);
    console.log(`Rendered ${written.length} painted review render(s):`);
    for (const file of written) {
      console.log(`  ${file}`);
    }
    return;
  }

  if (args.includes('--review-renders')) {
    const written = await renderReviewRenders(root);
    console.log(`Rendered ${written.length} review render(s):`);
    for (const file of written) {
      console.log(`  ${file}`);
    }
    return;
  }

  const written = await renderArtPlates(root);
  console.log(`Rendered ${written.length} art plate preview(s):`);
  for (const file of written) {
    console.log(`  ${file}`);
  }
}

function isMainModule(): boolean {
  const entry = process.argv[1];
  return entry !== undefined && import.meta.url === pathToFileURL(entry).href;
}

if (isMainModule()) {
  await main();
}
