import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const cliPath = require.resolve('@playwright/test/cli');
const forwardedArgs = process.argv.slice(2).filter((arg) => arg !== '--');

const result = spawnSync(
  process.execPath,
  [cliPath, 'test', '--config', 'playwright.performance.config.ts', ...forwardedArgs],
  { stdio: 'inherit' },
);

if (result.error) {
  throw result.error;
}

process.exitCode = result.status ?? 1;
