import { describe, expect, it } from 'vitest';

import { emptyJournal } from '../../lib/journal';
import {
  fuzzyScore,
  pageHaystack,
  rankPages,
  resumeTarget,
  type PageItem,
  type ResumeLesson,
} from './palette-lib';

const page = (over: Partial<PageItem>): PageItem => ({
  kind: 'lesson',
  title: 'Untitled',
  href: '/x/',
  ...over,
});

describe('fuzzyScore', () => {
  it('returns 0 when the query is not a subsequence', () => {
    expect(fuzzyScore('zq', 'Rules That Enforce Themselves')).toBe(0);
  });

  it('matches subsequences case-insensitively and ignores query spaces', () => {
    expect(fuzzyScore('c2', 'C2 Rules That Enforce Themselves')).toBeGreaterThan(0);
    expect(fuzzyScore('c 2', 'C2 Rules That Enforce Themselves')).toBeGreaterThan(0);
  });

  it('scores word-start and consecutive hits above scattered hits', () => {
    const wordStart = fuzzyScore('rt', 'rules that'); // both at word starts
    const scattered = fuzzyScore('rt', 'around it'); // mid-word hits
    expect(wordStart).toBeGreaterThan(scattered);
    const run = fuzzyScore('hook', 'hooks contracts');
    const sparse = fuzzyScore('hook', 'h o o k spread out');
    expect(run).toBeGreaterThan(sparse);
  });

  it('ranks a contiguous run above the same hits scattered across word starts', () => {
    // every char of "hook" sits at a word start in the sparse haystack —
    // the contiguous substring must still win (weights: run > word start).
    expect(fuzzyScore('hook', 'hooks that fire')).toBeGreaterThan(
      fuzzyScore('hook', 'how our own kit'),
    );
    // …but two word-start initials still beat a short mid-word run
    // ("rt" should keep finding "Rules That", not "depart").
    expect(fuzzyScore('rt', 'rules that')).toBeGreaterThan(fuzzyScore('rt', 'depart'));
  });

  it('finds a later contiguous run rather than a greedy-leftmost partial', () => {
    // Greedy-leftmost matches the stray 'c' of "catch" then a scattered '2';
    // optimal placement finds the real "c2" run and must score it as a run.
    const greedyTrap = fuzzyScore('c2', 'catch c2 drift');
    const cleanRun = fuzzyScore('c2', 'a c2 run'); // the same contiguous run, no decoy
    expect(greedyTrap).toBe(cleanRun);
    // and it must clear a scattered (mid-word + gap) placement of the chars
    const scattered = fuzzyScore('c2', 'abc 2 z'); // 'c' mid-word, '2' word-start, no run
    expect(greedyTrap).toBeGreaterThan(scattered);
  });

  it('treats an empty query as a universal (weak) match', () => {
    expect(fuzzyScore('', 'anything')).toBe(1);
  });
});

describe('pageHaystack / rankPages', () => {
  const c2 = page({
    code: 'C2',
    title: 'Rules That Enforce Themselves',
    unit: 'c',
    level: 'intermediate',
    features: ['hooks', 'contracts', 'schema-drift'],
  });
  const b2 = page({ code: 'B2', title: 'A Reproducible Home', unit: 'b', level: 'beginner' });
  const journal = page({ kind: 'meta', title: 'Field Journal', href: '/journal/' });
  const pages = [b2, c2, journal];

  it('finds lessons by feature tags (palette filters)', () => {
    expect(pageHaystack(c2)).toContain('hooks');
    expect(rankPages(pages, 'hooks', 8)).toEqual([c2]);
  });

  it('finds lessons by code', () => {
    expect(rankPages(pages, 'c2', 8)[0]).toBe(c2);
  });

  it('returns authored order, capped, for an empty query', () => {
    expect(rankPages(pages, '', 2)).toEqual([b2, c2]);
  });

  it('drops non-matches entirely', () => {
    expect(rankPages(pages, 'zzz', 8)).toEqual([]);
  });
});

describe('resumeTarget', () => {
  const lessons: ResumeLesson[] = [
    { code: 'b2', title: 'A Reproducible Home', href: '/units/b/b2/', scenarioIds: [] },
    {
      code: 'c2',
      title: 'Rules That Enforce Themselves',
      href: '/units/c/c2/',
      scenarioIds: ['c2-hook-drift-cc', 'c2-hook-drift-cx'],
    },
  ];

  it('returns null on an untouched journal', () => {
    expect(resumeTarget(emptyJournal(), lessons)).toBeNull();
  });

  it('picks the lesson with the most recent activity across event kinds', () => {
    const state = emptyJournal();
    state.lessons['b2'] = { readAt: '2026-06-01T10:00:00.000Z' };
    state.scenarios['c2-hook-drift-cc'] = { completedAt: '2026-06-02T10:00:00.000Z' };
    expect(resumeTarget(state, lessons)?.code).toBe('c2');

    state.journal.push({
      at: '2026-06-03T10:00:00.000Z',
      lesson: 'b2',
      kind: 'note',
      text: 'late note',
    });
    expect(resumeTarget(state, lessons)?.code).toBe('b2');
  });

  it('ignores scenarios that belong to no listed lesson', () => {
    const state = emptyJournal();
    state.scenarios['f9-unknown'] = { completedAt: '2026-06-02T10:00:00.000Z' };
    expect(resumeTarget(state, lessons)).toBeNull();
  });
});
