import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getProductionScene, listProductionSceneKeys } from '../../src/lib/art/index.ts';
import { adaptProductionSceneForReader } from '../../src/lib/reader/index.ts';
import {
  CHECK_COMMAND,
  REGENERATE_COMMAND,
  createInlineProductionSceneBlock,
  createInlineProductionScenesBlock,
  expandSelfClosingTags,
  main,
  replaceProductionSceneBlock,
  summarizeProductionScenes,
} from '../../tools/assets/build-production-scene-inline.ts';

describe('inline production scene generator', () => {
  it('renders the composed Page 3 block deterministically and replaces the anchored block', () => {
    const scene = getProductionScene('tortoise-and-hare-page-3');
    expect(scene).toBeDefined();
    if (scene === undefined) return;
    const adapted = adaptProductionSceneForReader(scene);
    const block = createInlineProductionSceneBlock(adapted);
    expect(block).toContain(
      '<template id="production-scene-tortoise-and-hare-page-3" data-production-scene-template data-story-id="tortoise-and-hare" data-page-id="page-3">',
    );
    expect(block).toContain('data-rig-group="drifting-petals-high:petal-one"');
    expect(block).toContain('<script id="production-scene-tortoise-and-hare-page-3-meta"');
    expect(block).not.toMatch(/<[^>]*\/>/);
    expect(expandSelfClosingTags('<g data-x="1" />')).toBe('<g data-x="1"></g>');
    expect(createInlineProductionSceneBlock(adapted)).toBe(block);

    const sample = [
      '  <body>',
      '    <div id="app"></div>',
      '    <script type="module" src="/src/main.ts"></script>',
      '  </body>',
      '',
    ].join('\n');
    const replaced = replaceProductionSceneBlock(sample, block);
    expect(replaceProductionSceneBlock(replaced, block)).toBe(replaced);
    expect(replaced.indexOf(block)).toBeGreaterThan(replaced.indexOf('<div id="app"></div>'));
    expect(replaced.indexOf(block)).toBeLessThan(replaced.indexOf('<script type="module"'));
    expect(() => replaceProductionSceneBlock('<html></html>', block)).toThrow(/anchors not found/);
  });

  it('emits every production scene deterministically in registry order and replaces a stale single-scene block', () => {
    const sceneKeys = listProductionSceneKeys();
    expect(sceneKeys).toHaveLength(11);
    const adapted = sceneKeys.map((sceneKey) => {
      const scene = getProductionScene(sceneKey);
      expect(scene).toBeDefined();
      if (scene === undefined) throw new Error(`Missing production scene ${sceneKey}`);
      return adaptProductionSceneForReader(scene);
    });
    const block = createInlineProductionScenesBlock(adapted);
    expect(createInlineProductionScenesBlock(adapted)).toBe(block);
    expect(block).not.toMatch(/<[^>]*\/>/);
    expect(summarizeProductionScenes(adapted)).toContain('tortoise-and-hare-library:');
    expect(summarizeProductionScenes(adapted)).toContain('tortoise-and-hare-end:');

    let lastIndex = -1;
    for (const sceneKey of sceneKeys) {
      const templateMarker = `<template id="production-scene-${sceneKey}" data-production-scene-template`;
      const metaMarker = `<script id="production-scene-${sceneKey}-meta"`;
      const templateIndex = block.indexOf(templateMarker);
      const metaIndex = block.indexOf(metaMarker);
      expect(templateIndex).toBeGreaterThan(lastIndex);
      expect(metaIndex).toBeGreaterThan(templateIndex);
      lastIndex = metaIndex;
      expect(
        block.match(new RegExp(`<template id="production-scene-${sceneKey}"`, 'g')),
      ).toHaveLength(1);
    }

    const page3 = getProductionScene('tortoise-and-hare-page-3');
    if (page3 === undefined) throw new Error('Missing Page 3 production scene');
    const staleSingleBlock = createInlineProductionSceneBlock(adaptProductionSceneForReader(page3));
    const sample = [
      '  <body>',
      '    <div id="app"></div>',
      '    <script type="module" src="/src/main.ts"></script>',
      '  </body>',
      '',
    ].join('\n');
    const withStaleBlock = replaceProductionSceneBlock(sample, staleSingleBlock);
    const replaced = replaceProductionSceneBlock(withStaleBlock, block);
    expect(replaced).toContain(block);
    expect(replaced.match(/data-production-scene-template/g)).toHaveLength(sceneKeys.length);
    expect(replaceProductionSceneBlock(replaced, block)).toBe(replaced);
  });

  it('commits every registry scene template and metadata block into index.html in order', () => {
    const sceneKeys = listProductionSceneKeys();
    const indexHtml = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
    const templateIds = [
      ...indexHtml.matchAll(
        /<template id="production-scene-([^"]+)" data-production-scene-template/g,
      ),
    ].map((match) => match[1]);
    const metaIds = [
      ...indexHtml.matchAll(
        /<script id="production-scene-([^"]+)-meta" data-production-scene-meta/g,
      ),
    ].map((match) => match[1]);
    expect(templateIds).toEqual([...sceneKeys]);
    expect(metaIds).toEqual([...sceneKeys]);
    expect(indexHtml).not.toContain('kit.json');
    expect(indexHtml).not.toContain('/src/lib/art/kits/');
  });

  it('wires the committed generator and freshness check into package scripts', () => {
    const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    expect(pkg.scripts?.['build:production-scene']).toBe(
      'node tools/assets/build-production-scene-inline.ts',
    );
    expect(pkg.scripts?.['check:production-scene']).toBe(
      'node tools/assets/build-production-scene-inline.ts --check',
    );
    expect(pkg.scripts?.verify ?? '').toContain('pnpm check:production-scene');
    expect(REGENERATE_COMMAND).toBe('pnpm build:production-scene');
    expect(CHECK_COMMAND).toBe('pnpm check:production-scene');
  });

  it('passes its own freshness check against the committed index.html without writing', async () => {
    const indexPath = join(process.cwd(), 'index.html');
    const before = readFileSync(indexPath, 'utf8');
    const messages: string[] = [];
    const errors: string[] = [];
    const code = await main(
      [process.argv[0] ?? 'node', 'build-production-scene-inline.ts', '--check'],
      {
        error: (message) => errors.push(message),
        log: (message) => messages.push(message),
      },
    );
    expect(errors).toEqual([]);
    expect(code).toBe(0);
    expect(messages.join('\n')).toMatch(/inline production scene is fresh/);
    expect(readFileSync(indexPath, 'utf8')).toBe(before);
  }, 30_000);
});
