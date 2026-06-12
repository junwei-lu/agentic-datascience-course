/**
 * Decision-rubric navigator island (design/04 §Widget catalog row 10 —
 * conditional knowledge, the inverted quiz: answer situation questions,
 * receive the ruling that situation earns).
 *
 * Flow: the start question shows its branch buttons; choosing one extends the
 * path (push a choice index) and either poses the next question or reveals an
 * outcome. The trail of chosen crumbs stays visible and each crumb is a
 * button that rewinds to that decision (truncates the path) — no dead ends,
 * every situation is reachable. The outcome stamp follows the system-wide
 * verdict language (Tier-T motion); the rationale is announced via
 * role="status". Switcher-aware: an outcome's `dialect` addendum is swapped
 * live off the $tool atom (the surface a ruling names differs by tool).
 *
 * No journal write — a rubric is reflective practice, not a gate (design/04:
 * "gates create sequence, not punishment"; rubrics never gate reading).
 */
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { $tool, type Tool } from '../../lib/store';
import type { RubricEntry } from '../../schemas/rubric';
import { TONE_LABEL, walk } from './walk';
import './rubric.css';

const subscribeTool = (cb: () => void): (() => void) => $tool.listen(cb);
const useTool = (): Tool =>
  useSyncExternalStore(
    subscribeTool,
    () => $tool.get(),
    () => 'cc',
  );

interface Props {
  rubric: RubricEntry;
}

export default function DecisionRubric({ rubric }: Props) {
  const tool = useTool();
  const [path, setPath] = useState<number[]>([]);
  const state = walk(rubric, path);

  // Move focus to the outcome region when a ruling is reached so its
  // rationale is read (the chosen branch button is about to unmount).
  const outcomeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.outcome) outcomeRef.current?.focus();
  }, [state.outcome]);

  const choose = (i: number): void => setPath((p) => [...p, i]);
  const rewindTo = (depth: number): void => setPath((p) => p.slice(0, depth));
  const reset = (): void => setPath([]);

  return (
    <div className="drub" data-done={state.outcome ? '' : undefined}>
      <header className="drub-head">
        <span className="drub-label">Decision rubric</span>
        <span className="drub-title">{rubric.title}</span>
        {path.length > 0 && (
          <button type="button" className="drub-reset" onClick={reset}>
            Start over
          </button>
        )}
      </header>
      <p className="drub-prompt">{rubric.prompt}</p>

      {state.trail.length > 0 && (
        <ol className="drub-trail" aria-label="Your answers so far">
          {state.trail.map((step, i) => (
            <li key={i} className="drub-crumb">
              <span className="drub-crumb-q">{step.node.question}</span>
              <button
                type="button"
                className="drub-crumb-a"
                onClick={() => rewindTo(i)}
                aria-label={`Change this answer: ${step.branch.label}`}
              >
                {step.branch.label}
                <span className="drub-crumb-edit" aria-hidden="true"> ↺</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      {state.current && (
        <fieldset className="drub-node">
          <legend className="drub-question">{state.current.question}</legend>
          {state.current.note && <p className="drub-node-note">{state.current.note}</p>}
          <div className="drub-branches">
            {state.current.branches.map((b, i) => (
              <button key={i} type="button" className="drub-branch" onClick={() => choose(i)}>
                <span className="drub-branch-label">{b.label}</span>
                {b.hint && <span className="drub-branch-hint">{b.hint}</span>}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {state.outcome && (
        <div
          className="drub-outcome"
          ref={outcomeRef}
          tabIndex={-1}
          role="status"
          data-tone={state.outcome.tone}
          aria-label={`Ruling: ${state.outcome.verdict}`}
        >
          <div className="drub-stamp-row">
            <span className="drub-stamp" data-tone={state.outcome.tone}>
              {TONE_LABEL[state.outcome.tone]}
            </span>
            <span className="drub-verdict">{state.outcome.verdict}</span>
          </div>
          <p className="drub-rationale">{state.outcome.rationale}</p>
          {state.outcome.dialect && (
            <p className="drub-dialect">
              <span className="drub-dialect-tag" aria-hidden="true">
                in your tool
              </span>
              {state.outcome.dialect[tool]}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
