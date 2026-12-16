import {
  MOTION_TOKENS,
  motionTokenVar,
  parseMotionCubicBezier,
  parseMotionNumber,
  parseMotionPx,
  parseMotionTimeMs,
} from './tokens.ts';
import type { MotionEasing, MotionToken } from './tokens.ts';

export interface MotionTokenBinding {
  readonly name: string;
  readonly cssVar: string;
  readonly value: string;
}

function bind(token: MotionToken): MotionTokenBinding {
  return { name: token.name, cssVar: motionTokenVar(token), value: token.value };
}

export interface PageTransitionPhase {
  readonly durationMs: number;
  readonly easing: MotionEasing;
  readonly offsetYPx: number;
  readonly opacityFrom: number;
  readonly opacityTo: number;
  readonly tokens: {
    readonly duration: MotionTokenBinding;
    readonly easing: MotionTokenBinding;
    readonly distance: MotionTokenBinding;
  };
}

export interface PageTransitionPreset {
  readonly calm: boolean;
  readonly enter: PageTransitionPhase;
  readonly exit: PageTransitionPhase;
}

function phase(
  durationToken: MotionToken,
  easingToken: MotionToken,
  distanceToken: MotionToken,
  opacityFrom: number,
  opacityTo: number,
): PageTransitionPhase {
  return {
    durationMs: parseMotionTimeMs(durationToken.value),
    easing: parseMotionCubicBezier(easingToken.value),
    offsetYPx: parseMotionPx(distanceToken.value),
    opacityFrom,
    opacityTo,
    tokens: {
      duration: bind(durationToken),
      easing: bind(easingToken),
      distance: bind(distanceToken),
    },
  };
}

/**
 * Page-view transition presets. Normal motion travels a short distance with
 * transform + opacity; calm motion is opacity-only with zero travel and a
 * short fade (≤150 ms), or an instant swap when `immediate` is requested.
 */
export function createPageTransitionPreset(
  calm: boolean,
  { immediate = false }: { readonly immediate?: boolean } = {},
): PageTransitionPreset {
  if (immediate) {
    const instant = phase(
      MOTION_TOKENS.calmDuration,
      MOTION_TOKENS.easeCalm,
      MOTION_TOKENS.calmDistance,
      1,
      1,
    );
    return { calm, enter: instant, exit: instant };
  }

  if (calm) {
    return {
      calm: true,
      enter: phase(
        MOTION_TOKENS.calmFadeDuration,
        MOTION_TOKENS.easeCalm,
        MOTION_TOKENS.calmDistance,
        0,
        1,
      ),
      exit: phase(
        MOTION_TOKENS.calmFadeDuration,
        MOTION_TOKENS.easeCalm,
        MOTION_TOKENS.calmDistance,
        1,
        0,
      ),
    };
  }

  return {
    calm: false,
    enter: phase(
      MOTION_TOKENS.durationPageEnter,
      MOTION_TOKENS.easeEnter,
      MOTION_TOKENS.pageDistanceEnter,
      0,
      1,
    ),
    exit: phase(
      MOTION_TOKENS.durationPageExit,
      MOTION_TOKENS.easeExit,
      MOTION_TOKENS.pageDistanceExit,
      1,
      0,
    ),
  };
}

export const PARALLAX_LAYERS = [
  'sky',
  'far',
  'mid',
  'cast',
  'interactive',
  'foreground',
  'light-atmosphere',
] as const;

export type ParallaxLayer = (typeof PARALLAX_LAYERS)[number];
export type ParallaxDepthMap = Readonly<Record<ParallaxLayer, number>>;

const PARALLAX_DEPTH_TOKENS: Readonly<Record<ParallaxLayer, MotionToken>> = {
  sky: MOTION_TOKENS.parallaxDepthSky,
  far: MOTION_TOKENS.parallaxDepthFar,
  mid: MOTION_TOKENS.parallaxDepthMid,
  cast: MOTION_TOKENS.parallaxDepthCast,
  interactive: MOTION_TOKENS.parallaxDepthInteractive,
  foreground: MOTION_TOKENS.parallaxDepthForeground,
  'light-atmosphere': MOTION_TOKENS.parallaxDepthLightAtmosphere,
};

export interface ParallaxPreset {
  readonly enabled: boolean;
  readonly maxTravelXPx: number;
  readonly maxTravelYPx: number;
  readonly depthByLayer: ParallaxDepthMap;
  readonly tokens: {
    readonly maxX: MotionTokenBinding;
    readonly maxY: MotionTokenBinding;
    readonly depthByLayer: Readonly<Record<ParallaxLayer, MotionTokenBinding>>;
  };
}

export interface AmbientDriftPreset {
  readonly enabled: boolean;
  readonly durationMs: number;
  readonly distancePx: number;
  readonly easing: MotionEasing;
  readonly tokens: {
    readonly duration: MotionTokenBinding;
    readonly distance: MotionTokenBinding;
    readonly easing: MotionTokenBinding;
  };
}

