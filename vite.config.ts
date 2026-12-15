import { readFileSync } from 'node:fs';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';

// Single source for the generated manifest. theme_color and background_color
// mirror the --color-accent and --color-paper tokens; validate:assets enforces
// that they stay in sync with src/styles/tokens.css.
const manifest = JSON.parse(
  readFileSync(new URL('./tools/assets/manifest.json', import.meta.url), 'utf8'),
) as ManifestOptions;

export default defineConfig({
  plugins: [
    svelte(),
    VitePWA({
      registerType: 'autoUpdate',
      // The registration script is injected only into the production build;
      // devOptions stays off, so `pnpm dev` never registers a service worker.
      injectRegister: 'script',
      manifest,
      manifestFilename: 'manifest.webmanifest',
      includeAssets: ['icons/*.png', 'fonts/licenses/*.txt'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,webmanifest,txt}'],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
