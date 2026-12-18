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

// ---------------------------------------------------------------------------
// Deterministic Web Audio stub for story beds + cue SFX (Phase 3 mix E2E).
// Installed before app code; bed fetches are intercepted so decodeAudioData
// resolves fake buffers tagged with the bed file name (offline-safe).
// ---------------------------------------------------------------------------

export interface AudioContextParamHistoryEntry {
  readonly op: string;
  readonly value: number;
  readonly at: number;
}

export interface AudioContextGainSnapshot {
  readonly id: number;
  readonly value: number;
  readonly history: readonly AudioContextParamHistoryEntry[];
  readonly cancelCalls: readonly number[];
}

export interface AudioContextBufferSourceSnapshot {
  readonly id: number;
  readonly loop: boolean;
  readonly started: boolean;
  readonly stopped: boolean;
  readonly startCalls: number;
  readonly stopCalls: number;
  readonly bufferLabel: string | null;
}

export interface AudioContextOscillatorSnapshot {
  readonly id: number;
  readonly type: string;
  readonly started: boolean;
  readonly stopped: boolean;
  readonly startCalls: number;
  readonly stopCalls: number;
}

export interface AudioContextStubSnapshot {
  readonly contextsCreated: number;
  readonly closedContexts: number;
  readonly resumeCalls: number;
  readonly suspendCalls: number;
  readonly decodeCalls: readonly string[];
  readonly gains: readonly AudioContextGainSnapshot[];
  readonly bufferSources: readonly AudioContextBufferSourceSnapshot[];
  readonly oscillators: readonly AudioContextOscillatorSnapshot[];
}

interface AudioContextStubApi {
  snapshot(): AudioContextStubSnapshot;
}

