import { describe, expect, it } from 'vitest';
import {
  PAINTED_REVIEW_DIR,
  PAINTED_REVIEW_VIEWPORTS,
  buildPaintedReviewPlan,
} from '../../tools/assets/render-art-plates.ts';

describe('painted review render plan', () => {
  it('covers the painted Story Page 3 at both tablet sizes in normal, calm and hotspot states', () => {
    const plan = buildPaintedReviewPlan(process.cwd());
    expect(PAINTED_REVIEW_DIR).toBe(
      'conductor/tracks/20261220-painted-book-art-rework/verification/painted-review',
    );
    expect(PAINTED_REVIEW_VIEWPORTS.map((viewport) => viewport.id)).toEqual([
      '1280x800',
      '1024x768',
    ]);

    const page3 = plan.filter((render) => render.sceneKey === 'tortoise-and-hare-page-3');
    expect(page3).toHaveLength(8);
    expect(page3.map((render) => render.file)).toEqual([
      'tortoise-and-hare-page-3-1280x800.png',
      'tortoise-and-hare-page-3-1280x800-hotspot-activated.png',
      'tortoise-and-hare-page-3-1280x800-calm.png',
      'tortoise-and-hare-page-3-1280x800-hotspot-calm-activated.png',
      'tortoise-and-hare-page-3-1024x768.png',
      'tortoise-and-hare-page-3-1024x768-hotspot-activated.png',
      'tortoise-and-hare-page-3-1024x768-calm.png',
      'tortoise-and-hare-page-3-1024x768-hotspot-calm-activated.png',
    ]);
    for (const render of page3) {
      expect(render.route).toBe('/stories/tortoise-and-hare/page-3');
      expect(render.storyId).toBe('tortoise-and-hare');
      expect(render.viewportWidth).toBeGreaterThanOrEqual(1024);
      expect(render.viewportHeight).toBeGreaterThanOrEqual(768);
    }
    expect(page3.filter((render) => render.state === 'calm')).toHaveLength(4);
    expect(page3.filter((render) => render.state === 'normal')).toHaveLength(4);
    expect(page3.filter((render) => render.activated)).toHaveLength(4);
  });
});
