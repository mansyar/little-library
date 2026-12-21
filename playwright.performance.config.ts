import { defineConfig } from '@playwright/test';

const host = '127.0.0.1';
const port = 4175;
const baseURL = `http://${host}:${port}`;

export default defineConfig({
  testDir: './tests/performance',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  // Never mask intermittent budget breaches with retries; the suite must pass
  // on consecutive standalone runs.
  retries: 0,
  workers: 1,
  timeout: 120_000,
  reporter: [['list']],
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL,
    colorScheme: 'light',
    deviceScaleFactor: 1,
    // Performance budgets are measured in normal motion, never calm mode.
    reducedMotion: 'no-preference',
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
