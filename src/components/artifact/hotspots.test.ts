import { describe, expect, it } from 'vitest';

import { artifactSchema } from '../../schemas/artifact';
import { hotspotByLine, hotspots } from './hotspots';

const lines = [
  { text: '---', tone: 'note' as const },
  { text: 'name: x', note: 'the name', label: 'name', tone: 'note' as const },
  { text: 'plain', tone: 'note' as const },
  { text: 'description: >-', note: 'the trigger', tone: 'win' as const },
];

describe('hotspots', () => {
  it('extracts only lines carrying a note, numbered 1-based in order', () => {
    const spots = hotspots(lines);
    expect(spots).toHaveLength(2);
    expect(spots[0]).toMatchObject({ line: 1, mark: 1, label: 'name', tone: 'note' });
    expect(spots[1]).toMatchObject({ line: 3, mark: 2, tone: 'win' });
  });

  it('maps line index → hotspot, undefined for un-annotated lines', () => {
    const byLine = hotspotByLine(lines);
    expect(byLine[0]).toBeUndefined();
    expect(byLine[1]?.mark).toBe(1);
    expect(byLine[2]).toBeUndefined();
    expect(byLine[3]?.mark).toBe(2);
    expect(byLine).toHaveLength(4);
  });
});

describe('artifactSchema', () => {
  const base = {
    id: 'a',
    lesson: 'C1',
    title: 'T',
    filename: 'x/SKILL.md',
    language: 'markdown',
    lines: [{ text: 'a' }, { text: 'b', note: 'why b' }],
  };

  it('accepts an artifact with at least one hotspot', () => {
    const parsed = artifactSchema.parse(base);
    expect(parsed.lines[1].note).toBe('why b');
    expect(parsed.lines[1].tone).toBe('note'); // default
  });

  it('rejects an artifact with no hotspots', () => {
    expect(() => artifactSchema.parse({ ...base, lines: [{ text: 'a' }, { text: 'b' }] })).toThrow(
      /at least one hotspot/,
    );
  });
});
