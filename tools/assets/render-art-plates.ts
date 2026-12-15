import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const REFERENCE_DIR = 'docs/art/reference';
const PREVIEW_DIR = 'docs/art/reference/previews';
const PLATE_WIDTH = 1600;
const PLATE_HEIGHT = 1000;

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
  const referenceDir = resolve(root, REFERENCE_DIR);
  const previewDir = resolve(root, PREVIEW_DIR);
  mkdirSync(previewDir, { recursive: true });

  const plates = listPlateFiles(referenceDir);
  if (plates.length === 0) {
    throw new Error(`No SVG reference plates found in ${REFERENCE_DIR}.`);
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
        written.push(join(PREVIEW_DIR, pngName));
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

async function main(): Promise<void> {
  const root = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  if (!statSync(root).isDirectory()) {
    throw new Error(`Repository root is not a directory: ${root}`);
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
