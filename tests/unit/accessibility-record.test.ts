import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

function read(relativePath: string): string {
  return readFileSync(join(root, relativePath), 'utf8');
}

const expectedCriteria = [
  '1.1.1',
  '1.2.1',
  '1.2.2',
  '1.2.3',
  '1.2.4',
  '1.2.5',
  '1.3.1',
  '1.3.2',
  '1.3.3',
  '1.3.4',
  '1.3.5',
  '1.4.1',
  '1.4.2',
  '1.4.3',
  '1.4.4',
  '1.4.5',
  '1.4.10',
  '1.4.11',
  '1.4.12',
  '1.4.13',
  '2.1.1',
  '2.1.2',
  '2.1.4',
  '2.2.1',
  '2.2.2',
  '2.3.1',
  '2.4.1',
  '2.4.2',
  '2.4.3',
  '2.4.4',
  '2.4.5',
  '2.4.6',
  '2.4.7',
  '2.4.11',
  '2.5.1',
  '2.5.2',
  '2.5.3',
  '2.5.4',
  '2.5.7',
  '2.5.8',
  '3.1.1',
  '3.1.2',
  '3.2.1',
  '3.2.2',
  '3.2.3',
  '3.2.4',
  '3.2.6',
  '3.3.1',
  '3.3.2',
  '3.3.3',
  '3.3.4',
  '3.3.7',
  '3.3.8',
  '4.1.2',
  '4.1.3',
];

interface CriterionRow {
  criterion: string;
  status: string;
  rationale: string;
}

function criterionRows(record: string): CriterionRow[] {
  return record
    .split('\n')
    .filter((line) => /^\|\s*\d+\.\d+(?:\.\d+)?\s*\|/.test(line))
    .map((line) => {
      const cells = line.split('|').map((cell) => cell.trim());
      return { criterion: cells[1], status: cells[3], rationale: cells[4] };
    });
}

describe('WCAG 2.2 AA conformance record', () => {
  const record = read('docs/accessibility.md');
  const rows = criterionRows(record);

  it('covers every WCAG 2.2 A/AA criterion exactly once', () => {
    expect(rows).toHaveLength(55);
    expect(rows.map((row) => row.criterion)).toEqual(expectedCriteria);
  });

  it('uses only the contract status vocabulary and rationales cite evidence tests', () => {
    for (const row of rows) {
      expect(['Supports', 'Partially Supports', 'Does Not Apply']).toContain(row.status);
      expect(row.rationale).toContain('tests/');
    }
    expect(record).not.toContain('| N/A / Pass |');
    expect(record).not.toContain('| Pass (');
    expect(record).not.toContain('F5 limitation');
  });

  it('documents the WCAG 2.2 additions and honest partial statuses', () => {
    for (const criterion of ['2.4.11', '2.5.7', '2.5.8', '3.2.6', '3.3.7', '3.3.8']) {
      expect(rows.find((row) => row.criterion === criterion)?.rationale).toBeTruthy();
    }
    expect(record).toMatch(/2\.4\.11.*\(2\.2\)/);
    expect(record).toMatch(/3\.3\.8.*\(2\.2\)/);
    expect(
      rows.filter((row) => row.status === 'Partially Supports').map((row) => row.criterion),
    ).toEqual(['1.4.3', '1.4.4', '1.4.11', '4.1.3']);
  });

  it('keeps the record finalized, non-certification and explicit about the RM-19 handoff', () => {
    expect(record).not.toMatch(/Phase 2 remediation complete \(draft/);
    expect(record).toContain('Finalized self-assessment conformance record');
    expect(record).toContain('not a legal conformance claim, certification');
    expect(record).toContain('## Record metadata');
    expect(record).toContain('## Limitations and manual handoff (RM-19)');
    expect(record).toContain('Owner:');
    expect(record).toContain('Next step:');
    expect(record).toMatch(/VoiceOver on macOS and iOS/);
    expect(record).toMatch(/NVDA .* JAWS/);
    expect(record).toMatch(/TalkBack/);
    expect(record).toMatch(/physical keyboard-only and switch-control/i);
    expect(record).toMatch(/200% and 400%/);
    expect(record).toContain('`incomplete`');
    expect(record).toContain('Chromium only');
    expect(record).toContain('F1');
    expect(record).toContain('F4');
    expect(record).toContain('F5');
  });

  it('is linked from the synced docs without asserting certification', () => {
    for (const file of ['README.md', 'docs/reader-shell.md', 'docs/grown-ups.md']) {
      const text = read(file);
      expect(text).toContain('accessibility.md');
      expect(text).toMatch(/not (?:a )?(?:legal )?certification|non-certification/i);
    }
  });
});
