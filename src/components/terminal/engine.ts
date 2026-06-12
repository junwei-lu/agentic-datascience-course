/**
 * engine.ts — the tsim/v1 scenario engine: a PURE, timer-free reducer.
 * All timing lives in frames.ts; all side effects (journal, DOM) live in
 * Terminal.tsx + journal-bridge.ts. Everything here is unit-testable with
 * plain event sequences (the golden playthrough is exactly that).
 *
 * Frozen semantic rulings implemented (docs/authoring.md §4):
 *  - `placeholder` is the canonical guided-mode input (RUN_STEP submits it);
 *  - `predict` shows after a matched input, before the step's frames;
 *  - approval `goto: next` = the remaining frames of the current step;
 *    a step id = jump to that step (awaiting its input);
 *  - "n" branches play their detour frames, then REJOIN the named step
 *    with a re-prompt; `fs_effects` apply EXACTLY ONCE, at successful step
 *    completion (never on a refused branch) — fs is DERIVED by folding
 *    fs_initial + the effects of applied steps, so it is idempotent under
 *    branch/rejoin/replay;
 *  - `lang_sensitive` frames may carry `text_r` (R-mode override);
 *  - registry interjections answer from the CURRENT derived fs and never
 *    consume an attempt.
 */
import { matchesAccept, type AcceptRule } from './matcher';
import {
  evalRegistry,
  registryFallback,
  type FsView,
  type RegistryPackData,
} from './registry';

export type { FsView, RegistryPackData } from './registry';

/* ── scenario data (structurally compatible with schemas/scenario.ts) ── */

export type Tool = 'cc' | 'cx';
export type ScenarioLang = 'py' | 'r' | 'any';

export type FrameType =
  | 'banner'
  | 'system'
  | 'agent_text'
  | 'tool_call'
  | 'tool_result'
  | 'hook_event'
  | 'approval'
  | 'file_diff'
  | 'error'
  | 'success';

export interface BranchArm {
  /** Step id to jump to, or the keyword "next". */
  goto?: string;
  frames?: Frame[];
  /** Step id to replay (re-prompt) after the detour frames. */
  rejoin?: string;
}

export interface Frame {
  type: FrameType;
  text: string;
  text_r?: string;
  delay_ms?: number;
  typing?: number | false;
  lang_sensitive?: boolean;
  branch?: { y?: BranchArm; n?: BranchArm };
}

export interface Predict {
  question: string;
  options: { id: string; text: string; correct?: boolean; note?: string }[];
}

export interface FsEffect {
  op: 'create' | 'modify' | 'delete';
  path: string;
  badge?: string;
}

export interface Callout {
  /** "frame:<n>" (1-based) or "line:/regex/". */
  anchor: string;
  text: string;
  tone: 'note' | 'warn' | 'win';
}

export type InputKind = 'command' | 'agent_prompt' | 'approval' | 'keypress';

export interface ScenarioStep {
  id: string;
  input: {
    kind: InputKind;
    accept: AcceptRule[];
    hints: string[];
    placeholder: string;
  };
  predict?: Predict;
  frames: Frame[];
  fs_effects?: FsEffect[];
  callouts?: Callout[];
}

/** One research-loop iteration record an on_complete can file into loopLog. */
export interface LoopIterationEffect {
  iteration: number;
  severityBefore: number;
  severityAfter: number;
  humanGated?: boolean;
  note?: string;
}

export type OnCompleteEffect =
  | { emit: string }
  | { unlock: string }
  | { journal_stub: string }
  | { loop_iteration: LoopIterationEffect };

export interface ScenarioData {
  schema: 'tsim/v1';
  meta: {
    id: string;
    title: string;
    lesson: string;
    tool: Tool;
    lang: ScenarioLang;
    variant_of?: string;
    est_minutes: number;
    milestone: string;
    role: string;
    prereqs: string[];
    on_complete: OnCompleteEffect[];
  };
  ui: { panes: ('terminal' | 'filetree')[]; free_registry: string[] };
  fs_initial: { path: string; note?: string; badge?: string }[];
  steps: ScenarioStep[];
  end: { message: string; markComplete: boolean };
}

