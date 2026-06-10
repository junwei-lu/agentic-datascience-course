/**
 * One examination-slip question (design/02 §Quizzes): ruled option rows,
 * engraved radio circles that ink-fill, "File answer" in rubric, verdict
 * stamps at −4°, explanation unfolding beneath. All 8 quiz/v1 types render
 * here; the response models are:
 *   - choose-one (mcq, predict_output, config_read, what_next): radios;
 *   - multi: checkboxes;
 *   - spot_flaw: clickable LINES of a code block (toggle buttons);
 *   - order: move-up/move-down buttons — keyboard accessible, no drag dep;
 *   - match: a <select> of right-hand sides per left-hand entry.
 * Feedback for every filed option + the explanation always show after a
 * filing; wrong filings add the source_anchor deep link. Unlimited retries.
 */
import { useMemo, useState, type ReactNode } from 'react';

import { initialOrder, isCorrect, isFileable, seededShuffle } from './scoring';
import type { RenderedQuestion } from './types';

/** <option> accepts text only — unwrap the pre-rendered inline HTML. */
const plainText = (html: string): string =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');

const TYPE_LABELS: Record<RenderedQuestion['type'], string> = {
  mcq: 'Choose one',
  multi: 'Choose all that apply',
  predict_output: 'Predict the output',
  what_next: 'What happens next?',
  config_read: 'Read the config',
  spot_flaw: 'Spot the flaw — mark the suspect lines',
  order: 'Put in order',
  match: 'Match the dialects',
};

const TOOL_NAMES = { cc: 'Claude Code', cx: 'Codex' } as const;

export interface QuestionRunState {
  filings: number;
  correct: boolean;
}

interface Props {
  question: RenderedQuestion;
  /** 1-based display position (tool-aware order). */
  number: number;
  /** Unique form-name prefix, e.g. "cyb-c2". */
  name: string;
  state: QuestionRunState;
  onFiled: (questionId: string, correct: boolean) => void;
}

const Html = ({
  as: Tag = 'span',
  html,
  className,
  id,
}: {
  as?: 'span' | 'div';
  html: string;
  className?: string;
  id?: string;
}) => <Tag id={id} className={className} dangerouslySetInnerHTML={{ __html: html }} />;

