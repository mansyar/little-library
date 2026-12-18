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