/* ── engine state ────────────────────────────────────────────────────── */

export type Mode = 'guided' | 'typed' | 'free';
export type Lang = 'py' | 'r';
export type Phase =
  | 'awaiting-input'
  | 'awaiting-predict'
  | 'playing-frames'
  | 'awaiting-approval'
  | 'complete';

export type InputContext = 'shell' | 'session' | 'approval';

export interface CalloutRef {
  text: string;
  tone: 'note' | 'warn' | 'win';
}

export type TranscriptEntry =
  | { kind: 'input'; text: string; context: InputContext }
  | { kind: 'frame'; frameType: FrameType; text: string; callouts?: CalloutRef[] }
  | { kind: 'output'; text: string }
  | { kind: 'note'; tone: 'hint' | 'miss'; text: string }
  | { kind: 'predict'; question: string; chosen: string; correct: boolean; note?: string }
  | { kind: 'end'; text: string };

export interface FrameCursor {
  frameIndex: number;
  branch: Frame[] | null;
  branchIndex: number;
  rejoinStepId: string | null;
}

export interface PredictionRecord {
  optionId: string;
  correct: boolean;
}

export interface EngineState {
  scenario: ScenarioData | null;
  /** Packs enabled for this run (already filtered/ordered by free_registry). */
  packs: RegistryPackData[];
  mode: Mode;
  lang: Lang;
  reducedMotion: boolean;
  phase: Phase;
  stepIndex: number;
  cursor: FrameCursor;
  /** Append-only; the golden fixture snapshots transcriptToText() of this. */
  transcript: TranscriptEntry[];
  /** Step ids whose fs_effects have applied (exactly-once guard). */
  appliedFsSteps: string[];
  /** Per-step hint strikes used. */
  hints: Record<string, number>;
  /** Per-step failed attempts (registry interjections never count). */
  attempts: Record<string, number>;
  predictions: Record<string, PredictionRecord>;
  hintsUsed: number;
  /** Set by the third strike; the UI ghost-types it into the input. */
  ghostText: string | null;
  /** True between reaching `complete` and the host acking COMPLETION_FIRED. */
  pendingCompletion: boolean;
  /** Survives RESET — on_complete side effects fire exactly once. */
  completedFired: boolean;
}

export type EngineEvent =
  | { type: 'INIT'; scenario: ScenarioData | null; packs: RegistryPackData[]; opts?: EngineOptions }
  | { type: 'RUN_STEP' }
  | { type: 'SUBMIT_INPUT'; input: string }
  | { type: 'REQUEST_HINT' }
  | { type: 'ANSWER_PREDICT'; optionId: string }
  | { type: 'FRAME_DONE' }
  | { type: 'APPROVE'; answer: 'y' | 'n' }
  | { type: 'SKIP_TYPING' }
  | { type: 'SET_MODE'; mode: Mode }
  | { type: 'SET_LANG'; lang: Lang }
  | { type: 'COMPLETION_FIRED' }
  | { type: 'RESET' };

export interface EngineOptions {
  mode?: Mode;
  lang?: Lang;
  reducedMotion?: boolean;
}

/* ── init & selectors ────────────────────────────────────────────────── */

const emptyCursor = (): FrameCursor => ({
  frameIndex: 0,
  branch: null,
  branchIndex: 0,
  rejoinStepId: null,
});

export function createInitialState(
  scenario: ScenarioData | null,
  packs: RegistryPackData[],
  opts: EngineOptions = {},
): EngineState {
  const enabled = scenario
    ? scenario.ui.free_registry
        .map((id) => packs.find((p) => p.id === id))
        .filter((p): p is RegistryPackData => p !== undefined)
    : packs;
  return {
    scenario,
    packs: enabled,
    mode: opts.mode ?? (scenario ? 'guided' : 'free'),
    lang: opts.lang ?? 'py',
    reducedMotion: opts.reducedMotion ?? false,
    phase: 'awaiting-input',
    stepIndex: 0,
    cursor: emptyCursor(),
    transcript: [],
    appliedFsSteps: [],
    hints: {},
    attempts: {},
    predictions: {},
    hintsUsed: 0,
    ghostText: null,
    pendingCompletion: false,
    completedFired: false,
  };
}

