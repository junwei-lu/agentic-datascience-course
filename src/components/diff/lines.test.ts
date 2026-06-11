import { describe, expect, it } from 'vitest';

import { firstDivergentLine, regionByLine, splitTopLevel } from './lines';

describe('splitTopLevel', () => {
  it('treats each top-level element as one line', () => {
    expect(splitTopLevel('<p>one</p>\n<p>two</p><div>three</div>')).toEqual([
      '<p>one</p>',
      '<p>two</p>',
      '<div>three</div>',
    ]);
  });

  it('keeps nested markup inside its line', () => {
    expect(splitTopLevel('<p>a <em>b <code>c</code></em></p><p>d</p>')).toEqual([
      '<p>a <em>b <code>c</code></em></p>',
      '<p>d</p>',
    ]);
  });

  it('handles void and self-closing elements without losing depth', () => {
    expect(splitTopLevel('<p>a<br>b</p><hr><p>c <img src="x"> d</p>')).toEqual([
      '<p>a<br>b</p>',
      '<hr>',
      '<p>c <img src="x"> d</p>',
    ]);
  });

  it('ignores attributes containing angle brackets', () => {
    expect(splitTopLevel(`<p title="a > b">x</p><p data-q='1<2'>y</p>`)).toEqual([
      `<p title="a > b">x</p>`,
      `<p data-q='1<2'>y</p>`,
    ]);
  });

  it('drops bare top-level whitespace/text between elements', () => {
    expect(splitTopLevel('  <p>a</p>\n  stray text \n <p>b</p> ')).toEqual([
      '<p>a</p>',
      '<p>b</p>',
    ]);
  });
});

describe('regionByLine / firstDivergentLine', () => {
  const divergence = [
    { a: [2, 2] as [number, number], b: [2, 2] as [number, number], note: 'briefing' },
    { a: [4, 5] as [number, number], b: [4, 9] as [number, number] },
    { b: [10, 12] as [number, number] }, // exists only in b
  ];

  it('maps each line to its 1-based region index', () => {
    const a = regionByLine('a', 5, divergence);
    expect(a[1]).toBeUndefined();
    expect(a[2]).toBe(1);
    expect(a[3]).toBeUndefined();
    expect(a[4]).toBe(2);
    expect(a[5]).toBe(2);
    const b = regionByLine('b', 12, divergence);
    expect(b[9]).toBe(2);
    expect(b[10]).toBe(3);
  });

  it('first region wins on overlap and ranges are clamped to the side length', () => {
    const overlapping = [
      { a: [1, 3] as [number, number] },
      { a: [2, 9] as [number, number] },
    ];
    const map = regionByLine('a', 4, overlapping);
    expect(map[2]).toBe(1);
    expect(map[4]).toBe(2);
    expect(map.length).toBe(5); // clamped — nothing past the side's lines
  });

  it('finds the first divergent line per side', () => {
    expect(firstDivergentLine('a', divergence)).toBe(2);
    expect(firstDivergentLine('b', divergence)).toBe(2);
    expect(firstDivergentLine('a', [{ b: [1, 2] as [number, number] }])).toBeUndefined();
  });
});
