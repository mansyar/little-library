import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  PRECACHE_EXPECTED_ENTRIES,
  PRECACHE_MAX_TOTAL_BYTES,
  readRequiredPrecacheUrls,
  validatePrecachePolicy,
} from '../../vite.config.ts';
import { storyBook, storyPath } from './reader-fixtures';

const require = createRequire(import.meta.url);
const ERROR_COPY = 'Narration could not play right now. Tap Listen to try again.';

interface ProbeAudioRecord {
  src: string;
  playCalls: number;
  pauseCalls: number;
  playRejections: string[];
  currentTime: number;
  paused: boolean;
  ended: boolean;
  readyState: number;
  errorCode: number | null;
  events: string[];
}

interface ProbeFetchRecord {
  url: string;
  status: number;
  ok: boolean;
  error: string | null;
}

interface ProbeGainRecord {
  index: number;
  value: number;
  events: Array<{ kind: 'set' | 'ramp'; value: number; time: number }>;
}

interface ProbeSourceRecord {
  index: number;
  started: boolean;
  stopped: boolean;
  loop: boolean;
  duration: number;
}

interface PwaAudioProbe {
  audio: ProbeAudioRecord[];
  fetches: ProbeFetchRecord[];
  contextsCreated: number;
  decodes: Array<{ storageKey: string; duration: number; channels: number; sampleRate: number }>;
  decodeErrors: string[];
  gains: ProbeGainRecord[];
  sources: ProbeSourceRecord[];
  savedClip?: { cacheName: string; requestUrl: string; response: Response };
  refresh(): void;
}

type ProbeWindow = Window & { __pwaProbe?: PwaAudioProbe };