export const currentStep = (state: EngineState): ScenarioStep | null =>
  state.scenario?.steps[state.stepIndex] ?? null;

/** The frame the cursor points at (the one being played / awaiting approval). */
export function currentFrame(state: EngineState): Frame | null {
  const step = currentStep(state);
  if (!step) return null;
  const { cursor } = state;
  if (cursor.branch) return cursor.branch[cursor.branchIndex] ?? null;
  return step.frames[cursor.frameIndex] ?? null;
}

/** Resolve a frame's text for the current language (frozen ruling: text_r). */
export const resolveFrameText = (frame: Frame, lang: Lang): string =>
  lang === 'r' && frame.lang_sensitive && frame.text_r !== undefined ? frame.text_r : frame.text;

/** Derived fs: fold fs_initial + effects of applied steps, in applied order. */
export function deriveFs(state: EngineState): FsView[] {
  const map = new Map<string, FsView>();
  for (const f of state.scenario?.fs_initial ?? []) {
    map.set(f.path, { path: f.path, note: f.note, badge: f.badge });
  }
  for (const stepId of state.appliedFsSteps) {
    const step = state.scenario?.steps.find((s) => s.id === stepId);
    for (const fx of step?.fs_effects ?? []) {
      if (fx.op === 'delete') {
        map.delete(fx.path);
      } else if (fx.op === 'create') {
        map.set(fx.path, { path: fx.path, badge: fx.badge });
      } else {
        const prev = map.get(fx.path);
        map.set(fx.path, { path: fx.path, note: prev?.note, badge: fx.badge ?? prev?.badge });
      }
    }
  }
  return [...map.values()];
}

/** Hint ladder for a step: up to two authored hints, then ghost-type. */
export const hintLadderLength = (step: ScenarioStep): number =>
  Math.min(step.input.hints.length, 2) + 1;

export const hintsUsedFor = (state: EngineState, stepId: string): number =>
  state.hints[stepId] ?? 0;

const inputContextOf = (state: EngineState): 'shell' | 'session' => {
  if (state.mode === 'free' || !state.scenario) return 'shell';
  const step = currentStep(state);
  if (!step) return 'shell'; // post-completion lookups read as shell commands
  return step.input.kind === 'command' ? 'shell' : 'session';
};

const milestoneStatus = (state: EngineState) =>
  state.scenario
    ? {
        lesson: state.scenario.meta.lesson.toLowerCase(),
        done: state.appliedFsSteps.length,
        total: state.scenario.steps.length,
      }
    : null;

/* ── internal helpers (all pure) ─────────────────────────────────────── */

const append = (state: EngineState, ...entries: TranscriptEntry[]): EngineState => ({
  ...state,
  transcript: [...state.transcript, ...entries],
});

const indexOfStep = (scenario: ScenarioData, id: string): number =>
  scenario.steps.findIndex((s) => s.id === id);

const parseLineAnchor = (anchor: string): RegExp | null => {
  const m = /^line:\/(.+)\/$/.exec(anchor);
  if (!m) return null;
  try {
    return new RegExp(m[1] as string);
  } catch {
    return null;
  }
};

/**
 * Callouts anchored to a MAIN frame: `frame:<n>` is 1-based; `line:/re/`
 * resolves to the first main frame whose resolved text matches.
 */
function calloutsForFrame(state: EngineState, step: ScenarioStep, frameIndex: number): CalloutRef[] {
  const out: CalloutRef[] = [];
  for (const c of step.callouts ?? []) {
    const frameMatch = /^frame:(\d+)$/.exec(c.anchor);
    if (frameMatch) {
      if (Number(frameMatch[1]) === frameIndex + 1) out.push({ text: c.text, tone: c.tone });
      continue;
    }
    const re = parseLineAnchor(c.anchor);
    if (!re) continue;
    const firstMatch = step.frames.findIndex((f) => re.test(resolveFrameText(f, state.lang)));
    if (firstMatch === frameIndex) out.push({ text: c.text, tone: c.tone });
  }
  return out;
}

