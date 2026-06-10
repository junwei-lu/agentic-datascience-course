/**
 * engine.ts unit tests — the frozen tsim/v1 semantic rulings as executable
 * spec: guided auto-submit, hint ladder, approval branching (y continues /
 * n detours-and-rejoins / goto jumps), fs idempotence through
 * refuse-rejoin-complete, registry interjection neutrality, predict
 * recording, on_complete exactly-once (incl. RESET replay), and
 * timed-vs-flushed transcript determinism.
 */
import { describe, expect, it } from 'vitest';

import {
  createInitialState,
  deriveFs,
  hintLadderLength,
  reduce,
  transcriptToText,
  type EngineEvent,
  type EngineState,
  type RegistryPackData,
  type ScenarioData,
  type ScenarioStep,
} from './engine';

/* ── fixtures ────────────────────────────────────────────────────────── */

const step1: ScenarioStep = {
  id: 's1',
  input: { kind: 'command', accept: [{ exact: 'go' }], hints: ['h1', 'h2'], placeholder: 'go' },
  frames: [
    { type: 'system', text: 'sys-one' },
    {
      type: 'approval',
      text: 'apply? (y/n)',
      branch: {
        y: { goto: 'next' },
        n: { frames: [{ type: 'agent_text', text: 'refused' }], rejoin: 's1' },
      },
    },
    { type: 'success', text: 'done-1' },
  ],
  fs_effects: [{ op: 'create', path: 'made.txt', badge: 'new' }],
};

const step2: ScenarioStep = {
  id: 's2',
  input: {
    kind: 'agent_prompt',
    accept: [{ keywords: { require: [['alpha'], ['two']] } }],
    hints: ['h-only'],
    placeholder: 'alpha two',
  },
  predict: {
    question: 'q?',
    options: [
      { id: 'a', text: 'A', correct: true, note: 'n-a' },
      { id: 'b', text: 'B', note: 'n-b' },
    ],
  },
  frames: [
    { type: 'agent_text', text: 'two-a' },
    { type: 'success', text: 'two-b' },
  ],
  fs_effects: [
    { op: 'modify', path: 'made.txt', badge: 'touched' },
    { op: 'create', path: 'log/x.md' },
  ],
};

const scenario = (steps: ScenarioStep[]): ScenarioData => ({
  schema: 'tsim/v1',
  meta: {
    id: 'test-scn-cc',
    title: 'Test',
    lesson: 'C2',
    tool: 'cc',
    lang: 'py',
    est_minutes: 1,
    milestone: 'C2',
    role: 'tester',
    prereqs: [],
    on_complete: [{ journal_stub: 'stub' }],
  },
  ui: { panes: ['terminal', 'filetree'], free_registry: ['test'] },
  fs_initial: [{ path: 'CLAUDE.md' }],
  steps,
  end: { message: 'fin', markComplete: true },
});

const pack: RegistryPackData = {
  id: 'test',
  context: 'shell',
  rules: [
    { match: { regex: '^ls(\\s.*)?$' }, template: 'filetree_ls' },
    { match: { regex: '^cat\\s+\\S+$' }, template: 'cat_from_fs' },
    { match: { regex: '^make check-[a-f]\\d$' }, template: 'milestone_check' },
  ],
};

const init = (steps: ScenarioStep[] = [step1, step2], mode: 'guided' | 'typed' = 'typed') =>
  createInitialState(scenario(steps), [pack], { mode });

const run = (s: EngineState, ...events: EngineEvent[]) => events.reduce(reduce, s);

/** Pump FRAME_DONE while frames are playing (the "timed" playback path). */
function drain(s: EngineState): EngineState {
  let guard = 0;
  while (s.phase === 'playing-frames' && guard++ < 500) s = reduce(s, { type: 'FRAME_DONE' });
  expect(guard).toBeLessThan(500);
  return s;
}