function offlineAudioProbeInit(): void {
  const probe: PwaAudioProbe = {
    audio: [],
    fetches: [],
    contextsCreated: 0,
    decodes: [],
    decodeErrors: [],
    gains: [],
    sources: [],
    refresh: () => {},
  };
  const audioRecords = new Map<HTMLMediaElement, ProbeAudioRecord>();
  const syncRecord = (element: HTMLMediaElement, record: ProbeAudioRecord): void => {
    record.src = element.currentSrc || element.src;
    record.currentTime = element.currentTime;
    record.paused = element.paused;
    record.ended = element.ended;
    record.readyState = element.readyState;
    record.errorCode = element.error?.code ?? null;
  };
  probe.refresh = (): void => {
    for (const [element, record] of audioRecords) {
      syncRecord(element, record);
    }
  };
  Object.defineProperty(window, '__pwaProbe', { configurable: true, value: probe });

  const nativeAudio = window.Audio;
  window.Audio = new Proxy(nativeAudio, {
    construct(target, args) {
      const element = Reflect.construct(target, args) as HTMLAudioElement;
      const record: ProbeAudioRecord = {
        src: element.src,
        playCalls: 0,
        pauseCalls: 0,
        playRejections: [],
        currentTime: 0,
        paused: true,
        ended: false,
        readyState: 0,
        errorCode: null,
        events: [],
      };
      audioRecords.set(element, record);
      probe.audio.push(record);
      for (const eventName of [
        'loadedmetadata',
        'canplay',
        'play',
        'playing',
        'pause',
        'ended',
        'error',
        'timeupdate',
      ]) {
        element.addEventListener(eventName, () => {
          if (eventName !== 'timeupdate' && !record.events.includes(eventName)) {
            record.events.push(eventName);
          }
          syncRecord(element, record);
        });
      }
      return element;
    },
  }) as typeof Audio;

  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...args) {
    const record = audioRecords.get(this);
    if (record !== undefined) {
      record.playCalls += 1;
      syncRecord(this, record);
    }
    const result = nativePlay.apply(this, args);
    if (record !== undefined) {
      void result.catch((error: unknown) => {
        record.playRejections.push(error instanceof Error ? error.name : String(error));
      });
    }
    return result;
  };
  const nativePause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function () {
    const record = audioRecords.get(this);
    if (record !== undefined) {
      record.pauseCalls += 1;
    }
    return nativePause.call(this);
  };

  const nativeFetch = window.fetch;
  window.fetch = async (input, init) => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const url = new URL(rawUrl, location.href).pathname;
    try {
      const response = await nativeFetch.call(window, input, init);
      probe.fetches.push({ url, status: response.status, ok: response.ok, error: null });
      return response;
    } catch (error) {
      probe.fetches.push({
        url,
        status: 0,
        ok: false,
        error: error instanceof Error ? error.name : String(error),
      });
      throw error;
    }
  };

  const NativeAudioContext = window.AudioContext;
  window.AudioContext = new Proxy(NativeAudioContext, {
    construct(target, args) {
      const context = Reflect.construct(target, args) as AudioContext;
      probe.contextsCreated += 1;
      const nativeCreateGain = context.createGain.bind(context);
      context.createGain = () => {
        const node = nativeCreateGain();
        const param = node.gain;
        const record: ProbeGainRecord = {
          index: probe.gains.length,
          value: param.value,
          events: [],
        };
        probe.gains.push(record);
        const wrapper = {
          get value() {
            record.value = param.value;
            return param.value;
          },
          set value(next: number) {
            param.value = next;
            record.value = next;
          },
          cancelScheduledValues(time: number) {
            param.cancelScheduledValues(time);
          },
          setValueAtTime(value: number, time: number) {
            record.events.push({ kind: 'set', value, time });
            record.value = value;
            param.setValueAtTime(value, time);
          },
          linearRampToValueAtTime(value: number, time: number) {
            record.events.push({ kind: 'ramp', value, time });
            record.value = value;
            param.linearRampToValueAtTime(value, time);
          },
        };
        Object.defineProperty(node, 'gain', { configurable: true, value: wrapper });
        return node;
      };
      const nativeCreateBufferSource = context.createBufferSource.bind(context);
      context.createBufferSource = () => {
        const source = nativeCreateBufferSource();
        const record: ProbeSourceRecord = {
          index: probe.sources.length,
          started: false,
          stopped: false,
          loop: source.loop,
          duration: 0,
        };
        probe.sources.push(record);
        const nativeStart = source.start.bind(source);
        source.start = (when?: number) => {
          record.started = true;
          record.loop = source.loop;
          record.duration = source.buffer?.duration ?? 0;
          return nativeStart(when);
        };
        const nativeStop = source.stop.bind(source);
        source.stop = (when?: number) => {
          record.stopped = true;
          return nativeStop(when);
        };
        return source;
      };
      const nativeDecode = context.decodeAudioData.bind(context);
      context.decodeAudioData = ((
        data: ArrayBuffer,
        successCallback?: DecodeSuccessCallback | null,
        errorCallback?: DecodeErrorCallback | null,
      ) => {
        const promise = nativeDecode(data, successCallback, errorCallback);
        void promise.then(
          (buffer) => {
            probe.decodes.push({
              storageKey: `${buffer.duration.toFixed(2)}:${buffer.numberOfChannels}:${buffer.sampleRate}`,
              duration: buffer.duration,
              channels: buffer.numberOfChannels,
              sampleRate: buffer.sampleRate,
            });
          },
          (error: unknown) => {
            probe.decodeErrors.push(error instanceof Error ? error.name : String(error));
          },
        );
        return promise;
      }) as typeof context.decodeAudioData;
      return context;
    },
  }) as typeof AudioContext;
}

async function readProbe(page: Page): Promise<PwaAudioProbe> {
  return page.evaluate(() => {
    const probe = (window as ProbeWindow).__pwaProbe;
    if (probe === undefined) {
      throw new Error('missing PWA audio probe');
    }
    probe.refresh();
    return {
      audio: probe.audio.map((entry) => ({
        ...entry,
        events: [...entry.events],
        playRejections: [...entry.playRejections],
      })),
      fetches: probe.fetches.map((entry) => ({ ...entry })),
      contextsCreated: probe.contextsCreated,
      decodes: probe.decodes.map((entry) => ({ ...entry })),
      decodeErrors: [...probe.decodeErrors],
      gains: probe.gains.map((entry) => ({
        index: entry.index,
        value: entry.value,
        events: entry.events.map((event) => ({ ...event })),
      })),
      sources: probe.sources.map((entry) => ({ ...entry })),
      refresh: () => {},
    };
  });
}

