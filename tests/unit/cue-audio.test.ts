import { afterEach, describe, expect, it, vi } from 'vitest';
import type { VisibilityDocument } from '../../src/lib/motion/index.ts';
import {
  CUE_MOTIFS,
  HOTSPOT_PAGE_IDS,
  createCueAudioEngine,
  createHotspotController,
  getCueMotif,
} from '../../src/lib/reader/index.ts';
import type {
  CueAudioBufferLike,
  CueAudioContextLike,
  CueAudioNodeLike,
  CueAudioParamLike,
  CueAudioTimers,
  CueBiquadFilterLike,
  CueBufferSourceLike,
  CueGainLike,
  CueOscillatorLike,
} from '../../src/lib/reader/index.ts';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

class FakeParam implements CueAudioParamLike {
  value: number;
  readonly events: Array<{ kind: 'set' | 'ramp' | 'expRamp'; value: number; time: number }> = [];

  constructor(value = 0) {
    this.value = value;
  }

  setValueAtTime(value: number, startTime: number): void {
    this.events.push({ kind: 'set', value, time: startTime });
    this.value = value;
  }

  linearRampToValueAtTime(value: number, endTime: number): void {
    this.events.push({ kind: 'ramp', value, time: endTime });
    this.value = value;
  }

  exponentialRampToValueAtTime(value: number, endTime: number): void {
    this.events.push({ kind: 'expRamp', value, time: endTime });
    this.value = value;
  }
}

class FakeBuffer implements CueAudioBufferLike {
  readonly channelData: Float32Array;
  readonly length: number;

  constructor(length: number) {
    this.length = length;
    this.channelData = new Float32Array(length);
  }

  getChannelData(): Float32Array {
    return this.channelData;
  }
}

class FakeBufferSource implements CueBufferSourceLike {
  buffer: CueAudioBufferLike | null = null;
  loop = false;
  readonly connected: unknown[] = [];
  readonly startCalls: Array<number | undefined> = [];
  readonly stopCalls: Array<number | undefined> = [];
  disconnectCalls = 0;

  connect(destination: unknown): unknown {
    this.connected.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnectCalls += 1;
  }

  start(when?: number): void {
    this.startCalls.push(when);
  }

  stop(when?: number): void {
    this.stopCalls.push(when);
  }
}

class FakeFilter implements CueBiquadFilterLike {
  type = '';
  readonly frequency = new FakeParam();
  readonly connected: unknown[] = [];
  disconnectCalls = 0;

  connect(destination: unknown): unknown {
    this.connected.push(destination);
    return destination;
  }

  disconnect(): void {
    this.disconnectCalls += 1;
  }
}

class FakeOscillator implements CueOscillatorLike {
  type = 'sine';
  readonly frequency = new FakeParam();
  readonly connected: unknown[] = [];
  readonly startCalls: Array<number | undefined> = [];
  readonly stopCalls: Array<number | undefined> = [];
  disconnectCalls = 0;
  throwOnStart = false;
  throwOnStop = false;
  throwOnDisconnect = false;

  connect(destination: unknown): unknown {
    this.connected.push(destination);
    return destination;
  }

  disconnect(): void {
    if (this.throwOnDisconnect) {
      throw new Error('oscillator disconnect failed');
    }
    this.disconnectCalls += 1;
  }

  start(when?: number): void {
    if (this.throwOnStart) {
      throw new Error('oscillator start failed');
    }
    this.startCalls.push(when);
  }

  stop(when?: number): void {
    if (this.throwOnStop) {
      throw new Error('oscillator stop failed');
    }
    this.stopCalls.push(when);
  }
}

class FakeGain implements CueGainLike {
  readonly gain = new FakeParam();
  readonly connected: unknown[] = [];
  disconnectCalls = 0;
  throwOnDisconnect = false;

  connect(destination: unknown): unknown {
    this.connected.push(destination);
    return destination;
  }

  disconnect(): void {
    if (this.throwOnDisconnect) {
      throw new Error('gain disconnect failed');
    }
    this.disconnectCalls += 1;
  }
}

type ResumeBehavior = 'resolve' | 'reject' | 'throw' | 'sync' | 'manual' | 'absent';
type CloseBehavior = 'resolve' | 'reject' | 'throw' | 'absent';

interface FakeContextOptions {
  state?: string;
  currentTime?: number;
  resumeBehavior?: ResumeBehavior;
  closeBehavior?: CloseBehavior;
  failOscillatorAt?: number | null;
  failGainAt?: number | null;
  failBufferSourceAt?: number | null;
  oscillatorSetup?: (index: number, oscillator: FakeOscillator) => void;
  gainSetup?: (index: number, gain: FakeGain) => void;
}

class FakeAudioContext implements CueAudioContextLike {
  state: string;
  currentTime: number;
  readonly destination: CueAudioNodeLike = { disconnect() {} };
  readonly oscillators: FakeOscillator[] = [];
  readonly gains: FakeGain[] = [];
  readonly bufferSources: FakeBufferSource[] = [];
  readonly filters: FakeFilter[] = [];
  readonly buffers: FakeBuffer[] = [];
  readonly bufferCreations: Array<{ length: number; sampleRate: number; channels: number }> = [];
  readonly sampleRate = 44100;
  readonly resumeDeferred: Array<{ resolve: () => void; reject: (reason: Error) => void }> = [];
  readonly closeDeferred: Array<{ resolve: () => void; reject: (reason: Error) => void }> = [];
  resumeCalls = 0;
  closeCalls = 0;
  private readonly resumeBehavior: ResumeBehavior;
  private readonly closeBehavior: CloseBehavior;
  private readonly failOscillatorAt: number | null;
  private readonly failGainAt: number | null;
  private readonly failBufferSourceAt: number | null;
  private readonly oscillatorSetup: ((index: number, oscillator: FakeOscillator) => void) | null;
  private readonly gainSetup: ((index: number, gain: FakeGain) => void) | null;

  constructor(options: FakeContextOptions = {}) {
    this.state = options.state ?? 'running';
    this.currentTime = options.currentTime ?? 0;
    this.resumeBehavior = options.resumeBehavior ?? 'resolve';
    this.closeBehavior = options.closeBehavior ?? 'resolve';
    this.failOscillatorAt = options.failOscillatorAt ?? null;
    this.failGainAt = options.failGainAt ?? null;
    this.failBufferSourceAt = options.failBufferSourceAt ?? null;
    this.oscillatorSetup = options.oscillatorSetup ?? null;
    this.gainSetup = options.gainSetup ?? null;
    if (this.resumeBehavior === 'absent') {
      Object.defineProperty(this, 'resume', { value: undefined, configurable: true });
    }
    if (this.closeBehavior === 'absent') {
      Object.defineProperty(this, 'close', { value: undefined, configurable: true });
    }
  }

