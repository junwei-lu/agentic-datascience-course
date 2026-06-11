import { describe, expect, it } from 'vitest';

import { filmSchema, filmStepSchema } from './film';

const VALID = {
  schema: 'film/v1',
  id: 'f2-hook-lifecycle',
  title: 'Hook Lifecycle',
  lesson: 'c2',
  svg: 'src/assets/diagrams/f2-hook-lifecycle.svg',
  steps: [
    { caption_md: 'The agent works.', active: ['n-agent'] },
    {
      caption_md: 'The hook **fires**.',
      active: ['e-result-hook', 'n-hook'],
      code: { lang: 'json', content: '{\n  "hooks": {}\n}', line: 2 },
    },
  ],
};

describe('filmSchema (film/v1)', () => {
  it('accepts a minimal valid film', () => {
    expect(filmSchema.parse(VALID)).toMatchObject({ id: 'f2-hook-lifecycle' });
  });

  it('pins the schema tag to film/v1', () => {
    expect(filmSchema.safeParse({ ...VALID, schema: 'film/v2' }).success).toBe(false);
  });

  it('requires a lowercase lesson code and an .svg diagram path', () => {
    expect(filmSchema.safeParse({ ...VALID, lesson: 'C2' }).success).toBe(false);
    expect(filmSchema.safeParse({ ...VALID, svg: 'diagram.png' }).success).toBe(false);
  });

  it('rejects single-step films (a film is a sequence)', () => {
    expect(filmSchema.safeParse({ ...VALID, steps: VALID.steps.slice(0, 1) }).success).toBe(false);
  });

  it('is strict — unknown keys are authoring mistakes', () => {
    expect(filmSchema.safeParse({ ...VALID, autoplay: true }).success).toBe(false);
  });
});

describe('filmStepSchema', () => {
  const step = VALID.steps[1]!;

  it('requires at least one active id (every beat points somewhere)', () => {
    expect(filmStepSchema.safeParse({ ...step, active: [] }).success).toBe(false);
  });

  it('requires exactly one of code.content / code.ref', () => {
    const both = { ...step, code: { lang: 'json', content: '{}', ref: 'x.json', line: 1 } };
    const neither = { ...step, code: { lang: 'json', line: 1 } };
    const refOnly = { ...step, code: { lang: 'json', ref: 'x.json', line: 1 } };
    expect(filmStepSchema.safeParse(both).success).toBe(false);
    expect(filmStepSchema.safeParse(neither).success).toBe(false);
    expect(filmStepSchema.safeParse(refOnly).success).toBe(true);
  });

  it('requires a positive 1-based code line', () => {
    expect(
      filmStepSchema.safeParse({ ...step, code: { lang: 'json', content: '{}', line: 0 } }).success,
    ).toBe(false);
  });
});