const fsPaths = (s: EngineState) => deriveFs(s).map((f) => f.path);

/* ── guided mode ─────────────────────────────────────────────────────── */

describe('guided mode', () => {
  it('RUN_STEP auto-submits the placeholder (the canonical input)', () => {
    let s = init([step1, step2], 'guided');
    s = reduce(s, { type: 'RUN_STEP' });
    expect(s.transcript[0]).toEqual({ kind: 'input', text: 'go', context: 'shell' });
    expect(s.phase).toBe('playing-frames');
  });

  it('SET_MODE preserves the transcript and position', () => {
    let s = run(init(), { type: 'SUBMIT_INPUT', input: 'go' });
    s = drain(s); // stops at the approval
    const before = s.transcript;
    s = reduce(s, { type: 'SET_MODE', mode: 'guided' });
    expect(s.mode).toBe('guided');
    expect(s.transcript).toBe(before);
    expect(s.phase).toBe('awaiting-approval');
  });
});

/* ── attempts, interjections, hints ──────────────────────────────────── */

describe('input handling', () => {
  it('counts a miss as an attempt with a gentle note', () => {
    const s = reduce(init(), { type: 'SUBMIT_INPUT', input: 'nonsense xyz' });
    expect(s.attempts['s1']).toBe(1);
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'note', tone: 'miss' });
    expect(s.phase).toBe('awaiting-input');
  });

  it('registry interjections answer without consuming an attempt', () => {
    let s = reduce(init(), { type: 'SUBMIT_INPUT', input: 'ls' });
    expect(s.attempts['s1']).toBeUndefined();
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'output', text: 'CLAUDE.md' });
    expect(s.phase).toBe('awaiting-input');
    // …and they read the CURRENT derived fs: made.txt does not exist yet.
    s = reduce(s, { type: 'SUBMIT_INPUT', input: 'cat made.txt' });
    expect(s.attempts['s1']).toBeUndefined();
    expect(s.transcript.at(-1)).toMatchObject({
      kind: 'output',
      text: 'cat: made.txt: no such file in this simulation',
    });
  });

  it('ignores input while frames are playing', () => {
    const s = run(init(), { type: 'SUBMIT_INPUT', input: 'go' });
    expect(reduce(s, { type: 'SUBMIT_INPUT', input: 'go' })).toBe(s);
  });
});

describe('hint ladder (three strikes)', () => {
  it('progresses nudge → shape → ghost-typed placeholder, then caps', () => {
    let s = init();
    s = reduce(s, { type: 'REQUEST_HINT' });
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'note', tone: 'hint', text: 'h1' });
    expect(s.ghostText).toBeNull();
    s = reduce(s, { type: 'REQUEST_HINT' });
    expect(s.transcript.at(-1)).toMatchObject({ text: 'h2' });
    s = reduce(s, { type: 'REQUEST_HINT' });
    expect(s.ghostText).toBe('go');
    expect(s.hintsUsed).toBe(3);
    // capped: the fourth request is a no-op
    const after = reduce(s, { type: 'REQUEST_HINT' });
    expect(after).toBe(s);
  });

  it('ladders are per step (isolation), shorter when fewer hints authored', () => {
    expect(hintLadderLength(step1)).toBe(3);
    expect(hintLadderLength(step2)).toBe(2); // one authored hint + ghost
    let s = run(init(), { type: 'REQUEST_HINT' }, { type: 'REQUEST_HINT' });
    s = drain(run(drain(run(s, { type: 'SUBMIT_INPUT', input: 'go' })), { type: 'APPROVE', answer: 'y' }));
    expect(s.stepIndex).toBe(1);
    s = reduce(s, { type: 'REQUEST_HINT' });
    expect(s.hints['s2']).toBe(1); // fresh ladder — s1's strikes don't leak
    expect(s.transcript.at(-1)).toMatchObject({ text: 'h-only' });
    s = reduce(s, { type: 'REQUEST_HINT' });
    expect(s.ghostText).toBe('alpha two'); // second strike ghosts (only 1 authored)
  });
});

