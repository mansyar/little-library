import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { START_SCREEN_COPY } from '../../src/lib/content.ts';

describe('start screen content', () => {
  it('exposes the starter heading and tagline', () => {
    expect(START_SCREEN_COPY.documentTitle).toBe('Little Library');
    expect(START_SCREEN_COPY.heading).toBe('Little Library');
    expect(START_SCREEN_COPY.tagline).toBe('A quiet corner for stories.');
  });

  it('consumes only defined design tokens in the start screen component', () => {
    const tokensCss = readFileSync(join(process.cwd(), 'src/styles/tokens.css'), 'utf8');
    const appSvelte = readFileSync(join(process.cwd(), 'src/App.svelte'), 'utf8');
    const definedTokens = new Set(
      [...tokensCss.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]),
    );
    const usedTokens = [...appSvelte.matchAll(/var\((--[a-z0-9-]+)\)/g)].map((match) => match[1]);

    expect(usedTokens.length).toBeGreaterThan(0);
    for (const token of usedTokens) {
      expect(token).toBeDefined();
      expect(definedTokens.has(token ?? '')).toBe(true);
    }
    expect(appSvelte).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(appSvelte).not.toMatch(/\brgba?\(/i);
  });
});
