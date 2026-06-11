/**
 * Cross-cutting scenario integrity rules (the original #13 superRefine pass):
 * branch-only-on-approval, goto/rejoin target resolution, exactly-one-correct
 * predict. The three-strike hint cap is covered by the inline `.max(3)`.
 */
import { describe, expect, it } from 'vitest';

import { scenarioSchema } from './scenario';

/** A minimal valid scenario; tests spread overrides into `steps`. */
const base = (steps: unknown[]) => ({
  schema: 'tsim/v1',
  meta: {
    id: 's',
    title: 'T',
    lesson: 'C2',
    tool: 'cc',
    lang: 'py',
    est_minutes: 1,
    milestone: 'm',
    role: 'r',
  },
  ui: { panes: ['terminal'] },
  steps,
  end: { message: 'done', markComplete: true },
});

const step = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  input: { kind: 'command', accept: [{ exact: 'x' }], placeholder: 'p' },
  frames: [{ type: 'agent_text', text: 'hi' }],
  ...extra,
});

describe('scenarioSchema superRefine', () => {
  it('accepts a valid branching scenario', () => {
    const s = base([
      step('one', {
        frames: [
          {
            type: 'approval',
            text: 'ok?',
            branch: { y: { goto: 'next' }, n: { frames: [{ type: 'error', text: 'no' }], rejoin: 'one' } },
          },
        ],
      }),
      step('two'),
    ]);
    expect(scenarioSchema.safeParse(s).success).toBe(true);
  });

  it('rejects a branch on a non-approval frame', () => {
    const s = base([
      step('one', { frames: [{ type: 'agent_text', text: 'hi', branch: { y: { goto: 'next' } } }] }),
    ]);
    const r = scenarioSchema.safeParse(s);
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toMatch(/only allowed on an "approval"/);
  });

  it('rejects a goto to a missing step id', () => {
    const s = base([
      step('one', { frames: [{ type: 'approval', text: 'ok?', branch: { y: { goto: 'ghost' } } }] }),
    ]);
    expect(scenarioSchema.safeParse(s).success).toBe(false);
  });

  it('allows the reserved goto keyword "next"', () => {
    const s = base([
      step('one', { frames: [{ type: 'approval', text: 'ok?', branch: { y: { goto: 'next' } } }] }),
    ]);
    expect(scenarioSchema.safeParse(s).success).toBe(true);
  });

  it('rejects a rejoin to a missing step id', () => {
    const s = base([
      step('one', {
        frames: [
          { type: 'approval', text: 'ok?', branch: { n: { frames: [{ type: 'error', text: 'x' }], rejoin: 'ghost' } } },
        ],
      }),
    ]);
    expect(scenarioSchema.safeParse(s).success).toBe(false);
  });

  it('rejects a predict frame without exactly one correct option', () => {
    const two = base([
      step('one', {
        predict: {
          question: 'q',
          options: [
            { id: 'a', text: 'a', correct: true },
            { id: 'b', text: 'b', correct: true },
          ],
        },
      }),
    ]);
    expect(scenarioSchema.safeParse(two).success).toBe(false);

    const zero = base([
      step('one', {
        predict: { question: 'q', options: [{ id: 'a', text: 'a' }, { id: 'b', text: 'b' }] },
      }),
    ]);
    expect(scenarioSchema.safeParse(zero).success).toBe(false);
  });

  it('caps the hint ladder at three (inline .max)', () => {
    const s = base([
      step('one', {
        input: { kind: 'command', accept: [{ exact: 'x' }], placeholder: 'p', hints: ['1', '2', '3', '4'] },
      }),
    ]);
    expect(scenarioSchema.safeParse(s).success).toBe(false);
  });
});
