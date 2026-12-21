/** Centralised, typed reader-shell copy. Story text comes only from validated manifests. */
export const UI_STRINGS = {
  wordmark: 'Little Library',
  library: {
    heading: 'Little Library',
    regionLabel: 'Little Library bookshelf',
    openAction: 'Open',
    emptyHeading: 'No stories on the shelf yet',
    emptyBody: 'Add a story to the shelf, then reload this page to see it here.',
  },
  cover: {
    startStory: 'Start story',
    continueReading: 'Continue reading',
    backToLibrary: 'Back to library',
    regionLabel: (title: string) => `Book cover for ${title}`,
    actionsLabel: 'Story options',
  },
  narration: {
    controlsLabel: 'Read-aloud controls',
    listen: 'Listen',
    pause: 'Pause',
    resume: 'Resume',
    replay: 'Replay',
    sound: 'Sound',
    soundOn: 'On',
    soundOff: 'Off',
    listenLabel: 'Listen to this page',
    pauseLabel: 'Pause narration',
    resumeLabel: 'Resume narration',
    replayLabel: 'Replay this page from the start',
    loading: 'Getting the narration ready…',
    error: 'Narration could not play right now. Tap Listen to try again.',
  },
  painted: {
    loading: 'Loading picture.',
    unavailable: 'Picture unavailable. Try again or keep reading.',
    retry: 'Retry',
  },
  error: {
    heading: 'Something went wrong',
    body: 'Reload, or return to the library.',
    reload: 'Reload',
  },
  storyPage: {
    back: 'Back',
    next: 'Next',
    regionLabel: (title: string, indicator: string) => `${title}, ${indicator}`,
    pageIndicator: (pageNumber: number, totalPages: number) =>
      `Page ${pageNumber} of ${totalPages}`,
    controlsLabel: 'Page navigation',
  },
  hotspot: {
    regionLabel: 'Story hotspot',
    statusLabel: 'Story hotspot update',
  },
  endPage: {
    indicator: 'The End',
    readAgain: 'Read again',
    backToLibrary: 'Back to library',
    moralLabel: 'Moral of the story',
    regionLabel: (title: string) => `End of ${title}`,
    actionsLabel: 'Story options',
  },
  notFound: {
    heading: 'That page is not on the shelf',
    body: 'We could not find that story or page. Head back to the library and pick a book to read.',
    backToLibrary: 'Back to library',
    regionLabel: 'Page not found',
  },
  grownUps: {
    linkLabel: 'For grown-ups',
    heading: 'For grown-ups',
    regionLabel: 'For grown-ups',
    backToLibrary: 'Back to library',
    introduction:
      'Here you can find who made each story, how the read-aloud voice was made, what stays on this device, and the licences for everything in the app.',
    creditLabel: 'Credit',
    sourceFableLabel: 'Source fable',
    sourceAttributionLabel: 'Attribution',
    sourceNotesLabel: 'Source notes',
    publicDomainLabel: 'Public-domain status',
    publicDomainTrue: 'Public-domain source',
    publicDomainFalse: 'Not a public-domain source',
    publicDomainUnknown: 'Public-domain status not recorded',
    versionLabel: 'Version',
    scopeLabel: 'Use',
    licenceLabel: 'Licence',
    provenanceLabel: 'Provenance',
    distributionLabel: 'Distribution',
    notesLabel: 'Notes',
    licenceLedgerHeading: 'Licences and credits',
    installHeading: 'Add to Home Screen',
    installIntro:
      'Little Library can sit on your home screen like a small app and open without the browser controls. Nothing changes for reading in the browser.',
    installSteps: [
      'On iPhone or iPad, open Little Library in Safari, tap Share, then choose Add to Home Screen.',
      'On Android, open Little Library in Chrome, open the menu, then choose Install app or Add to Home screen.',
      'On a computer, use the install icon in the address bar in Chrome or Edge, or choose Install from the browser menu.',
      'The library page shows a quiet Install app button only when your browser offers installation. Story pages never show it.',
      'If your browser does not offer installation, keep reading in the browser — every story and read-aloud works the same.',
    ],
  },
  calmMode: {
    regionLabel: 'Motion preferences',
    onLabel: 'Calm mode on',
    offLabel: 'Calm mode off',
    forcedBySystem: 'Reduced motion from device settings',
    actionLabel: (calm: boolean, forcedBySystem: boolean) =>
      forcedBySystem
        ? `${calm ? 'Calm mode on' : 'Calm mode off'} — Reduced motion from device settings`
        : `Calm mode ${calm ? 'on' : 'off'}`,
  },
  orientationGate: {
    regionLabel: 'Landscape reading reminder',
    heading: 'Turn your device sideways to keep reading',
    body: 'Little Library is made for wide, cosy pages. Turn your device to landscape — your place in the story will be right here waiting.',
  },
  install: {
    label: 'Install app',
    actionLabel: 'Install app — Little Library',
  },
  updateNotice: {
    regionLabel: 'App update',
    message: 'A new version is ready.',
    refresh: 'Refresh',
    dismiss: 'Dismiss',
  },
  documentTitles: {
    library: 'Little Library',
    cover: (title: string) => `${title} · Little Library`,
    storyPage: (title: string, indicator: string) => `${title} · ${indicator} · Little Library`,
    end: (title: string) => `${title} · The End · Little Library`,
    grownUps: 'For grown-ups · Little Library',
    notFound: 'Page not found · Little Library',
  },
} as const;

export type UiStrings = typeof UI_STRINGS;
