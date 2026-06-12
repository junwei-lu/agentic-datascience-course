import { describe, expect, it } from 'vitest';

import { rubricSchema, type RubricEntry } from '../../schemas/rubric';
import { TONE_LABEL, walk } from './walk';

const rubric: RubricEntry = rubricSchema.parse({
  id: 'test',
  lesson: 'C1',
  title: 'T',
  prompt: 'P',
  start: 'root',
  nodes: [
    {
      id: 'root',
      question: 'When?',
      branches: [
        { label: 'always', goto: 'enforce' },
        {
          label: 'one-off',
          outcome: { verdict: 'Just run it', tone: 'caution', rationale: 'r' },
        },
      ],
    },
    {
      id: 'enforce',
      question: 'Enforced?',
      branches: [
        { label: 'advice', outcome: { verdict: 'Instruction file', rationale: 'r2' } },
        { label: 'law', outcome: { verdict: 'Hook', rationale: 'r3' } },
      ],
    },
  ],
});

describe('walk', () => {
  it('starts at the start node with an empty path', () => {
    const s = walk(rubric, []);
    expect(s.current?.id).toBe('root');
    expect(s.outcome).toBeUndefined();
    expect(s.trail).toHaveLength(0);
  });

  it('follows a goto branch to the next question', () => {
    const s = walk(rubric, [0]);
    expect(s.current?.id).toBe('enforce');
    expect(s.trail).toHaveLength(1);
    expect(s.trail[0].branch.label).toBe('always');
  });

  it('lands on an outcome when a branch carries one', () => {
    const s = walk(rubric, [0, 1]);
    expect(s.current).toBeUndefined();
    expect(s.outcome?.verdict).toBe('Hook');
    expect(s.trail).toHaveLength(2);
  });

  it('reaches a direct outcome off the root', () => {
    const s = walk(rubric, [1]);
    expect(s.outcome?.verdict).toBe('Just run it');
    expect(s.outcome?.tone).toBe('caution');
  });

  it('truncates defensively on an out-of-range choice rather than throwing', () => {
    const s = walk(rubric, [9]);
    expect(s.current?.id).toBe('root');
    expect(s.trail).toHaveLength(0);
  });

  it('ignores path entries past a reached outcome', () => {
    const s = walk(rubric, [1, 0, 0]);
    expect(s.outcome?.verdict).toBe('Just run it');
    expect(s.trail).toHaveLength(1);
  });

  it('exposes a label for every tone', () => {
    expect(TONE_LABEL.recommend).toBeTruthy();
    expect(TONE_LABEL.caution).toBeTruthy();
    expect(TONE_LABEL.avoid).toBeTruthy();
    expect(TONE_LABEL.info).toBeTruthy();
  });
});

describe('rubricSchema', () => {
  const base = {
    id: 't',
    lesson: 'C1',
    title: 'T',
    prompt: 'P',
    start: 'a',
    nodes: [
      {
        id: 'a',
        question: 'q',
        branches: [
          { label: 'x', outcome: { verdict: 'V', rationale: 'r' } },
          { label: 'y', goto: 'a' },
        ],
      },
    ],
  };

  it('accepts a well-formed rubric', () => {
    expect(() => rubricSchema.parse(base)).not.toThrow();
  });

  it('rejects a start that names no node', () => {
    expect(() => rubricSchema.parse({ ...base, start: 'ghost' })).toThrow(/start/);
  });

  it('rejects a branch with both goto and outcome', () => {
    const bad = structuredClone(base);
    bad.nodes[0].branches[0] = {
      label: 'z',
      goto: 'a',
      outcome: { verdict: 'V', rationale: 'r' },
    } as never;
    expect(() => rubricSchema.parse(bad)).toThrow(/exactly one of goto/);
  });

  it('rejects a dangling goto', () => {
    const bad = structuredClone(base);
    bad.nodes[0].branches[1] = { label: 'y', goto: 'nowhere' } as never;
    expect(() => rubricSchema.parse(bad)).toThrow(/names no node/);
  });

  it('rejects duplicate node ids', () => {
    const bad = structuredClone(base);
    bad.nodes.push(structuredClone(base.nodes[0]));
    expect(() => rubricSchema.parse(bad)).toThrow(/duplicate node id/);
  });
});
