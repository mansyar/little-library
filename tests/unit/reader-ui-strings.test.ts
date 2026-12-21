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
    expect(UI_STRINGS.orientationGate.regionLabel).toBe('Landscape reading reminder');
    expect(UI_STRINGS.orientationGate.heading.length).toBeGreaterThan(0);
    expect(UI_STRINGS.orientationGate.body.length).toBeGreaterThan(0);
    expect(Object.keys(UI_STRINGS.orientationGate).toSorted()).toEqual([
      'body',
      'heading',
      'regionLabel',
    ]);
  });

  it('keeps story-specific hotspot copy in the story manifest, not UI strings', () => {
    const serialised = JSON.stringify(UI_STRINGS);
    expect(serialised).not.toContain('A butterfly flutters by!');
    expect(serialised).not.toContain('Butterfly on the wildflower');
    expect(serialised).not.toContain('Sweet clover and a new friend.');
  });

  it('centralises the grown-ups link, headings and field labels', () => {
    expect(UI_STRINGS.grownUps.linkLabel).toBe('For grown-ups');
    expect(UI_STRINGS.grownUps.heading).toBe('For grown-ups');
    expect(UI_STRINGS.grownUps.regionLabel).toBe('For grown-ups');
    expect(UI_STRINGS.grownUps.backToLibrary).toBe('Back to library');
    expect(UI_STRINGS.grownUps.introduction.length).toBeGreaterThan(0);
    expect(UI_STRINGS.grownUps.creditLabel).toBe('Credit');
    expect(UI_STRINGS.grownUps.sourceFableLabel).toBe('Source fable');
    expect(UI_STRINGS.grownUps.sourceAttributionLabel).toBe('Attribution');
    expect(UI_STRINGS.grownUps.sourceNotesLabel).toBe('Source notes');
    expect(UI_STRINGS.grownUps.publicDomainLabel).toBe('Public-domain status');
    expect(UI_STRINGS.grownUps.publicDomainTrue.length).toBeGreaterThan(0);
    expect(UI_STRINGS.grownUps.publicDomainFalse.length).toBeGreaterThan(0);
    expect(UI_STRINGS.grownUps.publicDomainUnknown.length).toBeGreaterThan(0);
    expect(UI_STRINGS.grownUps.versionLabel).toBe('Version');
    expect(UI_STRINGS.grownUps.scopeLabel).toBe('Use');
    expect(UI_STRINGS.grownUps.licenceLabel).toBe('Licence');
    expect(UI_STRINGS.grownUps.provenanceLabel).toBe('Provenance');
    expect(UI_STRINGS.grownUps.distributionLabel).toBe('Distribution');
    expect(UI_STRINGS.grownUps.notesLabel).toBe('Notes');
    expect(UI_STRINGS.grownUps.licenceLedgerHeading).toBe('Licences and credits');
    expect(UI_STRINGS.grownUps.installHeading).toBe('Add to Home Screen');
    expect(UI_STRINGS.grownUps.installIntro.length).toBeGreaterThan(0);
    expect(UI_STRINGS.grownUps.installSteps).toHaveLength(5);
    for (const step of UI_STRINGS.grownUps.installSteps) {
      expect(step).not.toMatch(/https?:\/\//);
    }
    expect(UI_STRINGS.documentTitles.grownUps).toBe('For grown-ups · Little Library');
  });

  it('centralises quiet install and update notice copy', () => {
    expect(UI_STRINGS.install.label).toBe('Install app');
    expect(UI_STRINGS.install.actionLabel).toBe('Install app — Little Library');
    expect(UI_STRINGS.updateNotice.regionLabel).toBe('App update');
    expect(UI_STRINGS.updateNotice.message).toBe('A new version is ready.');
    expect(UI_STRINGS.updateNotice.refresh).toBe('Refresh');
    expect(UI_STRINGS.updateNotice.dismiss).toBe('Dismiss');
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
