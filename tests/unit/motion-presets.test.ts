import { describe, expect, it } from 'vitest';
import {
  MOTION_PRESETS,
  MOTION_TOKENS,
  PARALLAX_LAYERS,
  clamp,
  clampUnit,
  computeLayerParallax,
  computeParallaxTranslation,
  createMotionPolicy,
  createPageTransitionPreset,
  getMotionPolicy,
  parseMotionTimeMs,
  resolveParallaxTravel,
} from '../../src/lib/motion/index.ts';

describe('page transition presets', () => {
  it('derives normal enter/exit values from motion tokens', () => {
    const preset = createPageTransitionPreset(false);

    expect(preset.calm).toBe(false);
    expect(preset.enter.durationMs).toBe(parseMotionTimeMs(MOTION_TOKENS.durationPageEnter.value));
    expect(preset.enter.offsetYPx).toBeGreaterThan(0);
    expect(preset.enter.easing).toEqual([0.22, 1, 0.36, 1]);
    expect(preset.enter.opacityFrom).toBe(0);
    expect(preset.enter.opacityTo).toBe(1);
    expect(preset.enter.tokens.duration.name).toBe('--motion-duration-page-enter');
    expect(preset.exit.durationMs).toBe(parseMotionTimeMs(MOTION_TOKENS.durationPageExit.value));
    expect(preset.exit.offsetYPx).toBeGreaterThan(0);
    expect(preset.exit.opacityFrom).toBe(1);
    expect(preset.exit.opacityTo).toBe(0);
  });

  it('makes calm transitions opacity-only, short and translate-free', () => {
    const preset = createPageTransitionPreset(true);

    expect(preset.calm).toBe(true);
    for (const phase of [preset.enter, preset.exit]) {
      expect(phase.offsetYPx).toBe(0);
      expect(phase.durationMs).toBeGreaterThan(0);
      expect(phase.durationMs).toBeLessThanOrEqual(150);
      expect(phase.easing).toEqual([0.45, 0, 0.55, 1]);
      expect(phase.tokens.distance.name).toBe('--motion-calm-distance');
    }
    expect(preset.enter.opacityFrom).toBe(0);
    expect(preset.enter.opacityTo).toBe(1);
    expect(preset.exit.opacityFrom).toBe(1);
    expect(preset.exit.opacityTo).toBe(0);
  });

  it('supports an immediate calm swap with zero duration and no fade', () => {
    const policy = createMotionPolicy(true, { immediatePageTransition: true });

    for (const phase of [policy.pageTransition.enter, policy.pageTransition.exit]) {
      expect(phase.durationMs).toBe(0);
      expect(phase.offsetYPx).toBe(0);
      expect(phase.opacityFrom).toBe(1);
      expect(phase.opacityTo).toBe(1);
      expect(phase.tokens.duration.name).toBe('--motion-calm-duration');
    }
  });
});

