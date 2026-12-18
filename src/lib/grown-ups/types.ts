export type LicenceLedgerCategoryId =
  | 'app-code'
  | 'runtime-dependencies'
  | 'fonts'
  | 'story-art'
  | 'narration'
  | 'local-only-build-tools';

export const LICENCE_LEDGER_CATEGORY_IDS: readonly LicenceLedgerCategoryId[] = [
  'app-code',
  'runtime-dependencies',
  'fonts',
  'story-art',
  'narration',
  'local-only-build-tools',
];

export type DistributionStatus =
  | 'Bundled with the app'
  | 'Shipped as a story asset'
  | 'Local only — not redistributed';

export interface LicenceLedgerEntry {
  readonly id: string;
  readonly name: string;
  readonly version?: string;
  readonly scope: string;
  readonly licence: string;
  readonly provenance: string;
  readonly distributionStatus: DistributionStatus;
  readonly notes?: string;
}

export interface LicenceLedgerCategory {
  readonly id: LicenceLedgerCategoryId;
  readonly title: string;
  readonly summary?: string;
  readonly entries: readonly LicenceLedgerEntry[];
}

/**
 * The fields of a validated story manifest that a story credit needs.
 * Structurally compatible with `BookManifest` from `src/lib/book`, so a
 * call site can pass `LibraryStory.manifest` directly.
 */
export interface StoryCreditManifest {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly credit: string;
  readonly source?: {
    readonly fable: string;
    readonly attribution: string;
    readonly publicDomain: boolean;
    readonly notes?: string;
  };
}

export interface StoryCreditEntry {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly credit: string;
  readonly sourceFable?: string;
  readonly sourceAttribution?: string;
  readonly sourceNotes?: string;
  readonly publicDomain: boolean | null;
}

export interface StoryCreditSection {
  readonly heading: string;
  readonly emptyMessage: string;
  readonly credits: readonly StoryCreditEntry[];
}

export interface NarrationFact {
  readonly label: string;
  readonly value: string;
}

export interface NarrationDisclosure {
  readonly heading: string;
  readonly summary: string;
  readonly voice: string;
  readonly voiceStatus: string;
  readonly modelId: string;
  readonly modelVersion: string;
  readonly modelRevision: string;
  readonly modelRuntime: string;
  readonly modelLicence: string;
  readonly isSynthetic: boolean;
  readonly generatedLocally: boolean;
  readonly humanRecording: boolean;
  readonly facts: readonly NarrationFact[];
}

export interface PrivacyStorageEntry {
  readonly storageKey: string;
  readonly purpose: string;
}

export interface PrivacyNote {
  readonly heading: string;
  readonly summary: string;
  readonly statements: readonly string[];
  readonly storageIntro: string;
  readonly storageEntries: readonly PrivacyStorageEntry[];
  readonly clearingNote: string;
}

export interface GrownUpsContent {
  readonly storyCredits: StoryCreditSection;
  readonly narration: NarrationDisclosure;
  readonly privacy: PrivacyNote;
  readonly licenceLedger: readonly LicenceLedgerCategory[];
}
