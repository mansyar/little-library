import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  KIT_BLEED,
  KIT_BLEED_VIEW_BOX,
  KIT_LIGHTING_STATES,
  KIT_PARALLAX_RANGES,
  KIT_PART_KINDS,
  KIT_SCHEMA_VERSION,
  KIT_STAGE_HEIGHT,
  KIT_STAGE_WIDTH,
  KitManifestSchema,
  formatKitIssuePath,
  formatKitIssues,
  parseKitManifest,
  type KitManifest,
} from '../../src/lib/art/index.ts';

const FIXTURES_DIR = join(process.cwd(), 'tests/fixtures/art');

function readJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(FIXTURES_DIR, relativePath), 'utf8')) as unknown;
}

describe('art kit schema', () => {
  it('exposes the stage and layer constants from the art conventions', () => {
    expect(KIT_SCHEMA_VERSION).toBe(1);
    expect(KIT_STAGE_WIDTH).toBe(1600);
    expect(KIT_STAGE_HEIGHT).toBe(1000);
    expect(KIT_BLEED).toEqual({ height: 1200, width: 1920, x: -160, y: -100 });
    expect(KIT_BLEED_VIEW_BOX).toBe('-160 -100 1920 1200');
    expect(KIT_PART_KINDS).toEqual(['character', 'prop', 'layer']);
    expect(KIT_LIGHTING_STATES).toEqual(['morning', 'midday', 'golden-hour']);
    expect(KIT_PARALLAX_RANGES.sky).toEqual({ max: 0.15, min: 0 });
    expect(KIT_PARALLAX_RANGES.far).toEqual({ max: 0.35, min: 0.2 });
    expect(KIT_PARALLAX_RANGES.mid).toEqual({ max: 0.65, min: 0.45 });
    expect(KIT_PARALLAX_RANGES.cast).toEqual({ max: 0.9, min: 0.75 });
    expect(KIT_PARALLAX_RANGES.interactive).toEqual({ max: 0.9, min: 0.45 });
    expect(KIT_PARALLAX_RANGES.foreground).toEqual({ max: 1.2, min: 1.05 });
    expect(KIT_PARALLAX_RANGES['light-atmosphere']).toEqual({ max: 0.3, min: 0 });
  });

  it('parses the valid catalog fixture into a typed manifest', () => {
    const parsed = parseKitManifest(readJson('kit-valid.json'));
    expect(parsed.id).toBe('fixture-kit');
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.stage.safeZone).toEqual({ height: 1000, width: 1333.33, x: 133.33, y: 0 });
    expect(parsed.stage.bleed).toEqual({ height: 1200, width: 1920, x: -160, y: -100 });
    expect(parsed.parts.map((part) => part.id)).toEqual([
      'char-hero',
      'prop-ball',
      'layer-sky-morning',
    ]);

    const [character, prop, layer] = parsed.parts;
    expect(character?.kind).toBe('character');
    expect(character?.ground).toEqual({ x: 80, y: 190 });
    expect(character?.expressions?.map((expression) => expression.id)).toEqual([
      'calm-smile',
      'warm-nod',
    ]);
    expect(character?.expressions?.filter((expression) => expression.default)).toHaveLength(1);
    expect(prop?.parallax).toBeUndefined();
    expect(layer?.lighting).toBe('morning');
    expect(layer?.parallax).toBe(0.1);

    const manifest: KitManifest = parsed;
    expect(manifest.parts).toHaveLength(3);
  });

  it('rejects every invalid catalog fixture with a path-aware error', () => {
    interface ExpectedIssue {
      readonly path: string;
      readonly message: string;
    }

    const expectations: Record<string, ExpectedIssue> = {
      'duplicate-part-file.json': {
        path: 'parts[1].file',
        message: 'Duplicate part file "characters/char-hero.svg"',
      },
      'duplicate-part-id.json': { path: 'parts[1].id', message: 'Duplicate part id "char-hero"' },
      'duplicate-pivot-part.json': {
        path: 'parts[0].pivots[1].part',
        message: 'Duplicate pivot part "head"',
      },
      'empty-parts.json': { path: 'parts', message: 'parts must contain at least one part' },
      'expressions-double-default.json': {
        path: 'parts[0].expressions',
        message: 'expressions must declare exactly one default (found 2)',
      },
      'expressions-duplicate-id.json': {
        path: 'parts[0].expressions[1].id',
        message: 'Duplicate expression id "calm-smile"',
      },
      'expressions-empty.json': {
        path: 'parts[0].expressions',
        message: 'must not be empty when present',
      },
      'expressions-no-default.json': {
        path: 'parts[0].expressions',
        message: 'expressions must declare exactly one default (found 0)',
      },
      'expressions-on-non-character.json': {
        path: 'parts[1].expressions',
        message: 'expressions are only allowed on character parts',
      },
      'invalid-file-path.json': {
        path: 'parts[1].file',
        message: 'must not contain empty, "." or ".." segments',
      },
      'invalid-kind-enum.json': {
        path: 'parts[1].kind',
        message: 'Invalid option: expected one of "character"|"prop"|"layer"',
      },
      'invalid-layer-enum.json': {
        path: 'parts[1].layer',
        message:
          'Invalid option: expected one of "sky"|"far"|"mid"|"cast"|"interactive"|"foreground"|"light-atmosphere"',
      },
      'layer-missing-parallax.json': {
        path: 'parts[2].parallax',
        message: 'parallax is required for layer parts',
      },
      'layer-negative-parallax.json': {
        path: 'parts[2].parallax',
        message: 'must be zero or greater',
      },
      'missing-part-summary.json': {
        path: 'parts[1].summary',
        message: 'Invalid input: expected string, received undefined',
      },
      'negative-ground.json': { path: 'parts[0].ground.y', message: 'must be greater than 0' },
      'non-positive-pivot.json': {
        path: 'parts[0].pivots[0].x',
        message: 'must be greater than 0',
      },
      'non-svg-file.json': { path: 'parts[1].file', message: 'must point to an .svg file' },
      'parallax-on-non-layer.json': {
        path: 'parts[1].parallax',
        message: 'parallax is only allowed on layer parts',
      },
      'unknown-part-field.json': { path: 'parts[1]', message: 'Unrecognized key: "extra"' },
      'unknown-top-level-field.json': { path: '(root)', message: 'Unrecognized key: "extra"' },
      'unsupported-schema-version.json': {
        path: 'schemaVersion',
        message: 'Unsupported schemaVersion 2; expected 1',
      },
      'wrong-stage-width.json': {
        path: 'stage.width',
        message: 'Invalid input: expected 1600',
      },
    };

    const fixtureFiles = readdirSync(join(FIXTURES_DIR, 'invalid'))
      .filter((file) => file.endsWith('.json'))
      .toSorted();
    expect(fixtureFiles).toEqual(Object.keys(expectations).toSorted());

    for (const file of fixtureFiles) {
      const expectation = expectations[file];
      if (expectation === undefined) {
        throw new Error(`missing expectation for ${file}`);
      }
      const result = KitManifestSchema.safeParse(readJson(`invalid/${file}`));
      if (result.success) {
        throw new Error(`${file} unexpectedly parsed successfully`);
      }
      const lines = formatKitIssues(result.error);
      expect(lines).toContain(`${expectation.path}: ${expectation.message}`);
    }
  });

  it('rejects missing schemaVersion and malformed kit-relative paths', () => {
    const base = readJson('kit-valid.json') as Record<string, unknown>;
    const withoutVersion = structuredClone(base);
    delete withoutVersion.schemaVersion;
    const versionResult = KitManifestSchema.safeParse(withoutVersion);
    if (versionResult.success) {
      throw new Error('missing schemaVersion unexpectedly parsed');
    }
    expect(formatKitIssues(versionResult.error)).toContain(
      'schemaVersion: schemaVersion is required and must be 1',
    );

    const invalidPaths: Array<{ readonly file: string; readonly message: string }> = [
      { file: '', message: 'must not be empty' },
      { file: '/props/prop-ball.svg', message: 'must be a kit-relative path' },
      { file: 'C:/props/prop-ball.svg', message: 'must be a kit-relative path' },
      { file: 'props\\prop-ball.svg', message: 'must use forward slashes' },
      { file: 'props//prop-ball.svg', message: 'must not contain empty, "." or ".." segments' },
      { file: './props/prop-ball.svg', message: 'must not contain empty, "." or ".." segments' },
    ];
    for (const testCase of invalidPaths) {
      const candidate = structuredClone(base);
      const parts = candidate.parts as Array<Record<string, unknown>>;
      const prop = parts[1];
      if (prop === undefined) {
        throw new Error('fixture is missing prop part');
      }
      prop.file = testCase.file;
      const result = KitManifestSchema.safeParse(candidate);
      if (result.success) {
        throw new Error(`${testCase.file} unexpectedly parsed successfully`);
      }
      const messages = result.error.issues.map((issue) => issue.message);
      expect(messages).toContain(testCase.message);
    }
  });

  it('formats issue paths for root, field and indexed segments', () => {
    expect(formatKitIssuePath([])).toBe('(root)');
    expect(formatKitIssuePath(['parts', 0, 'expressions', 1, 'id'])).toBe(
      'parts[0].expressions[1].id',
    );
    expect(formatKitIssuePath([0, 'file'])).toBe('[0].file');
  });

  it('throws a ZodError with formatted issues through parseKitManifest', () => {
    const invalid = readJson('invalid/non-positive-pivot.json');
    expect(() => parseKitManifest(invalid)).toThrowError(/greater than 0/);
  });
});
