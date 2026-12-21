/**
 * Committed runtime performance budgets (FR-3). Thresholds are conservative
 * and must not be loosened silently; any intentional change belongs with a
 * documented decision in the track verification notes.
 */
export const PERFORMANCE_VIEWPORT = { height: 800, width: 1280 } as const;

/** Largest Contentful Paint budget for the cold library load and route paint. */
export const LCP_BUDGET_MS = 2500;
/** Cumulative Layout Shift budget for the cold library load and route change. */
export const CLS_BUDGET = 0.05;
/** Longest permitted main-thread task during load and navigation. */
export const LONG_TASK_BUDGET_MS = 200;
/** p95 requestAnimationFrame interval budget during gentle painted motion. */
export const PAINTED_MOTION_P95_BUDGET_MS = 34;
/** Initial library-view encoded response bytes excluding audio (800 KB). */
export const INITIAL_VIEW_BYTES_BUDGET = 800 * 1024;

/** Documented warm-up before sampling normal-motion frame pacing. */
export const FRAME_PACING_WARMUP_MS = 500;
/** Fixed sampling window for normal-motion frame pacing intervals. */
export const FRAME_PACING_WINDOW_MS = 2000;
/** Quiet settle window after load and route paint before reading metrics. */
export const METRICS_SETTLE_MS = 250;

export const LIBRARY_ROUTE = '/';
export const COVER_ROUTE = '/stories/tortoise-and-hare';
export const STORY_PAGE_MOTION_ROUTE = '/stories/tortoise-and-hare/page-3';
