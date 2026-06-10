/**
 * Pure quiz-logic tests: per-type scoring (incl. order/match), the
 * tool-aware question ordering (active tool first, shared slots fixed),
 * deterministic shuffles, bank summaries (passed/mastered thresholds) and
 * per-concept tallies.
 */
import { describe, expect, it } from 'vitest';

import {
  conceptTallies,
  initialOrder,
  isCorrect,
  isFileable,
  orderForTool,
  seededShuffle,
  summarize,
} from './scoring';
import type { RenderedQuestion } from './types';

const q = (over: Partial<RenderedQuestion>): RenderedQuestion => ({
  id: 'q',
  type: 'mcq',
  tool: 'both',
  difficulty: 'core',
  conceptTags: ['enforcement-vs-prompting'],
  stemHtml: '<p>stem</p>',
  explanationHtml: '<p>why</p>',
  answer: ['a'],
  ...over,
});

/* ── scoring ────────────────────────────────────────────────────────────── */

describe('isCorrect', () => {
  it('choose-one types: exactly the single answer id', () => {
    for (const type of ['mcq', 'predict_output', 'config_read', 'what_next'] as const) {
      const question = q({ type, answer: ['b'] });
      expect(isCorrect(question, ['b'])).toBe(true);
      expect(isCorrect(question, ['a'])).toBe(false);
      expect(isCorrect(question, [])).toBe(false);
      expect(isCorrect(question, ['b', 'a'])).toBe(false);
    }
  });

  it('multi and spot_flaw: set equality, any order, no extras, no dupes', () => {
    for (const type of ['multi', 'spot_flaw'] as const) {
      const question = q({ type, answer: ['a', 'c'] });
      expect(isCorrect(question, ['c', 'a'])).toBe(true);
      expect(isCorrect(question, ['a'])).toBe(false);
      expect(isCorrect(question, ['a', 'c', 'b'])).toBe(false);
      expect(isCorrect(question, ['a', 'a'])).toBe(false);
    }
  });

  it('order: exact sequence', () => {
    const question = q({ type: 'order', answer: ['brief', 'pre', 'run', 'post', 'verdict'] });
    expect(isCorrect(question, ['brief', 'pre', 'run', 'post', 'verdict'])).toBe(true);
    expect(isCorrect(question, ['pre', 'brief', 'run', 'post', 'verdict'])).toBe(false);
    expect(isCorrect(question, ['brief', 'pre', 'run', 'post'])).toBe(false);
  });

  it('match: every left row carries its own pair id', () => {
    const question = q({
      type: 'match',
      pairs: [
        { id: 'p0', leftHtml: '/hooks settings', rightHtml: 'settings.json' },
        { id: 'p1', leftHtml: '[hooks] table', rightHtml: 'config.toml' },
      ],
      answer: ['p0', 'p1'],
    });
    expect(isCorrect(question, ['p0', 'p1'])).toBe(true);
    expect(isCorrect(question, ['p1', 'p0'])).toBe(false);
  });
});

describe('isFileable', () => {
  it('gates the File-answer button per response model', () => {
    expect(isFileable(q({ type: 'mcq' }), [])).toBe(false);
    expect(isFileable(q({ type: 'mcq' }), ['a'])).toBe(true);
    expect(isFileable(q({ type: 'multi' }), [])).toBe(false);
    expect(isFileable(q({ type: 'multi' }), ['a', 'b'])).toBe(true);
    const order = q({
      type: 'order',
      items: [
        { id: 'x', html: 'x' },
        { id: 'y', html: 'y' },
        { id: 'z', html: 'z' },
      ],
      answer: ['x', 'y', 'z'],
    });
    expect(isFileable(order, ['x', 'y', 'z'])).toBe(true);
    const match = q({
      type: 'match',
      pairs: [
        { id: 'p0', leftHtml: 'l', rightHtml: 'r' },
        { id: 'p1', leftHtml: 'l', rightHtml: 'r' },
      ],
      answer: ['p0', 'p1'],
    });
    expect(isFileable(match, ['p0', ''])).toBe(false);
    expect(isFileable(match, ['p1', 'p0'])).toBe(true);
  });
});

/* ── shuffles ───────────────────────────────────────────────────────────── */