/** Commit the cursor's frame to the transcript (with anchored callouts). */
function commitCurrentFrame(state: EngineState): EngineState {
  const step = currentStep(state);
  const frame = currentFrame(state);
  if (!step || !frame) return state;
  const text = resolveFrameText(frame, state.lang);
  const callouts = state.cursor.branch
    ? [] // detour frames cannot carry anchors (they index the main frames)
    : calloutsForFrame(state, step, state.cursor.frameIndex);
  return append(state, {
    kind: 'frame',
    frameType: frame.type,
    text,
    ...(callouts.length > 0 ? { callouts } : {}),
  });
}

/** Successful end of a step: fs_effects exactly once, then advance/complete. */
function completeStep(state: EngineState): EngineState {
  const scenario = state.scenario;
  const step = currentStep(state);
  if (!scenario || !step) return state;
  const appliedFsSteps = state.appliedFsSteps.includes(step.id)
    ? state.appliedFsSteps
    : [...state.appliedFsSteps, step.id];
  const nextIndex = state.stepIndex + 1;
  if (nextIndex < scenario.steps.length) {
    return {
      ...state,
      appliedFsSteps,
      stepIndex: nextIndex,
      phase: 'awaiting-input',
      cursor: emptyCursor(),
    };
  }
  let s: EngineState = {
    ...state,
    appliedFsSteps,
    stepIndex: nextIndex,
    phase: 'complete',
    cursor: emptyCursor(),
  };
  s = append(s, { kind: 'end', text: scenario.end.message });
  if (!s.completedFired) s = { ...s, pendingCompletion: true };
  return s;
}

/** Advance within the step's MAIN frames (cursor.frameIndex + 1 or done). */
function advanceMain(state: EngineState): EngineState {
  const step = currentStep(state);
  if (!step) return state;
  const frameIndex = state.cursor.frameIndex + 1;
  if (frameIndex < step.frames.length) {
    return { ...state, phase: 'playing-frames', cursor: { ...state.cursor, frameIndex } };
  }
  return completeStep(state);
}

/** Advance the cursor after a committed non-approval frame. */
function advanceCursor(state: EngineState): EngineState {
  const { cursor } = state;
  if (cursor.branch) {
    const branchIndex = cursor.branchIndex + 1;
    if (branchIndex < cursor.branch.length) {
      return { ...state, cursor: { ...cursor, branchIndex } };
    }
    if (cursor.rejoinStepId !== null && state.scenario) {
      const idx = indexOfStep(state.scenario, cursor.rejoinStepId);
      return {
        ...state,
        stepIndex: idx >= 0 ? idx : state.stepIndex,
        phase: 'awaiting-input',
        cursor: emptyCursor(),
      };
    }
    // Detour without rejoin: resume the main frames past the approval.
    return advanceMain({
      ...state,
      cursor: { ...cursor, branch: null, branchIndex: 0, rejoinStepId: null },
    });
  }
  return advanceMain(state);
}

function reduceFrameDone(state: EngineState): EngineState {
  if (state.phase !== 'playing-frames') return state;
  const frame = currentFrame(state);
  if (!frame) return completeStep(state); // defensive: empty frame list
  const s = commitCurrentFrame(state);
  if (frame.type === 'approval') return { ...s, phase: 'awaiting-approval' };
  return advanceCursor(s);
}

const MISS_NOTE = 'The simulator expected something else for this step — the Hint button can help.';

