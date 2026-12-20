import AxeBuilder from '@axe-core/playwright';
import { existsSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';
import { getAudioSnapshot, installAudioStub } from './audio-fixtures';
import { expectMinimumTargetSizes, storyPath } from './reader-fixtures';

const NEXT_WORKER_SOURCE = `self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
`;

const notice = (page: Page) => page.locator('[data-pwa-update-notice]');
const refreshButton = (page: Page) =>
  page.getByRole('button', { name: UI_STRINGS.updateNotice.refresh, exact: true });
const dismissButton = (page: Page) =>
  page.getByRole('button', { name: UI_STRINGS.updateNotice.dismiss, exact: true });

const DIST_DIR = join(process.cwd(), 'dist');
const STALE_WORKER_AGE_MS = 10 * 60 * 1000;

function sweepStaleWorkers(): void {
  if (!existsSync(DIST_DIR)) {
    return;
  }
  const cutoff = Date.now() - STALE_WORKER_AGE_MS;
  for (const entry of readdirSync(DIST_DIR)) {
    if (!entry.startsWith('__e2e-sw-update-') || !entry.endsWith('.js')) {
      continue;
    }
    const file = join(DIST_DIR, entry);
    try {
      if (statSync(file).mtimeMs < cutoff) {
        unlinkSync(file);
      }
    } catch {
      // Another test or browser may still hold the file.
    }
  }
}

function stageNextWorker(): { scriptName: string; cleanup: () => void } {
  sweepStaleWorkers();
  const scriptName = `__e2e-sw-update-${randomUUID().slice(0, 8)}.js`;
  const file = join(DIST_DIR, scriptName);
  writeFileSync(file, NEXT_WORKER_SOURCE);
  return {
    scriptName,
    cleanup: () => {
      try {
        if (existsSync(file)) {
          unlinkSync(file);
        }
      } catch {
        // Stale files are swept on a later run if the handle is still held.
      }
    },
  };
}

async function loadControlledLibrary(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
}

async function waitForWaitingWorker(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration('/');
        return Boolean(registration?.waiting);
      }),
    )
    .toBe(true);
}

async function registerUpdate(page: Page, scriptName: string): Promise<void> {
  await page.evaluate(async (name) => {
    await navigator.serviceWorker.register(`/${name}`, { scope: '/' });
  }, scriptName);
}

test.describe('waiting service worker update notice', () => {
  test.use({ serviceWorkers: 'allow' });

  test('surfaces one notice mid-story without interrupting narration and refreshes once', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker update simulation is Chromium-only',
    );
    const { scriptName, cleanup } = stageNextWorker();
    let loads = 0;
    page.on('load', () => {
      loads += 1;
    });

    try {
      await installAudioStub(page);
      await loadControlledLibrary(page);
      await page.goto(`${storyPath}/page-1`);
      const listen = page.getByRole('button', { name: 'Listen to this page', exact: true });
      await listen.click();
      await expect(
        page.getByRole('button', { name: 'Pause narration', exact: true }),
      ).toBeVisible();
      const before = await getAudioSnapshot(page);
      expect(before.paused).toBe(false);
      const loadsBeforeUpdate = loads;

      await registerUpdate(page, scriptName);
      await waitForWaitingWorker(page);
      await expect(notice(page)).toBeVisible();
      await expect(notice(page)).toHaveCount(1);
      await expect(notice(page)).toHaveAttribute('aria-label', UI_STRINGS.updateNotice.regionLabel);
      await expect(
        page.getByRole('status').filter({ hasText: UI_STRINGS.updateNotice.message }),
      ).toBeVisible();
      await expect(refreshButton(page)).toBeVisible();
      await expect(dismissButton(page)).toBeVisible();
      await expectMinimumTargetSizes(page);

      const axe = await new AxeBuilder({ page }).analyze();
      expect(
        axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
      ).toEqual([]);

      await page.waitForTimeout(400);
      expect(loads).toBe(loadsBeforeUpdate);
      const during = await getAudioSnapshot(page);
      expect(during.paused).toBe(false);
      expect(during.playCalls).toBe(before.playCalls);

      await refreshButton(page).click();
      await expect.poll(() => loads).toBe(loadsBeforeUpdate + 1);
      await expect
        .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL ?? ''))
        .toContain(scriptName);
      await page.waitForTimeout(400);
      expect(loads).toBe(loadsBeforeUpdate + 1);
    } finally {
      cleanup();
    }
  });

  test('dismisses for the page session, never reloads and keeps reading working', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker update simulation is Chromium-only',
    );
    const { scriptName, cleanup } = stageNextWorker();
    let loads = 0;
    page.on('load', () => {
      loads += 1;
    });

    try {
      await installAudioStub(page);
      await loadControlledLibrary(page);
      await registerUpdate(page, scriptName);
      await waitForWaitingWorker(page);
      await expect(notice(page)).toBeVisible();
      const loadsBeforeDismiss = loads;

      await dismissButton(page).click();
      await expect(notice(page)).toHaveCount(0);
      await page.waitForTimeout(400);
      expect(loads).toBe(loadsBeforeDismiss);
      expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
      expect(await page.evaluate(() => Object.keys(sessionStorage))).toEqual([]);

      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration('/');
        await registration?.update();
      });
      await page.waitForTimeout(200);
      await expect(notice(page)).toHaveCount(0);

      await page.getByRole('link', { name: /Open/ }).click();
      await page.getByRole('link', { name: 'Start story', exact: true }).click();
      await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
      await expect(
        page.getByRole('button', { name: 'Pause narration', exact: true }),
      ).toBeVisible();
      const audio = await getAudioSnapshot(page);
      expect(audio.paused).toBe(false);
      expect(audio.playCalls).toBeGreaterThan(0);
      await expect(notice(page)).toHaveCount(0);
      expect(loads).toBe(loadsBeforeDismiss);
    } finally {
      cleanup();
    }
  });
});
