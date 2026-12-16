import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MOTION_TOKENS,
  motionTokenVar,
  parseMotionCubicBezier,
  parseMotionNumber,
  parseMotionPx,
  parseMotionTimeMs,
} from '../../src/lib/motion/index.ts';

const tokensCss = readFileSync(new URL('../../src/styles/tokens.css', import.meta.url), 'utf8');
const globalCss = readFileSync(new URL('../../src/styles/global.css', import.meta.url), 'utf8');

function declaredMotionTokens(css: string): Map<string, string> {
  const declarations = new Map<string, string>();
  const pattern = /(--motion-[a-z0-9-]+)\s*:\s*([^;]+);/g;
  for (const match of css.matchAll(pattern)) {
    const name = match[1];
    const value = match[2];
    if (name !== undefined && value !== undefined && !declarations.has(name)) {
      declarations.set(name, value.trim());
    }
  }
  return declarations;
}

describe('motion tokens', () => {
  it('declares exactly the tokens mirrored by MOTION_TOKENS in tokens.css', () => {
    const declared = declaredMotionTokens(tokensCss);
    const expected = new Map(
      Object.values(MOTION_TOKENS).map((token) => [token.name, token.value]),
    );

    expect([...declared.keys()].toSorted()).toEqual([...expected.keys()].toSorted());
    const mismatches = [...expected.entries()]
      .filter(([name, value]) => declared.get(name) !== value)
      .map(([name, value]) => `${name}: expected ${value}, got ${String(declared.get(name))}`);
    expect(mismatches).toEqual([]);
  });

  it('defines durations, easings, page, parallax, ambient and calm tokens', () => {
    const names = Object.values(MOTION_TOKENS).map((token) => token.name);
    expect(names).toEqual(
      expect.arrayContaining([
        '--motion-duration-slow',
        '--motion-ease-calm',
        '--motion-float-offset',
        '--motion-duration-page-enter',
        '--motion-duration-page-exit',
        '--motion-page-distance-enter',
        '--motion-page-distance-exit',
        '--motion-parallax-max-x',
        '--motion-parallax-max-y',
        '--motion-parallax-depth-sky',
        '--motion-parallax-depth-far',
        '--motion-parallax-depth-mid',
        '--motion-parallax-depth-cast',
        '--motion-parallax-depth-interactive',
        '--motion-parallax-depth-foreground',
        '--motion-parallax-depth-light-atmosphere',
        '--motion-ambient-drift-duration',
        '--motion-ambient-drift-distance',
        '--motion-calm-duration',
        '--motion-calm-fade-duration',
        '--motion-calm-distance',
        '--motion-calm-parallax-depth',
        '--motion-calm-ambient-drift-distance',
      ]),
    );
  });

  it('keeps the calm vocabulary slow, weighty and soft', () => {
    expect(MOTION_TOKENS.easeCalm.value).toBe('cubic-bezier(0.45, 0, 0.55, 1)');
    expect(parseMotionTimeMs(MOTION_TOKENS.durationSlow.value)).toBeGreaterThanOrEqual(4000);
    expect(parseMotionTimeMs(MOTION_TOKENS.ambientDriftDuration.value)).toBeGreaterThanOrEqual(
      10000,
    );
    expect(parseMotionTimeMs(MOTION_TOKENS.durationPageEnter.value)).toBeGreaterThanOrEqual(300);
    expect(parseMotionTimeMs(MOTION_TOKENS.durationPageEnter.value)).toBeLessThanOrEqual(600);
    expect(parseMotionTimeMs(MOTION_TOKENS.calmFadeDuration.value)).toBeLessThanOrEqual(150);
  });

  it('parses CSS token values strictly', () => {
    expect(parseMotionTimeMs('420ms')).toBe(420);
    expect(parseMotionTimeMs('14s')).toBe(14000);
    expect(parseMotionTimeMs(' 0ms ')).toBe(0);
    expect(parseMotionPx('18px')).toBe(18);
    expect(parseMotionPx('0px')).toBe(0);
    expect(parseMotionNumber('1.12')).toBeCloseTo(1.12);
    expect(parseMotionCubicBezier('cubic-bezier(0.45, 0, 0.55, 1)')).toEqual([0.45, 0, 0.55, 1]);

    expect(() => parseMotionTimeMs('12')).toThrow('Invalid motion time token value');
    expect(() => parseMotionPx('2rem')).toThrow('Invalid motion pixel token value');
    expect(() => parseMotionNumber('0.5px')).toThrow('Invalid motion number token value');
    expect(() => parseMotionCubicBezier('ease-in')).toThrow('Invalid motion easing token value');
  });

  it('returns CSS var references for tokens and names', () => {
    expect(motionTokenVar(MOTION_TOKENS.easeCalm)).toBe('var(--motion-ease-calm)');
    expect(motionTokenVar('--motion-custom')).toBe('var(--motion-custom)');
  });
});

describe('calm CSS remapping', () => {
  it('remaps active motion tokens for in-app calm and OS reduced motion', () => {
    expect(globalCss).toContain(":root[data-calm='true']");
    expect(globalCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(globalCss).toMatch(/--motion-duration-page-enter:\s*var\(--motion-calm-fade-duration\)/);
    expect(globalCss).toMatch(/--motion-page-distance-enter:\s*var\(--motion-calm-distance\)/);
  });

  it('references only declared calm tokens in global.css', () => {
    const calmBlock = globalCss.slice(globalCss.indexOf('Calm mode'));
    const referenced = [...calmBlock.matchAll(/var\((--motion-[a-z0-9-]+)\)/g)].map(
      (match) => match[1],
    );
    expect(referenced.length).toBeGreaterThan(0);
    const undeclared = referenced.filter(
      (name) => !Object.values(MOTION_TOKENS).some((token) => token.name === name),
    );
    expect(undeclared).toEqual([]);
  });
});