function reduceSubmit(state: EngineState, input: string): EngineState {
  const trimmed = input.trim();
  if (trimmed === '') return state;

  // Free-type mode (the A3 playground): registry-only.
  if (state.mode === 'free' || !state.scenario) {
    const env = { context: 'shell' as const, fs: deriveFs(state), milestone: milestoneStatus(state) };
    const out = evalRegistry(trimmed, state.packs, env) ?? registryFallback(state.packs, 'shell');
    return append(
      state,
      { kind: 'input', text: trimmed, context: 'shell' },
      { kind: 'output', text: out },
    );
  }

  // After completion the printout stays live for registry lookups
  // (`make check-<lesson>` now reports the punched ticket).
  if (state.phase === 'complete') {
    const context = inputContextOf(state);
    const env = { context, fs: deriveFs(state), milestone: milestoneStatus(state) };
    const out = evalRegistry(trimmed, state.packs, env) ?? registryFallback(state.packs, context);
    return append(
      state,
      { kind: 'input', text: trimmed, context },
      { kind: 'output', text: out },
    );
  }

  if (state.phase !== 'awaiting-input') return state;
  const step = currentStep(state);
  if (!step) return state;
  const context = inputContextOf(state);

  // 1. The step's own matcher.
  if (matchesAccept(trimmed, step.input.accept)) {
    let s = append(state, { kind: 'input', text: trimmed, context });
    s = { ...s, ghostText: null };
    if (step.predict) return { ...s, phase: 'awaiting-predict' };
    return { ...s, phase: 'playing-frames', cursor: emptyCursor() };
  }

  // 2. Registry interjection — answered from the derived fs, no attempt consumed.
  const out = evalRegistry(trimmed, state.packs, {
    context,
    fs: deriveFs(state),
    milestone: milestoneStatus(state),
  });
  if (out !== null) {
    return append(
      state,
      { kind: 'input', text: trimmed, context },
      { kind: 'output', text: out },
    );
  }

  // 3. Miss: count an attempt, nudge toward the hint ladder.
  const attempts = { ...state.attempts, [step.id]: (state.attempts[step.id] ?? 0) + 1 };
  return append(
    { ...state, attempts },
    { kind: 'input', text: trimmed, context },
    { kind: 'note', tone: 'miss', text: MISS_NOTE },
  );
}

function reduceRunStep(state: EngineState): EngineState {
  if (state.phase !== 'awaiting-input' || state.mode === 'free') return state;
  const step = currentStep(state);
  if (!step) return state;
  // Guided mode bypasses the matcher: the placeholder IS the canonical input.
  let s = append(state, {
    kind: 'input',
    text: step.input.placeholder,
    context: inputContextOf(state),
  });
  s = { ...s, ghostText: null };
  if (step.predict) return { ...s, phase: 'awaiting-predict' };
  return { ...s, phase: 'playing-frames', cursor: emptyCursor() };
}

function reduceHint(state: EngineState): EngineState {
  if (state.phase !== 'awaiting-input' || !state.scenario) return state;
  const step = currentStep(state);
  if (!step) return state;
  const used = state.hints[step.id] ?? 0;
  if (used >= hintLadderLength(step)) return state; // capped
  const authored = step.input.hints.slice(0, 2);
  const next: EngineState = {
    ...state,
    hints: { ...state.hints, [step.id]: used + 1 },
    hintsUsed: state.hintsUsed + 1,
  };
  if (used < authored.length) {
    return append(next, { kind: 'note', tone: 'hint', text: authored[used] as string });
  }
  // Third strike: ghost-type the canonical input ("show me").
  return append(
    { ...next, ghostText: step.input.placeholder },
    { kind: 'note', tone: 'hint', text: `Show me: ${step.input.placeholder}` },
  );
}

function reducePredict(state: EngineState, optionId: string): EngineState {
  if (state.phase !== 'awaiting-predict') return state;
  const step = currentStep(state);
  const predict = step?.predict;
  if (!step || !predict) return state;
  const option = predict.options.find((o) => o.id === optionId);
  if (!option) return state;
  const correct = option.correct === true;
  let s: EngineState = {
    ...state,
    predictions: { ...state.predictions, [step.id]: { optionId, correct } },
  };
  s = append(s, {
    kind: 'predict',
    question: predict.question,
    chosen: option.text,
    correct,
    ...(option.note !== undefined ? { note: option.note } : {}),
  });
  // Recorded, never penalized: frames play regardless of the answer.
  return { ...s, phase: 'playing-frames', cursor: emptyCursor() };
}

