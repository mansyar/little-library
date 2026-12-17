import { MOTION_TOKENS, parseMotionPx, parseMotionTimeMs } from './tokens.ts';

export type RigGestureKind = 'sway' | 'bob' | 'flutter';
export type RigMotionPhase = 'ambient' | 'response';

export interface RigKeyframe {
  readonly transform: string;
}

export interface RigMotionPreset {
  readonly calm: boolean;
  readonly enabled: boolean;
  readonly held: boolean;
  readonly gestureDurationMs: number;
  readonly gestureGapMs: number;
  readonly responseDurationMs: number;
  readonly ease: string;
  readonly responseEase: string;
  readonly swayDegrees: number;
  readonly bobPx: number;
  readonly maxConcurrentGestures: 1;
  readonly tokens: {
    readonly duration: string;
    readonly gap: string;
    readonly ease: string;
  };
}

const SETTLE_MS = parseMotionTimeMs(MOTION_TOKENS.durationSettle.value);
const FAST_MS = parseMotionTimeMs(MOTION_TOKENS.durationFast.value);
const PARALLAX_MAX_Y = parseMotionPx(MOTION_TOKENS.parallaxMaxY.value);

const AMBIENT_GESTURE_MS = SETTLE_MS * 2;
const AMBIENT_GESTURE_GAP_MS = FAST_MS * 2;
const RESPONSE_GESTURE_MS = SETTLE_MS * 2;
const RIG_SWAY_DEGREES = 4;
const RIG_BOB_PX = PARALLAX_MAX_Y * 0.72;
const CALM_ZERO_MS = parseMotionTimeMs(MOTION_TOKENS.calmDuration.value);

function createRigMotionPreset(calm: boolean): RigMotionPreset {
  const ease = MOTION_TOKENS.easeCalm.value;
  if (calm) {
    return {
      calm: true,
      enabled: false,
      held: true,
      gestureDurationMs: CALM_ZERO_MS,
      gestureGapMs: CALM_ZERO_MS,
      responseDurationMs: CALM_ZERO_MS,
      ease,
      responseEase: ease,
      swayDegrees: 0,
      bobPx: 0,
      maxConcurrentGestures: 1,
      tokens: {
        duration: MOTION_TOKENS.calmDuration.value,
        gap: MOTION_TOKENS.calmDuration.value,
        ease,
      },
    };
  }

  return {
    calm: false,
    enabled: true,
    held: false,
    gestureDurationMs: AMBIENT_GESTURE_MS,
    gestureGapMs: AMBIENT_GESTURE_GAP_MS,
    responseDurationMs: RESPONSE_GESTURE_MS,
    ease,
    responseEase: ease,
    swayDegrees: RIG_SWAY_DEGREES,
    bobPx: RIG_BOB_PX,
    maxConcurrentGestures: 1,
    tokens: {
      duration: MOTION_TOKENS.durationSettle.value,
      gap: MOTION_TOKENS.durationFast.value,
      ease,
    },
  };
}

export const RIG_MOTION_PRESETS: Readonly<Record<'normal' | 'calm', RigMotionPreset>> = {
  normal: createRigMotionPreset(false),
  calm: createRigMotionPreset(true),
};

/** Returns the cached rig-motion preset; calm mode is always a held static pose. */
export function getRigMotionPreset(calm: boolean): RigMotionPreset {
  return calm ? RIG_MOTION_PRESETS.calm : RIG_MOTION_PRESETS.normal;
}

function formatNumber(value: number): string {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

function transform(rotateDeg: number, translateYPx: number): RigKeyframe {
  return {
    transform: `rotate(${formatNumber(rotateDeg)}deg) translateY(${formatNumber(translateYPx)}px)`,
  };
}

/**
 * Builds transform-only keyframes for one gentle paper-puppet gesture. Every
 * sequence starts and ends at rest so stopping or repeating never drifts.
 */
export function buildRigGestureKeyframes(
  kind: RigGestureKind,
  preset: RigMotionPreset,
  phase: RigMotionPhase = 'ambient',
): readonly RigKeyframe[] {
  const scale = phase === 'response' ? 1.2 : 1;
  const sway = preset.swayDegrees * scale;
  const bob = preset.bobPx * scale;

  if (kind === 'flutter') {
    return [
      transform(0, 0),
      transform(-sway * 1.5, -bob * 0.35),
      transform(sway * 0.9, -bob * 0.15),
      transform(0, 0),
    ];
  }

  if (kind === 'bob') {
    return [
      transform(0, 0),
      transform(sway * 0.45, -bob),
      transform(-sway * 0.3, -bob * 0.4),
      transform(0, 0),
    ];
  }

  return [
    transform(0, 0),
    transform(sway, -bob * 0.4),
    transform(-sway * 0.65, -bob * 0.2),
    transform(0, 0),
  ];
}
