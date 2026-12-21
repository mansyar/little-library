import { svelte } from '@sveltejs/vite-plugin-svelte';
import type { Component } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NarrationSentence } from '../../src/lib/book/index.ts';
import {
  IDLE_AUDIO_SNAPSHOT,
  LIBRARY_STORIES,
  UNAVAILABLE_NARRATION_CONTROLS,
  buildReadAlongTokens,
  findStoryNarration,
  getCoverPage,
  getEndPage,
  getPageSentences,
  getStoryPage,
  resolveNarrationPrimaryAction,
} from '../../src/lib/reader/index.ts';
import type { AudioControllerSnapshot, NarrationControlsView } from '../../src/lib/reader/index.ts';
import { UI_STRINGS } from '../../src/lib/ui-strings.ts';

function createSentence(id: string, words: readonly string[]): NarrationSentence {
  const narrationWords = words.map((text, index) => ({
    text,
    startMs: index * 200,
    endMs: index * 200 + 150,
  }));
  return {
    id,
    pageId: 'page-1',
    text: words.join(' '),
    clip: `audio/demo/${id}.mp3`,
    durationMs: Math.max(words.length * 200, 1),
    timingSource: 'estimated',
    words: narrationWords,
  };
}

function createNarrationView(
  overrides: Partial<AudioControllerSnapshot> = {},
  available = true,
): NarrationControlsView {
  return {
    available,
    snapshot: { ...IDLE_AUDIO_SNAPSHOT, ...overrides },
    onListen() {},
    onReplay() {},
    onToggleSound() {},
  };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function textContent(markup: string): string {
  return markup.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]*>/g, '');
}

describe('read-along word tokens', () => {
  const sentences = [
    createSentence('s1', ['Hello', 'warm', 'meadow.']),
    createSentence('s2', ['Goodbye', 'little', 'friends.']),
  ];

  it('keeps the displayed text and whitespace intact while highlighting one word', () => {
    const text = 'Hello warm meadow. Goodbye little friends.';
    const tokens = buildReadAlongTokens(text, sentences, 's2', 1);
    const highlighted = tokens.filter((token) => token.highlighted);

    expect(tokens.map((token) => token.text).join('')).toBe(text);
    expect(highlighted).toHaveLength(1);
    expect(highlighted[0]?.text).toBe('little');
    expect(highlighted[0]?.kind).toBe('word');
    expect(tokens.filter((token) => token.kind === 'word')).toHaveLength(6);
    expect(tokens.filter((token) => token.kind === 'space')).toHaveLength(5);
  });

  it('preserves leading and repeated whitespace without inventing tokens', () => {
    const text = '  Hello   warm\nmeadow. ';
    const tokens = buildReadAlongTokens(
      text,
      [createSentence('s1', ['Hello', 'warm', 'meadow.'])],
      's1',
      0,
    );

    expect(tokens.map((token) => token.text).join('')).toBe(text);
    expect(tokens.filter((token) => token.highlighted).map((token) => token.text)).toEqual([
      'Hello',
    ]);
  });

  it('does not highlight without valid narration alignment or indexes', () => {
    const text = 'Hello warm meadow. Goodbye little friends.';
    expect(buildReadAlongTokens(text, [], 's1', 0).some((token) => token.highlighted)).toBe(false);
    expect(buildReadAlongTokens(text, sentences, null, 0).some((token) => token.highlighted)).toBe(
      false,
    );
    expect(
      buildReadAlongTokens(text, sentences, 'missing', 0).some((token) => token.highlighted),
    ).toBe(false);
    expect(buildReadAlongTokens(text, sentences, 's1', -1).some((token) => token.highlighted)).toBe(
      false,
    );
    expect(buildReadAlongTokens(text, sentences, 's1', 99).some((token) => token.highlighted)).toBe(
      false,
    );
    expect(
      buildReadAlongTokens(text, sentences, 's1', 1.5).some((token) => token.highlighted),
    ).toBe(false);
    expect(
      buildReadAlongTokens('Different words entirely.', sentences, 's1', 0).some(
        (token) => token.highlighted,
      ),
    ).toBe(false);
    expect(
      buildReadAlongTokens('Hello warm meadow. Goodbye little friends!', sentences, 's1', 0).some(
        (token) => token.highlighted,
      ),
    ).toBe(false);
    expect(
      buildReadAlongTokens('Hello warm meadow. Goodbye little', sentences, 's1', 0).some(
        (token) => token.highlighted,
      ),
    ).toBe(false);
  });

  it('returns an empty list for empty text', () => {
    expect(buildReadAlongTokens('', sentences, 's1', 0)).toEqual([]);
  });
});

