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

const PRODUCTION_PARTS = [
  {
    id: 'prop-oak-leaf',
    title: 'Oak leaf cluster — friendly meadow leaves',
    kind: 'prop',
    layer: 'interactive',
    pivotCount: 4,
    ground: { x: 170, y: 292 },
  },
  {
    id: 'prop-library-shelf',
    title: 'Library shelf — honey-oak reading nook shelf',
    kind: 'prop',
    layer: 'mid',
    pivotCount: 4,
    ground: { x: 700, y: 400 },
  },
  {
    id: 'prop-library-bookend',
    title: 'Library bookend — wooden shelf bookend with sprig',
    kind: 'prop',
    layer: 'interactive',
    pivotCount: 2,
    ground: { x: 130, y: 364 },
  },
  {
    id: 'prop-library-plant',
    title: 'Potted plant — terracotta library plant',
    kind: 'prop',
    layer: 'cast',
    pivotCount: 2,
    ground: { x: 190, y: 516 },
  },
  {
    id: 'layer-library-wall',
    title: 'Library wall layer — warm paper reading nook wall',
    kind: 'layer',
    layer: 'sky',
    pivotCount: 0,
    ground: undefined,
  },
  {
    id: 'layer-library-panel',
    title: 'Library panel layer — wainscot rail and warm floor band',
    kind: 'layer',
    layer: 'far',
    pivotCount: 0,
    ground: undefined,
  },
  {
    id: 'layer-library-foreground',
    title: 'Library foreground layer — soft sill shadow and leafy corner sprigs',
    kind: 'layer',
    layer: 'foreground',
    pivotCount: 0,
    ground: undefined,
  },
] as const;

describe('bundled tortoise-and-hare kit catalog', () => {
  it('lists every original kit part plus the Page 3 gap props and production library/oak parts', () => {
    expect(manifest.id).toBe('tortoise-and-hare');
    expect(manifest.parts).toHaveLength(43);
    const ids = manifest.parts.map((part) => part.id);
    expect(new Set(ids).size).toBe(43);
    for (const expected of [...NEW_PARTS, ...PRODUCTION_PARTS]) {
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

  it.each(PRODUCTION_PARTS)(
    'declares complete validated metadata for production part $id',
    ({ id, title, kind, layer, pivotCount, ground }) => {
      const part = manifest.parts.find((candidate) => candidate.id === id);
      expect(part).toBeDefined();
      expect(part?.title).toBe(title);
      expect(part?.kind).toBe(kind);
      expect(part?.layer).toBe(layer);
      expect(part?.file).toBe(`${kind === 'layer' ? 'layers' : 'props'}/${id}.svg`);
      expect(part?.pivots).toHaveLength(pivotCount);
      expect(part?.ground).toEqual(ground);
      expect(part?.expressions).toBeUndefined();
      expect(existsSync(join(process.cwd(), KIT_DIR, part?.file ?? ''))).toBe(true);
    },
  );

  it('exposes the new parts in the generated kit gallery', () => {
    const galleryHtml = readFileSync(KIT_GALLERY_INDEX_PATH, 'utf8');
    for (const { id, title } of [...NEW_PARTS, ...PRODUCTION_PARTS]) {
      expect(galleryHtml).toContain(id);
      expect(galleryHtml).toContain(title);
    }
  });
});
