import { describe, expect, it } from 'vitest';
import {
  PAINTED_CONTACT_SHEET_HTML,
  PAINTED_CONTACT_SHEET_PNG,
  PAINTED_REVIEW_COMMAND,
  PAINTED_REVIEW_DIR,
  PAINTED_REVIEW_MANIFEST,
  PAINTED_REVIEW_VIEWPORTS,
  buildPaintedReviewContactSheetHtml,
  buildPaintedReviewPlan,
} from '../../tools/assets/render-painted-review.ts';

describe('painted review render plan', () => {
  it('covers all 11 painted views at both tablet sizes in normal, calm and hotspot states', () => {
    const plan = buildPaintedReviewPlan(process.cwd());
    expect(PAINTED_REVIEW_DIR).toBe(
      'conductor/archive/20261220-painted-book-art-rework/verification/review-renders',
    );
    expect(PAINTED_CONTACT_SHEET_HTML).toBe('contact-sheet.html');
    expect(PAINTED_CONTACT_SHEET_PNG).toBe('contact-sheet.png');
    expect(PAINTED_REVIEW_MANIFEST).toBe('manifest.json');
    expect(PAINTED_REVIEW_COMMAND).toBe('pnpm build && pnpm review:art');
    expect(PAINTED_REVIEW_VIEWPORTS.map((viewport) => viewport.id)).toEqual([
      '1280x800',
      '1024x768',
    ]);

    expect(plan).toHaveLength(76);
    expect(new Set(plan.map((render) => render.file)).size).toBe(plan.length);
    expect([...new Set(plan.map((render) => render.sceneKey))]).toEqual([
      'tortoise-and-hare-library',
      'tortoise-and-hare-cover',
      'tortoise-and-hare-page-1',
      'tortoise-and-hare-page-2',
      'tortoise-and-hare-page-3',
      'tortoise-and-hare-page-4',
      'tortoise-and-hare-page-5',
      'tortoise-and-hare-page-6',
      'tortoise-and-hare-page-7',
      'tortoise-and-hare-page-8',
      'tortoise-and-hare-end',
    ]);
    for (const render of plan) {
      expect(render.file.endsWith('.webp')).toBe(true);
      expect(render.label.length).toBeGreaterThan(0);
      expect(render.viewportWidth).toBeGreaterThanOrEqual(1024);
      expect(render.viewportHeight).toBeGreaterThanOrEqual(768);
    }

    const page3 = plan.filter((render) => render.sceneKey === 'tortoise-and-hare-page-3');
    expect(page3).toHaveLength(8);
    expect(page3.map((render) => render.file)).toEqual([
      'tortoise-and-hare-page-3-1280x800.webp',
      'tortoise-and-hare-page-3-1280x800-hotspot-activated.webp',
      'tortoise-and-hare-page-3-1280x800-calm.webp',
      'tortoise-and-hare-page-3-1280x800-hotspot-calm-activated.webp',
      'tortoise-and-hare-page-3-1024x768.webp',
      'tortoise-and-hare-page-3-1024x768-hotspot-activated.webp',
      'tortoise-and-hare-page-3-1024x768-calm.webp',
      'tortoise-and-hare-page-3-1024x768-hotspot-calm-activated.webp',
    ]);
    for (const render of page3) {
      expect(render.route).toBe('/stories/tortoise-and-hare/page-3');
      expect(render.storyId).toBe('tortoise-and-hare');
    }
    expect(page3.filter((render) => render.state === 'calm')).toHaveLength(4);
    expect(page3.filter((render) => render.state === 'normal')).toHaveLength(4);
    expect(page3.filter((render) => render.activated)).toHaveLength(4);

    for (const sceneKey of [
      'tortoise-and-hare-library',
      'tortoise-and-hare-cover',
      'tortoise-and-hare-end',
    ]) {
      const renders = plan.filter((render) => render.sceneKey === sceneKey);
      expect(renders).toHaveLength(4);
      expect(renders.every((render) => !render.activated)).toBe(true);
    }
    for (let pageNumber = 1; pageNumber <= 8; pageNumber += 1) {
      const renders = plan.filter(
        (render) => render.sceneKey === `tortoise-and-hare-page-${pageNumber}`,
      );
      expect(renders).toHaveLength(8);
      expect(renders.filter((render) => render.activated)).toHaveLength(4);
    }
    expect(plan.filter((render) => render.activated)).toHaveLength(32);
  });

  it('escapes every ampersand in the contact sheet regeneration command', () => {
    const html = buildPaintedReviewContactSheetHtml(buildPaintedReviewPlan(process.cwd()));
    expect(html).toContain('Regenerate with: pnpm build &amp;&amp; pnpm review:art');
    expect(html).not.toContain('&amp;& ');
    expect(html).not.toContain('pnpm build && pnpm review:art');
  });
});
