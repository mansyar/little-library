import { describe, expect, it } from 'vitest';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

describe('reader UI strings', () => {
  it('centralises the wordmark, library, cover and page labels', () => {
    expect(UI_STRINGS.wordmark).toBe('Little Library');
    expect(UI_STRINGS.library.heading).toBe('Little Library');
    expect(UI_STRINGS.library.openAction).toBe('Open');
    expect(UI_STRINGS.library.emptyHeading.length).toBeGreaterThan(0);
    expect(UI_STRINGS.library.emptyBody.length).toBeGreaterThan(0);
    expect(UI_STRINGS.cover.startStory).toBe('Start story');
    expect(UI_STRINGS.cover.continueReading).toBe('Continue reading');
    expect(UI_STRINGS.cover.backToLibrary).toBe('Back to library');
    expect(UI_STRINGS.cover.regionLabel('The Sunny Meadow Race')).toBe(
      'Book cover for The Sunny Meadow Race',
    );
    expect(UI_STRINGS.storyPage.back).toBe('Back');
    expect(UI_STRINGS.storyPage.next).toBe('Next');
    expect(UI_STRINGS.storyPage.pageIndicator(3, 8)).toBe('Page 3 of 8');
    expect(UI_STRINGS.storyPage.regionLabel('The Sunny Meadow Race', 'Page 3 of 8')).toBe(
      'The Sunny Meadow Race, Page 3 of 8',
    );
    expect(UI_STRINGS.endPage.indicator).toBe('The End');
    expect(UI_STRINGS.endPage.readAgain).toBe('Read again');
    expect(UI_STRINGS.endPage.backToLibrary).toBe('Back to library');
    expect(UI_STRINGS.endPage.moralLabel).toBe('Moral of the story');
    expect(UI_STRINGS.endPage.regionLabel('The Sunny Meadow Race')).toBe(
      'End of The Sunny Meadow Race',
    );
    expect(UI_STRINGS.notFound.heading.length).toBeGreaterThan(0);
    expect(UI_STRINGS.notFound.body.length).toBeGreaterThan(0);
    expect(UI_STRINGS.notFound.backToLibrary).toBe('Back to library');
    expect(UI_STRINGS.hotspot.regionLabel.length).toBeGreaterThan(0);
    expect(UI_STRINGS.hotspot.statusLabel.length).toBeGreaterThan(0);
    expect(Object.keys(UI_STRINGS.hotspot).toSorted()).toEqual(['regionLabel', 'statusLabel']);
  });

  it('keeps story-specific hotspot copy in the story manifest, not UI strings', () => {
    const serialised = JSON.stringify(UI_STRINGS);
    expect(serialised).not.toContain('A butterfly flutters by!');
    expect(serialised).not.toContain('Butterfly on the wildflower');
    expect(serialised).not.toContain('Sweet clover and a new friend.');
  });

  it('still contains the Little Library wordmark for artifact/PWA checks', () => {
    expect(UI_STRINGS.documentTitles.library).toBe('Little Library');
    expect(UI_STRINGS.library.heading).toBe('Little Library');
  });

  it('formats per-view document titles from story metadata', () => {
    expect(UI_STRINGS.documentTitles.cover('The Sunny Meadow Race')).toBe(
      'The Sunny Meadow Race · Little Library',
    );
    expect(UI_STRINGS.documentTitles.storyPage('The Sunny Meadow Race', 'Page 3 of 8')).toBe(
      'The Sunny Meadow Race · Page 3 of 8 · Little Library',
    );
    expect(UI_STRINGS.documentTitles.end('The Sunny Meadow Race')).toBe(
      'The Sunny Meadow Race · The End · Little Library',
    );
    expect(UI_STRINGS.documentTitles.notFound).toBe('Page not found · Little Library');
  });
});