  resume(): Promise<void> | void {
    this.resumeCalls += 1;
    if (this.resumeBehavior === 'throw') {
      throw new Error('resume failed');
    }
    if (this.resumeBehavior === 'reject') {
      return Promise.reject(new Error('resume rejected'));
    }
    if (this.resumeBehavior === 'sync') {
      this.state = 'running';
      return;
    }
    if (this.resumeBehavior === 'manual') {
      return new Promise<void>((resolve, reject) => {
        this.resumeDeferred.push({ resolve, reject });
      });
    }
    this.state = 'running';
    return Promise.resolve();
  }

  createOscillator(): CueOscillatorLike {
    const index = this.oscillators.length;
    if (this.failOscillatorAt === index) {
      throw new Error('createOscillator failed');
    }
    const oscillator = new FakeOscillator();
    this.oscillators.push(oscillator);
    this.oscillatorSetup?.(index, oscillator);
    return oscillator;
  }

  createGain(): CueGainLike {
    const index = this.gains.length;
    if (this.failGainAt === index) {
      throw new Error('createGain failed');
    }
    const gain = new FakeGain();
    this.gains.push(gain);
    this.gainSetup?.(index, gain);
    return gain;
  }

  createBuffer(length: number, sampleRate: number, channels: number): CueAudioBufferLike {
    this.bufferCreations.push({ length, sampleRate, channels });
    const buffer = new FakeBuffer(length);
    this.buffers.push(buffer);
    return buffer;
  }

  createBufferSource(): CueBufferSourceLike {
    const index = this.bufferSources.length;
    if (this.failBufferSourceAt === index) {
      throw new Error('createBufferSource failed');
    }
    const source = new FakeBufferSource();
    this.bufferSources.push(source);
    return source;
  }

  createBiquadFilter(): CueBiquadFilterLike {
    const filter = new FakeFilter();
    this.filters.push(filter);
    return filter;
  }

  close(): Promise<void> | void {
    this.closeCalls += 1;
    if (this.closeBehavior === 'throw') {
      throw new Error('close failed');
    }
    if (this.closeBehavior === 'reject') {
      return Promise.reject(new Error('close rejected'));
    }
    return Promise.resolve();
  }
}

interface FakeTimerEntry {
  readonly id: number;
  readonly callback: () => void;
  readonly delayMs: number;
  cleared: boolean;
}

