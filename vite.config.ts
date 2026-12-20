import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA, type ManifestOptions } from 'vite-plugin-pwa';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

// Single source for the generated manifest. theme_color and background_color
// mirror the --color-accent and --color-paper tokens; validate:assets enforces
// that they stay in sync with src/styles/tokens.css.
const manifest = JSON.parse(
  readFileSync(new URL('./tools/assets/manifest.json', import.meta.url), 'utf8'),
) as ManifestOptions;

/** Total Workbox precache budget: 5.5 MiB (NFR-1). */
export const PRECACHE_MAX_TOTAL_BYTES = 5_767_168;
/** Exact production precache entry count: 14 shell/font/icon + 11 WebPs + 45 audio MP3s. */
export const PRECACHE_EXPECTED_ENTRIES = 70;
export const PRECACHE_EXPECTED_AUDIO_ENTRIES = 45;
export const PRECACHE_EXPECTED_PAINTED_ENTRIES = 11;
export const PRECACHE_GLOB_PATTERNS = [
  '**/*.{js,css,html,woff2,txt}',
  'art/**/*.webp',
  'audio/**/*.mp3',
] as const;

const PRECACHE_ALLOWED_URL =
  /^(?:index\.html|manifest\.webmanifest|fonts\/licenses\/[^/]+\.txt|assets\/[^/]+\.(?:js|css|woff2)|icons\/(?:icon-192\.png|icon-512\.png|icon-maskable-512\.png|apple-touch-icon-180\.png)|art\/[^/]+\/[^/]+\.webp|audio\/[^/]+\/(?:[^/]+\.mp3|[^/]+\/[^/]+\.mp3))$/;
const PRECACHE_FORBIDDEN_URL =
  /(?:\.(?:svg|wav|ogg|m4a|aac)$|\/(?:kits|audition|raw|review)\/|kit\.json|gallery|docs\/)/i;
const PRECACHE_FORBIDDEN_SEGMENT =
  /\/(?:audition|raw|review|kits)\/|(?:^|\/)review-renders\/|docs\/art/i;

export interface PrecachePolicyInput {
  readonly precacheUrls: readonly string[];
  readonly bytesByUrl: ReadonlyMap<string, number>;
  readonly requiredUrls: readonly string[];
  readonly expectedEntries?: number;
  readonly expectedAudioEntries?: number;
  readonly expectedPaintedEntries?: number;
  readonly maxTotalBytes?: number;
}

export interface PrecachePolicyResult {
  readonly errors: string[];
  readonly totalBytes: number;
}

/**
 * Reads the exact audio, painted WebP, manifest icon and fixed shell/license
 * URLs that the production service worker must precache from committed
 * manifests. Hashed shell assets are validated by the allowed URL pattern and
 * exact entry count.
 */
export function readRequiredPrecacheUrls(root = rootDir): string[] {
  const required = new Set<string>([
    'index.html',
    'icons/apple-touch-icon-180.png',
    'manifest.webmanifest',
  ]);

  const storiesDir = join(root, 'stories');
  if (existsSync(storiesDir)) {
    for (const story of readdirSync(storiesDir, { withFileTypes: true })) {
      if (!story.isDirectory()) {
        continue;
      }
      const storyRoot = join(storiesDir, story.name);

      const narrationPath = join(storyRoot, 'narration.json');
      if (existsSync(narrationPath)) {
        const narration = JSON.parse(readFileSync(narrationPath, 'utf8')) as {
          sentences?: Array<{ clip?: unknown }>;
        };
        for (const sentence of narration.sentences ?? []) {
          if (typeof sentence.clip === 'string') {
            required.add(sentence.clip.replace(/^\/+/, ''));
          }
        }
      }

      const audioPath = join(storyRoot, 'audio.json');
      if (existsSync(audioPath)) {
        const audio = JSON.parse(readFileSync(audioPath, 'utf8')) as {
          beds?: Array<{ clip?: unknown }>;
        };
        for (const bed of audio.beds ?? []) {
          if (typeof bed.clip === 'string') {
            required.add(bed.clip.replace(/^\/+/, ''));
          }
        }
      }

      const artPath = join(storyRoot, 'art.json');
      if (existsSync(artPath)) {
        const art = JSON.parse(readFileSync(artPath, 'utf8')) as {
          scenes?: Array<{ image?: unknown }>;
        };
        for (const scene of art.scenes ?? []) {
          if (typeof scene.image === 'string') {
            required.add(scene.image.replace(/^\/+/, ''));
          }
        }
      }
    }
  }

  const manifestPath = join(root, 'tools/assets/manifest.json');
  if (existsSync(manifestPath)) {
    const manifestData = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      icons?: Array<{ src?: unknown }>;
    };
    for (const icon of manifestData.icons ?? []) {
      if (typeof icon.src === 'string') {
        required.add(icon.src.replace(/^\/+/, ''));
      }
    }
  }

  const licensesDir = join(root, 'public/fonts/licenses');
  if (existsSync(licensesDir)) {
    for (const entry of readdirSync(licensesDir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.txt')) {
        required.add(`fonts/licenses/${entry.name}`);
      }
    }
  }

  return [...required].toSorted();
}

