import { describe, expect, it } from 'vitest';
import {
  PAINTED_ART_HEIGHT,
  PAINTED_ART_HOTSPOT_SAFE_INSET,
  PAINTED_ART_WIDTH,
  PaintedArtManifestSchema,
  expectedPaintedSceneKeys,
  validatePaintedArtCompleteness,
  validatePaintedArtManifestInput,
} from '../../src/lib/art/painted-art-schema.ts';
import {
  PAINTED_ART_MANIFESTS,
  buildPaintedArtManifestMap,
  getPaintedArtManifest,
  getPaintedArtScene,
  getPaintedArtSceneForPage,
  getPaintedHotspotAnchor,
  getHotspotPreset,
  HOTSPOT_SAFE_INSET,
  HOTSPOT_STAGE_HEIGHT,
  HOTSPOT_STAGE_WIDTH,
} from '../../src/lib/reader/index.ts';

const GENERIC_PROVENANCE = {
  generator: 'Qwen-Image 2.1 (GGUF, local ComfyUI build-time)',
  generatedAt: '2026-12-20',
  source: 'AI-generated for Little Library; no external links',
};

function makeValidManifest(): {
  schemaVersion: number;
  storyId: string;
  provenance: { generator: string; generatedAt: string; source: string };
  scenes: Array<{
    sceneKey: string;
    image: string;
    width: number;
    height: number;
    master: string;
    hotspot?: { placementId: string; label: string; x: number; y: number };
    overlay?: string;
    provenance: { generator: string; generatedAt: string; source: string };
  }>;
} {
  return {
    schemaVersion: 1,
    storyId: 'tortoise-and-hare',
    provenance: {
      generator: 'AI build-time pipeline: Antigravity image-generator and Qwen-Image 2.1',
      generatedAt: '2026-12-20',
      source: 'AI-generated for Little Library; no external links',
    },
    scenes: [
      {
        sceneKey: 'tortoise-and-hare-page-3',
        image: '/art/tortoise-and-hare/page-3.webp',
        width: 1600,
        height: 1000,
        master: 'docs/art/masters/tortoise-and-hare-page-3.png',
        hotspot: {
          placementId: 'daisy-patch',
          label: 'Three-daisy patch',
          x: 1240,
          y: 655,
        },
        overlay: 'petals',
        provenance: { ...GENERIC_PROVENANCE },
      },
    ],
  };
}

function makeCompleteManifest() {
  const manifest = makeValidManifest();
  manifest.scenes = expectedPaintedSceneKeys(manifest.storyId).map((sceneKey, index) => {
    const suffix = sceneKey.replace('tortoise-and-hare-', '');
    const scene: (typeof manifest.scenes)[number] = {
      sceneKey,
      image: `/art/tortoise-and-hare/${suffix}.webp`,
      width: PAINTED_ART_WIDTH,
      height: PAINTED_ART_HEIGHT,
      master: `docs/art/masters/tortoise-and-hare-${suffix}.png`,
      provenance: { ...GENERIC_PROVENANCE },
    };
    if (suffix.startsWith('page-')) {
      scene.hotspot = {
        placementId: `hotspot-${suffix}`,
        label: `Hotspot for ${suffix}`,
        x: 400 + index * 40,
        y: 300 + index * 20,
      };
    }
    return scene;
  });
  return manifest;
}