describe('parallax and ambient presets', () => {
  it('keeps normal parallax depth factors inside the style-bible layer ranges', () => {
    const { parallax } = createMotionPolicy(false);
    const depth = parallax.depthByLayer;

    expect(parallax.enabled).toBe(true);
    expect(parallax.maxTravelXPx).toBeGreaterThan(0);
    expect(parallax.maxTravelYPx).toBeGreaterThan(0);
    expect(depth.sky).toBeGreaterThanOrEqual(0);
    expect(depth.sky).toBeLessThanOrEqual(0.15);
    expect(depth.far).toBeGreaterThanOrEqual(0.2);
    expect(depth.far).toBeLessThanOrEqual(0.35);
    expect(depth.mid).toBeGreaterThanOrEqual(0.45);
    expect(depth.mid).toBeLessThanOrEqual(0.65);
    expect(depth.cast).toBeGreaterThanOrEqual(0.75);
    expect(depth.cast).toBeLessThanOrEqual(0.9);
    expect(depth.interactive).toBe(depth.cast);
    expect(depth.foreground).toBeGreaterThanOrEqual(1.05);
    expect(depth.foreground).toBeLessThanOrEqual(1.2);
    expect(depth['light-atmosphere']).toBeGreaterThanOrEqual(0.1);
    expect(depth['light-atmosphere']).toBeLessThanOrEqual(0.3);
  });

  it('derives every preset value from a named token binding', () => {
    for (const policy of [createMotionPolicy(false), createMotionPolicy(true)]) {
      expect(policy.pageTransition.enter.tokens.duration.cssVar).toMatch(/^var\(--motion-/);
      expect(policy.parallax.tokens.maxX.cssVar).toMatch(/^var\(--motion-/);
      expect(policy.parallax.tokens.maxY.cssVar).toMatch(/^var\(--motion-/);
      for (const layer of PARALLAX_LAYERS) {
        expect(policy.parallax.tokens.depthByLayer[layer].cssVar).toMatch(/^var\(--motion-/);
      }
      expect(policy.ambientDrift.tokens.duration.cssVar).toMatch(/^var\(--motion-/);
      expect(policy.ambientDrift.tokens.distance.cssVar).toMatch(/^var\(--motion-/);
      expect(policy.ambientDrift.tokens.easing.cssVar).toMatch(/^var\(--motion-/);
      expect(policy.settle.tokens.duration.cssVar).toMatch(/^var\(--motion-/);
      expect(policy.settle.tokens.easing.cssVar).toMatch(/^var\(--motion-/);
    }
  });

  it('disables parallax, ambient drift and settling in calm mode', () => {
    const policy = createMotionPolicy(true);

    expect(policy.calm).toBe(true);
    expect(policy.parallax.enabled).toBe(false);
    expect(policy.parallax.maxTravelXPx).toBe(0);
    expect(policy.parallax.maxTravelYPx).toBe(0);
    for (const layer of PARALLAX_LAYERS) {
      expect(policy.parallax.depthByLayer[layer]).toBe(0);
    }
    expect(policy.ambientDrift.enabled).toBe(false);
    expect(policy.ambientDrift.durationMs).toBe(0);
    expect(policy.ambientDrift.distancePx).toBe(0);
    expect(policy.settle.durationMs).toBe(0);
  });

  it('enables slow ambient drift in normal mode from drift tokens', () => {
    const { ambientDrift, settle } = createMotionPolicy(false);

    expect(ambientDrift.enabled).toBe(true);
    expect(ambientDrift.durationMs).toBeGreaterThanOrEqual(10000);
    expect(ambientDrift.distancePx).toBeGreaterThan(0);
    expect(ambientDrift.easing).toEqual([0.37, 0, 0.63, 1]);
    expect(settle.durationMs).toBeGreaterThan(0);
    expect(settle.easing).toEqual([0.45, 0, 0.55, 1]);
  });

  it('returns cached normal/calm policies', () => {
    expect(getMotionPolicy(false)).toBe(MOTION_PRESETS.normal);
    expect(getMotionPolicy(true)).toBe(MOTION_PRESETS.calm);
    expect(MOTION_PRESETS.calm.calm).toBe(true);
  });
});

describe('clamped parallax helpers', () => {
  it('clamps values into bounds and treats non-finite input as zero', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(15, 0, 10)).toBe(10);
    expect(clamp(5, 10, 0)).toBe(5);
    expect(clamp(Number.NaN, -3, 3)).toBe(0);
    expect(clamp(Number.POSITIVE_INFINITY, -3, 3)).toBe(0);
  });

  it('clamps normalized pointer coordinates to the unit range', () => {
    expect(clampUnit(0.4)).toBe(0.4);
    expect(clampUnit(2)).toBe(1);
    expect(clampUnit(-2)).toBe(-1);
    expect(clampUnit(Number.NaN)).toBe(0);
  });

  it('resolves depth travel without ever exceeding the maximum', () => {
    expect(resolveParallaxTravel(0.5, 14)).toBe(7);
    expect(resolveParallaxTravel(1.12, 14)).toBe(14);
    expect(resolveParallaxTravel(2, 14)).toBe(14);
    expect(resolveParallaxTravel(0.28, 14)).toBeCloseTo(3.92);
    expect(resolveParallaxTravel(0.5, 0)).toBe(0);
    expect(resolveParallaxTravel(0.5, -14)).toBe(7);
    expect(resolveParallaxTravel(Number.NaN, 14)).toBe(0);
    expect(resolveParallaxTravel(0.5, Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('computes clamped translations for pointer samples', () => {
    const options = { depthFactor: 0.5, maxTravelX: 14, maxTravelY: 9 };

    expect(computeParallaxTranslation({ x: 1, y: -1 }, options)).toEqual({ x: 7, y: -4.5 });
    expect(computeParallaxTranslation({ x: 10, y: -10 }, options)).toEqual({ x: 7, y: -4.5 });
    expect(computeParallaxTranslation({ x: 0, y: 0.5 }, options)).toEqual({ x: 0, y: 2.25 });
    expect(computeParallaxTranslation({ x: 1, y: 1 }, { ...options, calm: true })).toEqual({
      x: 0,
      y: 0,
    });
  });

  it('computes layer parallax from the active preset and yields zero in calm', () => {
    const normal = createMotionPolicy(false).parallax;
    const calm = createMotionPolicy(true).parallax;

    const foreground = computeLayerParallax('foreground', { x: 1, y: -1 }, normal);
    expect(foreground.x).toBe(normal.maxTravelXPx);
    expect(foreground.y).toBe(-normal.maxTravelYPx);

    const mid = computeLayerParallax('mid', { x: 1, y: 1 }, normal);
    expect(mid.x).toBeLessThanOrEqual(normal.maxTravelXPx);
    expect(mid.x).toBeCloseTo(normal.maxTravelXPx * 0.55);

    expect(computeLayerParallax('foreground', { x: 1, y: 1 }, calm)).toEqual({ x: 0, y: 0 });
    expect(computeLayerParallax('sky', { x: Number.NaN, y: 1 }, normal).x).toBe(0);
  });
});