/**
 * Validates a production precache listing against exact membership, unwanted
 * entry exclusion and the total byte budget. Returns every violation so tests
 * and the build guard fail closed on omissions and budget breaches.
 */
export function validatePrecachePolicy(input: PrecachePolicyInput): PrecachePolicyResult {
  const errors: string[] = [];
  const expectedEntries = input.expectedEntries ?? PRECACHE_EXPECTED_ENTRIES;
  const expectedAudioEntries = input.expectedAudioEntries ?? PRECACHE_EXPECTED_AUDIO_ENTRIES;
  const expectedPaintedEntries = input.expectedPaintedEntries ?? PRECACHE_EXPECTED_PAINTED_ENTRIES;
  const maxTotalBytes = input.maxTotalBytes ?? PRECACHE_MAX_TOTAL_BYTES;
  const uniqueUrls = new Set(input.precacheUrls);

  if (uniqueUrls.size !== input.precacheUrls.length) {
    const duplicates = input.precacheUrls.filter(
      (url, index) => input.precacheUrls.indexOf(url) !== index,
    );
    errors.push(`precache contains duplicate entries: ${[...new Set(duplicates)].join(', ')}`);
  }
  if (input.precacheUrls.length !== expectedEntries) {
    errors.push(`precache expected ${expectedEntries} entries, found ${input.precacheUrls.length}`);
  }

  const requiredAudio = input.requiredUrls.filter((url) => url.endsWith('.mp3'));
  const requiredPainted = input.requiredUrls.filter((url) => /^art\/.*\.webp$/.test(url));
  if (requiredAudio.length !== expectedAudioEntries) {
    errors.push(
      `precache required audio list expected ${expectedAudioEntries} MP3 entries, found ${requiredAudio.length}`,
    );
  }
  if (requiredPainted.length !== expectedPaintedEntries) {
    errors.push(
      `precache required painted list expected ${expectedPaintedEntries} WebP entries, found ${requiredPainted.length}`,
    );
  }

  for (const required of input.requiredUrls) {
    if (!uniqueUrls.has(required)) {
      errors.push(`precache is missing required entry "${required}"`);
    }
  }

  let totalBytes = 0;
  for (const url of uniqueUrls) {
    if (PRECACHE_FORBIDDEN_URL.test(url) || PRECACHE_FORBIDDEN_SEGMENT.test(url)) {
      errors.push(`precache must not include unwanted entry "${url}"`);
    } else if (!PRECACHE_ALLOWED_URL.test(url)) {
      errors.push(
        `precache entry "${url}" is outside the allowed shell, art, icon and audio files`,
      );
    }
    const size = input.bytesByUrl.get(url);
    if (size === undefined || !Number.isFinite(size) || size < 0) {
      errors.push(`precache entry "${url}" has no build file size`);
      continue;
    }
    totalBytes += size;
  }

  if (totalBytes > maxTotalBytes) {
    errors.push(
      `precache total ${totalBytes} bytes exceeds budget ${maxTotalBytes} bytes (5.5 MiB)`,
    );
  }

  return { errors, totalBytes };
}

function parsePrecacheUrls(swSource: string): string[] {
  return [...swSource.matchAll(/url:"([^"]+)"/g)].map((match) => match[1] ?? '');
}

function readBuildSizes(outDir: string, urls: readonly string[]): Map<string, number> {
  const sizes = new Map<string, number>();
  for (const url of urls) {
    const filePath = join(outDir, ...url.split('/'));
    if (existsSync(filePath) && statSync(filePath).isFile()) {
      sizes.set(url, statSync(filePath).size);
    }
  }
  return sizes;
}

function precacheGuardPlugin(): Plugin {
  return {
    name: 'little-library-precache-guard',
    apply: 'build',
    closeBundle() {
      const outDir = join(rootDir, 'dist');
      const swPath = join(outDir, 'sw.js');
      if (!existsSync(swPath)) {
        throw new Error('precache guard: missing dist/sw.js after production build');
      }
      const precacheUrls = parsePrecacheUrls(readFileSync(swPath, 'utf8'));
      const result = validatePrecachePolicy({
        bytesByUrl: readBuildSizes(outDir, precacheUrls),
        precacheUrls,
        requiredUrls: readRequiredPrecacheUrls(rootDir),
      });
      if (result.errors.length > 0) {
        throw new Error(
          `precache guard failed:\n${result.errors.map((error) => `  - ${error}`).join('\n')}`,
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [
    svelte(),
    VitePWA({
      // Prompt mode installs a waiting worker until the reader chooses Refresh.
      // Module registration in src/lib/pwa runs only in production builds;
      // devOptions stays off, so `pnpm dev` never registers a service worker.
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon-180.png'],
      manifest,
      manifestFilename: 'manifest.webmanifest',
      integration: {
        // Let the precache guard below run after the service worker is written.
        closeBundleOrder: 'pre',
      },
      workbox: {
        // The manifest and its icons are precached by vite-plugin-pwa from the
        // manifest itself; globbing them again would duplicate precache URLs.
        // Painted runtime WebPs and all narration/bed MP3s are precached so the
        // complete story renders and reads aloud offline.
        globPatterns: [...PRECACHE_GLOB_PATTERNS],
      },
      devOptions: {
        enabled: false,
      },
    }),
    precacheGuardPlugin(),
  ],
});
