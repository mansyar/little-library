import type {
  GrownUpsContent,
  LicenceLedgerCategory,
  NarrationDisclosure,
  PrivacyNote,
  StoryCreditEntry,
  StoryCreditManifest,
  StoryCreditSection,
} from './types.ts';

export const NARRATION_DISCLOSURE: NarrationDisclosure = {
  heading: 'How the stories are read aloud',
  summary:
    'The voice you hear is computer-generated speech, not a recording of a person. ' +
    'The narration was made locally with Kokoro text-to-speech before this app was built. ' +
    'The app itself does not generate speech and does not contact a speech service.',
  voice: 'af_heart',
  voiceStatus: 'Provisional voice — human listening approval is still pending',
  modelId: 'hexgrad/Kokoro-82M',
  modelVersion: 'v1.0',
  modelRevision: 'f3ff3571791e39611d31c381e3a41a3af07b4987',
  modelRuntime: 'kokoro-onnx 0.6.1 / onnxruntime 1.32.0',
  modelLicence: 'Apache-2.0',
  isSynthetic: true,
  generatedLocally: true,
  humanRecording: false,
  facts: [
    { label: 'Kind of voice', value: 'Synthetic, computer-generated speech' },
    { label: 'Voice', value: 'af_heart (provisional)' },
    { label: 'Voice approval', value: 'Human listening approval is still pending' },
    { label: 'Model', value: 'Kokoro-82M (hexgrad/Kokoro-82M)' },
    { label: 'Model version', value: 'v1.0' },
    { label: 'Model licence', value: 'Apache-2.0' },
    { label: 'Where it was made', value: 'Generated locally, before the app was built' },
    {
      label: 'App behaviour',
      value: 'The app plays finished clips and does not generate speech at runtime',
    },
  ],
};

export const PRIVACY_NOTE: PrivacyNote = {
  heading: 'Privacy',
  summary:
    'Little Library is a self-contained storybook. It does not collect personal data, ' +
    'and it makes no third-party calls at runtime.',
  statements: [
    'No accounts — nothing to sign up for.',
    'No ads.',
    'No tracking or analytics.',
    'No third-party runtime calls: fonts, pictures and narration are bundled with the app or served with it.',
    'No server-side data collection: the app has no backend that stores anything about you.',
  ],
  storageIntro:
    'Your browser keeps a few small settings on this device so the library remembers you between visits:',
  storageEntries: [
    {
      storageKey: 'little-library.reader.progress',
      purpose: 'Your place in each story, so you can pick up where you left off',
    },
    {
      storageKey: 'little-library.reader.sound',
      purpose: 'Whether Sound is on or off',
    },
    {
      storageKey: 'little-library.motion.calm.v1',
      purpose: 'Whether Calm mode is on or off',
    },
  ],
  clearingNote:
    "Clearing this site's data in your browser removes these settings. It also resets your place in stories and your Sound and Calm mode choices.",
};

