import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PRECACHE_EXPECTED_AUDIO_ENTRIES,
  PRECACHE_EXPECTED_ENTRIES,
  PRECACHE_EXPECTED_PAINTED_ENTRIES,
  PRECACHE_GLOB_PATTERNS,
  PRECACHE_MAX_TOTAL_BYTES,
  readRequiredPrecacheUrls,
  validatePrecachePolicy,
} from '../../vite.config.ts';

const root = process.cwd();

function listFiles(directory: string, extension: string): string[] {
  const files: string[] = [];
  if (!existsSync(directory)) {
    return files;
  }
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(path, extension));
    } else if (entry.isFile() && entry.name.endsWith(extension)) {
      files.push(path);
    }
  }
  return files;
}

function buildValidPrecacheUrls(): string[] {
  const required = readRequiredPrecacheUrls(root);
  const shell = [
    'assets/index-fixture.js',
    'assets/index-fixture.css',
    'assets/andika-latin-400-normal-fixture.woff2',
    'assets/andika-latin-700-normal-fixture.woff2',
    'assets/fredoka-latin-500-normal-fixture.woff2',
    'assets/fredoka-latin-600-normal-fixture.woff2',
  ];
  return [...required, ...shell].toSorted();
}

function bytesFor(urls: readonly string[], size = 1024): Map<string, number> {
  return new Map(urls.map((url) => [url, size]));
}

