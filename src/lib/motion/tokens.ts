/**
 * Motion design tokens mirroring the `--motion-*` custom properties in
 * `src/styles/tokens.css`. Presets and helpers derive every value from this
 * table so CSS and TypeScript never drift; unit tests assert both sides match.
 */
export interface MotionToken {
  readonly name: string;
  readonly value: string;
}

export const MOTION_TOKENS = {
  durationFast: { name: '--motion-duration-fast', value: '160ms' },
  durationSlow: { name: '--motion-duration-slow', value: '6s' },
  durationPageEnter: { name: '--motion-duration-page-enter', value: '420ms' },
  durationPageExit: { name: '--motion-duration-page-exit', value: '260ms' },
  durationSettle: { name: '--motion-duration-settle', value: '720ms' },
  easeCalm: { name: '--motion-ease-calm', value: 'cubic-bezier(0.45, 0, 0.55, 1)' },
  easeEnter: { name: '--motion-ease-enter', value: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  easeExit: { name: '--motion-ease-exit', value: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  easeDrift: { name: '--motion-ease-drift', value: 'cubic-bezier(0.37, 0, 0.63, 1)' },
  floatOffset: { name: '--motion-float-offset', value: '0.35rem' },
  pageDistanceEnter: { name: '--motion-page-distance-enter', value: '18px' },
  pageDistanceExit: { name: '--motion-page-distance-exit', value: '12px' },
  parallaxMaxX: { name: '--motion-parallax-max-x', value: '14px' },
  parallaxMaxY: { name: '--motion-parallax-max-y', value: '9px' },
  parallaxDepthSky: { name: '--motion-parallax-depth-sky', value: '0.1' },
  parallaxDepthFar: { name: '--motion-parallax-depth-far', value: '0.28' },
  parallaxDepthMid: { name: '--motion-parallax-depth-mid', value: '0.55' },
  parallaxDepthCast: { name: '--motion-parallax-depth-cast', value: '0.82' },
  parallaxDepthInteractive: { name: '--motion-parallax-depth-interactive', value: '0.82' },
  parallaxDepthForeground: { name: '--motion-parallax-depth-foreground', value: '1.12' },
  parallaxDepthLightAtmosphere: {
    name: '--motion-parallax-depth-light-atmosphere',
    value: '0.2',
  },
  ambientDriftDuration: { name: '--motion-ambient-drift-duration', value: '14s' },
  ambientDriftDistance: { name: '--motion-ambient-drift-distance', value: '5px' },
  calmDuration: { name: '--motion-calm-duration', value: '0ms' },
  calmFadeDuration: { name: '--motion-calm-fade-duration', value: '140ms' },
  calmDistance: { name: '--motion-calm-distance', value: '0px' },
  calmParallaxDepth: { name: '--motion-calm-parallax-depth', value: '0' },
  calmAmbientDriftDistance: { name: '--motion-calm-ambient-drift-distance', value: '0px' },
} as const satisfies Record<string, MotionToken>;

export type MotionTokenKey = keyof typeof MOTION_TOKENS;

const TIME_PATTERN = /^(-?\d+(?:\.\d+)?)(ms|s)$/;
const PX_PATTERN = /^(-?\d+(?:\.\d+)?)px$/;
const NUMBER_PATTERN = /^-?\d+(?:\.\d+)?$/;
const CUBIC_BEZIER_PATTERN =
  /^cubic-bezier\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)$/;

export type MotionEasing = readonly [number, number, number, number];

/** Converts a CSS time token such as `420ms` or `14s` to milliseconds. */
export function parseMotionTimeMs(value: string): number {
  const match = TIME_PATTERN.exec(value.trim());
  if (match?.[1] === undefined || match[2] === undefined) {
    throw new Error(`Invalid motion time token value: ${value}`);
  }
  const amount = Number(match[1]);
  return match[2] === 's' ? amount * 1000 : amount;
}

/** Converts a CSS pixel token such as `14px` to a number of pixels. */
export function parseMotionPx(value: string): number {
  const match = PX_PATTERN.exec(value.trim());
  if (match?.[1] === undefined) {
    throw new Error(`Invalid motion pixel token value: ${value}`);
  }
  return Number(match[1]);
}

/** Converts a unitless CSS number token such as a parallax depth factor. */
export function parseMotionNumber(value: string): number {
  const trimmed = value.trim();
  if (!NUMBER_PATTERN.test(trimmed)) {
    throw new Error(`Invalid motion number token value: ${value}`);
  }
  return Number(trimmed);
}

/** Parses a `cubic-bezier(x1, y1, x2, y2)` token into a typed tuple. */
export function parseMotionCubicBezier(value: string): MotionEasing {
  const match = CUBIC_BEZIER_PATTERN.exec(value.trim());
  if (
    match?.[1] === undefined ||
    match[2] === undefined ||
    match[3] === undefined ||
    match[4] === undefined
  ) {
    throw new Error(`Invalid motion easing token value: ${value}`);
  }
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
}

/** Returns a CSS `var(...)` reference for a token name or token record. */
export function motionTokenVar(token: MotionToken | string): string {
  const name = typeof token === 'string' ? token : token.name;
  return `var(${name})`;
}
