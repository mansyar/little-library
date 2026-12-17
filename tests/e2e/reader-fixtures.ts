import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

export interface FixturePage {
  readonly kind: 'cover' | 'story' | 'end';
  readonly id: string;
  readonly readAloud: string;
  readonly title?: string;
  readonly tagline?: string;
  readonly credit?: string;
  readonly moral?: string;
}

export interface BookFixture {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly credit: string;
  readonly pages: readonly FixturePage[];
}

export const PROGRESS_KEY = 'little-library.reader.progress';
export const STORY_ID = 'tortoise-and-hare';
export const storyPath = `/stories/${STORY_ID}`;

export const storyBook = JSON.parse(
  readFileSync(join(process.cwd(), 'stories', STORY_ID, 'book.json'), 'utf8'),
) as BookFixture;

export const coverPage = (() => {
  const page = storyBook.pages.find((entry) => entry.kind === 'cover');
  if (page === undefined) {
    throw new Error('Fixture book is missing a cover page');
  }
  return page;
})();

export const storyPages = storyBook.pages.filter((entry) => entry.kind === 'story');

export const endPage = (() => {
  const page = storyBook.pages.find((entry) => entry.kind === 'end');
  if (page === undefined) {
    throw new Error('Fixture book is missing an end page');
  }
  return page;
})();

export const coverTitle = coverPage.title ?? storyBook.title;
export const coverCredit = coverPage.credit ?? storyBook.credit;
export const endMoral = endPage.moral ?? '';

export const endClosingLine = (() => {
  const readAloud = endPage.readAloud.trim();
  if (endMoral.length > 0 && readAloud.endsWith(endMoral)) {
    return readAloud.slice(0, readAloud.length - endMoral.length).trim();
  }
  return readAloud;
})();

export function readAloudForPage(pageNumber: number): string {
  const page = storyPages[pageNumber - 1];
  if (page === undefined) {
    throw new Error(`Fixture book is missing story page ${pageNumber}`);
  }
  return page.readAloud;
}

export interface PageHealth {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  readonly thirdPartyRequests: string[];
}

export function trackPageHealth(page: Page, baseURL: string | undefined): PageHealth {
  const origin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const thirdPartyRequests: string[] = [];

  page.on('console', (message) => {
    if (message.type() === 'error') {
      consoleErrors.push(message.text());
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('data:') || url.startsWith('blob:')) {
      return;
    }
    if (new URL(url).origin !== origin) {
      thirdPartyRequests.push(url);
    }
  });

  return { consoleErrors, pageErrors, thirdPartyRequests };
}

export async function stretchHotspotResponseTimers(
  page: Page,
  options: { readonly delayMs?: number; readonly stretchMs?: number } = {},
): Promise<void> {
  const delayMs = options.delayMs ?? 1440;
  const stretchMs = options.stretchMs ?? 30_000;
  await page.addInitScript(
    ({ delay, stretch }) => {
      const originalSetTimeout = window.setTimeout.bind(window);
      window.setTimeout = ((handler: TimerHandler, timeout?: number, ...args: unknown[]): number =>
        originalSetTimeout(
          handler,
          timeout === delay ? stretch : timeout,
          ...args,
        )) as typeof window.setTimeout;
    },
    { delay: delayMs, stretch: stretchMs },
  );
}

export async function dragFromStage(
  page: Page,
  startFractionX: number,
  startFractionY: number,
  deltaX: number,
  deltaY: number,
): Promise<void> {
  const stageBox = await page.locator('.reader-stage').first().boundingBox();
  if (stageBox === null) {
    throw new Error('Stage is missing a bounding box');
  }
  const startX = stageBox.x + stageBox.width * startFractionX;
  const startY = stageBox.y + stageBox.height * startFractionY;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + deltaX, startY + deltaY, { steps: 10 });
  await page.mouse.up();
}

export async function swipeStageLeft(page: Page): Promise<void> {
  await dragFromStage(page, 0.82, 0.78, -170, 4);
}

export async function swipeStageRight(page: Page): Promise<void> {
  await dragFromStage(page, 0.66, 0.78, 170, 4);
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const overflowing = [
      ...document.querySelectorAll(
        '.reader-panel, .narration-controls, .library-card, .library-empty, .reader-action, .reader-title, .reader-story-heading, .library-wordmark',
      ),
    ]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden';
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          className: element.className,
          left: rect.left,
          right: rect.right,
        };
      })
      .filter((entry) => entry.left < -1 || entry.right > window.innerWidth + 1);

    return {
      bodyScrollWidth: document.body.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      innerWidth: window.innerWidth,
      overflowing,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });

  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.overflowing).toEqual([]);
}

export async function expectMinimumTargetSizes(page: Page): Promise<void> {
  const undersized = await page.evaluate(() =>
    [...document.querySelectorAll('a, button')]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== 'hidden' &&
          style.display !== 'none'
        );
      })
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          height: Math.round(rect.height),
          label: (element.textContent ?? '').trim().slice(0, 40),
          width: Math.round(rect.width),
        };
      })
      .filter((entry) => entry.width < 64 || entry.height < 64),
  );

  expect(undersized).toEqual([]);
}