function lastRampTarget(gain: ProbeGainRecord | undefined): number | null {
  if (gain === undefined) {
    return null;
  }
  const ramps = gain.events.filter((event) => event.kind === 'ramp');
  const last = ramps.at(-1);
  return last === undefined ? null : last.value;
}

function near(actual: number | null, expected: number): boolean {
  return actual !== null && Math.abs(actual - expected) < 0.000001;
}

function pngDimensions(buffer: Buffer): { width: number; height: number } | undefined {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) {
    return undefined;
  }
  return { height: buffer.readUInt32BE(20), width: buffer.readUInt32BE(16) };
}

async function stopChild(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.killed) {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (process.platform === 'win32' && child.pid !== undefined) {
        spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      } else {
        child.kill('SIGKILL');
      }
      resolve();
    }, 5_000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill();
  });
}

test.describe('production PWA artifacts', () => {
  test('build emits a valid manifest, placeholder icons and a service worker', async () => {
    const manifestPath = join(process.cwd(), 'dist', 'manifest.webmanifest');
    expect(existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;
    expect(manifest.name).toBe('Little Library');
    expect(manifest.short_name).toBe('Little Library');
    expect(typeof manifest.description).toBe('string');
    expect(manifest.lang).toBe('en');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#a6432a');
    expect(manifest.background_color).toBe('#fbf3e4');

    const icons = manifest.icons as Array<Record<string, string>>;
    expect(Array.isArray(icons)).toBe(true);
    const expected = [
      { file: 'icon-192.png', height: 192, purpose: 'any', width: 192 },
      { file: 'icon-512.png', height: 512, purpose: 'any', width: 512 },
      { file: 'icon-maskable-512.png', height: 512, purpose: 'maskable', width: 512 },
    ];
    for (const icon of expected) {
      const entry = icons.find((candidate) => candidate.src === `icons/${icon.file}`);
      expect(entry).toBeDefined();
      expect(entry?.sizes).toBe(`${icon.width}x${icon.height}`);
      expect(entry?.type).toBe('image/png');
      expect(entry?.purpose).toBe(icon.purpose);
      const filePath = join(process.cwd(), 'dist', 'icons', icon.file);
      expect(existsSync(filePath)).toBe(true);
      const dimensions = pngDimensions(readFileSync(filePath));
      expect(dimensions).toEqual({ height: icon.height, width: icon.width });
    }

    const touchIconPath = join(process.cwd(), 'dist', 'icons', 'apple-touch-icon-180.png');
    expect(existsSync(touchIconPath)).toBe(true);
    expect(pngDimensions(readFileSync(touchIconPath))).toEqual({ height: 180, width: 180 });

    const swPath = join(process.cwd(), 'dist', 'sw.js');
    expect(existsSync(swPath)).toBe(true);
    const sw = readFileSync(swPath, 'utf8');
    expect(sw.length).toBeGreaterThan(100);
    const precacheUrls = [...sw.matchAll(/url:"([^"]+)"/g)].map((match) => match[1] ?? '');
    expect(precacheUrls.length).toBe(PRECACHE_EXPECTED_ENTRIES);
    expect(new Set(precacheUrls).size).toBe(precacheUrls.length);
    const expectedPainted = [
      'library',
      'cover',
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => `page-${pageNumber}`),
      'end',
    ].map((suffix) => `art/tortoise-and-hare/${suffix}.webp`);
    for (const paintedUrl of expectedPainted) {
      expect(precacheUrls).toContain(paintedUrl);
    }
    const expectedAudio = readRequiredPrecacheUrls(process.cwd()).filter((url) =>
      url.endsWith('.mp3'),
    );
    expect(expectedAudio).toHaveLength(45);
    for (const audioUrl of expectedAudio) {
      expect(precacheUrls).toContain(audioUrl);
    }
    expect(
      precacheUrls.filter((url) =>
        /\.(?:svg|wav|ogg|m4a|aac)$|\/(?:kits|audition|raw|review)\/|kit\.json|gallery|docs\/art/i.test(
          url,
        ),
      ),
    ).toEqual([]);
    const sizes = new Map<string, number>();
    let totalBytes = 0;
    for (const url of precacheUrls) {
      const filePath = join(process.cwd(), 'dist', ...url.split('/'));
      expect(existsSync(filePath), url).toBe(true);
      const bytes = readFileSync(filePath).byteLength;
      sizes.set(url, bytes);
      totalBytes += bytes;
    }
    expect(totalBytes).toBeGreaterThan(0);
    expect(totalBytes).toBeLessThanOrEqual(PRECACHE_MAX_TOTAL_BYTES);
    expect(
      validatePrecachePolicy({
        bytesByUrl: sizes,
        precacheUrls,
        requiredUrls: readRequiredPrecacheUrls(process.cwd()),
      }).errors,
    ).toEqual([]);
    const html = readFileSync(join(process.cwd(), 'dist', 'index.html'), 'utf8');
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('rel="icon"');
    expect(html).toMatch(
      /<link[^>]*rel="apple-touch-icon"[^>]*sizes="180x180"[^>]*href="\/icons\/apple-touch-icon-180\.png"[^>]*>/,
    );
    expect(html).not.toContain('registerSW.js');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);
    expect(html).not.toContain('data-production-scene-template');
  });
});