function reduceApprove(state: EngineState, answer: 'y' | 'n'): EngineState {
  if (state.phase !== 'awaiting-approval') return state;
  const frame = currentFrame(state);
  if (!frame) return state;
  let s = append(state, { kind: 'input', text: answer, context: 'approval' });
  const arm = frame.branch?.[answer];
  if (arm?.frames) {
    return {
      ...s,
      phase: 'playing-frames',
      cursor: {
        ...s.cursor,
        branch: arm.frames,
        branchIndex: 0,
        rejoinStepId: arm.rejoin ?? null,
      },
    };
  }
  if (arm?.goto !== undefined && arm.goto !== 'next' && state.scenario) {
    const idx = indexOfStep(state.scenario, arm.goto);
    if (idx >= 0) {
      return { ...s, stepIndex: idx, phase: 'awaiting-input', cursor: emptyCursor() };
    }
  }
  // Default (and `goto: next`): the remaining frames of the current step.
  return advanceMain({ ...s, phase: 'playing-frames' });
}

/** Deterministic flush: identical transcript to timed playback, instantly. */
function reduceSkip(state: EngineState): EngineState {
  let s = state;
  while (s.phase === 'playing-frames') s = reduceFrameDone(s);
  return s;
}

/* ── the reducer ─────────────────────────────────────────────────────── */

export function reduce(state: EngineState, event: EngineEvent): EngineState {
  switch (event.type) {
    case 'INIT':
      return createInitialState(event.scenario, event.packs, event.opts);
    case 'RUN_STEP':
      return reduceRunStep(state);
    case 'SUBMIT_INPUT':
      return reduceSubmit(state, event.input);
    case 'REQUEST_HINT':
      return reduceHint(state);
    case 'ANSWER_PREDICT':
      return reducePredict(state, event.optionId);
    case 'FRAME_DONE':
      return reduceFrameDone(state);
    case 'APPROVE':
      return reduceApprove(state, event.answer);
    case 'SKIP_TYPING':
      return reduceSkip(state);
    case 'SET_MODE':
      // Mode switches preserve the transcript and position (guided ⇄ typed).
      return state.mode === event.mode ? state : { ...state, mode: event.mode };
    case 'SET_LANG':
      // Follows the global $lang atom; future lang_sensitive frames re-resolve.
      return state.lang === event.lang ? state : { ...state, lang: event.lang };
    case 'COMPLETION_FIRED':
      return { ...state, pendingCompletion: false, completedFired: true };
    case 'RESET':
      return {
        ...createInitialState(state.scenario, state.packs, {
          mode: state.mode,
          lang: state.lang,
          reducedMotion: state.reducedMotion,
        }),
        packs: state.packs, // already filtered — don't re-filter against ids
        completedFired: state.completedFired, // on_complete fires exactly once
      };
  }
}

/* ── transcript rendering (golden-fixture format) ────────────────────── */

const promptPrefix = (state: EngineState, context: InputContext): string => {
  if (context === 'shell') return '$';
  if (context === 'approval') return '(y/n)';
  return state.scenario?.meta.tool === 'cx' ? 'codex ❯' : 'claude ❯';
};

/**
 * Plain-text transcript — the format the golden playthrough fixture
 * snapshots, and the determinism tests compare. Keep stable: changing it
 * invalidates committed fixtures.
 */
export function transcriptToText(state: EngineState): string {
  const lines: string[] = [];
  for (const e of state.transcript) {
    switch (e.kind) {
      case 'input':
        lines.push(`${promptPrefix(state, e.context)} ${e.text}`);
        break;
      case 'frame':
        lines.push(`[${e.frameType}] ${e.text}`);
        for (const c of e.callouts ?? []) lines.push(`  ※ (${c.tone}) ${c.text}`);
        break;
      case 'output':
        lines.push(e.text);
        break;
      case 'note':
        lines.push(`(${e.tone}) ${e.text}`);
        break;
      case 'predict':
        lines.push(`(predict) ${e.question} → ${e.chosen} ${e.correct ? '✓' : '·'}`);
        if (e.note !== undefined) lines.push(`  ${e.note}`);
        break;
      case 'end':
        lines.push(`⁂ ${e.text}`);
        break;
    }
  }
  return lines.join('\n');
}
