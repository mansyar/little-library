import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { STORY_ID } from './reader-fixtures';

export interface NarrationWordFixture {
  readonly text: string;
  readonly startMs: number;
  readonly endMs: number;
}

export interface NarrationSentenceFixture {
  readonly id: string;
  readonly pageId: string;
  readonly text: string;
  readonly clip: string;
  readonly durationMs: number;
  readonly timingSource: string;
  readonly words: readonly NarrationWordFixture[];
}

interface NarrationFixture {
  readonly schemaVersion: number;
  readonly storyId: string;
  readonly sentences: readonly NarrationSentenceFixture[];
}

export const SOUND_KEY = 'little-library.reader.sound';

export const narrationFixture = JSON.parse(
  readFileSync(join(process.cwd(), 'stories', STORY_ID, 'narration.json'), 'utf8'),
) as NarrationFixture;

export function sentencesForPage(pageId: string): readonly NarrationSentenceFixture[] {
  return narrationFixture.sentences.filter((sentence) => sentence.pageId === pageId);
}

export function clipUrlForSentence(sentence: NarrationSentenceFixture): string {
  return `/${sentence.clip.replace(/^\/+/, '')}`;
}

export function midWordMs(sentence: NarrationSentenceFixture, wordIndex: number): number {
  const word = sentence.words[wordIndex];
  if (word === undefined) {
    throw new Error(`Sentence ${sentence.id} has no word at index ${wordIndex}`);
  }
  return word.startMs + Math.max(1, Math.floor((word.endMs - word.startMs) / 2));
}

export interface AudioStubSnapshot {
  readonly created: number;
  readonly playCalls: number;
  readonly pauseCalls: number;
  readonly loadCalls: number;
  readonly removedSrcAttributes: number;
  readonly srcHistory: readonly string[];
  readonly playHistory: readonly { readonly src: string; readonly atMs: number }[];
  readonly src: string;
  readonly currentTimeMs: number;
  readonly paused: boolean;
  readonly ended: boolean;
  readonly muted: boolean;
  readonly error: { readonly code: number } | null;
}

export type AudioPlayFailure =
  | { readonly kind: 'reject'; readonly name: string }
  | { readonly kind: 'error'; readonly code: number };

interface AudioStubApi {
  snapshot(): AudioStubSnapshot;
  advanceTo(ms: number): void;
  triggerEnded(): void;
  queuePlayFailure(failure: AudioPlayFailure): void;
  clearFailures(): void;
}

interface VisibilityApi {
  set(next: 'hidden' | 'visible'): void;
}

/**
 * Installs a deterministic, serializable HTMLAudioElement stand-in before app
 * code runs. It owns the single Audio instance, records play/pause/source
 * history, and lets tests drive currentTime, ended, error and play rejection
 * without real network or audio-clock timing.
 */