describe('narration control state helpers', () => {
  it('maps playback states to the primary action', () => {
    expect(resolveNarrationPrimaryAction('playing')).toBe('pause');
    expect(resolveNarrationPrimaryAction('loading')).toBe('pause');
    expect(resolveNarrationPrimaryAction('paused')).toBe('resume');
    expect(resolveNarrationPrimaryAction('idle')).toBe('listen');
    expect(resolveNarrationPrimaryAction('ended')).toBe('listen');
    expect(resolveNarrationPrimaryAction('error')).toBe('listen');
    expect(IDLE_AUDIO_SNAPSHOT).toMatchObject({
      state: 'idle',
      muted: false,
      currentWordIndex: -1,
    });
    expect(UNAVAILABLE_NARRATION_CONTROLS.available).toBe(false);
    expect(() => {
      UNAVAILABLE_NARRATION_CONTROLS.onListen();
      UNAVAILABLE_NARRATION_CONTROLS.onReplay();
      UNAVAILABLE_NARRATION_CONTROLS.onToggleSound();
    }).not.toThrow();
  });
});

let vite: ViteDevServer;
let renderView: (typeof import('svelte/server'))['render'];
let NarrationControls: Component<{ narration?: NarrationControlsView }>;
let CoverView: Component<Record<string, unknown>>;
let StoryPageView: Component<Record<string, unknown>>;
let EndView: Component<Record<string, unknown>>;
let App: Component<Record<string, unknown>>;

