import { defineConfig } from '@playwright/test';

const host = '127.0.0.1';
const port = 4174;
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: './tests/visual',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [['list']],
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      // The baseline is captured on Linux (CI). Windows renders the same text
      // with slightly different glyph antialiasing: measured 1609 differing
      // pixels (0.157% of 1280x800) inside the title/tagline bounds, with zero
      // layout shift. Allow 0.2% at Playwright's default 0.2 per-pixel YIQ
      // threshold so cross-OS AA noise passes while real visual changes fail.
      maxDiffPixelRatio: 0.002,
      threshold: 0.2,
    },
  },
  use: {
    baseURL,
    colorScheme: 'light',
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    viewport: { height: 800, width: 1280 },
  },
  webServer: {
    command: `pnpm build && pnpm exec vite preview --host ${host} --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { browserName: 'chromium' },
    },
  ],
});
