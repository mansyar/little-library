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
      workbox: {
        // The manifest and its icons are precached by vite-plugin-pwa from the
        // manifest itself; globbing them again would duplicate precache URLs.
        // Painted runtime WebPs are precached so every painted view renders
        // offline; narration MP3s and hotspot audio stay out of the precache
        // until RM-16.
        globPatterns: ['**/*.{js,css,html,woff2,txt}', 'art/**/*.webp'],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
});