/* ── approval branching ──────────────────────────────────────────────── */

describe('approval branching', () => {
  const toApproval = () => drain(run(init(), { type: 'SUBMIT_INPUT', input: 'go' }));

  it('plays frames up to the approval and waits', () => {
    const s = toApproval();
    expect(s.phase).toBe('awaiting-approval');
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'frame', frameType: 'approval' });
  });

  it('y (goto: next) continues with the remaining frames and completes the step', () => {
    const s = drain(reduce(toApproval(), { type: 'APPROVE', answer: 'y' }));
    expect(s.transcript.at(-1)).toMatchObject({ frameType: 'success', text: 'done-1' });
    expect(s.stepIndex).toBe(1);
    expect(s.phase).toBe('awaiting-input');
    expect(fsPaths(s)).toContain('made.txt');
  });

  it('n plays the detour frames, then rejoins the named step with a re-prompt', () => {
    const s = drain(reduce(toApproval(), { type: 'APPROVE', answer: 'n' }));
    expect(s.transcript.map((e) => (e.kind === 'frame' ? e.text : null))).toContain('refused');
    expect(s.stepIndex).toBe(0); // back at s1
    expect(s.phase).toBe('awaiting-input');
    expect(fsPaths(s)).not.toContain('made.txt'); // refused branch: NO fs_effects
  });

  it('fs_effects apply exactly once through refuse → rejoin → complete', () => {
    let s = drain(reduce(toApproval(), { type: 'APPROVE', answer: 'n' }));
    s = drain(run(s, { type: 'SUBMIT_INPUT', input: 'go' }));
    s = drain(reduce(s, { type: 'APPROVE', answer: 'y' }));
    expect(s.appliedFsSteps).toEqual(['s1']);
    expect(deriveFs(s).filter((f) => f.path === 'made.txt')).toHaveLength(1);
  });

  it('a step-id goto jumps to that step (awaiting its input, no fs_effects)', () => {
    const jumper: ScenarioStep = {
      ...step1,
      frames: [
        {
          type: 'approval',
          text: 'jump? (y/n)',
          branch: { y: { goto: 's3' }, n: { goto: 'next' } },
        },
        { type: 'success', text: 'fell through' },
      ],
    };
    const s3: ScenarioStep = { ...step2, id: 's3', predict: undefined };
    let s = createInitialState(scenario([jumper, step2, s3]), [pack], { mode: 'typed' });
    s = drain(run(s, { type: 'SUBMIT_INPUT', input: 'go' }));
    expect(s.phase).toBe('awaiting-approval');
    s = reduce(s, { type: 'APPROVE', answer: 'y' });
    expect(s.stepIndex).toBe(2);
    expect(s.phase).toBe('awaiting-input');
    expect(fsPaths(s)).not.toContain('made.txt'); // jumped away ≠ completed
  });
});

/* ── predict frames ──────────────────────────────────────────────────── */

describe('predict frames', () => {
  const atPredict = () => {
    let s = drain(run(init(), { type: 'SUBMIT_INPUT', input: 'go' }));
    s = drain(reduce(s, { type: 'APPROVE', answer: 'y' }));
    return reduce(s, { type: 'SUBMIT_INPUT', input: 'alpha two please' });
  };

  it('shows after a matched input, before the frames', () => {
    const s = atPredict();
    expect(s.phase).toBe('awaiting-predict');
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'input' });
  });

  it('records the answer and never blocks — wrong answers play on', () => {
    let s = reduce(atPredict(), { type: 'ANSWER_PREDICT', optionId: 'b' });
    expect(s.predictions['s2']).toEqual({ optionId: 'b', correct: false });
    expect(s.phase).toBe('playing-frames');
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'predict', correct: false, note: 'n-b' });
    s = drain(s);
    expect(s.phase).toBe('complete'); // no penalty, no retry loop
  });
});