function createFakeTimers() {
  let nextId = 1;
  const scheduled: FakeTimerEntry[] = [];
  const timers: CueAudioTimers = {
    setTimeout(callback, delayMs) {
      const entry: FakeTimerEntry = { id: nextId, callback, delayMs, cleared: false };
      nextId += 1;
      scheduled.push(entry);
      return entry.id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout(handle) {
      const id = Number(handle);
      const entry = scheduled.find((item) => item.id === id);
      if (entry !== undefined) {
        entry.cleared = true;
      }
    },
  };

  function pending(): FakeTimerEntry[] {
    return scheduled.filter((entry) => !entry.cleared);
  }

  function runNext(): boolean {
    const entry = pending()[0];
    if (entry === undefined) {
      return false;
    }
    entry.cleared = true;
    entry.callback();
    return true;
  }

  function runAll(): void {
    while (runNext()) {
      // Drain every pending timeout in schedule order.
    }
  }

  return { timers, scheduled, pending, runNext, runAll };
}

function firePendingTimer(fakeTimers: ReturnType<typeof createFakeTimers>, delayMs: number): void {
  const entry = fakeTimers.pending().find((item) => item.delayMs === delayMs);
  if (entry === undefined) {
    throw new Error(`Missing pending timer with delay ${delayMs}`);
  }
  entry.cleared = true;
  entry.callback();
}

function createFakeVisibilityDocument() {
  let hidden = false;
  const listeners = new Set<() => void>();
  const doc: VisibilityDocument = {
    get hidden() {
      return hidden;
    },
    get visibilityState() {
      return hidden ? 'hidden' : 'visible';
    },
    addEventListener(_type, listener) {
      listeners.add(listener);
    },
    removeEventListener(_type, listener) {
      listeners.delete(listener);
    },
  };
  return {
    doc,
    setHidden(next: boolean) {
      hidden = next;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function ThrowingDefaultContext(): never {
  throw new Error('AudioContext constructor failed');
}

describe('synthesized cue motifs', () => {
  it('defines a distinct gentle motif for each story page and none for cover/end', () => {
    expect(Object.keys(CUE_MOTIFS)).toEqual([...HOTSPOT_PAGE_IDS]);
    const signatures = new Set<string>();

    for (const pageId of HOTSPOT_PAGE_IDS) {
      const motif = getCueMotif(pageId);
      if (motif === null) {
        throw new Error(`Missing motif for ${pageId}`);
      }
      expect(motif.pageId).toBe(pageId);
      expect(['sine', 'triangle']).toContain(motif.waveform);
      expect(motif.notes.length).toBeGreaterThan(0);
      expect(motif.envelope.attackMs).toBeGreaterThan(0);
      expect(motif.envelope.releaseMs).toBeGreaterThan(0);

      let maxEndMs = 0;
      for (const note of motif.notes) {
        expect(note.frequencyHz).toBeGreaterThanOrEqual(200);
        expect(note.frequencyHz).toBeLessThanOrEqual(2100);
        const endFrequencyHz = note.endFrequencyHz ?? note.frequencyHz;
        expect(endFrequencyHz).toBeGreaterThanOrEqual(200);
        expect(endFrequencyHz).toBeLessThanOrEqual(2100);
        expect(note.startOffsetMs).toBeGreaterThanOrEqual(0);
        expect(note.durationMs).toBeGreaterThan(motif.envelope.attackMs + motif.envelope.releaseMs);
        expect(note.gain).toBeGreaterThan(0);
        expect(note.gain).toBeLessThanOrEqual(0.05);
        maxEndMs = Math.max(maxEndMs, note.startOffsetMs + note.durationMs);
      }
      const noiseGain = motif.noise?.gain ?? 0;
      expect(noiseGain).toBeGreaterThanOrEqual(0);
      expect(noiseGain).toBeLessThanOrEqual(0.03);
      expect(motif.noise?.durationMs ?? 0).toBeGreaterThanOrEqual(0);
      expect(motif.noise?.filterFrequencyHz ?? 0).toBeGreaterThanOrEqual(0);
      if (motif.noise !== undefined) {
        maxEndMs = Math.max(maxEndMs, motif.noise.startOffsetMs + motif.noise.durationMs);
      }
      expect(maxEndMs).toBeLessThanOrEqual(800);
      expect(maxEndMs).toBeGreaterThan(0);
      const signature = `${motif.waveform}:${motif.notes
        .map(
          (note) =>
            `${note.frequencyHz}->${note.endFrequencyHz ?? ''}@${note.startOffsetMs}+${note.durationMs}`,
        )
        .join(
          ',',
        )}:${motif.noise === undefined ? '' : `${motif.noise.filterFrequencyHz}Hz/${motif.noise.durationMs}ms/${motif.noise.gain}`}`;
      signatures.add(signature);
    }

    expect(signatures.size).toBe(8);

    // Enrichment gestures: page-1 flicks glide, page-2 tweets rise, and only
    // the two rustle motifs carry a noise swish.
    const pageOne = getCueMotif('page-1');
    const pageTwo = getCueMotif('page-2');
    if (pageOne === null || pageTwo === null) {
      throw new Error('Missing enriched motifs');
    }
    expect(pageOne.notes.every((note) => note.endFrequencyHz !== undefined)).toBe(true);
    expect(pageTwo.notes).toHaveLength(3);
    expect(
      pageTwo.notes.every(
        (note) => note.endFrequencyHz !== undefined && note.endFrequencyHz > note.frequencyHz,
      ),
    ).toBe(true);
    for (const pageId of HOTSPOT_PAGE_IDS) {
      const motif = getCueMotif(pageId);
      const hasNoise = pageId === 'page-3' || pageId === 'page-4';
      expect(motif?.noise !== undefined).toBe(hasNoise);
    }

    expect(getCueMotif('cover')).toBeNull();
    expect(getCueMotif('end')).toBeNull();
    expect(getCueMotif('page-9')).toBeNull();
    expect(getCueMotif(null)).toBeNull();
    expect(getCueMotif(42)).toBeNull();
  });
});

describe('synthesized cue audio adapter', () => {
  it('schedules a filtered noise swish under the page-3 rustle notes', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext({ state: 'running', currentTime: 10 });
    const engine = createCueAudioEngine({
      createAudioContext: () => context,
      timers: fakeTimers.timers,
    });

    expect(engine.play('page-3')).toBe(true);
    expect(context.oscillators).toHaveLength(2);
    expect(context.bufferSources).toHaveLength(1);
    expect(context.bufferCreations).toEqual([{ length: 14995, sampleRate: 44100, channels: 1 }]);
    const buffer = context.buffers[0];
    const source = context.bufferSources[0];
    const filter = context.filters[0];
    const noiseGain = context.gains[2];
    if (
      buffer === undefined ||
      source === undefined ||
      filter === undefined ||
      noiseGain === undefined
    ) {
      throw new Error('Missing noise voice');
    }
    expect(source.buffer).toBe(buffer);
    expect([...buffer.channelData].some((sample) => sample !== 0)).toBe(true);
    expect(filter.type).toBe('bandpass');
    expect(filter.frequency.events).toEqual([{ kind: 'set', value: 3500, time: 10.01 }]);
    expect(source.connected).toEqual([filter]);
    expect(filter.connected).toEqual([noiseGain]);
    expect(noiseGain.connected).toEqual([context.destination]);
    expect(noiseGain.gain.events).toContainEqual(
      expect.objectContaining({ kind: 'ramp', value: 0.018 }),
    );
    expect(source.startCalls).toEqual([10.01]);
    expect(source.stopCalls).toEqual([10.35]);
    expect(fakeTimers.pending()[0]?.delayMs).toBe(370);

    engine.stop();
    expect(source.stopCalls).toHaveLength(2);
    expect(source.disconnectCalls).toBe(1);
    expect(noiseGain.disconnectCalls).toBe(1);
    expect(filter.disconnectCalls).toBe(1);
  });

  it('plays rustle notes alone when the context has no buffer support', () => {
    const oscillators: FakeOscillator[] = [];
    const gains: FakeGain[] = [];
    const minimalContext: CueAudioContextLike = {
      state: 'running',
      currentTime: 3,
      destination: { disconnect() {} },
      createOscillator() {
        const oscillator = new FakeOscillator();
        oscillators.push(oscillator);
        return oscillator;
      },
      createGain() {
        const gain = new FakeGain();
        gains.push(gain);
        return gain;
      },
    };
    const engine = createCueAudioEngine({ createAudioContext: () => minimalContext });

    expect(engine.play('page-4')).toBe(true);
    expect(oscillators).toHaveLength(2);
    expect(gains).toHaveLength(2);
  });

  it('fails silently and releases voices when noise scheduling throws', () => {
    const context = new FakeAudioContext({
      state: 'running',
      currentTime: 10,
      failBufferSourceAt: 0,
    });
    const engine = createCueAudioEngine({ createAudioContext: () => context });

    expect(engine.play('page-3')).toBe(false);
    expect(context.oscillators).toHaveLength(2);
    for (const oscillator of context.oscillators) {
      expect(oscillator.disconnectCalls).toBe(1);
    }
    for (const gain of context.gains) {
      expect(gain.disconnectCalls).toBe(1);
    }
  });

  it('prefers a shared context and never closes it on dispose', () => {
    const shared = new FakeAudioContext({ state: 'running', currentTime: 5 });
    const owned = new FakeAudioContext({ state: 'running', currentTime: 5 });
    let factoryCalls = 0;
    const engine = createCueAudioEngine({
      createAudioContext: () => {
        factoryCalls += 1;
        return owned;
      },
      getSharedAudioContext: () => shared,
    });

    expect(engine.play('page-1')).toBe(true);
    expect(factoryCalls).toBe(0);
    expect(shared.oscillators).toHaveLength(2);
    expect(owned.oscillators).toHaveLength(0);

    engine.dispose();
    expect(shared.closeCalls).toBe(0);
    expect(engine.play('page-1')).toBe(false);
  });

  it('falls back to the factory when the shared getter returns null or throws', () => {
    const firstOwned = new FakeAudioContext({ state: 'running', currentTime: 5 });
    const first = createCueAudioEngine({
      createAudioContext: () => firstOwned,
      getSharedAudioContext: () => null,
    });
    expect(first.play('page-1')).toBe(true);
    expect(firstOwned.oscillators).toHaveLength(2);
    first.dispose();
    expect(firstOwned.closeCalls).toBe(1);

    const secondOwned = new FakeAudioContext({ state: 'running', currentTime: 5 });
    const second = createCueAudioEngine({
      createAudioContext: () => secondOwned,
      getSharedAudioContext: () => {
        throw new Error('no shared context yet');
      },
    });
    expect(second.play('page-1')).toBe(true);
    expect(secondOwned.oscillators).toHaveLength(2);
    second.dispose();
    expect(secondOwned.closeCalls).toBe(1);
  });

  it('switches from a factory context to a shared context once available', () => {
    const factory = new FakeAudioContext({ state: 'running', currentTime: 5 });
    const shared = new FakeAudioContext({ state: 'running', currentTime: 5 });
    let sharedContext: FakeAudioContext | null = null;
    const engine = createCueAudioEngine({
      createAudioContext: () => factory,
      getSharedAudioContext: () => sharedContext,
    });

    expect(engine.play('page-1')).toBe(true);
    expect(factory.oscillators).toHaveLength(2);
    expect(shared.oscillators).toHaveLength(0);

    sharedContext = shared;
    expect(engine.play('page-1')).toBe(true);
    expect(shared.oscillators).toHaveLength(2);
    expect(factory.oscillators).toHaveLength(2);

    engine.dispose();
    expect(shared.closeCalls).toBe(0);
  });

  it('setMuted(true) stops the cue and setMuted(false) never restarts it', () => {
    const context = new FakeAudioContext({ state: 'running', currentTime: 10 });
    const engine = createCueAudioEngine({ createAudioContext: () => context });

    expect(engine.play('page-1')).toBe(true);
    engine.setMuted(true);
    for (const oscillator of context.oscillators) {
      expect(oscillator.disconnectCalls).toBe(1);
    }
    engine.setMuted(false);
    expect(context.oscillators).toHaveLength(2);

    expect(engine.play('page-1')).toBe(true);
    expect(context.oscillators).toHaveLength(4);
  });

  it('is lazy until play, schedules a page motif and reuses the context', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext({ state: 'running', currentTime: 10 });
    let factoryCalls = 0;
    const engine = createCueAudioEngine({
      createAudioContext: () => {
        factoryCalls += 1;
        return context;
      },
      timers: fakeTimers.timers,
    });

    expect(factoryCalls).toBe(0);
    expect(engine.play('cover')).toBe(false);
    expect(factoryCalls).toBe(0);

    expect(engine.play('page-1')).toBe(true);
    expect(factoryCalls).toBe(1);

    const motif = CUE_MOTIFS['page-1'];
    expect(context.oscillators).toHaveLength(motif.notes.length);
    expect(context.gains).toHaveLength(motif.notes.length);

    let maxEndMs = 0;
    for (const [index, note] of motif.notes.entries()) {
      const oscillator = context.oscillators[index];
      const gain = context.gains[index];
      if (oscillator === undefined || gain === undefined) {
        throw new Error(`Missing voice ${index}`);
      }
      const startTime = 10 + note.startOffsetMs / 1000;
      const endTime = startTime + note.durationMs / 1000;
      const attackEnd = Math.min(
        startTime + motif.envelope.attackMs / 1000,
        startTime + (endTime - startTime) / 2,
      );
      const releaseStart = Math.max(attackEnd, endTime - motif.envelope.releaseMs / 1000);

      expect(oscillator.type).toBe(motif.waveform);
      expect(oscillator.connected).toEqual([gain]);
      expect(gain.connected).toEqual([context.destination]);
      expect(oscillator.frequency.events).toEqual([
        { kind: 'set', value: note.frequencyHz, time: startTime },
        { kind: 'expRamp', value: note.endFrequencyHz, time: endTime },
      ]);
      expect(oscillator.startCalls).toEqual([startTime]);
      expect(oscillator.stopCalls).toEqual([endTime]);
      expect(gain.gain.events).toEqual([
        { kind: 'set', value: 0, time: startTime },
        { kind: 'ramp', value: note.gain, time: attackEnd },
        { kind: 'set', value: note.gain, time: releaseStart },
        { kind: 'ramp', value: 0, time: endTime },
      ]);
      maxEndMs = Math.max(maxEndMs, note.startOffsetMs + note.durationMs);
    }

    expect(fakeTimers.scheduled).toHaveLength(1);
    expect(fakeTimers.pending()[0]?.delayMs).toBe(maxEndMs);

    expect(engine.play('page-2')).toBe(true);
    expect(factoryCalls).toBe(1);
    const pageOneVoices = motif.notes.length;
    for (const oscillator of context.oscillators.slice(0, pageOneVoices)) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.stopCalls[1]).toBeUndefined();
      expect(oscillator.disconnectCalls).toBe(1);
    }
    for (const gain of context.gains.slice(0, pageOneVoices)) {
      expect(gain.disconnectCalls).toBe(1);
    }
    expect(fakeTimers.scheduled).toHaveLength(2);
    expect(fakeTimers.scheduled[0]?.cleared).toBe(true);
    expect(fakeTimers.pending()).toHaveLength(1);
    expect(context.oscillators).toHaveLength(
      motif.notes.length + CUE_MOTIFS['page-2'].notes.length,
    );

    fakeTimers.runAll();
    expect(fakeTimers.pending()).toHaveLength(0);
    for (const oscillator of context.oscillators.slice(pageOneVoices)) {
      // Natural completion disconnects without scheduling an extra stop call.
      expect(oscillator.stopCalls).toHaveLength(1);
      expect(oscillator.disconnectCalls).toBe(1);
    }

    // Playback works again after natural cleanup and still reuses the context.
    expect(engine.play('page-3')).toBe(true);
    expect(factoryCalls).toBe(1);
    engine.dispose();
  });

  it('rapid repeats cancel previous voices and timers without overlap or queueing', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext();
    const engine = createCueAudioEngine({
      createAudioContext: () => context,
      timers: fakeTimers.timers,
    });

    expect(engine.play('page-1')).toBe(true);
    const pageOneCount = CUE_MOTIFS['page-1'].notes.length;
    expect(engine.play('page-2')).toBe(true);
    const pageTwoEnd = pageOneCount + CUE_MOTIFS['page-2'].notes.length;
    expect(engine.play('page-3')).toBe(true);

    expect(fakeTimers.scheduled).toHaveLength(3);
    expect(fakeTimers.scheduled.map((entry) => entry.cleared)).toEqual([true, true, false]);
    expect(fakeTimers.pending()).toHaveLength(1);
    expect(context.oscillators).toHaveLength(pageTwoEnd + CUE_MOTIFS['page-3'].notes.length);

    for (const oscillator of context.oscillators.slice(0, pageTwoEnd)) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.stopCalls[1]).toBeUndefined();
      expect(oscillator.disconnectCalls).toBe(1);
    }
    for (const oscillator of context.oscillators.slice(pageTwoEnd)) {
      expect(oscillator.stopCalls).toHaveLength(1);
      expect(oscillator.disconnectCalls).toBe(0);
    }

    fakeTimers.runAll();
    expect(fakeTimers.pending()).toHaveLength(0);
    for (const oscillator of context.oscillators.slice(pageTwoEnd)) {
      expect(oscillator.stopCalls).toHaveLength(1);
      expect(oscillator.disconnectCalls).toBe(1);
    }
  });

  it('stop cancels scheduled voices and timers, stays safe before play and allows replay', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext();
    const engine = createCueAudioEngine({
      createAudioContext: () => context,
      timers: fakeTimers.timers,
    });

    expect(() => engine.stop()).not.toThrow();
    expect(fakeTimers.scheduled).toHaveLength(0);

    expect(engine.play('page-1')).toBe(true);
    engine.stop();
    expect(fakeTimers.pending()).toHaveLength(0);
    for (const oscillator of context.oscillators) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.disconnectCalls).toBe(1);
    }
    expect(() => engine.stop()).not.toThrow();
    expect(context.closeCalls).toBe(0);

    expect(engine.play('page-2')).toBe(true);
    expect(fakeTimers.pending()).toHaveLength(1);
    expect(context.closeCalls).toBe(0);
    fakeTimers.runAll();
    expect(fakeTimers.pending()).toHaveLength(0);
  });

  it('dispose stops active voices, closes the context once and ignores later plays', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext({ state: 'running' });
    let factoryCalls = 0;
    const engine = createCueAudioEngine({
      createAudioContext: () => {
        factoryCalls += 1;
        return context;
      },
      timers: fakeTimers.timers,
    });

    expect(engine.play('page-1')).toBe(true);
    engine.dispose();
    expect(fakeTimers.pending()).toHaveLength(0);
    for (const oscillator of context.oscillators) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.disconnectCalls).toBe(1);
    }
    expect(context.closeCalls).toBe(1);
    expect(engine.play('page-2')).toBe(false);
    expect(factoryCalls).toBe(1);
    expect(() => engine.stop()).not.toThrow();
    engine.dispose();
    expect(context.closeCalls).toBe(1);

    // Disposing before any play never creates a context.
    let untouchedFactoryCalls = 0;
    const untouched = createCueAudioEngine({
      createAudioContext: () => {
        untouchedFactoryCalls += 1;
        return new FakeAudioContext();
      },
      timers: fakeTimers.timers,
    });
    expect(() => untouched.dispose()).not.toThrow();
    expect(untouchedFactoryCalls).toBe(0);
    expect(untouched.play('page-1')).toBe(false);
  });

  it('keeps dispose silent when close is absent, rejects or throws', async () => {
    const fakeTimers = createFakeTimers();
    const absent = new FakeAudioContext({ closeBehavior: 'absent' });
    const absentEngine = createCueAudioEngine({
      createAudioContext: () => absent,
      timers: fakeTimers.timers,
    });
    expect(absentEngine.play('page-1')).toBe(true);
    expect(() => absentEngine.dispose()).not.toThrow();
    expect(absent.closeCalls).toBe(0);

    const rejecting = new FakeAudioContext({ closeBehavior: 'reject' });
    const rejectingEngine = createCueAudioEngine({
      createAudioContext: () => rejecting,
      timers: fakeTimers.timers,
    });
    expect(rejectingEngine.play('page-1')).toBe(true);
    expect(() => rejectingEngine.dispose()).not.toThrow();
    await flushMicrotasks();
    expect(rejecting.closeCalls).toBe(1);

    const throwing = new FakeAudioContext({ closeBehavior: 'throw' });
    const throwingEngine = createCueAudioEngine({
      createAudioContext: () => throwing,
      timers: fakeTimers.timers,
    });
    expect(throwingEngine.play('page-1')).toBe(true);
    expect(() => throwingEngine.dispose()).not.toThrow();
    expect(throwing.closeCalls).toBe(1);
  });

  it('handles natural cleanup timer and stop failures silently', () => {
    const fakeTimers = createFakeTimers();
    const failingStopContext = new FakeAudioContext({
      oscillatorSetup: (_index, oscillator) => {
        oscillator.throwOnDisconnect = true;
      },
      gainSetup: (_index, gain) => {
        gain.throwOnDisconnect = true;
      },
    });
    const engine = createCueAudioEngine({
      createAudioContext: () => failingStopContext,
      timers: fakeTimers.timers,
    });
    expect(engine.play('page-1')).toBe(true);
    for (const oscillator of failingStopContext.oscillators) {
      oscillator.throwOnStop = true;
    }
    expect(() => engine.stop()).not.toThrow();
    expect(failingStopContext.oscillators.length).toBe(CUE_MOTIFS['page-1'].notes.length);

    // clearTimeout failures are swallowed while stopping.
    const failingClearTimers: CueAudioTimers = {
      setTimeout(callback, delayMs) {
        return fakeTimers.timers.setTimeout(callback, delayMs);
      },
      clearTimeout() {
        throw new Error('clearTimeout failed');
      },
    };
    const clearContext = new FakeAudioContext();
    const clearEngine = createCueAudioEngine({
      createAudioContext: () => clearContext,
      timers: failingClearTimers,
    });
    expect(clearEngine.play('page-1')).toBe(true);
    expect(() => clearEngine.stop()).not.toThrow();
  });

  it('handles missing, throwing and rejected audio factories and closed or partial contexts', async () => {
    const fakeTimers = createFakeTimers();
    const missingEngine = createCueAudioEngine({
      createAudioContext: () => null,
      timers: fakeTimers.timers,
    });
    expect(missingEngine.play('page-1')).toBe(false);
    expect(fakeTimers.scheduled).toHaveLength(0);

    const undefinedEngine = createCueAudioEngine({
      createAudioContext: () => undefined as unknown as CueAudioContextLike | null,
      timers: fakeTimers.timers,
    });
    expect(undefinedEngine.play('page-1')).toBe(false);

    let throwingCalls = 0;
    const throwingEngine = createCueAudioEngine({
      createAudioContext: () => {
        throwingCalls += 1;
        throw new Error('factory failed');
      },
      timers: fakeTimers.timers,
    });
    expect(throwingEngine.play('page-1')).toBe(false);
    expect(throwingCalls).toBe(1);

    const closedContext = new FakeAudioContext({ state: 'closed' });
    const closedEngine = createCueAudioEngine({
      createAudioContext: () => closedContext,
      timers: fakeTimers.timers,
    });
    expect(closedEngine.play('page-1')).toBe(false);
    expect(closedContext.oscillators).toHaveLength(0);

    const missingCreatorsContext: CueAudioContextLike = {
      state: 'running',
      currentTime: 0,
      destination: {},
    };
    const missingCreatorsEngine = createCueAudioEngine({
      createAudioContext: () => missingCreatorsContext,
      timers: fakeTimers.timers,
    });
    expect(missingCreatorsEngine.play('page-1')).toBe(false);

    // Missing resume on a suspended context stays silent.
    const noResumeContext = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'absent',
    });
    const noResumeEngine = createCueAudioEngine({
      createAudioContext: () => noResumeContext,
      timers: fakeTimers.timers,
    });
    expect(noResumeEngine.play('page-1')).toBe(false);
    expect(noResumeContext.oscillators).toHaveLength(0);

    // A factory may return null again on a later attempt without caching a context.
    let retryCount = 0;
    const retryEngine = createCueAudioEngine({
      createAudioContext: () => {
        retryCount += 1;
        return null;
      },
      timers: fakeTimers.timers,
    });
    expect(retryEngine.play('page-1')).toBe(false);
    expect(retryEngine.play('page-1')).toBe(false);
    expect(retryCount).toBe(2);

    // Rejected resume is handled asynchronously without scheduling anything.
    const rejectingResume = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'reject',
    });
    const rejectingResumeEngine = createCueAudioEngine({
      createAudioContext: () => rejectingResume,
      timers: fakeTimers.timers,
    });
    expect(rejectingResumeEngine.play('page-1')).toBe(true);
    await flushMicrotasks();
    expect(rejectingResume.resumeCalls).toBe(1);
    expect(rejectingResume.oscillators).toHaveLength(0);
    expect(fakeTimers.scheduled).toHaveLength(0);

    // Synchronous resume throw is silent.
    const throwingResume = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'throw',
    });
    const throwingResumeEngine = createCueAudioEngine({
      createAudioContext: () => throwingResume,
      timers: fakeTimers.timers,
    });
    expect(throwingResumeEngine.play('page-1')).toBe(false);
    expect(throwingResume.oscillators).toHaveLength(0);
  });

  it('resumes suspended contexts, including synchronous resume, and guards pending resume against stop', async () => {
    const fakeTimers = createFakeTimers();
    const resolvingContext = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'resolve',
    });
    const resolvingEngine = createCueAudioEngine({
      createAudioContext: () => resolvingContext,
      timers: fakeTimers.timers,
    });
    expect(resolvingEngine.play('page-1')).toBe(true);
    expect(resolvingContext.oscillators).toHaveLength(0);
    await flushMicrotasks();
    expect(resolvingContext.resumeCalls).toBe(1);
    expect(resolvingContext.oscillators).toHaveLength(CUE_MOTIFS['page-1'].notes.length);
    expect(fakeTimers.pending()).toHaveLength(1);
    resolvingEngine.dispose();

    const syncContext = new FakeAudioContext({ state: 'suspended', resumeBehavior: 'sync' });
    const syncEngine = createCueAudioEngine({
      createAudioContext: () => syncContext,
      timers: fakeTimers.timers,
    });
    expect(syncEngine.play('page-2')).toBe(true);
    expect(syncContext.oscillators).toHaveLength(CUE_MOTIFS['page-2'].notes.length);
    expect(fakeTimers.pending()).toHaveLength(1);
    syncEngine.dispose();

    // Pending resume from a repeated play is ignored after the generation changes.
    const manualContext = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'manual',
    });
    const manualEngine = createCueAudioEngine({
      createAudioContext: () => manualContext,
      timers: fakeTimers.timers,
    });
    expect(manualEngine.play('page-1')).toBe(true);
    expect(manualEngine.play('page-2')).toBe(true);
    expect(manualContext.resumeDeferred).toHaveLength(2);
    manualContext.resumeDeferred[0]?.resolve();
    await flushMicrotasks();
    expect(manualContext.oscillators).toHaveLength(0);
    manualContext.resumeDeferred[1]?.resolve();
    await flushMicrotasks();
    expect(manualContext.oscillators).toHaveLength(CUE_MOTIFS['page-2'].notes.length);
    expect(fakeTimers.pending()).toHaveLength(1);
    manualEngine.dispose();

    // Stop while a resume is pending leaves no scheduled voices; rejection is also silent.
    const stoppedContext = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'manual',
    });
    const stoppedEngine = createCueAudioEngine({
      createAudioContext: () => stoppedContext,
      timers: fakeTimers.timers,
    });
    expect(stoppedEngine.play('page-3')).toBe(true);
    stoppedEngine.stop();
    stoppedContext.resumeDeferred[0]?.resolve();
    await flushMicrotasks();
    expect(stoppedContext.oscillators).toHaveLength(0);
    expect(fakeTimers.pending()).toHaveLength(0);

    const rejectedLater = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'manual',
    });
    const rejectedLaterEngine = createCueAudioEngine({
      createAudioContext: () => rejectedLater,
      timers: fakeTimers.timers,
    });
    expect(rejectedLaterEngine.play('page-4')).toBe(true);
    rejectedLater.resumeDeferred[0]?.reject(new Error('resume rejected later'));
    await flushMicrotasks();
    expect(rejectedLater.oscillators).toHaveLength(0);
    expect(fakeTimers.pending()).toHaveLength(0);

    // A context that closes while resume is pending never schedules voices.
    const closingContext = new FakeAudioContext({
      state: 'suspended',
      resumeBehavior: 'manual',
    });
    const closingEngine = createCueAudioEngine({
      createAudioContext: () => closingContext,
      timers: fakeTimers.timers,
    });
    expect(closingEngine.play('page-5')).toBe(true);
    closingContext.state = 'closed';
    closingContext.resumeDeferred[0]?.resolve();
    await flushMicrotasks();
    expect(closingContext.oscillators).toHaveLength(0);
    expect(fakeTimers.pending()).toHaveLength(0);
  });

  it('cleans up partial node creation and start failures without throwing', () => {
    const fakeTimers = createFakeTimers();

    const oscillatorFail = new FakeAudioContext({ failOscillatorAt: 0 });
    const oscillatorFailEngine = createCueAudioEngine({
      createAudioContext: () => oscillatorFail,
      timers: fakeTimers.timers,
    });
    expect(oscillatorFailEngine.play('page-1')).toBe(false);
    expect(oscillatorFail.oscillators).toHaveLength(0);
    expect(fakeTimers.scheduled).toHaveLength(0);

    const gainFail = new FakeAudioContext({ failGainAt: 0 });
    const gainFailEngine = createCueAudioEngine({
      createAudioContext: () => gainFail,
      timers: fakeTimers.timers,
    });
    expect(gainFailEngine.play('page-1')).toBe(false);
    expect(gainFail.oscillators).toHaveLength(1);
    expect(gainFail.oscillators[0]?.disconnectCalls).toBe(1);
    expect(gainFail.oscillators[0]?.stopCalls).toHaveLength(1);
    expect(fakeTimers.scheduled).toHaveLength(0);

    const startFail = new FakeAudioContext({
      oscillatorSetup: (index, oscillator) => {
        if (index === 1) {
          oscillator.throwOnStart = true;
        }
      },
    });
    const startFailEngine = createCueAudioEngine({
      createAudioContext: () => startFail,
      timers: fakeTimers.timers,
    });
    expect(startFailEngine.play('page-1')).toBe(false);
    expect(startFail.oscillators).toHaveLength(2);
    for (const oscillator of startFail.oscillators) {
      expect(oscillator.disconnectCalls).toBe(1);
      expect(oscillator.stopCalls.length).toBeGreaterThanOrEqual(1);
    }
    expect(startFail.gains).toHaveLength(2);
    for (const gain of startFail.gains) {
      expect(gain.disconnectCalls).toBe(1);
    }
    expect(fakeTimers.scheduled).toHaveLength(0);

    // Timer scheduling failures stop created voices and do not leak them.
    const timerFailContext = new FakeAudioContext();
    const timerFailEngine = createCueAudioEngine({
      createAudioContext: () => timerFailContext,
      timers: {
        setTimeout() {
          throw new Error('timer failed');
        },
        clearTimeout() {},
      },
    });
    expect(timerFailEngine.play('page-2')).toBe(false);
    for (const oscillator of timerFailContext.oscillators) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.disconnectCalls).toBe(1);
    }
    expect(timerFailEngine.play('page-2')).toBe(false);
  });

  it('uses a finite fallback start time and handles invalid page ids without creating a context', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext({ currentTime: Number.NaN });
    let factoryCalls = 0;
    const engine = createCueAudioEngine({
      createAudioContext: () => {
        factoryCalls += 1;
        return context;
      },
      timers: fakeTimers.timers,
    });

    expect(engine.play('not-a-page')).toBe(false);
    expect(factoryCalls).toBe(0);
    expect(engine.play('page-1')).toBe(true);
    expect(context.oscillators[0]?.startCalls).toEqual([0]);
    engine.dispose();

    // Dispose on a minimal context without close is safe.
    const minimalContext: CueAudioContextLike = {
      state: 'running',
      currentTime: 0,
      destination: {},
      createOscillator: () => new FakeOscillator(),
      createGain: () => new FakeGain(),
    };
    const minimalEngine = createCueAudioEngine({
      createAudioContext: () => minimalContext,
      timers: fakeTimers.timers,
    });
    expect(minimalEngine.play('page-1')).toBe(true);
    expect(() => minimalEngine.dispose()).not.toThrow();
  });

  it('finishes a full calm cue on its own timer after the controller settles', () => {
    const fakeTimers = createFakeTimers();
    const context = new FakeAudioContext();
    const engine = createCueAudioEngine({
      createAudioContext: () => context,
      timers: fakeTimers.timers,
    });
    const controller = createHotspotController({
      audio: engine,
      timers: fakeTimers.timers,
      document: null,
      initialCalm: true,
    });

    expect(controller.activate('page-3')).toBe(true);
    expect(fakeTimers.pending().map((entry) => entry.delayMs)).toEqual([370, 140]);
    expect(context.oscillators).toHaveLength(2);
    expect(
      context.oscillators.every(
        (oscillator) =>
          oscillator.stopCalls.length === 1 && typeof oscillator.stopCalls[0] === 'number',
      ),
    ).toBe(true);

    // The calm visual settle timer only clears the response, not the cue.
    const settle = fakeTimers.pending().find((entry) => entry.delayMs === 140);
    expect(settle).toBeDefined();
    if (settle === undefined) return;
    settle.cleared = true;
    settle.callback();

    expect(controller.getSnapshot()).toMatchObject({ active: false, calm: true });
    expect(fakeTimers.pending().map((entry) => entry.delayMs)).toEqual([370]);
    expect(context.oscillators.every((oscillator) => oscillator.stopCalls.length === 1)).toBe(true);
    expect(context.oscillators.every((oscillator) => oscillator.disconnectCalls === 0)).toBe(true);

    // The cue cleanup timer disconnects voices without a cancel stop.
    fakeTimers.runAll();
    expect(fakeTimers.pending()).toHaveLength(0);
    expect(context.oscillators.every((oscillator) => oscillator.stopCalls.length === 1)).toBe(true);
    expect(context.oscillators.every((oscillator) => oscillator.disconnectCalls === 1)).toBe(true);
    expect(context.gains.every((gain) => gain.disconnectCalls === 1)).toBe(true);
  });

  it('clears the calm cue cleanup timer and cancels voices on hidden, reset, page, calm and repeat after settle', () => {
    function setupTail(options: { withDocument?: boolean } = {}) {
      const fakeTimers = createFakeTimers();
      const context = new FakeAudioContext();
      const engine = createCueAudioEngine({
        createAudioContext: () => context,
        timers: fakeTimers.timers,
      });
      const visibility = options.withDocument === true ? createFakeVisibilityDocument() : null;
      const controller = createHotspotController({
        audio: engine,
        timers: fakeTimers.timers,
        document: visibility?.doc ?? null,
        initialCalm: true,
      });
      expect(controller.activate('page-3')).toBe(true);
      expect(
        fakeTimers
          .pending()
          .map((entry) => entry.delayMs)
          .sort((a, b) => a - b),
      ).toEqual([140, 370]);
      firePendingTimer(fakeTimers, 140);
      expect(controller.getSnapshot()).toMatchObject({ active: false, calm: true });
      expect(fakeTimers.pending().map((entry) => entry.delayMs)).toEqual([370]);
      expect(
        context.oscillators.every(
          (oscillator) => oscillator.stopCalls.length === 1 && oscillator.disconnectCalls === 0,
        ),
      ).toBe(true);
      return { fakeTimers, context, controller, visibility };
    }

    // Hidden cancels the still-sounding tail and leaves no stale cleanup timer.
    const hiddenSetup = setupTail({ withDocument: true });
    hiddenSetup.visibility?.setHidden(true);
    expect(hiddenSetup.fakeTimers.pending()).toHaveLength(0);
    expect(
      hiddenSetup.context.oscillators.every((oscillator) => oscillator.stopCalls.length === 2),
    ).toBe(true);
    expect(
      hiddenSetup.context.oscillators.every((oscillator) => oscillator.disconnectCalls === 1),
    ).toBe(true);
    hiddenSetup.fakeTimers.runAll();
    expect(
      hiddenSetup.context.oscillators.every((oscillator) => oscillator.disconnectCalls === 1),
    ).toBe(true);
    hiddenSetup.controller.dispose();

    // Reset cancels the tail and allows a clean replay.
    const resetSetup = setupTail();
    resetSetup.controller.reset();
    expect(resetSetup.fakeTimers.pending()).toHaveLength(0);
    expect(
      resetSetup.context.oscillators.every((oscillator) => oscillator.stopCalls.length === 2),
    ).toBe(true);
    expect(resetSetup.controller.activate('page-3')).toBe(true);
    expect(
      resetSetup.fakeTimers
        .pending()
        .map((entry) => entry.delayMs)
        .sort((a, b) => a - b),
    ).toEqual([140, 370]);
    resetSetup.controller.dispose();

    // Page changes cancel the tail and clear its cleanup timer.
    const pageSetup = setupTail();
    pageSetup.controller.setPage('page-4');
    expect(pageSetup.fakeTimers.pending()).toHaveLength(0);
    expect(
      pageSetup.context.oscillators.every((oscillator) => oscillator.stopCalls.length === 2),
    ).toBe(true);
    expect(pageSetup.controller.getSnapshot()).toMatchObject({ pageId: 'page-4', active: false });
    pageSetup.controller.dispose();

    // Calm toggles cancel the tail without replaying.
    const calmSetup = setupTail();
    calmSetup.controller.setCalm(false);
    expect(calmSetup.fakeTimers.pending()).toHaveLength(0);
    expect(
      calmSetup.context.oscillators.every((oscillator) => oscillator.stopCalls.length === 2),
    ).toBe(true);
    expect(calmSetup.controller.getSnapshot()).toMatchObject({ calm: false, active: false });
    expect(calmSetup.context.oscillators).toHaveLength(CUE_MOTIFS['page-3'].notes.length);
    calmSetup.controller.dispose();

    // Repeat activation cancels the old tail and starts a fresh overlap-free motif.
    const repeatSetup = setupTail();
    const firstVoices = repeatSetup.context.oscillators.length;
    expect(repeatSetup.controller.activate('page-3')).toBe(true);
    const voices = repeatSetup.context.oscillators;
    expect(voices).toHaveLength(firstVoices * 2);
    for (const oscillator of voices.slice(0, firstVoices)) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.disconnectCalls).toBe(1);
    }
    for (const oscillator of voices.slice(firstVoices)) {
      expect(oscillator.stopCalls).toHaveLength(1);
      expect(oscillator.disconnectCalls).toBe(0);
    }
    expect(
      repeatSetup.fakeTimers
        .pending()
        .map((entry) => entry.delayMs)
        .sort((a, b) => a - b),
    ).toEqual([140, 370]);
    firePendingTimer(repeatSetup.fakeTimers, 140);
    repeatSetup.fakeTimers.runAll();
    for (const oscillator of voices.slice(0, firstVoices)) {
      expect(oscillator.stopCalls).toHaveLength(2);
      expect(oscillator.disconnectCalls).toBe(1);
    }
    for (const oscillator of voices.slice(firstVoices)) {
      expect(oscillator.disconnectCalls).toBe(1);
    }
    repeatSetup.controller.dispose();
  });

  it('is SSR-safe with the default factory and default timers', () => {
    vi.stubGlobal('AudioContext', undefined);
    const missingDefault = createCueAudioEngine({
      timers: createFakeTimers().timers,
    });
    expect(missingDefault.play('page-1')).toBe(false);
    expect(() => missingDefault.dispose()).not.toThrow();

    vi.stubGlobal('AudioContext', ThrowingDefaultContext);
    const throwingDefault = createCueAudioEngine({
      timers: createFakeTimers().timers,
    });
    expect(throwingDefault.play('page-1')).toBe(false);

    let constructed = 0;
    class TrackedContext extends FakeAudioContext {
      constructor() {
        super();
        constructed += 1;
      }
    }
    vi.stubGlobal('AudioContext', TrackedContext);
    const workingDefault = createCueAudioEngine({
      timers: createFakeTimers().timers,
    });
    expect(constructed).toBe(0);
    expect(workingDefault.play('page-1')).toBe(true);
    expect(constructed).toBe(1);
    workingDefault.dispose();

    // Default timers are lazy and cleared on stop.
    vi.useFakeTimers();
    const timedContext = new FakeAudioContext();
    const timedEngine = createCueAudioEngine({
      createAudioContext: () => timedContext,
    });
    expect(timedEngine.play('page-1')).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    expect(timedEngine.play('page-2')).toBe(true);
    expect(vi.getTimerCount()).toBe(1);
    timedEngine.stop();
    expect(vi.getTimerCount()).toBe(0);
    timedEngine.dispose();
  });
});
