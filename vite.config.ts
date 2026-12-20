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

export interface HeaderEntry {
  readonly name: string;
  readonly value: string;
}

export interface HeaderRule {
  readonly pattern: string;
  readonly headers: readonly HeaderEntry[];
}

/**
 * Parses a Cloudflare `_headers` file into ordered URL-pattern rules. Header
 * lines must be indented under a `/`-prefixed rule; `#` lines are comments.
 */
export function parseHeadersFile(source: string): HeaderRule[] {
  const rules: Array<{ pattern: string; headers: HeaderEntry[] }> = [];
  let current: { pattern: string; headers: HeaderEntry[] } | undefined;
  const lines = source.split(/\r?\n/);

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index] ?? '';
    const line = rawLine.trim();
    const lineNumber = index + 1;
    if (line === '' || line.startsWith('#')) {
      continue;
    }

    if (/^\s/.test(rawLine)) {
      if (current === undefined) {
        throw new Error(`_headers line ${lineNumber}: header appears before a rule`);
      }
      const colon = line.indexOf(':');
      if (colon <= 0) {
        throw new Error(`_headers line ${lineNumber}: expected "Name: value"`);
      }
      const name = line.slice(0, colon).trim();
      const value = line.slice(colon + 1).trim();
      if (!/^[A-Za-z0-9-]+$/.test(name)) {
        throw new Error(`_headers line ${lineNumber}: invalid header name "${name}"`);
      }
      if (value === '') {
        throw new Error(`_headers line ${lineNumber}: header "${name}" has an empty value`);
      }
      if (current.headers.some((header) => header.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(
          `_headers line ${lineNumber}: duplicate header "${name}" for rule "${current.pattern}"`,
        );
      }
      current.headers.push({ name, value });
      continue;
    }

    if (!line.startsWith('/')) {
      throw new Error(`_headers line ${lineNumber}: rule pattern must start with "/"`);
    }
    current = { pattern: line, headers: [] };
    rules.push(current);
  }

  return rules;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesHeaderPattern(pattern: string, pathname: string): boolean {
  if (pattern === '/*') {
    return true;
  }
  const source = pattern
    .split('*')
    .map((part) => escapeRegExp(part))
    .join('.*');
  return new RegExp(`^${source}$`).test(pathname);
}

/** Resolves the headers that apply to a URL path; later rules override earlier names. */
export function resolveHeadersForPath(
  rules: readonly HeaderRule[],
  pathname: string,
): HeaderEntry[] {
  const resolved = new Map<string, HeaderEntry>();
  for (const rule of rules) {
    if (!matchesHeaderPattern(rule.pattern, pathname)) {
      continue;
    }
    for (const header of rule.headers) {
      resolved.set(header.name.toLowerCase(), header);
    }
  }
  return [...resolved.values()];
}

const REQUIRED_CSP_DIRECTIVES: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['default-src', ["'self'"]],
  ['script-src', ["'self'"]],
  ['style-src', ["'self'", "'unsafe-inline'"]],
  ['img-src', ["'self'"]],
  ['font-src', ["'self'"]],
  ['media-src', ["'self'"]],
  ['connect-src', ["'self'"]],
  ['manifest-src', ["'self'"]],
  ['worker-src', ["'self'"]],
  ['child-src', ["'self'"]],
  ['object-src', ["'none'"]],
  ['base-uri', ["'self'"]],
  ['form-action', ["'self'"]],
  ['frame-ancestors', ["'none'"]],
];
const ALLOWED_REFERRER_POLICIES = new Set([
  'no-referrer',
  'strict-origin-when-cross-origin',
  'same-origin',
  'strict-origin',
  'origin-when-cross-origin',
]);
const REQUIRED_PERMISSIONS_DENIED = [
  'accelerometer',
  'camera',
  'geolocation',
  'gyroscope',
  'magnetometer',
  'microphone',
  'payment',
  'usb',
] as const;

function parseCspDirectives(policy: string, errors: string[]): Map<string, string[]> {
  const directives = new Map<string, string[]>();
  for (const rawDirective of policy.split(';')) {
    const directive = rawDirective.trim();
    if (directive === '') {
      continue;
    }
    const [name, ...tokens] = directive.split(/\s+/);
    if (name === undefined) {
      continue;
    }
    const normalizedName = name.toLowerCase();
    if (directives.has(normalizedName)) {
      errors.push(`CSP contains duplicate directive "${normalizedName}"`);
      continue;
    }
    directives.set(
      normalizedName,
      tokens.map((token) => token.toLowerCase()),
    );
  }
  return directives;
}

function parsePermissionsPolicy(value: string, errors: string[]): Map<string, string> {
  const features = new Map<string, string>();
  for (const rawFeature of value.split(',')) {
    const feature = rawFeature.trim();
    if (feature === '') {
      continue;
    }
    const match = /^([a-z][a-z0-9-]*)=\((.*)\)$/.exec(feature);
    if (match === null) {
      errors.push(`Permissions-Policy entry "${feature}" must use "feature=(...)" syntax`);
      continue;
    }
    const name = match[1] ?? '';
    const allowlist = (match[2] ?? '').trim();
    if (features.has(name)) {
      errors.push(`Permissions-Policy contains duplicate feature "${name}"`);
      continue;
    }
    features.set(name, allowlist);
  }
  return features;
}

function headerSignature(headers: readonly { name: string; value: string }[]): string {
  return headers
    .map((header) => `${header.name.toLowerCase()}:${header.value}`)
    .toSorted()
    .join('\n');
}