export interface SettlePreset {
  readonly durationMs: number;
  readonly easing: MotionEasing;
  readonly tokens: {
    readonly duration: MotionTokenBinding;
    readonly easing: MotionTokenBinding;
  };
}

function buildParallaxPreset(calm: boolean): ParallaxPreset {
  if (calm) {
    const depthByLayer: Record<ParallaxLayer, number> = {} as Record<ParallaxLayer, number>;
    const depthBindings: Record<ParallaxLayer, MotionTokenBinding> = {} as Record<
      ParallaxLayer,
      MotionTokenBinding
    >;
    const calmDepth = parseMotionNumber(MOTION_TOKENS.calmParallaxDepth.value);
    for (const layer of PARALLAX_LAYERS) {
      depthByLayer[layer] = calmDepth;
      depthBindings[layer] = bind(MOTION_TOKENS.calmParallaxDepth);
    }
    const calmTravel = parseMotionPx(MOTION_TOKENS.calmDistance.value);
    return {
      enabled: false,
      maxTravelXPx: calmTravel,
      maxTravelYPx: calmTravel,
      depthByLayer,
      tokens: {
        maxX: bind(MOTION_TOKENS.calmDistance),
        maxY: bind(MOTION_TOKENS.calmDistance),
        depthByLayer: depthBindings,
      },
    };
  }

  const depthByLayer: Record<ParallaxLayer, number> = {} as Record<ParallaxLayer, number>;
  const depthBindings: Record<ParallaxLayer, MotionTokenBinding> = {} as Record<
    ParallaxLayer,
    MotionTokenBinding
  >;
  for (const layer of PARALLAX_LAYERS) {
    const token = PARALLAX_DEPTH_TOKENS[layer];
    depthByLayer[layer] = parseMotionNumber(token.value);
    depthBindings[layer] = bind(token);
  }

  return {
    enabled: true,
    maxTravelXPx: parseMotionPx(MOTION_TOKENS.parallaxMaxX.value),
    maxTravelYPx: parseMotionPx(MOTION_TOKENS.parallaxMaxY.value),
    depthByLayer,
    tokens: {
      maxX: bind(MOTION_TOKENS.parallaxMaxX),
      maxY: bind(MOTION_TOKENS.parallaxMaxY),
      depthByLayer: depthBindings,
    },
  };
}

function buildAmbientDriftPreset(calm: boolean): AmbientDriftPreset {
  if (calm) {
    return {
      enabled: false,
      durationMs: parseMotionTimeMs(MOTION_TOKENS.calmDuration.value),
      distancePx: parseMotionPx(MOTION_TOKENS.calmAmbientDriftDistance.value),
      easing: parseMotionCubicBezier(MOTION_TOKENS.easeCalm.value),
      tokens: {
        duration: bind(MOTION_TOKENS.calmDuration),
        distance: bind(MOTION_TOKENS.calmAmbientDriftDistance),
        easing: bind(MOTION_TOKENS.easeCalm),
      },
    };
  }

  return {
    enabled: true,
    durationMs: parseMotionTimeMs(MOTION_TOKENS.ambientDriftDuration.value),
    distancePx: parseMotionPx(MOTION_TOKENS.ambientDriftDistance.value),
    easing: parseMotionCubicBezier(MOTION_TOKENS.easeDrift.value),
    tokens: {
      duration: bind(MOTION_TOKENS.ambientDriftDuration),
      distance: bind(MOTION_TOKENS.ambientDriftDistance),
      easing: bind(MOTION_TOKENS.easeDrift),
    },
  };
}

function buildSettlePreset(calm: boolean): SettlePreset {
  const durationToken = calm ? MOTION_TOKENS.calmDuration : MOTION_TOKENS.durationSettle;
  return {
    durationMs: parseMotionTimeMs(durationToken.value),
    easing: parseMotionCubicBezier(MOTION_TOKENS.easeCalm.value),
    tokens: {
      duration: bind(durationToken),
      easing: bind(MOTION_TOKENS.easeCalm),
    },
  };
}

export interface MotionPolicy {
  readonly calm: boolean;
  readonly pageTransition: PageTransitionPreset;
  readonly parallax: ParallaxPreset;
  readonly ambientDrift: AmbientDriftPreset;
  readonly settle: SettlePreset;
}

/** Builds the complete motion policy for normal or calm mode from token values. */
export function createMotionPolicy(
  calm: boolean,
  options: { readonly immediatePageTransition?: boolean } = {},
): MotionPolicy {
  return {
    calm,
    pageTransition: createPageTransitionPreset(calm, {
      immediate: options.immediatePageTransition ?? false,
    }),
    parallax: buildParallaxPreset(calm),
    ambientDrift: buildAmbientDriftPreset(calm),
    settle: buildSettlePreset(calm),
  };
}

export const MOTION_PRESETS: Readonly<Record<'normal' | 'calm', MotionPolicy>> = {
  normal: createMotionPolicy(false),
  calm: createMotionPolicy(true),
};

/** Returns the cached motion policy for the effective calm state. */
export function getMotionPolicy(calm: boolean): MotionPolicy {
  return calm ? MOTION_PRESETS.calm : MOTION_PRESETS.normal;
}
