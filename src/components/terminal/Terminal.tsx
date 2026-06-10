/**
 * Terminal.tsx — the Field Terminal island (React 19, client:visible).
 *
 * Art direction (design/02 §Field Terminal): LIGHT tractor-feed printout —
 * perforated gutters both sides, 3px double-rule frame, ledger header,
 * prompt prefix in the tool's ink, tool calls indented behind a vertical
 * rule, stamp verdicts, blinking caret. NO mac chrome, NO dark slab,
 * NO CRT effects. All styling lives in terminal.css (loaded by
 * TerminalScenario.astro) so this bundle ships logic only.
 *
 * The island owns: variant selection by the global $tool atom (quiet note
 * for single-tool scenarios), the engine reducer loop, frame playback via
 * frames.ts, and completion side effects via journal-bridge.ts.
 */
import { useEffect, useReducer, useRef, useState, type ReactNode } from 'react';

import { $lang, $tool, TOOL_LABELS, type Tool } from '../../lib/store';
import {
  createInitialState,
  currentFrame,
  currentStep,
  deriveFs,
  hintLadderLength,
  hintsUsedFor,
  reduce,
  resolveFrameText,
  type FrameType,
  type RegistryPackData,
  type ScenarioData,
  type TranscriptEntry,
} from './engine';
import { playFrame } from './frames';
import { fileScenarioCompletion } from './journal-bridge';
import FsPanel from './FsPanel';

/* RegistryPackData is re-exported through engine for prop typing parity. */

export interface TerminalProps {
  scenarios: { cc?: ScenarioData; cx?: ScenarioData };
  packs: RegistryPackData[];
  /** Session label for the ledger header (the variant family id). */
  session: string;
}

/* ── small hooks ─────────────────────────────────────────────────────── */

function useAtomValue<T>(atom: { get(): T; listen(cb: (v: T) => void): () => void }, initial: T): T {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    setValue(atom.get());
    return atom.listen((v) => setValue(v));
  }, [atom]);
  return value;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

/* ── transcript rendering ────────────────────────────────────────────── */

const TOOL_PROMPT: Record<Tool, string> = { cc: 'claude ❯', cx: 'codex ❯' };

function verdict(frameType: FrameType, text: string): { label: string; kind: 'pass' | 'block' } | null {
  if (frameType !== 'hook_event') return null;
  if (/BLOCKING|FAILED/.test(text)) return { label: '✗ BLOCKED', kind: 'block' };
  if (/\bPASS(ED)?\b/.test(text)) return { label: '✓ PASSED', kind: 'pass' };
  return null;
}

function FrameText({ frameType, text }: { frameType: FrameType; text: string }) {
  if (frameType === 'file_diff') {
    return (
      <span className="ft-difftext">
        {text.split('\n').map((line, i) => (
          <span
            key={i}
            className={
              line.startsWith('+') ? 'ft-diff-add' : line.startsWith('-') ? 'ft-diff-del' : undefined
            }
          >
            {line}
            {'\n'}
          </span>
        ))}
      </span>
    );
  }
  return <>{text}</>;
}

function FrameView({
  frameType,
  text,
  children,
}: {
  frameType: FrameType;
  text: string;
  children?: ReactNode;
}) {
  const stamp = verdict(frameType, text);
  return (
    <div className={`ft-frame ft-${frameType}`}>
      {frameType === 'success' && <span className="ft-mark ft-mark-pass">✓ </span>}
      {frameType === 'error' && <span className="ft-mark ft-mark-fail">✗ </span>}
      <FrameText frameType={frameType} text={text} />
      {children}
      {stamp && <span className={`ft-stamp ft-stamp-${stamp.kind}`}>{stamp.label}</span>}
    </div>
  );
}