test.describe('preview service worker registration', () => {
  test.use({ serviceWorkers: 'allow' });

  test('registers the generated worker in Chromium and serves manifest assets', async ({
    page,
    browserName,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker registration automation is Chromium-only',
    );
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();

    const registration = await page.evaluate(async () => {
      const ready = await navigator.serviceWorker.ready;
      return {
        active: ready.active?.scriptURL ?? '',
        scope: ready.scope,
      };
    });
    expect(registration.active.endsWith('/sw.js')).toBe(true);
    expect(registration.scope).toBe(`${new URL(page.url()).origin}/`);

    const manifestResponse = await page.request.get('/manifest.webmanifest');
    expect(manifestResponse.status()).toBe(200);
    const manifest = (await manifestResponse.json()) as { icons: Array<{ src: string }> };
    for (const icon of manifest.icons) {
      const iconResponse = await page.request.get(`/${icon.src}`);
      expect(iconResponse.status()).toBe(200);
      expect(pngDimensions(await iconResponse.body())).toBeDefined();
    }
    const touchIconResponse = await page.request.get('/icons/apple-touch-icon-180.png');
    expect(touchIconResponse.status()).toBe(200);
    expect(pngDimensions(await touchIconResponse.body())).toEqual({ height: 180, width: 180 });
    expect(pageErrors).toEqual([]);

    await page.evaluate(async () => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((entry) => entry.unregister()));
    });
  });

  test('serves the library, all 11 painted deep links and page navigation offline from precache', async ({
    page,
    context,
    browserName,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker offline automation is Chromium-only',
    );
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    await context.setOffline(true);
    const paintedViews = [
      {
        label: 'library',
        path: '/',
        sceneKeys: ['tortoise-and-hare-library', 'tortoise-and-hare-cover'],
      },
      { label: 'cover', path: storyPath, sceneKeys: ['tortoise-and-hare-cover'] },
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((pageNumber) => ({
        label: `page ${pageNumber}`,
        path: `${storyPath}/page-${pageNumber}`,
        sceneKeys: [`tortoise-and-hare-page-${pageNumber}`],
      })),
      { label: 'end', path: `${storyPath}/end`, sceneKeys: ['tortoise-and-hare-end'] },
    ];

    for (const view of paintedViews) {
      const response = await page.goto(view.path);
      expect(response?.status(), view.label).toBe(200);
      expect(response?.fromServiceWorker(), view.label).toBe(true);
      await expect(page).toHaveURL((url) => url.pathname === view.path);
      await expect(page.getByRole('heading', { level: 1 }), view.label).toBeVisible();
      for (const sceneKey of view.sceneKeys) {
        const stage = page.locator(`[data-painted-stage="${sceneKey}"]`);
        await expect(stage, `${view.label} ${sceneKey}`).toBeVisible();
        const image = stage.locator('.painted-stage__image');
        await expect(image, `${view.label} ${sceneKey}`).toHaveCount(1);
        await expect
          .poll(
            () =>
              image.evaluate((node) =>
                node instanceof HTMLImageElement && node.complete ? node.naturalWidth : 0,
              ),
            { timeout: 10_000 },
          )
          .toBe(1600);
        await expect(stage.locator('[data-painted-fallback]'), view.label).toHaveCount(0);
      }
      await expect(page.locator('.production-scene-art')).toHaveCount(0);
      await expect(page.locator('[data-production-scene]')).toHaveCount(0);
      await expect(page.locator('.reader-stage-art')).toHaveCount(0);
    }

    await page.goto(`${storyPath}/page-4`);
    await expect(page).toHaveTitle(`${storyBook.title} · Page 4 of 8 · Little Library`);
    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-5`);
    await expect(page.getByText('Page 5 of 8', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Back', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-4`);
    await expect(page.getByText('Page 4 of 8', { exact: true })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('plays narration and ambience/music beds from precache with network disabled', async ({
    page,
    context,
    browserName,
  }) => {
    test.setTimeout(180_000);
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker offline audio automation is Chromium-only',
    );
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.addInitScript(offlineAudioProbeInit);

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });

    const cachedPaths = await page.evaluate(async () => {
      const paths = new Set<string>();
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          paths.add(new URL(request.url).pathname);
        }
      }
      return [...paths].toSorted();
    });
    expect(cachedPaths).toHaveLength(PRECACHE_EXPECTED_ENTRIES);
    expect(cachedPaths.filter((path) => path.endsWith('.mp3'))).toHaveLength(45);
    expect(
      cachedPaths.filter(
        (path) => path.startsWith('/art/tortoise-and-hare/') && path.endsWith('.webp'),
      ),
    ).toHaveLength(11);

    await context.setOffline(true);
    const coverResponse = await page.goto(storyPath);
    expect(coverResponse?.status()).toBe(200);
    expect(coverResponse?.fromServiceWorker()).toBe(true);

    const savedMissingClip = await page.evaluate(async () => {
      const targetPath = '/audio/tortoise-and-hare/cover-01.mp3';
      for (const name of await caches.keys()) {
        const cache = await caches.open(name);
        for (const request of await cache.keys()) {
          if (new URL(request.url).pathname !== targetPath) {
            continue;
          }
          const response = await cache.match(request);
          if (response === undefined) {
            continue;
          }
          const probe = (window as ProbeWindow).__pwaProbe;
          if (probe === undefined) {
            return false;
          }
          probe.savedClip = { cacheName: name, requestUrl: request.url, response };
          await cache.delete(request);
          return true;
        }
      }
      return false;
    });
    expect(savedMissingClip).toBe(true);

    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText(ERROR_COPY);
    await expect(
      page.getByRole('button', { name: 'Listen to this page', exact: true }),
    ).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Pause narration', exact: true })).toHaveCount(0);

    await page.evaluate(async () => {
      const probe = (window as ProbeWindow).__pwaProbe;
      if (probe?.savedClip === undefined) {
        return;
      }
      const cache = await caches.open(probe.savedClip.cacheName);
      await cache.put(probe.savedClip.requestUrl, probe.savedClip.response);
    });

    await page.getByRole('button', { name: 'Listen to this page', exact: true }).click();
    await expect(page.getByRole('status')).toHaveCount(0);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const narration = probe.audio.find((entry) =>
            entry.src.endsWith('/audio/tortoise-and-hare/cover-01.mp3'),
          );
          return (
            narration !== undefined &&
            narration.playCalls > 0 &&
            narration.errorCode === null &&
            (narration.currentTime > 0.01 ||
              narration.ended ||
              narration.events.includes('playing'))
          );
        },
        { message: 'cover narration plays from precache', timeout: 15_000 },
      )
      .toBe(true);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const fetched = new Set(
            probe.fetches
              .filter((entry) => entry.ok && entry.status === 200)
              .map((entry) => entry.url),
          );
          return (
            fetched.has('/audio/tortoise-and-hare/ambience/morning-meadow.mp3') &&
            fetched.has('/audio/tortoise-and-hare/music/morning-melody.mp3') &&
            probe.decodes.length >= 2 &&
            probe.decodeErrors.length === 0 &&
            probe.sources.filter((source) => source.started && source.duration > 0).length >= 2
          );
        },
        { message: 'cover beds decode and start from precache', timeout: 15_000 },
      )
      .toBe(true);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          return (
            near(lastRampTarget(probe.gains[0]), 0.075) &&
            near(lastRampTarget(probe.gains[1]), 0.1125)
          );
        },
        { message: 'beds duck under narration', timeout: 10_000 },
      )
      .toBe(true);

    await page.getByRole('button', { name: 'Pause narration', exact: true }).click();
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const narration = probe.audio.find((entry) =>
            entry.src.endsWith('/audio/tortoise-and-hare/cover-01.mp3'),
          );
          return (
            narration !== undefined &&
            narration.paused &&
            near(lastRampTarget(probe.gains[0]), 0.3) &&
            near(lastRampTarget(probe.gains[1]), 0.45)
          );
        },
        { message: 'pausing narration restores bed levels', timeout: 10_000 },
      )
      .toBe(true);
    const beforeSoundOff = await readProbe(page);
    expect(
      beforeSoundOff.sources.filter((source) => source.started && !source.stopped).length,
    ).toBeGreaterThanOrEqual(2);

    await page.getByRole('button', { name: 'Sound On', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sound Off', exact: true })).toBeVisible();
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          return probe.sources.filter((source) => source.started).every((source) => source.stopped);
        },
        { message: 'Sound off stops beds', timeout: 10_000 },
      )
      .toBe(true);
    expect(
      JSON.parse(
        (await page.evaluate(() => localStorage.getItem('little-library.reader.sound'))) ?? 'null',
      ),
    ).toEqual({ version: 1, enabled: false });

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sound Off', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Listen to this page', exact: true }),
    ).toBeDisabled();
    const silentProbe = await readProbe(page);
    expect(silentProbe.contextsCreated).toBe(0);
    expect(silentProbe.audio.filter((entry) => entry.playCalls > 0)).toEqual([]);

    await page.getByRole('button', { name: 'Sound Off', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sound On', exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Listen to this page', exact: true }),
    ).toBeEnabled();
    expect(
      JSON.parse(
        (await page.evaluate(() => localStorage.getItem('little-library.reader.sound'))) ?? 'null',
      ),
    ).toEqual({ version: 1, enabled: true });
    const unmutedProbe = await readProbe(page);
    expect(unmutedProbe.contextsCreated).toBe(0);
    expect(unmutedProbe.audio.filter((entry) => entry.playCalls > 0)).toEqual([]);

    await page.getByRole('link', { name: 'Start story', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-1`);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const narration = probe.audio.find((entry) =>
            entry.src.endsWith('/audio/tortoise-and-hare/page-1-01.mp3'),
          );
          return (
            narration !== undefined &&
            narration.playCalls > 0 &&
            narration.errorCode === null &&
            (narration.currentTime > 0.01 ||
              narration.ended ||
              narration.events.includes('playing'))
          );
        },
        { message: 'page-1 narration plays offline after Start story', timeout: 15_000 },
      )
      .toBe(true);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const fetched = new Set(
            probe.fetches
              .filter((entry) => entry.ok && entry.status === 200)
              .map((entry) => entry.url),
          );
          return (
            fetched.has('/audio/tortoise-and-hare/ambience/morning-meadow.mp3') &&
            fetched.has('/audio/tortoise-and-hare/music/morning-melody.mp3') &&
            probe.decodes.length >= 2 &&
            probe.decodeErrors.length === 0 &&
            probe.sources.filter((source) => source.started && source.duration > 0).length >= 2
          );
        },
        { message: 'page-1 beds load and start offline', timeout: 15_000 },
      )
      .toBe(true);

    await page.getByRole('link', { name: 'Next', exact: true }).click();
    await expect(page).toHaveURL((url) => url.pathname === `${storyPath}/page-2`);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const narration = probe.audio.find((entry) =>
            entry.src.endsWith('/audio/tortoise-and-hare/page-2-01.mp3'),
          );
          return (
            narration !== undefined &&
            narration.playCalls > 0 &&
            narration.errorCode === null &&
            (narration.currentTime > 0.01 ||
              narration.ended ||
              narration.events.includes('playing'))
          );
        },
        { message: 'page-2 narration plays offline after navigation', timeout: 15_000 },
      )
      .toBe(true);
    await expect
      .poll(
        async () => {
          const probe = await readProbe(page);
          const fetched = new Set(
            probe.fetches
              .filter((entry) => entry.ok && entry.status === 200)
              .map((entry) => entry.url),
          );
          return (
            fetched.has('/audio/tortoise-and-hare/ambience/playful-woodland.mp3') &&
            fetched.has('/audio/tortoise-and-hare/music/playful-pluck.mp3') &&
            probe.decodes.length >= 4 &&
            probe.decodeErrors.length === 0 &&
            probe.sources.filter((source) => source.started && source.duration > 0).length >= 4
          );
        },
        { message: 'page-2 beds load and start offline', timeout: 15_000 },
      )
      .toBe(true);

    expect(pageErrors).toEqual([]);
  });
});

test.describe('dev server service worker isolation', () => {
  test.use({ serviceWorkers: 'allow' });

  test('does not register a service worker in dev', async ({ page, browserName }) => {
    test.setTimeout(120_000);
    test.skip(
      browserName !== 'chromium',
      'Playwright service-worker dev-isolation automation is Chromium-only',
    );
    const devHost = '127.0.0.1';
    const devPort = 5176;
    const devUrl = `http://${devHost}:${devPort}`;
    const vitePackage = require.resolve('vite/package.json');
    const viteBin = join(dirname(vitePackage), 'bin', 'vite.js');
    const child = spawn(
      process.execPath,
      [viteBin, '--host', devHost, '--port', String(devPort), '--strictPort'],
      { cwd: process.cwd(), env: { ...process.env, BROWSER: 'none' }, stdio: 'ignore' },
    );

    try {
      const deadline = Date.now() + 90_000;
      let ready = false;
      while (Date.now() < deadline) {
        if (child.exitCode !== null) {
          break;
        }
        try {
          const response = await fetch(devUrl, { signal: AbortSignal.timeout(1_000) });
          if (response.ok) {
            ready = true;
            break;
          }
        } catch {
          // Server is still starting.
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      expect(ready).toBe(true);

      const requestedUrls: string[] = [];
      page.on('request', (request) => requestedUrls.push(request.url()));
      await page.goto(devUrl);
      await expect(page.getByRole('heading', { level: 1, name: 'Little Library' })).toBeVisible();
      await page.waitForTimeout(500);

      const state = await page.evaluate(async () => ({
        html: document.documentElement.outerHTML,
        manifestLinks: document.querySelectorAll('link[rel="manifest"]').length,
        registrations: (await navigator.serviceWorker.getRegistrations()).length,
        serviceWorkerSupported: 'serviceWorker' in navigator,
      }));
      expect(state.serviceWorkerSupported).toBe(true);
      expect(state.registrations).toBe(0);
      expect(state.manifestLinks).toBe(0);
      expect(state.html).not.toContain('registerSW');
      expect(requestedUrls.some((url) => /\/(?:sw|registerSW)\.js(?:\?|$)/.test(url))).toBe(false);
    } finally {
      await stopChild(child);
    }
  });
});