describe('precache guard policy', () => {
  it('pins the 70-entry membership, 45 audio MP3s, 11 painted WebPs and 5.5 MiB budget', () => {
    expect(PRECACHE_EXPECTED_ENTRIES).toBe(70);
    expect(PRECACHE_EXPECTED_AUDIO_ENTRIES).toBe(45);
    expect(PRECACHE_EXPECTED_PAINTED_ENTRIES).toBe(11);
    expect(PRECACHE_MAX_TOTAL_BYTES).toBe(5_767_168);
    expect(PRECACHE_GLOB_PATTERNS).toEqual([
      '**/*.{js,css,html,woff2,txt}',
      'art/**/*.webp',
      'audio/**/*.mp3',
    ]);
    expect(PRECACHE_GLOB_PATTERNS.join(' ')).not.toMatch(/audition|raw|review|docs\/|svg|wav|ogg/i);
  });

  it('reads all committed audio, painted, manifest icon and license requirements', () => {
    const required = readRequiredPrecacheUrls(root);
    const audio = required.filter((url) => url.endsWith('.mp3'));
    const painted = required.filter((url) => url.startsWith('art/') && url.endsWith('.webp'));
    const icons = required.filter((url) => url.startsWith('icons/'));

    expect(audio).toHaveLength(45);
    expect(audio.filter((url) => /\/(?:ambience|music)\//.test(url))).toHaveLength(13);
    expect(audio.filter((url) => !/\/(?:ambience|music)\//.test(url))).toHaveLength(32);
    expect(painted).toHaveLength(11);
    expect(icons).toHaveLength(3);
    expect(required).toContain('index.html');
    expect(required).toContain('registerSW.js');
    expect(required).toContain('manifest.webmanifest');
    expect(required).toContain('fonts/licenses/Andika-OFL.txt');
    expect(required).toContain('fonts/licenses/Fredoka-OFL.txt');

    const committedAudio = listFiles(join(root, 'public', 'audio'), '.mp3').map((file) =>
      file.slice(join(root, 'public').length + 1).replaceAll('\\', '/'),
    );
    expect(committedAudio.toSorted()).toEqual(audio.toSorted());
    for (const url of required) {
      if (url === 'index.html' || url === 'registerSW.js' || url === 'manifest.webmanifest') {
        continue;
      }
      expect(existsSync(join(root, 'public', ...url.split('/')))).toBe(true);
    }
    const audioBytes = audio.reduce(
      (total, url) => total + statSync(join(root, 'public', ...url.split('/'))).size,
      0,
    );
    expect(audioBytes).toBe(2_923_914);
  });

  it('accepts an exact 70-entry precache below the byte budget', () => {
    const precacheUrls = buildValidPrecacheUrls();
    expect(precacheUrls).toHaveLength(70);
    const result = validatePrecachePolicy({
      bytesByUrl: bytesFor(precacheUrls),
      precacheUrls,
      requiredUrls: readRequiredPrecacheUrls(root),
    });
    expect(result.errors).toEqual([]);
    expect(result.totalBytes).toBe(70 * 1024);
  });

  it('fails when an audio MP3 is omitted or any required entry is missing', () => {
    const required = readRequiredPrecacheUrls(root);
    const omitted = required.find((url) => url.endsWith('.mp3')) ?? '';
    const precacheUrls = buildValidPrecacheUrls().filter((url) => url !== omitted);
    const result = validatePrecachePolicy({
      bytesByUrl: bytesFor(precacheUrls),
      precacheUrls,
      requiredUrls: required,
    });
    expect(result.errors).toContain(`precache is missing required entry "${omitted}"`);
    expect(result.errors).toContain('precache expected 70 entries, found 69');
  });

  it('fails when the total precache budget is exceeded and passes at the exact limit', () => {
    const required = readRequiredPrecacheUrls(root);
    const precacheUrls = buildValidPrecacheUrls();
    const bytes = bytesFor(precacheUrls, 1);
    bytes.set(precacheUrls[0] ?? '', PRECACHE_MAX_TOTAL_BYTES - 69);
    const atLimit = validatePrecachePolicy({
      bytesByUrl: bytes,
      precacheUrls,
      requiredUrls: required,
    });
    expect(atLimit.errors).toEqual([]);
    expect(atLimit.totalBytes).toBe(PRECACHE_MAX_TOTAL_BYTES);

    bytes.set(precacheUrls[0] ?? '', PRECACHE_MAX_TOTAL_BYTES - 68);
    const overBudget = validatePrecachePolicy({
      bytesByUrl: bytes,
      precacheUrls,
      requiredUrls: required,
    });
    expect(overBudget.errors).toContain(
      `precache total ${PRECACHE_MAX_TOTAL_BYTES + 1} bytes exceeds budget ${PRECACHE_MAX_TOTAL_BYTES} bytes (5.5 MiB)`,
    );
  });

  it('rejects duplicates, unwanted artifacts, disallowed URLs and missing file sizes', () => {
    const required = readRequiredPrecacheUrls(root);
    const base = buildValidPrecacheUrls();
    const audio = required.find((url) => url.endsWith('.mp3')) ?? '';
    const precacheUrls = [
      ...base.slice(1),
      audio,
      'audio/tortoise-and-hare/audition/extra.mp3',
      'docs/art/gallery/plate.webp',
      'icons/extra.svg',
      'assets/index-fixture.js',
    ];
    const bytes = bytesFor(precacheUrls);
    bytes.delete(base[1] ?? '');
    const result = validatePrecachePolicy({
      bytesByUrl: bytes,
      precacheUrls,
      requiredUrls: required,
    });
    expect(result.errors).toContain(`precache is missing required entry "${base[0] ?? ''}"`);
    expect(result.errors).toContain(`precache expected 70 entries, found ${precacheUrls.length}`);
    expect(
      result.errors.some((error) => error.includes('precache contains duplicate entries:')),
    ).toBe(true);
    expect(
      result.errors.some((error) =>
        error.includes(
          'precache must not include unwanted entry "audio/tortoise-and-hare/audition/extra.mp3"',
        ),
      ),
    ).toBe(true);
    expect(
      result.errors.some((error) =>
        error.includes('precache must not include unwanted entry "docs/art/gallery/plate.webp"'),
      ),
    ).toBe(true);
    expect(
      result.errors.some((error) =>
        error.includes('precache must not include unwanted entry "icons/extra.svg"'),
      ),
    ).toBe(true);
    expect(result.errors).toContain(`precache entry "${base[1] ?? ''}" has no build file size`);
  });

  it('fails when committed required audio or painted counts drift', () => {
    const required = readRequiredPrecacheUrls(root);
    const precacheUrls = buildValidPrecacheUrls();
    const audio = required.find((url) => url.endsWith('.mp3')) ?? '';
    const result = validatePrecachePolicy({
      bytesByUrl: bytesFor(precacheUrls),
      precacheUrls,
      requiredUrls: required.filter((url) => url !== audio),
    });
    expect(result.errors).toEqual([
      'precache required audio list expected 45 MP3 entries, found 44',
    ]);
  });

  it('keeps committed audio files immutable under the reported size budget', () => {
    const mp3Bytes = listFiles(join(root, 'public', 'audio'), '.mp3').reduce(
      (total, file) => total + readFileSync(file).byteLength,
      0,
    );
    expect(mp3Bytes).toBe(2_923_914);
    expect(mp3Bytes).toBeLessThan(PRECACHE_MAX_TOTAL_BYTES);
  });
});
