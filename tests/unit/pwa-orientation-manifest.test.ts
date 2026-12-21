import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MANIFEST_PATH } from '../../tools/assets/validate-assets.ts';

interface ManifestIcon {
  readonly purpose: string;
  readonly sizes: string;
  readonly src: string;
  readonly type: string;
}

interface WebManifest {
  readonly background_color: string;
  readonly description: string;
  readonly display: string;
  readonly icons: readonly ManifestIcon[];
  readonly lang: string;
  readonly name: string;
  readonly orientation: string;
  readonly scope: string;
  readonly short_name: string;
  readonly start_url: string;
  readonly theme_color: string;
}

describe('PWA manifest orientation', () => {
  const manifest = JSON.parse(
    readFileSync(join(process.cwd(), MANIFEST_PATH), 'utf8'),
  ) as WebManifest;

  it('declares landscape orientation while preserving the existing manifest contract', () => {
    expect(manifest.name).toBe('Little Library');
    expect(manifest.short_name).toBe('Little Library');
    expect(manifest.description.length).toBeGreaterThan(0);
    expect(manifest.lang).toBe('en');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.theme_color).toBe('#a6432a');
    expect(manifest.background_color).toBe('#fbf3e4');
  });

  it('keeps the three required icons unchanged', () => {
    expect(manifest.icons).toEqual([
      {
        purpose: 'any',
        sizes: '192x192',
        src: 'icons/icon-192.png',
        type: 'image/png',
      },
      {
        purpose: 'any',
        sizes: '512x512',
        src: 'icons/icon-512.png',
        type: 'image/png',
      },
      {
        purpose: 'maskable',
        sizes: '512x512',
        src: 'icons/icon-maskable-512.png',
        type: 'image/png',
      },
    ]);
  });
});
