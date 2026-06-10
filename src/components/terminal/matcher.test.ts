/**
 * matcher.ts unit tests — including the keyword-CNF truth table
 * (require = AND of OR-groups; forbid = NONE present).
 */
import { describe, expect, it } from 'vitest';

import { matchesAccept, matchesRule, normalize } from './matcher';

describe('normalize', () => {
  it('trims and collapses internal whitespace', () => {
    expect(normalize('  claude   -r  ')).toBe('claude -r');
    expect(normalize('\tab\n c ')).toBe('ab c');
  });
});

describe('exact rules', () => {
  it('matches after whitespace normalization', () => {
    expect(matchesRule(' claude ', { exact: 'claude' })).toBe(true);
    expect(matchesRule('claude   --verbose', { exact: 'claude --verbose' })).toBe(true);
  });
  it('stays case-sensitive (commands are)', () => {
    expect(matchesRule('Claude', { exact: 'claude' })).toBe(false);
  });
  it('rejects different strings', () => {
    expect(matchesRule('codex', { exact: 'claude' })).toBe(false);
  });
});

describe('regex rules', () => {
  const rule = { regex: '^claude(\\s+-.*)?$' };
  it('applies the source as authored against the trimmed input', () => {
    expect(matchesRule('claude', rule)).toBe(true);
    expect(matchesRule('  claude -r  ', rule)).toBe(true);
    expect(matchesRule('claudette', rule)).toBe(false);
    expect(matchesRule('claude foo', rule)).toBe(false);
  });
  it('adds no implicit flags (case stays significant)', () => {
    expect(matchesRule('CLAUDE', rule)).toBe(false);
  });
  it('treats an invalid authored regex as non-matching', () => {
    expect(matchesRule('anything', { regex: '([' })).toBe(false);
  });
});

describe('keyword CNF truth table', () => {
  // require: (ingest|load) AND (june|2024-06); forbid: july  (synthetic months — not the drift narrative)
  const rule = {
    keywords: { require: [['ingest', 'load'], ['june', '2024-06']], forbid: ['july'] },
  };
  const cases: [string, boolean][] = [
    ['ingest the june file', true], //           g1✓ g2✓
    ['load 2024-06 into trips_raw', true], //    g1✓ g2✓ (substring)
    ['Load the JUNE data', true], //             case-insensitive
    ['ingest the file', false], //               g2 ✗
    ['june again', false], //                    g1 ✗
    ['nothing relevant', false], //              both ✗
    ['ingest june and july too', false], //      forbid hit
  ];
  it.each(cases)('"%s" → %s', (input, expected) => {
    expect(matchesRule(input, rule)).toBe(expected);
  });

  it('requires EVERY group, not just one', () => {
    const three = { keywords: { require: [['a'], ['b'], ['c']] } };
    expect(matchesRule('a b', three)).toBe(false);
    expect(matchesRule('c a b', three)).toBe(true);
  });

  it('treats forbid as optional', () => {
    expect(matchesRule('only a', { keywords: { require: [['a']] } })).toBe(true);
  });
});

describe('matchesAccept', () => {
  it('treats the rules as alternatives', () => {
    const accept = [{ exact: 'claude' }, { regex: '^claude\\s+-.*$' }];
    expect(matchesAccept('claude', accept)).toBe(true);
    expect(matchesAccept('claude -r', accept)).toBe(true);
    expect(matchesAccept('codex', accept)).toBe(false);
  });
});
