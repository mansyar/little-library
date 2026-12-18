import {
  LICENCE_LEDGER_CATEGORY_IDS,
  type GrownUpsContent,
  type LicenceLedgerCategory,
  type NarrationDisclosure,
  type PrivacyNote,
  type StoryCreditEntry,
} from './types.ts';

const EXTERNAL_URL_PATTERN = /(?:https?:\/\/|www\.|\bmailto:|\bhref\s*=)/i;

const REQUIRED_STORAGE_KEYS: readonly string[] = [
  'little-library.reader.progress',
  'little-library.reader.sound',
  'little-library.motion.calm.v1',
];

export function containsExternalUrl(value: string): boolean {
  return EXTERNAL_URL_PATTERN.test(value);
}

function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim() === '';
}

function collectTextIssues(
  label: string,
  fields: readonly (string | undefined)[],
  issues: string[],
): void {
  for (const [index, value] of fields.entries()) {
    if (value !== undefined && containsExternalUrl(value)) {
      issues.push(`${label} field ${index} contains an external URL`);
    }
  }
}

export function validateLicenceLedger(
  categories: readonly LicenceLedgerCategory[],
): readonly string[] {
  const issues: string[] = [];
  if (categories.length === 0) {
    issues.push('licence ledger has no categories');
  }
  const categoryIds = new Set<string>();
  const entryIds = new Set<string>();
  for (const category of categories) {
    if (categoryIds.has(category.id)) {
      issues.push(`duplicate licence category id: ${category.id}`);
    }
    categoryIds.add(category.id);
    if (isBlank(category.title)) {
      issues.push(`licence category ${category.id} is missing a title`);
    }
    if (category.entries.length === 0) {
      issues.push(`licence category ${category.id} has no entries`);
    }
    collectTextIssues(
      `licence category ${category.id}`,
      [category.title, category.summary],
      issues,
    );
    for (const entry of category.entries) {
      if (entryIds.has(entry.id)) {
        issues.push(`duplicate licence entry id: ${entry.id}`);
      }
      entryIds.add(entry.id);
      const requiredFields: readonly (string | undefined)[] = [
        entry.name,
        entry.scope,
        entry.licence,
        entry.provenance,
      ];
      if (requiredFields.some((field) => isBlank(field))) {
        issues.push(`licence entry ${entry.id} is missing a name, scope, licence or provenance`);
      }
      collectTextIssues(
        `licence entry ${entry.id}`,
        [entry.name, entry.version, entry.scope, entry.licence, entry.provenance, entry.notes],
        issues,
      );
    }
  }
  return issues;
}

export function validateStoryCredits(credits: readonly StoryCreditEntry[]): readonly string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const credit of credits) {
    if (ids.has(credit.id)) {
      issues.push(`duplicate story credit id: ${credit.id}`);
    }
    ids.add(credit.id);
    if (isBlank(credit.id) || isBlank(credit.title) || isBlank(credit.credit)) {
      issues.push(`story credit ${credit.id} is missing an id, title or credit`);
    }
    if (
      credit.publicDomain !== true &&
      credit.publicDomain !== false &&
      credit.publicDomain !== null
    ) {
      issues.push(`story credit ${credit.id} has an invalid public domain status`);
    }
    collectTextIssues(
      `story credit ${credit.id}`,
      [
        credit.title,
        credit.subtitle,
        credit.credit,
        credit.sourceFable,
        credit.sourceAttribution,
        credit.sourceNotes,
      ],
      issues,
    );
    if (credit.sourceFable !== undefined && isBlank(credit.sourceFable)) {
      issues.push(`story credit ${credit.id} has an empty source fable`);
    }
    if (credit.sourceAttribution !== undefined && isBlank(credit.sourceAttribution)) {
      issues.push(`story credit ${credit.id} has an empty source attribution`);
    }
  }
  return issues;
}

