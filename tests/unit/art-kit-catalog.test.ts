import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseKitManifest } from '../../src/lib/art/index.ts';

const KIT_DIR = 'src/lib/art/kits/tortoise-and-hare';
const KIT_MANIFEST_PATH = join(process.cwd(), KIT_DIR, 'kit.json');
const KIT_GALLERY_INDEX_PATH = join(process.cwd(), 'docs/art/gallery/index.html');

const manifest = parseKitManifest(JSON.parse(readFileSync(KIT_MANIFEST_PATH, 'utf8')) as unknown);

const NEW_PARTS = [
  {
    id: 'prop-motion-trail',
    title: 'Motion trail — hare speed arc',
    layer: 'cast',
    pivotCount: 2,
    ground: undefined,
  },
  {
    id: 'prop-music-notes',
    title: 'Humming notes — soft floating melody',
    layer: 'cast',
    pivotCount: 3,
    ground: undefined,
  },
  {
    id: 'prop-petal-accent',
    title: 'Drifting petals — blossom accents',
    layer: 'light-atmosphere',
    pivotCount: 5,
    ground: undefined,
  },
  {
    id: 'prop-daisy-patch',
    title: 'Three-daisy tap patch — glowing daisy trio',
    layer: 'interactive',
    pivotCount: 7,
    ground: { x: 150, y: 228 },
  },
] as const;

describe('bundled tortoise-and-hare kit catalog', () => {
  it('lists every original kit part plus the four Page 3 gap props', () => {
    expect(manifest.id).toBe('tortoise-and-hare');
    expect(manifest.parts).toHaveLength(36);
    const ids = manifest.parts.map((part) => part.id);
    expect(new Set(ids).size).toBe(36);
    for (const expected of NEW_PARTS) {
      expect(ids).toContain(expected.id);
    }
  });

  it.each(NEW_PARTS)(
    'declares complete validated metadata for $id',
    ({ id, title, layer, pivotCount, ground }) => {
      const part = manifest.parts.find((candidate) => candidate.id === id);
      expect(part).toBeDefined();
      expect(part?.title).toBe(title);
      expect(part?.kind).toBe('prop');
      expect(part?.layer).toBe(layer);
      expect(part?.file).toBe(`props/${id}.svg`);
      expect(part?.pivots).toHaveLength(pivotCount);
      expect(part?.ground).toEqual(ground);
      expect(part?.expressions).toBeUndefined();
      expect(existsSync(join(process.cwd(), KIT_DIR, part?.file ?? ''))).toBe(true);
    },
  );

  it('exposes the new parts in the generated kit gallery', () => {
    const galleryHtml = readFileSync(KIT_GALLERY_INDEX_PATH, 'utf8');
    for (const { id, title } of NEW_PARTS) {
      expect(galleryHtml).toContain(id);
      expect(galleryHtml).toContain(title);
    }
  });
});