function installAudioContextStubScript(): void {
  type ParamHistoryEntry = { op: string; value: number; at: number };

  class FakeParam {
    value: number;
    readonly history: ParamHistoryEntry[] = [];
    readonly cancelCalls: number[] = [];
    constructor(initial: number) {
      this.value = initial;
    }
    cancelScheduledValues(cancelTime: number): this {
      this.cancelCalls.push(cancelTime);
      for (let index = this.history.length - 1; index >= 0; index -= 1) {
        if (this.history[index]!.at >= cancelTime) {
          this.history.splice(index, 1);
        }
      }
      return this;
    }
    setValueAtTime(value: number, time: number): this {
      this.value = value;
      this.history.push({ op: 'set', value, at: time });
      return this;
    }
    linearRampToValueAtTime(value: number, time: number): this {
      this.value = value;
      this.history.push({ op: 'linearRamp', value, at: time });
      return this;
    }
    exponentialRampToValueAtTime(value: number, time: number): this {
      this.value = value;
      this.history.push({ op: 'exponentialRamp', value, at: time });
      return this;
    }
  }

  class FakeDestination {
    connect(): this {
      return this;
    }
    disconnect(): void {
      // No-op: destination has no snapshot surface.
    }
  }

  class FakeGain {
    readonly gain = new FakeParam(1);
    readonly connections: unknown[] = [];
    constructor(readonly id: number) {}
    connect(destination: unknown): unknown {
      this.connections.push(destination);
      return destination;
    }
    disconnect(): void {
      this.connections.length = 0;
    }
  }

  class FakeBuffer {
    constructor(
      readonly label: string,
      readonly duration: number,
      readonly sampleRate: number,
      readonly numberOfChannels: number,
      private readonly length: number,
    ) {}
    getChannelData(): Float32Array {
      const data = new Float32Array(this.length);
      for (let index = 0; index < data.length; index += 1) {
        data[index] = Math.sin(index * 0.1) * 0.5;
      }
      return data;
    }
  }

  class FakeBufferSource {
    buffer: FakeBuffer | null = null;
    loop = false;
    readonly playbackRate = new FakeParam(1);
    readonly connections: unknown[] = [];
    started = false;
    stopped = false;
    startCalls = 0;
    stopCalls = 0;
    constructor(readonly id: number) {}
    connect(destination: unknown): unknown {
      this.connections.push(destination);
      return destination;
    }
    disconnect(): void {
      this.connections.length = 0;
    }
    start(): void {
      this.started = true;
      this.startCalls += 1;
    }
    stop(): void {
      this.stopped = true;
      this.stopCalls += 1;
    }
  }

  class FakeOscillator {
    type = 'sine';
    readonly frequency = new FakeParam(440);
    readonly detune = new FakeParam(0);
    readonly connections: unknown[] = [];
    started = false;
    stopped = false;
    startCalls = 0;
    stopCalls = 0;
    constructor(readonly id: number) {}
    connect(destination: unknown): unknown {
      this.connections.push(destination);
      return destination;
    }
    disconnect(): void {
      this.connections.length = 0;
    }
    start(): void {
      this.started = true;
      this.startCalls += 1;
    }
    stop(): void {
      this.stopped = true;
      this.stopCalls += 1;
    }
  }

  class FakeBiquadFilter {
    type = 'lowpass';
    readonly frequency = new FakeParam(350);
    readonly detune = new FakeParam(0);
    readonly q = new FakeParam(1);
    readonly connections: unknown[] = [];
    connect(destination: unknown): unknown {
      this.connections.push(destination);
      return destination;
    }
    disconnect(): void {
      this.connections.length = 0;
    }
  }

  const contexts: FakeAudioContext[] = [];
  let nextGainId = 1;
  let nextSourceId = 1;
  let nextOscillatorId = 1;

  class FakeAudioContext {
    state: AudioContextState = 'running';
    readonly destination = new FakeDestination();
    readonly sampleRate = 48000;
    readonly gains: FakeGain[] = [];
    readonly bufferSources: FakeBufferSource[] = [];
    readonly oscillators: FakeOscillator[] = [];
    readonly decodeCalls: string[] = [];
    resumeCalls = 0;
    suspendCalls = 0;
    closeCalls = 0;
    private readonly startedAtMs = performance.now();

    constructor() {
      contexts.push(this);
    }

    get currentTime(): number {
      return (performance.now() - this.startedAtMs) / 1000;
    }

    createGain(): FakeGain {
      const node = new FakeGain(nextGainId);
      nextGainId += 1;
      this.gains.push(node);
      return node;
    }

    createBufferSource(): FakeBufferSource {
      const node = new FakeBufferSource(nextSourceId);
      nextSourceId += 1;
      this.bufferSources.push(node);
      return node;
    }

    createOscillator(): FakeOscillator {
      const node = new FakeOscillator(nextOscillatorId);
      nextOscillatorId += 1;
      this.oscillators.push(node);
      return node;
    }

    createBiquadFilter(): FakeBiquadFilter {
      return new FakeBiquadFilter();
    }

    createBuffer(length: number, sampleRate: number, numberOfChannels: number): FakeBuffer {
      return new FakeBuffer(
        'cue-noise',
        length / Math.max(1, sampleRate),
        sampleRate,
        numberOfChannels,
        length,
      );
    }

    decodeAudioData(
      data: ArrayBuffer,
      successCallback?: (buffer: FakeBuffer) => void,
    ): Promise<FakeBuffer> {
      let label = 'unknown';
      try {
        label = new TextDecoder().decode(data);
      } catch {
        label = 'unknown';
      }
      this.decodeCalls.push(label);
      const buffer = new FakeBuffer(label, 16, this.sampleRate, 1, 4800);
      if (successCallback !== undefined) {
        successCallback(buffer);
      }
      return Promise.resolve(buffer);
    }

    resume(): Promise<void> {
      this.resumeCalls += 1;
      this.state = 'running';
      return Promise.resolve();
    }

    suspend(): Promise<void> {
      this.suspendCalls += 1;
      this.state = 'suspended';
      return Promise.resolve();
    }

    close(): Promise<void> {
      this.closeCalls += 1;
      this.state = 'closed';
      return Promise.resolve();
    }
  }

  const host = window as unknown as {
    AudioContext?: unknown;
    webkitAudioContext?: unknown;
    __audioContextStub?: AudioContextStubApi;
  };
  host.AudioContext = FakeAudioContext;
  host.webkitAudioContext = FakeAudioContext;
  host.__audioContextStub = {
    snapshot(): AudioContextStubSnapshot {
      return {
        contextsCreated: contexts.length,
        closedContexts: contexts.filter((context) => context.closeCalls > 0).length,
        resumeCalls: contexts.reduce((sum, context) => sum + context.resumeCalls, 0),
        suspendCalls: contexts.reduce((sum, context) => sum + context.suspendCalls, 0),
        decodeCalls: contexts.flatMap((context) => context.decodeCalls),
        gains: contexts.flatMap((context) =>
          context.gains.map((gain) => ({
            id: gain.id,
            value: gain.gain.value,
            history: gain.gain.history.map((entry) => ({ ...entry })),
            cancelCalls: [...gain.gain.cancelCalls],
          })),
        ),
        bufferSources: contexts.flatMap((context) =>
          context.bufferSources.map((source) => ({
            id: source.id,
            loop: source.loop,
            started: source.started,
            stopped: source.stopped,
            startCalls: source.startCalls,
            stopCalls: source.stopCalls,
            bufferLabel: source.buffer?.label ?? null,
          })),
        ),
        oscillators: contexts.flatMap((context) =>
          context.oscillators.map((oscillator) => ({
            id: oscillator.id,
            type: oscillator.type,
            started: oscillator.started,
            stopped: oscillator.stopped,
            startCalls: oscillator.startCalls,
            stopCalls: oscillator.stopCalls,
          })),
        ),
      };
    },
  };
}

function removeAudioContextScript(): void {
  const host = window as unknown as Record<string, unknown>;
  delete host['AudioContext'];
  delete host['webkitAudioContext'];
  try {
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: undefined });
  } catch {
    // Non-configurable host property: deletion above is the best effort.
  }
  try {
    Object.defineProperty(window, 'webkitAudioContext', { configurable: true, value: undefined });
  } catch {
    // Non-configurable host property: deletion above is the best effort.
  }
}

export async function installAudioContextStub(page: Page): Promise<void> {
  await page.addInitScript(installAudioContextStubScript);
}

export async function installMissingAudioContext(page: Page): Promise<void> {
  await page.addInitScript(removeAudioContextScript);
}

export async function getAudioContextSnapshot(page: Page): Promise<AudioContextStubSnapshot> {
  return page.evaluate(() =>
    (
      window as unknown as { __audioContextStub: AudioContextStubApi }
    ).__audioContextStub.snapshot(),
  );
}

export interface BedRouteStub {
  readonly urls: string[];
}

export async function installBedRouteStub(
  page: Page,
  options?: { readonly abort?: boolean },
): Promise<BedRouteStub> {
  const urls: string[] = [];
  await page.route('**/audio/tortoise-and-hare/**', async (route) => {
    urls.push(route.request().url());
    if (options?.abort === true) {
      await route.abort('failed');
      return;
    }
    const pathname = new URL(route.request().url()).pathname;
    const name = pathname.split('/').pop() ?? 'bed.mp3';
    await route.fulfill({
      status: 200,
      contentType: 'audio/mpeg',
      body: `fake-bed:${name}`,
    });
  });
  return { urls };
}
