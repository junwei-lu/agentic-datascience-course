/**
 * journal-bridge tests — the documented `ads:journal:v1` shape is the ONLY
 * contract shared with the journal/quiz PR, so these tests pin it down:
 * versioned key, scenario completion record, deduped incident stubs,
 * foreign slices preserved, `ads:journal` event dispatched.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { deriveCharter, loopRecord, type CharterInputs } from '../../lib/charter';
import { emptyJournal } from '../../lib/journal';
import type { ScenarioData } from './engine';
import { fileScenarioCompletion, JOURNAL_EVENT, JOURNAL_KEY, predictOutcome } from './journal-bridge';

const scenario: ScenarioData = {
  schema: 'tsim/v1',
  meta: {
    id: 'c2-hook-drift-cc',
    title: 'Saved by the Hook',
    lesson: 'C2',
    tool: 'cc',
    lang: 'py',
    est_minutes: 7,
    milestone: 'C2',
    role: 'data-manager',
    prereqs: [],
    on_complete: [
      { emit: 'scenario.completed' },
      { unlock: 'quiz/c2' },
      { journal_stub: '2023-02 schema drift caught at write time by PostToolUse hook' },
    ],
  },
  ui: { panes: ['terminal'], free_registry: [] },
  fs_initial: [],
  steps: [
    {
      id: 'only',
      input: { kind: 'command', accept: [{ exact: 'x' }], hints: [], placeholder: 'x' },
      frames: [{ type: 'success', text: 'ok' }],
    },
  ],
  end: { message: 'fin', markComplete: true },
};

const stats = {
  mode: 'typed' as const,
  hintsUsed: 1,
  predictions: { 'rerun-march': { optionId: 'b', correct: true } },
};

let backing: Record<string, string>;
const events: Event[] = [];

beforeEach(() => {
  backing = {};
  events.length = 0;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => backing[k] ?? null,
    setItem: (k: string, v: string) => {
      backing[k] = String(v);
    },
  });
  vi.stubGlobal('window', {
    dispatchEvent: (e: Event) => {
      events.push(e);
      return true;
    },
  });
});

afterEach(() => vi.unstubAllGlobals());

const stored = () => JSON.parse(backing[JOURNAL_KEY] ?? 'null');

describe('fileScenarioCompletion', () => {
  it('writes the documented versioned shape', () => {
    fileScenarioCompletion(scenario, stats);
    const s = stored();
    expect(s.version).toBe(1);
    expect(s.scenarios['c2-hook-drift-cc']).toMatchObject({
      mode: 'typed',
      hintsUsed: 1,
      predictCorrect: true,
    });
    expect(typeof s.scenarios['c2-hook-drift-cc'].completedAt).toBe('string');
    expect(s.journal).toEqual([
      expect.objectContaining({
        lesson: 'c2',
        kind: 'incident',
        text: '2023-02 schema drift caught at write time by PostToolUse hook',
      }),
    ]);
  });

  it('dispatches the ads:journal CustomEvent', () => {
    fileScenarioCompletion(scenario, stats);
    expect(events).toHaveLength(1);
    const e = events[0] as CustomEvent<{ key: string; scenarioId: string; lesson: string }>;
    expect(e.type).toBe(JOURNAL_EVENT);
    expect(e.detail).toEqual({
      key: JOURNAL_KEY,
      scenarioId: 'c2-hook-drift-cc',
      lesson: 'c2',
    });
  });

  it('is idempotent: first completion wins, stubs are deduped', () => {
    fileScenarioCompletion(scenario, stats);
    const first = stored().scenarios['c2-hook-drift-cc'];
    fileScenarioCompletion(scenario, { ...stats, mode: 'guided', hintsUsed: 9 });
    const s = stored();
    expect(s.scenarios['c2-hook-drift-cc']).toEqual(first);
    expect(s.journal).toHaveLength(1);
  });

  it('preserves slices owned by other widgets and survives corrupt JSON', () => {
    backing[JOURNAL_KEY] = JSON.stringify({
      version: 1,
      quizzes: { c2: { passed: true } },
      lessons: { c2: { readAt: 'x' } },
    });
    fileScenarioCompletion(scenario, stats);
    const s = stored();
    expect(s.quizzes).toEqual({ c2: { passed: true } });
    expect(s.lessons).toEqual({ c2: { readAt: 'x' } });

    backing[JOURNAL_KEY] = '{corrupt';
    fileScenarioCompletion(scenario, stats);
    expect(stored().scenarios['c2-hook-drift-cc']).toBeDefined();
  });
});

/**
 * The F1 charter payoff, end-to-end through the REAL completion path: a
 * scenario whose on_complete declares `loop_iteration` records → the bridge
 * writes them to loopLog → deriveCharter prints the loop's improvement line.
 * This is the gap charter.test.ts (hand-pushed array) could not catch.
 */