function installAudioStubScript(): void {
  type Failure = { kind: 'reject'; name: string } | { kind: 'error'; code: number };

  const state = {
    instances: [] as FakeAudio[],
    failures: [] as Failure[],
    playCalls: 0,
    pauseCalls: 0,
    loadCalls: 0,
    removedSrcAttributes: 0,
    srcHistory: [] as string[],
    playHistory: [] as { src: string; atMs: number }[],
  };

  class FakeAudio {
    private source = '';
    currentTime = 0;
    muted = false;
    paused = true;
    ended = false;
    error: { code: number } | null = null;
    private readonly listeners = new Map<string, Set<() => void>>();

    constructor() {
      state.instances.push(this);
    }

    get src(): string {
      return this.source;
    }

    set src(value: string) {
      this.source = value;
      state.srcHistory.push(value);
      this.currentTime = 0;
      this.paused = true;
      this.ended = false;
      this.error = null;
    }

    play(): Promise<void> {
      state.playCalls += 1;
      state.playHistory.push({ src: this.source, atMs: Math.round(this.currentTime * 1000) });
      const failure = state.failures.shift();
      if (failure !== undefined) {
        this.paused = true;
        if (failure.kind === 'reject') {
          const error = new Error('Audio playback was blocked');
          error.name = failure.name;
          return Promise.reject(error);
        }
        this.error = { code: failure.code };
        this.emit('error');
        const error = new Error('Audio clip is missing');
        error.name = 'NotSupportedError';
        return Promise.reject(error);
      }
      this.paused = false;
      this.ended = false;
      return Promise.resolve();
    }

    pause(): void {
      state.pauseCalls += 1;
      this.paused = true;
    }

    load(): void {
      state.loadCalls += 1;
    }

    removeAttribute(name: string): void {
      if (name === 'src') {
        state.removedSrcAttributes += 1;
        this.source = '';
        this.currentTime = 0;
        this.paused = true;
        this.ended = false;
        this.error = null;
      }
    }

    addEventListener(type: string, listener: () => void): void {
      let typeListeners = this.listeners.get(type);
      if (typeListeners === undefined) {
        typeListeners = new Set();
        this.listeners.set(type, typeListeners);
      }
      typeListeners.add(listener);
    }

    removeEventListener(type: string, listener: () => void): void {
      this.listeners.get(type)?.delete(listener);
    }

    emit(type: string): void {
      for (const listener of Array.from(this.listeners.get(type) ?? [])) {
        listener();
      }
    }
  }

  Object.defineProperty(window, 'Audio', {
    configurable: true,
    writable: true,
    value: FakeAudio,
  });

  const last = (): FakeAudio | null => state.instances[state.instances.length - 1] ?? null;

  const api: AudioStubApi = {
    snapshot() {
      const current = last();
      return {
        created: state.instances.length,
        playCalls: state.playCalls,
        pauseCalls: state.pauseCalls,
        loadCalls: state.loadCalls,
        removedSrcAttributes: state.removedSrcAttributes,
        srcHistory: [...state.srcHistory],
        playHistory: state.playHistory.map((entry) => ({ ...entry })),
        src: current?.src ?? '',
        currentTimeMs: Math.round((current?.currentTime ?? 0) * 1000),
        paused: current?.paused ?? true,
        ended: current?.ended ?? false,
        muted: current?.muted ?? false,
        error: current?.error ?? null,
      };
    },
    advanceTo(ms: number) {
      const current = last();
      if (current === null) {
        throw new Error('No audio element has been created yet');
      }
      current.currentTime = ms / 1000;
      current.emit('timeupdate');
    },
    triggerEnded() {
      const current = last();
      if (current === null) {
        throw new Error('No audio element has been created yet');
      }
      current.ended = true;
      current.paused = true;
      current.emit('ended');
    },
    queuePlayFailure(failure: AudioPlayFailure) {
      state.failures.push(
        failure.kind === 'reject'
          ? { kind: 'reject', name: failure.name }
          : { kind: 'error', code: failure.code },
      );
    },
    clearFailures() {
      state.failures.length = 0;
    },
  };

  (window as unknown as { __audioStub: AudioStubApi }).__audioStub = api;
}

/**
 * Installs a deterministic document visibility switch (document.hidden /
 * visibilityState + visibilitychange event) before app code runs so tab-hide
 * behavior can be verified in Chromium and WebKit.
 */
function installVisibilityScript(): void {
  let visibility: 'hidden' | 'visible' = 'visible';
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => visibility,
  });
  Object.defineProperty(document, 'hidden', {
    configurable: true,
    get: () => visibility === 'hidden',
  });
  const api: VisibilityApi = {
    set(next) {
      visibility = next;
      document.dispatchEvent(new Event('visibilitychange'));
    },
  };
  (window as unknown as { __visibilityStub: VisibilityApi }).__visibilityStub = api;
}

export async function installAudioStub(page: Page): Promise<void> {
  await page.addInitScript(installAudioStubScript);
}

export async function installVisibilityStub(page: Page): Promise<void> {
  await page.addInitScript(installVisibilityScript);
}

export async function getAudioSnapshot(page: Page): Promise<AudioStubSnapshot> {
  return page.evaluate(() =>
    (window as unknown as { __audioStub: AudioStubApi }).__audioStub.snapshot(),
  );
}

export async function advanceAudio(page: Page, ms: number): Promise<void> {
  await page.evaluate(
    (timeMs) => (window as unknown as { __audioStub: AudioStubApi }).__audioStub.advanceTo(timeMs),
    ms,
  );
}

export async function triggerAudioEnded(page: Page): Promise<void> {
  await page.evaluate(() =>
    (window as unknown as { __audioStub: AudioStubApi }).__audioStub.triggerEnded(),
  );
}

export async function queueAudioPlayFailure(page: Page, failure: AudioPlayFailure): Promise<void> {
  await page.evaluate(
    (nextFailure) =>
      (window as unknown as { __audioStub: AudioStubApi }).__audioStub.queuePlayFailure(
        nextFailure,
      ),
    failure,
  );
}

export async function clearAudioPlayFailures(page: Page): Promise<void> {
  await page.evaluate(() =>
    (window as unknown as { __audioStub: AudioStubApi }).__audioStub.clearFailures(),
  );
}

export async function setDocumentVisibility(
  page: Page,
  visibility: 'hidden' | 'visible',
): Promise<void> {
  await page.evaluate(
    (next) => (window as unknown as { __visibilityStub: VisibilityApi }).__visibilityStub.set(next),
    visibility,
  );
}