function validateResolvedSecurityHeaders(
  headers: ReadonlyMap<string, string>,
  pathname: string,
  errors: string[],
): void {
  const prefix = pathname === '/' ? '' : `for "${pathname}": `;
  const add = (message: string): void => {
    errors.push(`${prefix}${message}`);
  };

  const csp = headers.get('content-security-policy');
  if (csp === undefined) {
    add('missing Content-Security-Policy header');
  } else {
    const cspErrors: string[] = [];
    const directives = parseCspDirectives(csp, cspErrors);
    for (const error of cspErrors) {
      add(error);
    }
    for (const [directive, tokens] of directives) {
      if (tokens.length === 0) {
        add(`CSP directive "${directive}" has no source list`);
        continue;
      }
      if (tokens.includes("'unsafe-eval'")) {
        add(`CSP directive "${directive}" must not allow 'unsafe-eval'`);
      }
      for (const token of tokens) {
        const allowed =
          token === "'self'" ||
          token === "'none'" ||
          (directive === 'style-src' && token === "'unsafe-inline'");
        if (!allowed) {
          add(`CSP directive "${directive}" has unsupported source token "${token}"`);
        }
      }
    }

    for (const [directive, expectedTokens] of REQUIRED_CSP_DIRECTIVES) {
      const actualTokens = directives.get(directive);
      if (actualTokens === undefined) {
        add(`CSP missing required directive "${directive}"`);
        continue;
      }
      const expected = new Set(expectedTokens);
      const actual = new Set(actualTokens);
      if (
        expected.size !== actual.size ||
        [...expected].some((token) => !actual.has(token)) ||
        [...actual].some((token) => !expected.has(token))
      ) {
        add(
          `CSP directive "${directive}" must be "${expectedTokens.join(' ')}" (found "${actualTokens.join(' ')}")`,
        );
      }
    }
  }

  const contentTypeOptions = headers.get('x-content-type-options');
  if (contentTypeOptions?.toLowerCase() !== 'nosniff') {
    add('X-Content-Type-Options must be "nosniff"');
  }

  const referrerPolicy = headers.get('referrer-policy');
  if (referrerPolicy === undefined) {
    add('missing Referrer-Policy header');
  } else if (!ALLOWED_REFERRER_POLICIES.has(referrerPolicy.toLowerCase())) {
    add(`unsupported Referrer-Policy "${referrerPolicy}"`);
  }

  const permissionsPolicy = headers.get('permissions-policy');
  if (permissionsPolicy === undefined) {
    add('missing Permissions-Policy header');
  } else {
    const policyErrors: string[] = [];
    const features = parsePermissionsPolicy(permissionsPolicy, policyErrors);
    for (const error of policyErrors) {
      add(error);
    }
    for (const feature of REQUIRED_PERMISSIONS_DENIED) {
      if (features.get(feature) !== '') {
        add(`Permissions-Policy must deny "${feature}" with "${feature}=()"`);
      }
    }
    for (const [feature, allowlist] of features) {
      if (allowlist !== '') {
        add(`Permissions-Policy feature "${feature}" must have an empty allowlist`);
      }
    }
  }

  const frameOptions = headers.get('x-frame-options');
  if (frameOptions?.toUpperCase() !== 'DENY') {
    add('X-Frame-Options must be "DENY"');
  } else if (csp !== undefined) {
    const frameAncestors = parseCspDirectives(csp, []).get('frame-ancestors');
    if (frameAncestors?.length !== 1 || frameAncestors[0] !== "'none'") {
      add('frame-ancestors must match X-Frame-Options: DENY');
    }
  }
}

/**
 * Validates the enforcing CSP and companion security headers for the site root
 * and for a concrete sample path matching every rule pattern. Returns every
 * violation so build guards, unit tests and emitted-artifact checks fail closed.
 */
export function validateSecurityHeaders(source: string): string[] {
  const errors: string[] = [];
  let rules: HeaderRule[];
  try {
    rules = parseHeadersFile(source);
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }

  if (!rules.some((rule) => rule.pattern === '/*')) {
    errors.push('_headers must contain a site-wide "/*" rule');
  }

  const samplePaths = new Set<string>(['/']);
  for (const rule of rules) {
    samplePaths.add(rule.pattern.replaceAll('*', 'sample'));
  }
  const resolvedByPath = new Map<string, ReturnType<typeof resolveHeadersForPath>>();
  for (const pathname of samplePaths) {
    resolvedByPath.set(pathname, resolveHeadersForPath(rules, pathname));
  }
  const rootHeaders = resolvedByPath.get('/') ?? [];
  const seenSignatures = new Set<string>([headerSignature(rootHeaders)]);
  for (const pathname of samplePaths) {
    const resolved = resolvedByPath.get(pathname) ?? [];
    if (pathname !== '/') {
      const signature = headerSignature(resolved);
      if (seenSignatures.has(signature)) {
        continue;
      }
      seenSignatures.add(signature);
    }
    const headers = new Map(resolved.map((header) => [header.name.toLowerCase(), header.value]));
    validateResolvedSecurityHeaders(headers, pathname, errors);
  }

  return errors;
}

function securityHeadersGuardPlugin(): Plugin {
  return {
    name: 'little-library-security-headers-guard',
    apply: 'build',
    closeBundle() {
      const headersPath = join(rootDir, 'dist', '_headers');
      if (!existsSync(headersPath)) {
        throw new Error('security headers guard: missing dist/_headers after production build');
      }
      const errors = validateSecurityHeaders(readFileSync(headersPath, 'utf8'));
      if (errors.length > 0) {
        throw new Error(
          `security headers guard failed:\n${errors.map((error) => `  - ${error}`).join('\n')}`,
        );
      }
    },
  };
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
    securityHeadersGuardPlugin(),
  ],
});