describe('seededShuffle / initialOrder', () => {
  const items = [
    { id: 'brief', html: '' },
    { id: 'pre', html: '' },
    { id: 'run', html: '' },
    { id: 'post', html: '' },
    { id: 'verdict', html: '' },
  ];

  it('is deterministic per seed (server HTML === client hydration)', () => {
    expect(seededShuffle(items, 'c2-q2')).toEqual(seededShuffle(items, 'c2-q2'));
    expect(seededShuffle(items, 'c2-q2').map((i) => i.id)).not.toEqual(
      seededShuffle(items, 'other-seed').map((i) => i.id),
    );
  });

  it('keeps the same members', () => {
    expect([...seededShuffle(items, 'any')].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      [...items].sort((a, b) => a.id.localeCompare(b.id)),
    );
  });

  it('initialOrder never presents the solved sequence', () => {
    for (let i = 0; i < 50; i++) {
      const question = q({
        type: 'order',
        id: `q-${i}`,
        items,
        answer: ['brief', 'pre', 'run', 'post', 'verdict'],
      });
      expect(initialOrder(question)).not.toEqual(question.answer);
    }
  });
});

/* ── tool-aware ordering ────────────────────────────────────────────────── */

describe('orderForTool', () => {
  // The c2 bank shape: shared, shared, cc, cx.
  const bank = [
    q({ id: 's1', tool: 'both' }),
    q({ id: 's2', tool: 'both' }),
    q({ id: 'cc1', tool: 'cc' }),
    q({ id: 'cx1', tool: 'cx' }),
  ];

  it('active tool cc keeps the authored order', () => {
    expect(orderForTool(bank, 'cc').map((x) => x.id)).toEqual(['s1', 's2', 'cc1', 'cx1']);
  });

  it('active tool cx brings its question forward; nothing is hidden', () => {
    const out = orderForTool(bank, 'cx');
    expect(out.map((x) => x.id)).toEqual(['s1', 's2', 'cx1', 'cc1']);
    expect(out).toHaveLength(bank.length);
  });

  it('shared questions never move (tool questions swap within their slots)', () => {
    const interleaved = [
      q({ id: 'cc1', tool: 'cc' }),
      q({ id: 's1', tool: 'both' }),
      q({ id: 'cx1', tool: 'cx' }),
      q({ id: 's2', tool: 'both' }),
    ];
    expect(orderForTool(interleaved, 'cx').map((x) => x.id)).toEqual(['cx1', 's1', 'cc1', 's2']);
  });
});

/* ── summary + tallies ──────────────────────────────────────────────────── */

describe('summarize (passed = eventually ≥ threshold; mastered = first-attempt)', () => {
  it('3-of-4 first try at the 0.8 threshold: passed, not mastered', () => {
    const s = summarize(
      [
        { firstTryCorrect: true, correct: true },
        { firstTryCorrect: true, correct: true },
        { firstTryCorrect: true, correct: true },
        { firstTryCorrect: false, correct: true },
      ],
      0.8,
    );
    expect(s).toMatchObject({
      total: 4,
      firstTryCount: 3,
      firstTryPct: 0.75,
      finalPct: 1,
      passed: true,
      mastered: false,
    });
  });

  it('4-of-5 first try meets the threshold exactly: mastered', () => {
    const results = Array.from({ length: 5 }, (_, i) => ({
      firstTryCorrect: i > 0,
      correct: true,
    }));
    expect(summarize(results, 0.8)).toMatchObject({ passed: true, mastered: true });
  });

  it('an unfinished run below threshold is not passed', () => {
    const s = summarize(
      [
        { firstTryCorrect: true, correct: true },
        { firstTryCorrect: false, correct: false },
        { firstTryCorrect: false, correct: false },
      ],
      0.8,
    );
    expect(s.passed).toBe(false);
  });
});

describe('conceptTallies', () => {
  it('counts seen per tag and firstCorrect only for first-filing successes', () => {
    const questions = [
      q({ id: 'q1', conceptTags: ['hooks.exit-codes', 'enforcement-vs-prompting'] }),
      q({ id: 'q2', conceptTags: ['hooks.exit-codes'] }),
      q({ id: 'q3', conceptTags: ['hooks.events'] }),
    ];
    const results = new Map([
      ['q1', { firstTryCorrect: true, correct: true }],
      ['q2', { firstTryCorrect: false, correct: true }],
      ['q3', { firstTryCorrect: true, correct: true }],
    ]);
    expect(conceptTallies(questions, results)).toEqual({
      'hooks.exit-codes': { seen: 2, firstCorrect: 1 },
      'enforcement-vs-prompting': { seen: 1, firstCorrect: 1 },
      'hooks.events': { seen: 1, firstCorrect: 1 },
    });
  });
});