describe('painted art manifest schema', () => {
  it('accepts the committed manifest with all 11 scenes, per-scene provenance and anchors', () => {
    const manifest = getPaintedArtManifest('tortoise-and-hare');
    expect(manifest).not.toBeNull();
    expect(manifest?.schemaVersion).toBe(1);
    expect(manifest?.provenance.generator).toContain('Antigravity image-generator');
    expect(manifest?.provenance.generator).toContain('Qwen-Image 2.1');
    expect(manifest?.provenance.generatedAt).toBe('2026-12-20');
    expect(manifest?.provenance.source).toContain('AI-generated');
    expect(manifest?.scenes.map((scene) => scene.sceneKey)).toEqual([
      'tortoise-and-hare-library',
      'tortoise-and-hare-cover',
      'tortoise-and-hare-page-1',
      'tortoise-and-hare-page-2',
      'tortoise-and-hare-page-3',
      'tortoise-and-hare-page-4',
      'tortoise-and-hare-page-5',
      'tortoise-and-hare-page-6',
      'tortoise-and-hare-page-7',
      'tortoise-and-hare-page-8',
      'tortoise-and-hare-end',
    ]);
    expect(manifest?.scenes).toHaveLength(11);

    const expectedOverlays: Record<string, string> = {
      library: 'sunbeams',
      cover: 'butterflies',
      'page-1': 'butterflies',
      'page-2': 'sunbeams',
      'page-3': 'petals',
      'page-4': 'sunbeams',
      'page-5': 'butterflies',
      'page-6': 'sunbeams',
      'page-7': 'petals',
      'page-8': 'butterflies',
      end: 'sunbeams',
    };
    const expectedAnchors: Record<string, { placementId: string; x: number; y: number }> = {
      'page-1': { placementId: 'butterfly-on-wildflower', x: 1320, y: 615 },
      'page-2': { placementId: 'bluebird-on-signpost', x: 1450, y: 265 },
      'page-3': { placementId: 'daisy-patch', x: 1240, y: 655 },
      'page-4': { placementId: 'oak-leaves-above-hare', x: 1050, y: 230 },
      'page-5': { placementId: 'snail-on-leaf', x: 1300, y: 850 },
      'page-6': { placementId: 'bell-flower', x: 1400, y: 765 },
      'page-7': { placementId: 'daisy-basket', x: 375, y: 840 },
      'page-8': { placementId: 'shared-clover', x: 950, y: 745 },
    };
    for (const scene of manifest?.scenes ?? []) {
      const suffix = scene.sceneKey.replace('tortoise-and-hare-', '');
      expect(scene.image).toBe(`/art/tortoise-and-hare/${suffix}.webp`);
      expect(scene.master).toBe(`docs/art/masters/tortoise-and-hare-${suffix}.png`);
      expect(scene.overlay).toBe(expectedOverlays[suffix]);
      expect(scene.provenance.generatedAt).toBe('2026-12-20');
      expect(scene.provenance.source).not.toMatch(/https?:\/\//);
      expect(scene.provenance.generator).toBe(
        suffix === 'page-3' || suffix === 'page-7'
          ? 'Antigravity image-generator (Nano Banana Gemini image model)'
          : 'Qwen-Image 2.1 (GGUF, local ComfyUI build-time)',
      );
      const anchor = expectedAnchors[suffix];
      const actualHotspot =
        scene.hotspot === undefined
          ? null
          : {
              placementId: scene.hotspot.placementId,
              x: scene.hotspot.x,
              y: scene.hotspot.y,
            };
      expect(actualHotspot).toEqual(
        anchor === undefined ? null : { placementId: anchor.placementId, x: anchor.x, y: anchor.y },
      );
    }
    expect(validatePaintedArtManifestInput(manifest, { requireComplete: true })).toEqual([]);

    const page3 = getPaintedArtScene('tortoise-and-hare', 'tortoise-and-hare-page-3');
    expect(page3).not.toBeNull();
    expect(page3).toMatchObject({
      sceneKey: 'tortoise-and-hare-page-3',
      image: '/art/tortoise-and-hare/page-3.webp',
      width: 1600,
      height: 1000,
      master: 'docs/art/masters/tortoise-and-hare-page-3.png',
      overlay: 'petals',
      hotspot: {
        placementId: 'daisy-patch',
        label: 'Three-daisy patch',
        x: 1240,
        y: 655,
      },
    });
    expect(getPaintedArtSceneForPage('tortoise-and-hare', 'page-3')).toEqual(page3);
    expect(getPaintedArtSceneForPage('tortoise-and-hare', 'page-1')).not.toBeNull();
    expect(getPaintedArtSceneForPage('tortoise-and-hare', 'cover')).not.toBeNull();
    expect(getPaintedArtSceneForPage('tortoise-and-hare', 'library')).not.toBeNull();
    expect(getPaintedArtSceneForPage('tortoise-and-hare', 'end')).not.toBeNull();
    expect(getPaintedArtScene('unknown-story', 'tortoise-and-hare-page-3')).toBeNull();
    expect(getPaintedArtScene('', 'tortoise-and-hare-page-3')).toBeNull();
    expect(PAINTED_ART_MANIFESTS.size).toBeGreaterThanOrEqual(1);
  });

  it('rejects missing or invalid image paths, masters and provenance', () => {
    const withoutImage = makeValidManifest();
    delete (withoutImage.scenes[0] as Partial<(typeof withoutImage.scenes)[number]>).image;
    expect(validatePaintedArtManifestInput(withoutImage).join('\n')).toContain('image');

    const wrongExtension = makeValidManifest();
    wrongExtension.scenes[0].image = '/art/tortoise-and-hare/page-3.png';
    expect(validatePaintedArtManifestInput(wrongExtension).join('\n')).toContain(
      'must point to a .webp derivative file',
    );

    const outsideArt = makeValidManifest();
    outsideArt.scenes[0].image = '/images/page-3.webp';
    expect(validatePaintedArtManifestInput(outsideArt).join('\n')).toContain(
      'must be a root-relative runtime path under /art/',
    );

    const traversalImage = makeValidManifest();
    traversalImage.scenes[0].image = '/art/tortoise-and-hare/../page-3.webp';
    expect(validatePaintedArtManifestInput(traversalImage).join('\n')).toContain(
      'must not contain empty, "." or ".." segments',
    );

    const wrongMaster = makeValidManifest();
    wrongMaster.scenes[0].master = 'docs/art/masters/page-3.jpg';
    expect(validatePaintedArtManifestInput(wrongMaster).join('\n')).toContain(
      'must point to a .png master file',
    );

    const noProvenance = makeValidManifest();
    delete (noProvenance as Partial<typeof noProvenance>).provenance;
    expect(validatePaintedArtManifestInput(noProvenance).join('\n')).toContain('provenance');

    const badDate = makeValidManifest();
    badDate.provenance.generatedAt = '2026-02-31';
    expect(validatePaintedArtManifestInput(badDate).join('\n')).toContain(
      'must be a valid calendar date',
    );

    const blankSource = makeValidManifest();
    blankSource.provenance.source = '   ';
    expect(validatePaintedArtManifestInput(blankSource).join('\n')).toContain('must not be blank');

    const noSceneProvenance = makeValidManifest();
    delete (noSceneProvenance.scenes[0] as Partial<(typeof noSceneProvenance.scenes)[number]>)
      .provenance;
    expect(validatePaintedArtManifestInput(noSceneProvenance).join('\n')).toContain('provenance');

    const badSceneDate = makeValidManifest();
    badSceneDate.scenes[0]!.provenance.generatedAt = '2026-02-31';
    expect(validatePaintedArtManifestInput(badSceneDate).join('\n')).toContain(
      'must be a valid calendar date',
    );
  });

  it('rejects wrong scene dimensions and unsupported overlay presets', () => {
    const wrongWidth = makeValidManifest();
    wrongWidth.scenes[0].width = 1500;
    expect(validatePaintedArtManifestInput(wrongWidth).join('\n')).toContain(
      'width must be 1600 (found 1500)',
    );

    const wrongHeight = makeValidManifest();
    wrongHeight.scenes[0].height = 800;
    expect(validatePaintedArtManifestInput(wrongHeight).join('\n')).toContain(
      'height must be 1000 (found 800)',
    );

    const badOverlay = makeValidManifest();
    badOverlay.scenes[0].overlay = 'confetti';
    expect(validatePaintedArtManifestInput(badOverlay).join('\n')).not.toBe('');
    expect(validatePaintedArtManifestInput(badOverlay).join('\n')).toContain('overlay');
  });

  it('rejects duplicate scenes, mismatched story prefixes and unknown scene suffixes', () => {
    const duplicate = makeValidManifest();
    duplicate.scenes.push(structuredClone(duplicate.scenes[0]!));
    expect(validatePaintedArtManifestInput(duplicate).join('\n')).toContain(
      'Duplicate scene "tortoise-and-hare-page-3"',
    );

    const wrongPrefix = makeValidManifest();
    wrongPrefix.scenes[0].sceneKey = 'another-story-page-3';
    expect(validatePaintedArtManifestInput(wrongPrefix).join('\n')).toContain(
      'must start with "tortoise-and-hare-"',
    );

    const unknownSuffix = makeValidManifest();
    unknownSuffix.scenes[0].sceneKey = 'tortoise-and-hare-page-9';
    expect(validatePaintedArtManifestInput(unknownSuffix).join('\n')).toContain(
      'must use a known story scene suffix',
    );

    const mismatchedImage = makeValidManifest();
    mismatchedImage.scenes[0].image = '/art/another-story/page-3.webp';
    expect(validatePaintedArtManifestInput(mismatchedImage).join('\n')).toContain(
      'image path must live under "/art/tortoise-and-hare/"',
    );

    const mismatchedMaster = makeValidManifest();
    mismatchedMaster.scenes[0].master = 'docs/art/masters/another-story-page-3.png';
    expect(validatePaintedArtManifestInput(mismatchedMaster).join('\n')).toContain(
      'master path must live under "docs/art/masters/tortoise-and-hare-"',
    );
  });

  it('rejects hotspot anchors outside the stage safe inset and bounds', () => {
    const leftOut = makeValidManifest();
    leftOut.scenes[0].hotspot!.x = HOTSPOT_SAFE_INSET - 1;
    expect(validatePaintedArtManifestInput(leftOut).join('\n')).toContain(
      `hotspot x must be inside the ${PAINTED_ART_HOTSPOT_SAFE_INSET}..${PAINTED_ART_WIDTH - PAINTED_ART_HOTSPOT_SAFE_INSET} safe inset`,
    );

    const rightOut = makeValidManifest();
    rightOut.scenes[0].hotspot!.x = PAINTED_ART_WIDTH - PAINTED_ART_HOTSPOT_SAFE_INSET + 1;
    expect(validatePaintedArtManifestInput(rightOut).join('\n')).toContain(
      'hotspot x must be inside',
    );

    const belowStage = makeValidManifest();
    belowStage.scenes[0].hotspot!.y = PAINTED_ART_HEIGHT + 1;
    expect(validatePaintedArtManifestInput(belowStage).join('\n')).toContain(
      'hotspot y must be inside the 0..1000 stage bounds',
    );
  });

  it('keeps Phase 1 manifest valid while completeness validation rejects missing scenes and anchors', () => {
    const phaseOne = makeValidManifest();
    expect(validatePaintedArtManifestInput(phaseOne)).toEqual([]);
    expect(
      validatePaintedArtManifestInput(phaseOne, { requireComplete: true }).join('\n'),
    ).toContain('missing required scene "tortoise-and-hare-library"');

    const complete = makeCompleteManifest();
    expect(validatePaintedArtManifestInput(complete, { requireComplete: true })).toEqual([]);

    const missingScene = makeCompleteManifest();
    missingScene.scenes = missingScene.scenes.filter(
      (scene) => scene.sceneKey !== 'tortoise-and-hare-page-5',
    );
    expect(validatePaintedArtManifestInput(missingScene, { requireComplete: true })).toContain(
      'missing required scene "tortoise-and-hare-page-5"',
    );

    const missingAnchor = makeCompleteManifest();
    const page7 = missingAnchor.scenes.find(
      (scene) => scene.sceneKey === 'tortoise-and-hare-page-7',
    );
    if (page7 === undefined) {
      throw new Error('Fixture is missing page-7');
    }
    delete page7.hotspot;
    const anchorErrors = validatePaintedArtManifestInput(missingAnchor, { requireComplete: true });
    expect(anchorErrors).toContain(
      'scene "tortoise-and-hare-page-7" is missing a Story Page hotspot anchor',
    );
  });

  it('rejects schema-invalid manifests before completeness checks', () => {
    const invalid = makeCompleteManifest();
    delete (invalid.scenes[3] as Partial<(typeof invalid.scenes)[number]>).image;
    const errors = validatePaintedArtManifestInput(invalid, { requireComplete: true });
    expect(errors.some((error) => error.includes('image'))).toBe(true);
    expect(errors.some((error) => error.includes('missing required scene'))).toBe(false);

    const parsed = PaintedArtManifestSchema.safeParse({ schemaVersion: 2 });
    expect(parsed.success).toBe(false);
    expect(validatePaintedArtCompleteness(makeCompleteManifest() as never)).toEqual([]);
  });
});

describe('painted art fail-closed loader', () => {
  it('excludes malformed JSON, schema-invalid and incomplete modules without throwing', () => {
    const invalid = makeCompleteManifest();
    invalid.scenes[0]!.width = 1024;
    const incomplete = makeValidManifest();
    const manifests = buildPaintedArtManifestMap({
      '../../../stories/broken/art.json': '{ not-json',
      '../../../stories/invalid/art.json': JSON.stringify(invalid),
      '../../../stories/incomplete/art.json': JSON.stringify(incomplete),
      '../../../stories/tortoise-and-hare/art.json': JSON.stringify(makeCompleteManifest()),
    });
    expect([...manifests.keys()]).toEqual(['tortoise-and-hare']);
    expect(manifests.get('tortoise-and-hare')?.scenes).toHaveLength(11);
  });

  it('keeps the first valid manifest in sorted source-path order for duplicate story ids', () => {
    const first = makeCompleteManifest();
    first.scenes[0]!.overlay = 'sunbeams';
    const second = makeCompleteManifest();
    second.scenes[0]!.overlay = 'butterflies';
    const manifests = buildPaintedArtManifestMap({
      '../../../stories/z-copy/art.json': JSON.stringify(second),
      '../../../stories/a-copy/art.json': JSON.stringify(first),
      '../../../stories/b-invalid/art.json': JSON.stringify({ schemaVersion: 1 }),
    });
    expect(manifests.size).toBe(1);
    expect(manifests.get('tortoise-and-hare')?.scenes[0]?.overlay).toBe('sunbeams');
  });

  it('derives painted hotspot anchors for every Story Page from manifest stage coordinates', () => {
    const anchor = getPaintedHotspotAnchor('tortoise-and-hare', 'page-3');
    expect(anchor).not.toBeNull();
    if (anchor === null) return;
    expect(anchor.pageId).toBe('page-3');
    expect(anchor.placementId).toBe('daisy-patch');
    expect(anchor.label).toBe('Three-daisy patch');
    expect(anchor.position).toEqual({ x: 1240, y: 655 });
    expect(anchor.selector).toBe('[data-painted-stage="tortoise-and-hare-page-3"]');
    expect(anchor.safeZone).toEqual({
      height: HOTSPOT_STAGE_HEIGHT,
      width: HOTSPOT_STAGE_WIDTH,
      x: HOTSPOT_SAFE_INSET,
      y: 0,
    });
    expect(anchor.preset.position).toEqual({ x: 1240, y: 655 });
    expect(anchor.preset.visualKey).toBe('daisy-sway-petals');
    expect(anchor.preset.calm.kind).toBe('static');
    expect(anchor.preset.cueClassName).toBe(getHotspotPreset('page-3')?.cueClassName);

    const expectedAnchors: Record<string, { placementId: string; x: number; y: number }> = {
      'page-1': { placementId: 'butterfly-on-wildflower', x: 1320, y: 615 },
      'page-2': { placementId: 'bluebird-on-signpost', x: 1450, y: 265 },
      'page-4': { placementId: 'oak-leaves-above-hare', x: 1050, y: 230 },
      'page-5': { placementId: 'snail-on-leaf', x: 1300, y: 850 },
      'page-6': { placementId: 'bell-flower', x: 1400, y: 765 },
      'page-7': { placementId: 'daisy-basket', x: 375, y: 840 },
      'page-8': { placementId: 'shared-clover', x: 950, y: 745 },
    };
    for (const [pageId, expected] of Object.entries(expectedAnchors)) {
      const pageAnchor = getPaintedHotspotAnchor('tortoise-and-hare', pageId);
      expect(pageAnchor).not.toBeNull();
      expect(pageAnchor?.placementId).toBe(expected.placementId);
      expect(pageAnchor?.position).toEqual({ x: expected.x, y: expected.y });
      expect(pageAnchor?.selector).toBe(`[data-painted-stage="tortoise-and-hare-${pageId}"]`);
      expect(pageAnchor?.preset.position).toEqual({ x: expected.x, y: expected.y });
    }

    expect(getPaintedHotspotAnchor('tortoise-and-hare', 'cover')).toBeNull();
    expect(getPaintedHotspotAnchor('tortoise-and-hare', 'library')).toBeNull();
    expect(getPaintedHotspotAnchor('tortoise-and-hare', 'end')).toBeNull();
    expect(getPaintedHotspotAnchor('unknown-story', 'page-3')).toBeNull();
  });
});