function EntryView({ entry, tool }: { entry: TranscriptEntry; tool: Tool }) {
  switch (entry.kind) {
    case 'input':
      return (
        <div className={`ft-line ft-in-${entry.context}`}>
          <span className="ft-prompt">
            {entry.context === 'shell' ? '$' : entry.context === 'approval' ? '(y/n)' : TOOL_PROMPT[tool]}
          </span>{' '}
          <span className="ft-typedtext">{entry.text}</span>
        </div>
      );
    case 'frame':
      return (
        <>
          <FrameView frameType={entry.frameType} text={entry.text} />
          {entry.callouts?.map((c, i) => (
            <aside key={i} className="ft-callout" data-tone={c.tone}>
              ※ {c.text}
            </aside>
          ))}
        </>
      );
    case 'output':
      return <div className="ft-frame ft-registry-out">{entry.text}</div>;
    case 'note':
      return <div className={`ft-note ft-note-${entry.tone}`}>{entry.text}</div>;
    case 'predict':
      return (
        <div className="ft-predict-record">
          <span className="ft-predict-q">{entry.question}</span>
          {' — you filed: '}
          <em>{entry.chosen}</em>{' '}
          <span className={entry.correct ? 'ft-mark-pass' : 'ft-mark-dim'}>
            {entry.correct ? '✓' : '·'}
          </span>
          {entry.note && <span className="ft-predict-note">{entry.note}</span>}
        </div>
      );
    case 'end':
      return <div className="ft-end">⁂ {entry.text}</div>;
  }
}

/* ── the island ──────────────────────────────────────────────────────── */

