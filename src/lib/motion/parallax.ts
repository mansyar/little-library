import type { ParallaxLayer, ParallaxPreset } from './presets.ts';

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

/** Clamps `value` into `[min, max]`; non-finite inputs resolve to `0`. */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const lower = Math.min(min, max);
  const upper = Math.max(min, max);
  return Math.min(upper, Math.max(lower, value));
}

/** Clamps a normalized pointer coordinate into `[-1, 1]`. */
export function clampUnit(value: number): number {
  return clamp(value, -1, 1);
}

/**
 * Resolves how far a layer at `depthFactor` may travel within `maxTravel`.
 * Depth factors beyond 1 never push travel past the maximum bound.
 */
export function resolveParallaxTravel(depthFactor: number, maxTravel: number): number {
  if (!Number.isFinite(depthFactor) || !Number.isFinite(maxTravel)) {
    return 0;
  }
  const limit = Math.abs(maxTravel);
  if (limit === 0) {
    return 0;
  }
  return clamp(Math.abs(depthFactor) * limit, 0, limit);
}

export interface ParallaxTranslationOptions {
  readonly depthFactor: number;
  readonly maxTravelX: number;
  readonly maxTravelY: number;
  readonly calm?: boolean;
}

/** Computes a clamped, transform-friendly translation for one pointer sample. */
export function computeParallaxTranslation(
  pointer: Point2D,
  options: ParallaxTranslationOptions,
): Point2D {
  if (options.calm === true) {
    return { x: 0, y: 0 };
  }

  const travelX = resolveParallaxTravel(options.depthFactor, options.maxTravelX);
  const travelY = resolveParallaxTravel(options.depthFactor, options.maxTravelY);
  return {
    x: clamp(clampUnit(pointer.x) * travelX, -travelX, travelX),
    y: clamp(clampUnit(pointer.y) * travelY, -travelY, travelY),
  };
}

/** Computes clamped pointer parallax for a named depth layer under a preset. */
export function computeLayerParallax(
  layer: ParallaxLayer,
  pointer: Point2D,
  preset: ParallaxPreset,
): Point2D {
  if (!preset.enabled) {
    return { x: 0, y: 0 };
  }
  return computeParallaxTranslation(pointer, {
    depthFactor: preset.depthByLayer[layer],
    maxTravelX: preset.maxTravelXPx,
    maxTravelY: preset.maxTravelYPx,
  });
}