export function validateNarrationDisclosure(disclosure: NarrationDisclosure): readonly string[] {
  const issues: string[] = [];
  const requiredFields: readonly string[] = [
    disclosure.heading,
    disclosure.summary,
    disclosure.voice,
    disclosure.voiceStatus,
    disclosure.modelId,
    disclosure.modelVersion,
    disclosure.modelRevision,
    disclosure.modelRuntime,
    disclosure.modelLicence,
  ];
  if (requiredFields.some((field) => isBlank(field))) {
    issues.push('narration disclosure is missing a required field');
  }
  if (!disclosure.isSynthetic) {
    issues.push('narration disclosure must state that the narration is synthetic');
  }
  if (!disclosure.generatedLocally) {
    issues.push('narration disclosure must state that the narration was generated locally');
  }
  if (disclosure.humanRecording) {
    issues.push('narration disclosure must not claim a human recording');
  }
  if (!/synthetic|computer-generated/i.test(disclosure.summary)) {
    issues.push('narration disclosure summary must mention synthetic speech');
  }
  if (!/not a recording of a person|no human recording/i.test(disclosure.summary)) {
    issues.push('narration disclosure summary must rule out a human recording');
  }
  if (disclosure.facts.length === 0) {
    issues.push('narration disclosure has no facts');
  }
  const factLabels = new Set<string>();
  for (const fact of disclosure.facts) {
    if (isBlank(fact.label) || isBlank(fact.value)) {
      issues.push('narration disclosure fact is missing a label or value');
      continue;
    }
    if (factLabels.has(fact.label)) {
      issues.push(`duplicate narration fact label: ${fact.label}`);
    }
    factLabels.add(fact.label);
  }
  collectTextIssues(
    'narration disclosure',
    [
      disclosure.heading,
      disclosure.summary,
      disclosure.voice,
      disclosure.voiceStatus,
      disclosure.modelId,
      disclosure.modelVersion,
      disclosure.modelRevision,
      disclosure.modelRuntime,
      disclosure.modelLicence,
      ...disclosure.facts.flatMap((fact) => [fact.label, fact.value]),
    ],
    issues,
  );
  return issues;
}

export function validatePrivacyNote(note: PrivacyNote): readonly string[] {
  const issues: string[] = [];
  const requiredFields: readonly string[] = [
    note.heading,
    note.summary,
    note.storageIntro,
    note.clearingNote,
  ];
  if (requiredFields.some((field) => isBlank(field))) {
    issues.push('privacy note is missing a required field');
  }
  if (note.statements.length === 0) {
    issues.push('privacy note has no statements');
  }
  for (const statement of note.statements) {
    if (isBlank(statement)) {
      issues.push('privacy note has an empty statement');
    }
  }
  const storageKeys = new Set<string>();
  for (const entry of note.storageEntries) {
    if (isBlank(entry.storageKey) || isBlank(entry.purpose)) {
      issues.push('privacy note storage entry is missing a key or purpose');
      continue;
    }
    if (storageKeys.has(entry.storageKey)) {
      issues.push(`duplicate privacy storage key: ${entry.storageKey}`);
    }
    storageKeys.add(entry.storageKey);
  }
  for (const requiredKey of REQUIRED_STORAGE_KEYS) {
    if (!storageKeys.has(requiredKey)) {
      issues.push(`privacy note is missing storage key: ${requiredKey}`);
    }
  }
  if (!/clear/i.test(note.clearingNote)) {
    issues.push('privacy note must explain how the stored settings can be cleared');
  }
  collectTextIssues(
    'privacy note',
    [
      note.heading,
      note.summary,
      note.storageIntro,
      note.clearingNote,
      ...note.statements,
      ...note.storageEntries.flatMap((entry) => [entry.storageKey, entry.purpose]),
    ],
    issues,
  );
  return issues;
}

export function validateGrownUpsContent(content: GrownUpsContent): readonly string[] {
  const issues: string[] = [
    ...validateLicenceLedger(content.licenceLedger),
    ...validateStoryCredits(content.storyCredits.credits),
    ...validateNarrationDisclosure(content.narration),
    ...validatePrivacyNote(content.privacy),
  ];
  if (isBlank(content.storyCredits.heading)) {
    issues.push('story credit section is missing a heading');
  }
  if (content.storyCredits.credits.length === 0 && isBlank(content.storyCredits.emptyMessage)) {
    issues.push('story credit section with no stories needs an empty-state message');
  }
  const categoryIds = new Set(content.licenceLedger.map((category) => category.id));
  for (const requiredId of LICENCE_LEDGER_CATEGORY_IDS) {
    if (!categoryIds.has(requiredId)) {
      issues.push(`licence ledger is missing category: ${requiredId}`);
    }
  }
  return issues;
}