const f1Scenario: ScenarioData = {
  ...scenario,
  meta: {
    ...scenario.meta,
    id: 'f1-research-loop-cc',
    lesson: 'F1',
    on_complete: [
      { emit: 'scenario.completed' },
      { unlock: 'quiz/f1' },
      {
        loop_iteration: {
          iteration: 1,
          severityBefore: 2,
          severityAfter: 1,
          humanGated: true,
          note: 'post-treatment control gated',
        },
      },
      {
        loop_iteration: {
          iteration: 2,
          severityBefore: 1,
          severityAfter: 0,
          humanGated: false,
        },
      },
    ],
  },
};

describe('fileScenarioCompletion → loopLog (the F1 charter payoff)', () => {
  it('files the declared loop_iteration records into loopLog', () => {
    fileScenarioCompletion(f1Scenario, stats);
    const s = stored();
    expect(s.loopLog).toHaveLength(2);
    expect(s.loopLog[0]).toMatchObject({ iteration: 1, severityBefore: 2, severityAfter: 1, humanGated: true });
    expect(s.loopLog[1]).toMatchObject({ iteration: 2, severityBefore: 1, severityAfter: 0, humanGated: false });
    expect(typeof s.loopLog[0].at).toBe('string');
  });

  it('derives the exact charter loop line from the written loopLog', () => {
    fileScenarioCompletion(f1Scenario, stats);
    const journal = { ...emptyJournal(), loopLog: stored().loopLog };
    const charter = deriveCharter(journal, {
      seats: [],
      milestones: [],
      incidents: [],
    } satisfies CharterInputs);
    // The wording LabCharter renders: "ran 2 iterations… severity fell from 2
    // to 0; a human was gated 1 time."
    expect(charter.loop.iterations).toBe(2);
    expect(charter.loop.severityStart).toBe(2);
    expect(charter.loop.severityEnd).toBe(0);
    expect(charter.loop.humanGated).toBe(1);
    expect(charter.loop.ran).toBe(true);
    expect(charter.loop.severityEnd < charter.loop.severityStart).toBe(true); // "fell"
  });

  it('is idempotent on iteration: a replay replaces, never double-counts', () => {
    fileScenarioCompletion(f1Scenario, stats);
    fileScenarioCompletion(f1Scenario, stats);
    const s = stored();
    expect(s.loopLog).toHaveLength(2);
    expect(loopRecord(s.loopLog)).toMatchObject({
      iterations: 2,
      severityStart: 2,
      severityEnd: 0,
      humanGated: 1,
    });
  });
});

describe('predictOutcome', () => {
  it('is null with no predicts, all-correct otherwise', () => {
    expect(predictOutcome({})).toBeNull();
    expect(predictOutcome({ a: { optionId: 'x', correct: true } })).toBe(true);
    expect(
      predictOutcome({
        a: { optionId: 'x', correct: true },
        b: { optionId: 'y', correct: false },
      }),
    ).toBe(false);
  });
});