export const LICENCE_LEDGER: readonly LicenceLedgerCategory[] = [
  {
    id: 'app-code',
    title: 'App code',
    summary: 'The Little Library application itself.',
    entries: [
      {
        id: 'app-code',
        name: 'Little Library application code',
        scope: 'Application code',
        licence: 'MIT',
        provenance: 'Copyright (c) 2026 mansyar',
        distributionStatus: 'Bundled with the app',
      },
    ],
  },
  {
    id: 'runtime-dependencies',
    title: 'Bundled runtime libraries',
    summary: 'Libraries that run in your browser as part of this app.',
    entries: [
      {
        id: 'runtime-motion',
        name: 'Motion',
        version: '15.0.3',
        scope: 'Runtime dependency',
        licence: 'MIT',
        provenance: 'Motion B.V.',
        distributionStatus: 'Bundled with the app',
      },
      {
        id: 'runtime-svelte',
        name: 'Svelte',
        version: '5.61.1',
        scope: 'Runtime dependency',
        licence: 'MIT',
        provenance: 'Svelte runtime, imported as part of the app bundle',
        distributionStatus: 'Bundled with the app',
      },
      {
        id: 'runtime-zod',
        name: 'Zod',
        version: '4.6.7',
        scope: 'Runtime dependency',
        licence: 'MIT',
        provenance: 'Used in the app to validate story, art and narration manifests',
        distributionStatus: 'Bundled with the app',
      },
    ],
  },
  {
    id: 'fonts',
    title: 'Fonts',
    summary: 'The typefaces bundled with the app. Their licence texts ship with the font files.',
    entries: [
      {
        id: 'font-andika',
        name: 'Andika',
        scope: 'Bundled font — weights 400 and 700',
        licence: 'SIL Open Font License 1.1',
        provenance: 'SIL International (Andika)',
        distributionStatus: 'Bundled with the app',
        notes: 'Licence text is kept with the bundled font files.',
      },
      {
        id: 'font-fredoka',
        name: 'Fredoka',
        scope: 'Bundled font — weights 500 and 600',
        licence: 'SIL Open Font License 1.1',
        provenance: 'The Fredoka Project Authors',
        distributionStatus: 'Bundled with the app',
        notes: 'Licence text is kept with the bundled font files.',
      },
    ],
  },
  {
    id: 'story-art',
    title: 'Stories and artwork',
    summary: 'How each story text and its pictures came to be.',
    entries: [
      {
        id: 'story-art',
        name: 'Story text',
        scope: 'Bundled story text',
        licence: 'Original Little Library adaptation based on a public-domain fable',
        provenance:
          'Each story credit above names its source. The story text is original material made for Little Library.',
        distributionStatus: 'Shipped as a story asset',
      },
      {
        id: 'story-art-illustrations',
        name: 'Story illustrations',
        scope: 'Bundled painted illustration assets',
        licence: 'Original Little Library content generated with AI at build time',
        provenance:
          'AI-generated at build time: Antigravity image-generator (Nano Banana Gemini image model) for the approved Story Page 3 and Story Page 7 anchors; local Qwen-Image 2.1 GGUF via ComfyUI for the recomposed Cover and remaining views. No runtime AI calls.',
        distributionStatus: 'Shipped as a story asset',
        notes:
          'The app only loads optimised WebP derivatives; model weights stayed on the local build machine and are not bundled. Human final-art approval was granted at the merge gate on 2026-12-21.',
      },
    ],
  },
  {
    id: 'narration',
    title: 'Narration and audio',
    summary: 'How the read-aloud voice and its clips were made.',
    entries: [
      {
        id: 'narration-model',
        name: 'Kokoro-82M model',
        version: 'v1.0',
        scope: 'Speech model used locally to generate narration',
        licence: 'Apache-2.0',
        provenance: 'hexgrad/Kokoro-82M (revision f3ff3571791e39611d31c381e3a41a3af07b4987)',
        distributionStatus: 'Local only — not redistributed',
        notes:
          'The model weights stayed on the local build machine and are not bundled with the app.',
      },
      {
        id: 'narration-clips',
        name: 'Generated narration clips',
        scope: 'Bundled story audio',
        licence: 'Generated locally with the Apache-2.0 Kokoro model',
        provenance:
          'Sentence clips generated locally from the validated story text with the provisional af_heart voice.',
        distributionStatus: 'Shipped as a story asset',
      },
    ],
  },
  {
    id: 'local-only-build-tools',
    title: 'Local-only build tools',
    summary:
      'Tools used on the build machine to make the narration. They are not part of the app and are not redistributed with it.',
    entries: [
      {
        id: 'tool-kokoro-onnx',
        name: 'kokoro-onnx',
        version: '0.6.1',
        scope: 'Local narration generation only',
        licence: 'MIT',
        provenance: 'Runs the Kokoro model locally while narration is generated',
        distributionStatus: 'Local only — not redistributed',
      },
      {
        id: 'tool-onnxruntime',
        name: 'onnxruntime',
        version: '1.32.0',
        scope: 'Local narration generation only',
        licence: 'MIT',
        provenance: 'Inference runtime used locally by kokoro-onnx',
        distributionStatus: 'Local only — not redistributed',
      },
      {
        id: 'tool-ffmpeg',
        name: 'ffmpeg / ffprobe',
        version: '8.1.1',
        scope: 'Local audio preparation only',
        licence: 'GPLv3',
        provenance: 'Used locally to encode and check the narration clips',
        distributionStatus: 'Local only — not redistributed',
      },
      {
        id: 'tool-phonemizer',
        name: 'phonemizer',
        version: '3.6.0',
        scope: 'Local narration generation only',
        licence: 'GPLv3+',
        provenance: 'Local text-to-phoneme step when narration is generated',
        distributionStatus: 'Local only — not redistributed',
        notes:
          'The phonemizer itself is GPLv3+; generated audio files are not derived from its code.',
      },
      {
        id: 'tool-espeak-ng',
        name: 'eSpeak NG',
        version: '0.2.4 (espeakng-loader)',
        scope: 'Local narration generation only',
        licence: 'GPLv3',
        provenance: 'Loaded locally via espeakng-loader for the phonemizer backend',
        distributionStatus: 'Local only — not redistributed',
      },
    ],
  },
];

export function deriveStoryCredits(
  manifests: readonly StoryCreditManifest[],
): readonly StoryCreditEntry[] {
  return manifests.map((manifest) => ({
    id: manifest.id,
    title: manifest.title,
    subtitle: manifest.subtitle,
    credit: manifest.credit,
    sourceFable: manifest.source?.fable,
    sourceAttribution: manifest.source?.attribution,
    sourceNotes: manifest.source?.notes,
    publicDomain: manifest.source?.publicDomain ?? null,
  }));
}

export function buildStoryCreditSection(
  manifests: readonly StoryCreditManifest[],
): StoryCreditSection {
  return {
    heading: 'Story credits',
    emptyMessage: 'No stories are on the shelf yet, so there are no story credits to show.',
    credits: deriveStoryCredits(manifests),
  };
}

export function buildGrownUpsContent(manifests: readonly StoryCreditManifest[]): GrownUpsContent {
  return {
    storyCredits: buildStoryCreditSection(manifests),
    narration: NARRATION_DISCLOSURE,
    privacy: PRIVACY_NOTE,
    licenceLedger: LICENCE_LEDGER,
  };
}