describe('reader narration UI rendering', () => {
  beforeAll(async () => {
    vite = await createServer({
      configFile: false,
      appType: 'custom',
      cacheDir: 'node_modules/.vite/audio-ui-test',
      logLevel: 'silent',
      plugins: [svelte()],
      server: { middlewareMode: true },
    });
    const loadComponent = async <T>(path: string): Promise<T> => {
      const module = (await vite.ssrLoadModule(path)) as { default: T };
      return module.default;
    };
    NarrationControls = await loadComponent('/src/components/reader/NarrationControls.svelte');
    CoverView = await loadComponent('/src/components/reader/CoverView.svelte');
    StoryPageView = await loadComponent('/src/components/reader/StoryPageView.svelte');
    EndView = await loadComponent('/src/components/reader/EndView.svelte');
    App = await loadComponent('/src/App.svelte');
    const serverModule = (await vite.ssrLoadModule('svelte/server')) as {
      render: (typeof import('svelte/server'))['render'];
    };
    renderView = serverModule.render;
  }, 30_000);

  afterAll(async () => {
    await vite?.close();
  });

  it('hides controls when no narration is available', () => {
    const { body } = renderView(NarrationControls, {
      props: { narration: UNAVAILABLE_NARRATION_CONTROLS },
    });

    expect(body).not.toContain('narration-controls');
    expect(body).not.toContain('<button');
  });

  it('renders idle Listen, Replay and Sound controls with accessible names', () => {
    const { body } = renderView(NarrationControls, {
      props: { narration: createNarrationView() },
    });

    expect(body).toContain('role="group"');
    expect(body).toContain(UI_STRINGS.narration.controlsLabel);
    expect(body).toContain(UI_STRINGS.narration.listenLabel);
    expect(body).toContain(UI_STRINGS.narration.replayLabel);
    expect(body).toContain(UI_STRINGS.narration.sound);
    expect(body).toContain('aria-pressed="true"');
    expect(body).toContain(UI_STRINGS.narration.soundOn);
    expect(body.match(/<button/g) ?? []).toHaveLength(3);
    expect(body).not.toContain('disabled');
    expect(body).not.toContain('aria-busy="true"');
    expect(body).toContain(UI_STRINGS.narration.listen);
    expect(body).toContain(UI_STRINGS.narration.replay);
  });

  it('renders Pause, Resume and loading state from playback snapshots', () => {
    const playing = renderView(NarrationControls, {
      props: { narration: createNarrationView({ state: 'playing' }) },
    }).body;
    expect(playing).toContain(UI_STRINGS.narration.pauseLabel);
    expect(playing).toContain('>Pause<');

    const paused = renderView(NarrationControls, {
      props: { narration: createNarrationView({ state: 'paused' }) },
    }).body;
    expect(paused).toContain(UI_STRINGS.narration.resumeLabel);
    expect(paused).toContain('>Resume<');

    const loading = renderView(NarrationControls, {
      props: { narration: createNarrationView({ state: 'loading' }) },
    }).body;
    expect(loading).toContain(UI_STRINGS.narration.pauseLabel);
    expect(loading).toContain('aria-busy="true"');
    expect(loading).toContain(UI_STRINGS.narration.loading);
    expect(loading).toContain('role="status"');
    expect(loading).toContain('aria-atomic="true"');
    expect(loading.match(/role="status"/g) ?? []).toHaveLength(1);
  });

  it('disables playback controls when sound is off while keeping Sound interactive', () => {
    const { body } = renderView(NarrationControls, {
      props: { narration: createNarrationView({ muted: true }) },
    });

    expect(body).toContain('aria-pressed="false"');
    expect(body).toContain(UI_STRINGS.narration.soundOff);
    expect(body.match(/<button[^>]*disabled/g) ?? []).toHaveLength(2);
    expect(body).toMatch(/narration-action--sound[^>]*aria-pressed="false"/);
    expect(body).not.toMatch(/narration-action--sound[^>]*disabled/);
    expect(body).not.toMatch(/narration-action--sound[^>]*aria-label/);
  });

  it('shows a calm error status with Listen available to retry', () => {
    const { body } = renderView(NarrationControls, {
      props: { narration: createNarrationView({ state: 'error', errorCode: 'network' }) },
    });

    expect(body).toContain(UI_STRINGS.narration.listenLabel);
    expect(body).toContain(UI_STRINGS.narration.error);
    expect(body).toContain('role="status"');
    expect(body).toContain('aria-atomic="true"');
    expect(body.match(/role="status"/g) ?? []).toHaveLength(1);
    expect(body).not.toContain('errorCode');
    expect(body).not.toContain('disabled');
  });

  it('renders story page word tokens, highlight and controls without changing text', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;
    const page = getStoryPage(story.manifest, 1);
    const narration = findStoryNarration(story.id);
    expect(page).toBeDefined();
    expect(narration).toBeDefined();
    if (!page || !narration) return;

    const sentences = getPageSentences(narration, page.id);
    const firstWord = sentences[0]?.words[0]?.text ?? '';
    expect(firstWord.length).toBeGreaterThan(0);

    const { body } = renderView(StoryPageView, {
      props: {
        story,
        pageNumber: 1,
        page,
        narration: createNarrationView({ activePageId: page.id }),
        narrationSentences: sentences,
        currentSentenceId: sentences[0]?.id ?? null,
        currentWordIndex: 0,
      },
    });

    expect(body).toContain('class="reader-body story-read-aloud"');
    expect(body).toContain('story-read-aloud__word--active');
    expect(body).toMatch(
      new RegExp(`story-read-aloud__word--active[^>]*>${escapeRegExp(firstWord)}<`),
    );
    expect(textContent(body)).toContain(page.readAloud);
    expect(body).toContain(UI_STRINGS.narration.controlsLabel);
    expect(body).toContain(UI_STRINGS.storyPage.controlsLabel);
    expect(body).toContain(UI_STRINGS.storyPage.next);
  });

  it('renders transient narration status after story navigation so Back/Next stay anchored', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;
    const page = getStoryPage(story.manifest, 1);
    expect(page).toBeDefined();
    if (!page) return;

    const { body } = renderView(StoryPageView, {
      props: {
        story,
        pageNumber: 1,
        page,
        narration: createNarrationView({ state: 'loading' }),
      },
    });

    const navigationIndex = body.indexOf('story-controls');
    const statusIndex = body.indexOf('narration-status');
    expect(navigationIndex).toBeGreaterThan(-1);
    expect(statusIndex).toBeGreaterThan(navigationIndex);
    expect(body).toContain(UI_STRINGS.narration.loading);
  });

  it('falls back to plain story copy and hides controls without valid narration', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;
    const page = getStoryPage(story.manifest, 1);
    expect(page).toBeDefined();
    if (!page) return;

    const { body } = renderView(StoryPageView, {
      props: { story, pageNumber: 1, page },
    });

    expect(body).toContain('class="reader-body story-read-aloud"');
    expect(textContent(body)).toContain(page.readAloud);
    expect(body).not.toContain('story-read-aloud__word--active');
    expect(body).not.toContain('narration-controls');
    expect(body).not.toContain('narration-status');
  });

  it('renders cover and end controls only when narration is available', () => {
    const [story] = LIBRARY_STORIES;
    expect(story).toBeDefined();
    if (!story) return;
    const cover = getCoverPage(story.manifest);
    const endPage = getEndPage(story.manifest);
    expect(cover).toBeDefined();
    expect(endPage).toBeDefined();
    if (!cover || !endPage) return;

    const coverWithout = renderView(CoverView, {
      props: { story, continueTarget: null },
    }).body;
    expect(coverWithout).toContain(UI_STRINGS.cover.startStory);
    expect(coverWithout).not.toContain('narration-controls');

    const coverWith = renderView(CoverView, {
      props: {
        story,
        continueTarget: null,
        narration: createNarrationView(),
        onStartStory() {},
      },
    }).body;
    expect(coverWith).toContain(UI_STRINGS.cover.startStory);
    expect(coverWith).toContain('narration-controls');

    const endWithout = renderView(EndView, {
      props: { story, endPage },
    }).body;
    expect(endWithout).toContain(UI_STRINGS.endPage.readAgain);
    expect(endWithout).not.toContain('narration-controls');

    const endWith = renderView(EndView, {
      props: { story, endPage, narration: createNarrationView() },
    }).body;
    expect(endWith).toContain(UI_STRINGS.endPage.readAgain);
    expect(endWith).toContain('narration-controls');
  });

  it('server-renders App without browser globals or throwing', () => {
    const { body } = renderView(App, { props: {} as Record<string, unknown> });

    expect(body).toContain('class="reader-shell"');
    expect(body).toContain(UI_STRINGS.wordmark);
  });
});