export default function Terminal({ scenarios, packs, session }: TerminalProps) {
  const tool = useAtomValue($tool, 'cc');
  const lang = useAtomValue($lang, 'py');
  const reducedMotion = useReducedMotion();

  const active: ScenarioData | null = scenarios[tool] ?? scenarios[tool === 'cc' ? 'cx' : 'cc'] ?? null;
  const twinMissing = active !== null && scenarios[tool] === undefined;

  const [state, dispatch] = useReducer(reduce, undefined, () =>
    createInitialState(active, packs, { lang: 'py' }),
  );

  // Re-arm when the global tool switch lands on the other variant.
  const activeIdRef = useRef(active?.meta.id);
  useEffect(() => {
    if (activeIdRef.current === active?.meta.id) return;
    activeIdRef.current = active?.meta.id;
    dispatch({ type: 'INIT', scenario: active, packs, opts: { lang } });
  }, [active?.meta.id]); // deliberately keyed on identity only

  // Language follows the global switcher (lang_sensitive frames re-resolve).
  useEffect(() => {
    dispatch({ type: 'SET_LANG', lang });
  }, [lang]);

  /* frame playback — frames.ts owns all timing */
  const playing = state.phase === 'playing-frames';
  const frame = playing ? currentFrame(state) : null;
  const playKey = playing
    ? `${state.stepIndex}:${state.cursor.frameIndex}:${state.cursor.branchIndex}:${state.transcript.length}`
    : 'idle';
  const [typed, setTyped] = useState<string | null>(null);
  useEffect(() => {
    if (!frame) {
      setTyped(null);
      return;
    }
    if (reducedMotion) {
      // Reduced motion renders the full remaining transcript instantly.
      setTyped(null);
      dispatch({ type: 'SKIP_TYPING' });
      return;
    }
    const handle = playFrame(resolveFrameText(frame, state.lang), frame, {
      onProgress: setTyped,
      onDone: () => dispatch({ type: 'FRAME_DONE' }),
    });
    return () => handle.cancel();
  }, [playKey, reducedMotion]); // playKey is unique per frame play

  /* completion side effects — exactly once (engine guard + idempotent bridge) */
  useEffect(() => {
    if (state.pendingCompletion && state.scenario) {
      fileScenarioCompletion(state.scenario, {
        mode: state.mode,
        hintsUsed: state.hintsUsed,
        predictions: state.predictions,
      });
      dispatch({ type: 'COMPLETION_FIRED' });
    }
  }, [state.pendingCompletion]);

  /* approval keyboard: y/n while awaiting — listener lives on THIS island's
     root (never document), so keystrokes in other widgets or a sibling
     Terminal can't cross-fire; editable targets and modifier chords are
     ignored. The approval group is focused on entry so plain y/n still
     works without a click. */
  const rootRef = useRef<HTMLDivElement>(null);
  const approvalRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.phase !== 'awaiting-approval') return;
    approvalRef.current?.focus();
    const root = rootRef.current;
    if (!root) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return; // browser shortcuts may contain y/n
      const t = e.target;
      if (t instanceof HTMLElement && t.closest('input, textarea, select, [contenteditable="true"]'))
        return;
      if (e.key === 'y' || e.key === 'Y') dispatch({ type: 'APPROVE', answer: 'y' });
      else if (e.key === 'n' || e.key === 'N') dispatch({ type: 'APPROVE', answer: 'n' });
    };
    root.addEventListener('keydown', onKey);
    return () => root.removeEventListener('keydown', onKey);
  }, [state.phase]);

  /* typed-mode input + ghost-typing (third hint strike) */
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const ghost = state.ghostText;
    if (!ghost) return;
    if (reducedMotion) {
      setInputValue(ghost);
      return;
    }
    let i = 0;
    const id = setInterval(() => {
      i += 1;
      setInputValue(ghost.slice(0, i));
      if (i >= ghost.length) {
        clearInterval(id);
        inputRef.current?.focus();
      }
    }, 24);
    return () => clearInterval(id);
  }, [state.ghostText, reducedMotion]);

  /* keep the log scrolled to the newest line */
  const logRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state.transcript.length, typed]);

  if (!active) {
    return <p className="ft-variant-note">No scenario variants available.</p>;
  }

  const step = currentStep(state);
  const fs = deriveFs(state);
  const showFsPane = active.ui.panes.includes('filetree');
  const activeTool = active.meta.tool;
  const guided = state.mode === 'guided';
  const hintsUsed = step ? hintsUsedFor(state, step.id) : 0;
  const hintCap = step ? hintLadderLength(step) : 0;

  const submitTyped = () => {
    if (inputValue.trim() === '') return;
    dispatch({ type: 'SUBMIT_INPUT', input: inputValue });
    setInputValue('');
  };

  return (
    <div className="ft" data-tool={activeTool} ref={rootRef}>
      <header className="ft-header">
        <span className="ft-title">
          Field Terminal — <span className="ft-session">session: {session}</span>
        </span>
        <span className="ft-chip">
          <span aria-hidden="true">{activeTool === 'cc' ? '✳' : '⬡'}</span> {TOOL_LABELS[activeTool]}
        </span>
        <div className="ft-modes" role="group" aria-label="Input mode">
          <button
            type="button"
            className="ft-mode-btn"
            aria-pressed={guided}
            onClick={() => dispatch({ type: 'SET_MODE', mode: 'guided' })}
          >
            Guided
          </button>
          <button
            type="button"
            className="ft-mode-btn"
            aria-pressed={state.mode === 'typed'}
            onClick={() => dispatch({ type: 'SET_MODE', mode: 'typed' })}
          >
            Type it
          </button>
        </div>
      </header>

      {twinMissing && (
        <p className="ft-variant-note">
          This run is scripted for {TOOL_LABELS[activeTool]} only — the {TOOL_LABELS[tool]} twin
          isn't rigged yet.
        </p>
      )}

      <div className="ft-body">
        <div className="ft-paper">
          <div className="ft-gutter" aria-hidden="true" />
          <div className="ft-feed">
            <div
              className="ft-log"
              ref={logRef}
              role="log"
              aria-live="polite"
              aria-label="Terminal transcript"
            >
              {state.transcript.map((entry, i) => (
                <EntryView key={i} entry={entry} tool={activeTool} />
              ))}
              {/* the in-flight frame animates outside the live region */}
              {frame && typed !== null && (
                <div aria-hidden="true">
                  <FrameView frameType={frame.type} text={typed}>
                    <span className="ft-caret" />
                  </FrameView>
                </div>
              )}
            </div>

            <div className="ft-controls">
              {playing && !reducedMotion && (
                <button
                  type="button"
                  className="ft-skip"
                  onClick={() => dispatch({ type: 'SKIP_TYPING' })}
                >
                  Skip typing ⇥
                </button>
              )}

              {state.phase === 'awaiting-approval' && (
                <div
                  className="ft-approval"
                  role="group"
                  aria-label="Approval required"
                  ref={approvalRef}
                  tabIndex={-1}
                >
                  <button type="button" onClick={() => dispatch({ type: 'APPROVE', answer: 'y' })}>
                    <kbd>y</kbd> approve
                  </button>
                  <button type="button" onClick={() => dispatch({ type: 'APPROVE', answer: 'n' })}>
                    <kbd>n</kbd> refuse
                  </button>
                </div>
              )}

              {state.phase === 'awaiting-predict' && step?.predict && (
                <PredictSlip
                  key={step.id}
                  scenarioId={active.meta.id}
                  stepId={step.id}
                  predict={step.predict}
                  onFile={(optionId) => dispatch({ type: 'ANSWER_PREDICT', optionId })}
                />
              )}

              {state.phase === 'awaiting-input' && step && guided && (
                <div className="ft-inputrow ft-guidedrow">
                  <span className="ft-prompt" aria-hidden="true">
                    {step.input.kind === 'command' ? '$' : TOOL_PROMPT[activeTool]}
                  </span>
                  <code className="ft-canonical">{step.input.placeholder}</code>
                  <button
                    type="button"
                    className="ft-run"
                    onClick={() => dispatch({ type: 'RUN_STEP' })}
                  >
                    Run ▸
                  </button>
                </div>
              )}

              {state.phase === 'awaiting-input' && step && !guided && (
                <div className="ft-inputrow">
                  <label
                    className="ft-prompt"
                    htmlFor={`ft-input-${active.meta.id}`}
                    aria-label={
                      step.input.kind === 'command' ? 'Shell command' : 'Prompt to the agent'
                    }
                  >
                    {step.input.kind === 'command' ? '$' : TOOL_PROMPT[activeTool]}
                  </label>
                  <input
                    id={`ft-input-${active.meta.id}`}
                    ref={inputRef}
                    className="ft-input"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitTyped();
                    }}
                  />
                  <button type="button" className="ft-run" onClick={submitTyped}>
                    Send
                  </button>
                  <button
                    type="button"
                    className="ft-hint"
                    disabled={hintsUsed >= hintCap}
                    onClick={() => dispatch({ type: 'REQUEST_HINT' })}
                  >
                    Hint{' '}
                    <span className="ft-strikes" aria-label={`${hintsUsed} of ${hintCap} hints used`}>
                      {Array.from({ length: hintCap }, (_, i) => (i < hintsUsed ? '●' : '○')).join('')}
                    </span>
                  </button>
                </div>
              )}

              {state.phase === 'complete' && (
                <div className="ft-complete">
                  <span className="ft-stamp ft-stamp-pass">✓ Run complete</span>
                  <button type="button" className="ft-reset" onClick={() => dispatch({ type: 'RESET' })}>
                    ↺ run it again
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="ft-gutter" aria-hidden="true" />
        </div>

        {showFsPane && <FsPanel fs={fs} />}
      </div>
    </div>
  );
}

/* ── predict slip (examination-slip radio UI) ────────────────────────── */

function PredictSlip({
  scenarioId,
  stepId,
  predict,
  onFile,
}: {
  scenarioId: string;
  stepId: string;
  predict: NonNullable<ScenarioData['steps'][number]['predict']>;
  onFile: (optionId: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <fieldset className="ft-predict-slip">
      <legend>Predict: {predict.question}</legend>
      {predict.options.map((o) => (
        <label key={o.id} className="ft-predict-option">
          <input
            type="radio"
            /* instance-scoped: two scenarios on one page must not share a radio group */
            name={`ft-predict-${scenarioId}-${stepId}`}
            value={o.id}
            checked={selected === o.id}
            onChange={() => setSelected(o.id)}
          />
          <span>{o.text}</span>
        </label>
      ))}
      <button
        type="button"
        className="ft-run"
        disabled={selected === null}
        onClick={() => selected !== null && onFile(selected)}
      >
        File answer
      </button>
      <p className="ft-predict-hint">Recorded, never penalized — commit before you watch.</p>
    </fieldset>
  );
}