/* ── completion, exactly-once, RESET ─────────────────────────────────── */

const complete = (s: EngineState): EngineState => {
  s = drain(run(s, { type: 'SUBMIT_INPUT', input: 'go' }));
  s = drain(reduce(s, { type: 'APPROVE', answer: 'y' }));
  s = reduce(s, { type: 'SUBMIT_INPUT', input: 'alpha two' });
  s = reduce(s, { type: 'ANSWER_PREDICT', optionId: 'a' });
  return drain(s);
};

describe('completion', () => {
  it('reaches complete with the end message and pending side effects', () => {
    const s = complete(init());
    expect(s.phase).toBe('complete');
    expect(s.transcript.at(-1)).toEqual({ kind: 'end', text: 'fin' });
    expect(s.pendingCompletion).toBe(true);
    expect(s.completedFired).toBe(false);
  });

  it('fires on_complete exactly once, including a RESET replay', () => {
    let s = complete(init());
    s = reduce(s, { type: 'COMPLETION_FIRED' });
    expect(s.completedFired).toBe(true);
    expect(s.pendingCompletion).toBe(false);
    s = reduce(s, { type: 'RESET' });
    expect(s.transcript).toEqual([]);
    expect(s.appliedFsSteps).toEqual([]);
    expect(s.completedFired).toBe(true); // the guard survives RESET
    s = complete(s);
    expect(s.phase).toBe('complete');
    expect(s.pendingCompletion).toBe(false); // never fires twice
  });

  it('keeps the printout live for registry lookups after the end', () => {
    const s = reduce(complete(init()), { type: 'SUBMIT_INPUT', input: 'make check-c2' });
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'output' });
    expect((s.transcript.at(-1) as { text: string }).text).toContain('✓ PASSED');
  });
});

/* ── determinism: timed vs flushed ───────────────────────────────────── */

describe('SKIP_TYPING determinism', () => {
  it('flushed playback produces the identical final transcript', () => {
    const timed = complete(init());

    let skipped = init();
    const flush = (s: EngineState) =>
      s.phase === 'playing-frames' ? reduce(s, { type: 'SKIP_TYPING' }) : s;
    skipped = flush(reduce(skipped, { type: 'SUBMIT_INPUT', input: 'go' }));
    skipped = flush(reduce(skipped, { type: 'APPROVE', answer: 'y' }));
    skipped = reduce(skipped, { type: 'SUBMIT_INPUT', input: 'alpha two' });
    skipped = flush(reduce(skipped, { type: 'ANSWER_PREDICT', optionId: 'a' }));

    expect(skipped.phase).toBe('complete');
    expect(transcriptToText(skipped)).toBe(transcriptToText(timed));
    expect(skipped.appliedFsSteps).toEqual(timed.appliedFsSteps);
  });

  it('SKIP_TYPING stops at approvals (they still require an answer)', () => {
    const s = reduce(run(init(), { type: 'SUBMIT_INPUT', input: 'go' }), { type: 'SKIP_TYPING' });
    expect(s.phase).toBe('awaiting-approval');
  });
});

/* ── free-type mode (registry-only, the A3 playground) ───────────────── */

describe('free-type mode', () => {
  it('answers everything from the registry with a gentle fallback', () => {
    let s = createInitialState(null, [pack], { mode: 'free' });
    s = reduce(s, { type: 'SUBMIT_INPUT', input: 'ls' });
    expect(s.transcript.at(-1)).toMatchObject({ kind: 'output', text: '(empty)' });
    s = reduce(s, { type: 'SUBMIT_INPUT', input: 'rm -rf /' });
    expect((s.transcript.at(-1) as { text: string }).text).toContain('Command not in this simulation');
    expect(s.phase).toBe('awaiting-input'); // free mode never advances steps
  });
});
