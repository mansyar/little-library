import { MOTION_TOKENS, parseMotionTimeMs } from '../motion/tokens.ts';

/**
 * Typed, manifest-driven hotspot model and placeholder stage presets.
 *
 * Story copy (`id`, `cue`, `response`, `caption`, `accessibleLabel`) is always
 * resolved directly from a validated `page.tapMoment`; this module only owns
 * structural metadata (placeholder coordinates, visual keys, timings, calm
 * variants). No browser global is read at module scope, so importing it is
 * SSR-safe.
 */
export const HOTSPOT_STAGE_WIDTH = 1600;
export const HOTSPOT_STAGE_HEIGHT = 1000;
export const HOTSPOT_SAFE_INSET = 120;

export const HOTSPOT_PAGE_IDS = [
  'page-1',
  'page-2',
  'page-3',
  'page-4',
  'page-5',
  'page-6',
  'page-7',
  'page-8',
] as const;

export type HotspotPageId = (typeof HOTSPOT_PAGE_IDS)[number];

export type HotspotVisualKey =
  | 'butterfly-flutter'
  | 'bluebird-bob-notes'
  | 'daisy-sway-petals'
  | 'oak-leaf-drift'
  | 'snail-peek-sparkles'
  | 'bell-flower-swing-rings'
  | 'daisy-basket-shower'
  | 'clover-glow-sparkles';

export type HotspotCalmVariantKind = 'static' | 'held';

export interface HotspotPoint {
  readonly x: number;
  readonly y: number;
}

export interface HotspotCalmVariant {
  readonly kind: HotspotCalmVariantKind;
  readonly className: string;
  readonly durationMs: number;
}

export interface HotspotPagePreset {
  readonly pageId: HotspotPageId;
  readonly position: HotspotPoint;
  readonly cueClassName: string;
  readonly visualKey: HotspotVisualKey;
  readonly className: string;
  readonly durationMs: number;
  readonly settleDurationMs: number;
  readonly calm: HotspotCalmVariant;
}

const SETTLE_DURATION_MS = parseMotionTimeMs(MOTION_TOKENS.durationSettle.value);
const RESPONSE_DURATION_MS = SETTLE_DURATION_MS * 2;
const CALM_FADE_DURATION_MS = parseMotionTimeMs(MOTION_TOKENS.calmFadeDuration.value);

function createPreset(
  pageId: HotspotPageId,
  position: HotspotPoint,
  visualKey: HotspotVisualKey,
  calmKind: HotspotCalmVariantKind,
): HotspotPagePreset {
  return {
    pageId,
    position,
    cueClassName: `hotspot-cue hotspot-cue--${pageId}`,
    visualKey,
    className: `hotspot-response hotspot-response--${visualKey}`,
    durationMs: RESPONSE_DURATION_MS,
    settleDurationMs: SETTLE_DURATION_MS,
    calm: {
      kind: calmKind,
      className: `hotspot-response hotspot-response--${visualKey} hotspot-response--calm-${calmKind}`,
      durationMs: CALM_FADE_DURATION_MS,
    },
  };
}

/** Placeholder 1600×1000 cue placements, response presets and calm variants. */
export const HOTSPOT_PRESETS: Readonly<Record<HotspotPageId, HotspotPagePreset>> = {
  'page-1': createPreset('page-1', { x: 1180, y: 430 }, 'butterfly-flutter', 'static'),
  'page-2': createPreset('page-2', { x: 420, y: 360 }, 'bluebird-bob-notes', 'held'),
  'page-3': createPreset('page-3', { x: 980, y: 690 }, 'daisy-sway-petals', 'static'),
  'page-4': createPreset('page-4', { x: 620, y: 250 }, 'oak-leaf-drift', 'held'),
  'page-5': createPreset('page-5', { x: 1240, y: 760 }, 'snail-peek-sparkles', 'held'),
  'page-6': createPreset('page-6', { x: 1260, y: 450 }, 'bell-flower-swing-rings', 'held'),
  'page-7': createPreset('page-7', { x: 1100, y: 650 }, 'daisy-basket-shower', 'static'),
  'page-8': createPreset('page-8', { x: 820, y: 800 }, 'clover-glow-sparkles', 'held'),
};

export function isHotspotPageId(value: unknown): value is HotspotPageId {
  return typeof value === 'string' && (HOTSPOT_PAGE_IDS as readonly string[]).includes(value);
}

/** Returns the placeholder preset for a story page, or null for cover/end/unknown ids. */
export function getHotspotPreset(pageId: unknown): HotspotPagePreset | null {
  if (!isHotspotPageId(pageId)) {
    return null;
  }
  return HOTSPOT_PRESETS[pageId];
}

export interface HotspotModel {
  readonly pageId: HotspotPageId;
  readonly id: string;
  readonly cue: string;
  readonly response: string;
  readonly caption: string;
  readonly accessibleLabel: string;
  readonly preset: HotspotPagePreset;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  return value.trim().length > 0 ? value : null;
}

/**
 * Resolves a hotspot model from a page id and raw `tapMoment` value. Absent,
 * non-object or malformed tap moments and non-story page ids return null
 * instead of throwing; content validation remains a separate build-time check.
 */
export function resolveHotspotFromTapMoment(
  pageId: unknown,
  tapMoment: unknown,
): HotspotModel | null {
  const preset = getHotspotPreset(pageId);
  if (preset === null || !isRecord(tapMoment)) {
    return null;
  }

  const id = nonEmptyString(tapMoment.id);
  const cue = nonEmptyString(tapMoment.cue);
  const response = nonEmptyString(tapMoment.response);
  const caption = nonEmptyString(tapMoment.caption);
  const accessibleLabel = nonEmptyString(tapMoment.accessibleLabel);
  if (
    id === null ||
    cue === null ||
    response === null ||
    caption === null ||
    accessibleLabel === null
  ) {
    return null;
  }

  return {
    pageId: preset.pageId,
    id,
    cue,
    response,
    caption,
    accessibleLabel,
    preset,
  };
}

/**
 * Resolves a hotspot from a page object, defensively tolerating malformed
 * runtime input. Cover and end pages (and non-story pages) never yield a hotspot.
 */
export function resolveHotspot(page: unknown): HotspotModel | null {
  if (!isRecord(page)) {
    return null;
  }
  if (page.kind !== undefined && page.kind !== 'story') {
    return null;
  }
  return resolveHotspotFromTapMoment(page.id, page.tapMoment);
}