export default function Question({ question: q, number, name, state, onFiled }: Props) {
  const [selection, setSelection] = useState<string[]>(() =>
    q.type === 'order' ? initialOrder(q) : q.type === 'match' ? (q.pairs ?? []).map(() => '') : [],
  );
  /** The selection as of the last filing — feedback renders against THIS. */
  const [filed, setFiled] = useState<{ selection: string[]; correct: boolean } | null>(null);

  const resolved = state.correct;
  const qid = `${name}-${q.id}`;

  /** match only: right-hand sides in a stable seeded shuffle (hook order). */
  const rights = useMemo(
    () => (q.type === 'match' ? seededShuffle(q.pairs ?? [], q.id) : []),
    [q],
  );

  const select = (next: string[]): void => {
    if (resolved) return;
    setSelection(next);
    setFiled(null); // changing the answer lifts the TRY AGAIN stamp
  };
  const toggle = (id: string): void =>
    select(selection.includes(id) ? selection.filter((s) => s !== id) : [...selection, id]);

  const file = (): void => {
    const correct = isCorrect(q, selection);
    setFiled({ selection: [...selection], correct });
    onFiled(q.id, correct);
  };

  const feedbackFor = (id: string): string | undefined =>
    filed?.selection.includes(id) ? q.options?.find((o) => o.id === id)?.feedbackHtml : undefined;

  /* ── response area by type ──────────────────────────────────────────── */

  let body: ReactNode;
  if (q.type === 'order') {
    const items = q.items ?? [];
    const move = (index: number, delta: number): void => {
      const next = [...selection];
      const j = index + delta;
      if (j < 0 || j >= next.length) return;
      [next[index], next[j]] = [next[j]!, next[index]!];
      select(next);
    };
    body = (
      <ol className="cyb-order" aria-label="Arrange in order">
        {selection.map((id, i) => {
          const item = items.find((it) => it.id === id);
          return (
            <li key={id} className="cyb-row cyb-order-row" data-mark={filed ? String(q.answer[i] === id) : undefined}>
              <span className="cyb-pos" aria-hidden="true">{i + 1}</span>
              <Html html={item?.html ?? id} className="cyb-row-text" />
              <span className="cyb-move">
                <button type="button" disabled={resolved || i === 0} onClick={() => move(i, -1)}
                  aria-label={`Move step ${i + 1} up`}>↑</button>
                <button type="button" disabled={resolved || i === selection.length - 1} onClick={() => move(i, 1)}
                  aria-label={`Move step ${i + 1} down`}>↓</button>
              </span>
            </li>
          );
        })}
      </ol>
    );
  } else if (q.type === 'match') {
    const pairs = q.pairs ?? [];
    body = (
      <div className="cyb-match" role="group" aria-label="Match the pairs">
        {pairs.map((p, i) => {
          const chosen = selection[i] ?? '';
          const wrong = filed && chosen !== p.id;
          return (
            <div key={p.id} className="cyb-row cyb-match-row" data-mark={filed ? String(chosen === p.id) : undefined}>
              <Html html={p.leftHtml} className="cyb-row-text" />
              <span className="cyb-match-arrow" aria-hidden="true">↔</span>
              <select
                value={chosen}
                disabled={resolved}
                aria-label={`Match for entry ${i + 1}`}
                onChange={(e) => select(selection.map((s, j) => (j === i ? e.target.value : s)))}
              >
                <option value="">— select —</option>
                {rights.map((r) => (
                  <option key={r.id} value={r.id}>
                    {plainText(r.rightHtml)}
                  </option>
                ))}
              </select>
              {wrong && p.feedbackHtml && <Html as="div" html={p.feedbackHtml} className="cyb-feedback" />}
            </div>
          );
        })}
      </div>
    );
  } else if (q.type === 'spot_flaw') {
    body = (
      <div className="cyb-spot" role="group" aria-label="Code lines — mark the suspects">
        {(q.options ?? []).map((o) => {
          const fb = feedbackFor(o.id);
          return (
            <div key={o.id} className="cyb-spot-line">
              <button
                type="button"
                aria-pressed={selection.includes(o.id)}
                disabled={resolved}
                onClick={() => toggle(o.id)}
              >
                <Html html={o.html} />
              </button>
              {fb && <Html as="div" html={fb} className="cyb-feedback" />}
            </div>
          );
        })}
      </div>
    );
  } else {
    const isMulti = q.type === 'multi';
    body = (
      <div className="cyb-options" role="group" aria-labelledby={`${qid}-stem`}>
        {(q.options ?? []).map((o) => {
          const fb = feedbackFor(o.id);
          return (
            <div key={o.id} className="cyb-row">
              <label className="cyb-option">
                <input
                  className="cyb-input"
                  type={isMulti ? 'checkbox' : 'radio'}
                  name={qid}
                  value={o.id}
                  checked={selection.includes(o.id)}
                  disabled={resolved}
                  onChange={() => (isMulti ? toggle(o.id) : select([o.id]))}
                />
                <span className={`cyb-ring${isMulti ? ' cyb-ring-square' : ''}`} aria-hidden="true" />
                <Html html={o.html} className="cyb-row-text" />
              </label>
              {fb && <Html as="div" html={fb} className="cyb-feedback" />}
            </div>
          );
        })}
      </div>
    );
  }

  /* ── slip ───────────────────────────────────────────────────────────── */

  return (
    <li className="cyb-q" data-qtool={q.tool === 'both' ? undefined : q.tool}>
      <div className="cyb-q-head">
        <span className="cyb-q-no">Question {number}</span>
        <span className="cyb-chip">{TYPE_LABELS[q.type]}</span>
        {q.tool !== 'both' && (
          <span className="cyb-chip cyb-dialect">dialect check — {TOOL_NAMES[q.tool]}</span>
        )}
        {q.difficulty === 'stretch' && <span className="cyb-chip cyb-stretch">stretch</span>}
      </div>
      <Html as="div" html={q.stemHtml} className="cyb-stem" id={`${qid}-stem`} />
      {q.transcriptHtml && <Html as="div" html={q.transcriptHtml} className="cyb-transcript" />}
      {q.codeHtml && <Html as="div" html={q.codeHtml} className="cyb-codeblock" />}
      {body}
      <div className="cyb-verdict-row">
        {!resolved && (
          <button type="button" className="cyb-file" disabled={!isFileable(q, selection)} onClick={file}>
            File answer
          </button>
        )}
        <span role="status" className="cyb-verdict">
          {filed && (
            <span className={`cyb-stamp ${filed.correct ? 'cyb-stamp-correct' : 'cyb-stamp-retry'}`}>
              {filed.correct ? 'Correct' : 'Try again'}
            </span>
          )}
        </span>
      </div>
      {state.filings > 0 && (
        <div className="cyb-explain">
          <Html as="div" html={q.explanationHtml} />
          {filed && !filed.correct && q.sourceAnchor && (
            <a className="cyb-source" href={q.sourceAnchor}>
              Review the source section →
            </a>
          )}
        </div>
      )}
    </li>
  );
}
