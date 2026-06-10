/**
 * frames.ts unit tests — Tier-T timing (typing 14–22ms/char, 40ms line
 * pause, delay_ms honored) with fake timers; flush/cancel/reduced-motion.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LINE_PAUSE_MS, msPerChar, playFrame, revealSchedule } from './frames';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('msPerChar', () => {
  it('clamps authored cps into the 14–22ms/char band', () => {
    expect(msPerChar(45)).toBe(22); // 1000/45 ≈ 22.2 → 22
    expect(msPerChar(1000)).toBe(14); // too fast → floor
    expect(msPerChar(10)).toBe(22); // too slow → ceiling
  });
});

describe('revealSchedule', () => {
  it('types per character with delay_ms up front', () => {
    const steps = revealSchedule('ab', { typing: 50, delay_ms: 100 });
    expect(steps).toEqual([
      ['a', 100],
      ['ab', 20],
    ]);
  });
  it('adds the 40ms line pause at newlines while typing', () => {
    const steps = revealSchedule('a\nb', { typing: 50 });
    expect(steps[1]).toEqual(['a\n', 20 + LINE_PAUSE_MS]);
  });
  it('prints instantly for typing: false (after delay)', () => {
    expect(revealSchedule('whole text', { typing: false, delay_ms: 250 })).toEqual([
      ['whole text', 250],
    ]);
  });
  it('reveals untyped frames line by line with 40ms pauses', () => {
    expect(revealSchedule('l1\nl2\nl3', {})).toEqual([
      ['l1', 0],
      ['l1\nl2', LINE_PAUSE_MS],
      ['l1\nl2\nl3', LINE_PAUSE_MS],
    ]);
  });
});

describe('playFrame', () => {
  it('reveals progressively and reports done once', () => {
    const seen: string[] = [];
    let done = 0;
    playFrame('hi', { typing: 50 }, { onProgress: (v) => seen.push(v), onDone: () => (done += 1) });
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual(['h', 'hi', 'hi']); // final onProgress(text) from finish()
    expect(done).toBe(1);
  });

  it('flush() reveals everything immediately', () => {
    const seen: string[] = [];
    let done = 0;
    const handle = playFrame(
      'slow line',
      { typing: 45, delay_ms: 5000 },
      { onProgress: (v) => seen.push(v), onDone: () => (done += 1) },
    );
    handle.flush();
    expect(seen.at(-1)).toBe('slow line');
    expect(done).toBe(1);
    vi.advanceTimersByTime(60_000); // pending timers must not double-fire
    expect(done).toBe(1);
  });

  it('cancel() stops without completing', () => {
    let done = 0;
    const handle = playFrame('abc', { typing: 50 }, { onProgress: () => {}, onDone: () => (done += 1) });
    handle.cancel();
    vi.advanceTimersByTime(60_000);
    expect(done).toBe(0);
  });

  it('reduced motion renders instantly (still async)', () => {
    const seen: string[] = [];
    let done = 0;
    playFrame(
      'all at once',
      { typing: 45, delay_ms: 900 },
      { reducedMotion: true, onProgress: (v) => seen.push(v), onDone: () => (done += 1) },
    );
    expect(done).toBe(0); // not synchronous — no reducer re-entrancy
    vi.advanceTimersByTime(0);
    expect(seen).toEqual(['all at once']);
    expect(done).toBe(1);
  });
});
