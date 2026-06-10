import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { checkSectionOrder, dialectViolations, type DialectPair, type SectionRef } from './checks';

const refs = (...names: string[]): SectionRef[] => names.map((name, i) => ({ name, line: i + 1 }));

const GOOD = ['Pain', 'WhyWhen', 'Mechanics', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'];

describe('checkSectionOrder', () => {
  it('accepts the six-section skeleton', () => {
    expect(checkSectionOrder(refs(...GOOD))).toEqual([]);
  });

  it('accepts the optional Quiz between Pitfalls and JournalPrompt', () => {
    expect(
      checkSectionOrder(
        refs('Pain', 'WhyWhen', 'Mechanics', 'Exercise', 'Pitfalls', 'Quiz', 'JournalPrompt', 'ParityNote'),
      ),
    ).toEqual([]);
  });

  it('rejects Quiz anywhere else', () => {
    const errs = checkSectionOrder(
      refs('Pain', 'Quiz', 'WhyWhen', 'Mechanics', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'),
    );
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/order broken/);
  });

  it('ignores untracked elements (TerminalScenario etc.)', () => {
    expect(
      checkSectionOrder(
        refs('Pain', 'WhyWhen', 'Mechanics', 'TerminalScenario', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'),
      ),
    ).toEqual([]);
  });

  it('flags a reordered section with its line', () => {
    const errs = checkSectionOrder(
      refs('Pain', 'Mechanics', 'WhyWhen', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'),
    );
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/^2: section order broken — found <Mechanics> where <WhyWhen>/);
  });

  it('flags missing and duplicate sections', () => {
    expect(checkSectionOrder(refs(...GOOD.filter((n) => n !== 'ParityNote')))).toEqual([
      '1: missing required section <ParityNote>',
    ]);
    const errs = checkSectionOrder(refs(...GOOD, 'Pain'));
    expect(errs[0]).toMatch(/duplicate <Pain>/);
  });
});

describe('dialectViolations (02-policy dialect table)', () => {
  const pairs = (
    JSON.parse(
      readFileSync(fileURLToPath(new URL('./dialect-pairs.json', import.meta.url)), 'utf8'),
    ) as { pairs: DialectPair[] }
  ).pairs;

  it('flags CLAUDE.md inside a cx tab, AGENTS.md inside a cc tab', () => {
    expect(dialectViolations('edit your CLAUDE.md first', 'cx', pairs)).toMatchObject([
      { belongsTo: 'cc', term: 'CLAUDE.md' },
    ]);
    expect(dialectViolations('per AGENTS.md convention', 'cc', pairs)).toMatchObject([
      { belongsTo: 'cx', term: 'AGENTS.md' },
    ]);
  });

  it('flags settings.json inside cx and config.toml inside cc', () => {
    expect(dialectViolations('add hooks to settings.json', 'cx', pairs)).toHaveLength(1);
    expect(dialectViolations('add hooks to config.toml', 'cc', pairs)).toHaveLength(1);
  });

  it('flags /name invocation inside cx and $name inside cc', () => {
    expect(dialectViolations('invoke /demanding-adviser now', 'cx', pairs)).toMatchObject([
      { concept: 'skill invocation' },
    ]);
    expect(dialectViolations('invoke $demanding-adviser now', 'cc', pairs)).toMatchObject([
      { concept: 'skill invocation' },
    ]);
  });

  it('accepts each dialect in its own tab', () => {
    expect(dialectViolations('CLAUDE.md + settings.json + /name', 'cc', pairs)).toEqual([]);
    expect(dialectViolations('AGENTS.md + config.toml + $name', 'cx', pairs)).toEqual([]);
  });

  it('does not false-positive on paths, R accessors or shell vars', () => {
    // multi-segment paths are not skill invocations
    expect(dialectViolations('run scripts/validate_contracts.py here', 'cx', pairs)).toEqual([]);
    expect(dialectViolations('see /home/lab/data for files', 'cx', pairs)).toEqual([]);
    // infix $ accessors (R) and uppercase shell vars are not $skill calls
    expect(dialectViolations('cols$column_type in R', 'cc', pairs)).toEqual([]);
    expect(dialectViolations('echo $HOME', 'cc', pairs)).toEqual([]);
  });
});
