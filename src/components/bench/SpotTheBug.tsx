/**
 * Spot-the-bug review bench island (design/04 §Widget catalog row 5 —
 * productive failure: the learner marks suspect lines BEFORE the reveal).
 *
 * Flow: select up to |guilty| lines (toggle buttons, aria-pressed — the
 * spot_flaw quiz pattern) → "File suspicion" → verdict stamp (✓ verdigris /
 * ✗ rubric "keep looking") + per-line feedback on every line filed → after
 * find-or-exhaust the reveal panel unfolds and the run is recorded once via
 * recordBenchResult ({found, guesses} + concept tallies into the shared
 * concepts ledger). Verdicts are announced (role="status"); stamps follow
 * the system-wide verdict language (quiz.css vocabulary, Tier-T motion).
 */
import { useEffect, useRef, useState } from 'react';

import { recordBenchResult } from '../../lib/journal';

export interface BenchLineProps {
  text: string;
  guilty?: boolean;
  feedback?: string;
}

export interface BenchProps {
  id: string;
  title: string;
  prompt: string;
  source?: string;
  maxGuesses: number;
  conceptTags: string[];
  lines: BenchLineProps[];
  reveal: { title: string; body: string[] };
}

interface Filing {
  selection: number[];
  correct: boolean;
}

export default function SpotTheBug({
  id,
  title,
  prompt,
  source,
  maxGuesses,
  conceptTags,
  lines,
  reveal,
}: BenchProps) {
  const guilty = lines.flatMap((l, i) => (l.guilty ? [i] : []));
  const [selection, setSelection] = useState<number[]>([]);
  const [filings, setFilings] = useState<Filing[]>([]);
  const recorded = useRef(false);

  const last = filings[filings.length - 1];
  const found = filings.some((f) => f.correct);
  const exhausted = filings.length >= maxGuesses;
  const over = found || exhausted;

  // After find-or-exhaust the reveal unfolds, but focus was on the now-
  // disabled "File suspicion" button — it drops to <body>, leaving SR users
  // with only the role="status" stamp and no path into the explanation. Move
  // focus to the labelled reveal region (tabindex=-1) so the reveal is read.
  const revealRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (over) revealRef.current?.focus();
  }, [over]);

  const toggle = (i: number): void => {
    if (over) return;
    setSelection((prev) =>
      prev.includes(i)
        ? prev.filter((n) => n !== i)
        : prev.length < guilty.length
          ? [...prev, i]
          : prev,
    );
  };

  const file = (): void => {
    if (over || selection.length !== guilty.length) return;
    const correct = guilty.every((g) => selection.includes(g));
    const done = correct || filings.length + 1 >= maxGuesses;
    setFilings((prev) => [...prev, { selection, correct }]);
    if (!correct) setSelection([]);
    if (done && !recorded.current) {
      recorded.current = true;
      recordBenchResult(id, {
        found: correct,
        guesses: filings.length + 1,
        concepts: Object.fromEntries(
          conceptTags.map((t) => [t, { seen: 1, firstCorrect: correct && filings.length === 0 ? 1 : 0 }]),
        ),
      });
    }
  };

  const filedEver = (i: number): boolean => filings.some((f) => f.selection.includes(i));

  return (
    <div className="stb" data-over={over ? '' : undefined}>
      <header className="stb-head">
        <span className="stb-label">Review bench</span>
        <span className="stb-title">{title}</span>
        <span className="stb-tally" aria-hidden="true">
          filing {Math.min(filings.length + 1, maxGuesses)} / {maxGuesses}
        </span>
      </header>
      <p className="stb-prompt">
        {prompt}
        {guilty.length > 1 && <em> (mark {guilty.length} lines)</em>}
      </p>
      {source && <p className="stb-source">{source}</p>}

      <div className="stb-lines" role="group" aria-label="Listing lines — mark the suspects">
        {lines.map((line, i) => {
          const isGuilty = line.guilty === true;
          const showGuilty = over && isGuilty;
          const fb =
            !over && last && last.selection.includes(i) && !last.correct
              ? line.feedback
              : undefined;
          return (
            <div key={i} className="stb-row">
              <button
                type="button"
                className="stb-line"
                aria-pressed={selection.includes(i)}
                data-guilty={showGuilty ? '' : undefined}
                data-filed={!over && filedEver(i) ? '' : undefined}
                disabled={over}
                onClick={() => toggle(i)}
              >
                <span className="stb-no" aria-hidden="true">
                  {String(i + 1).padStart(2, ' ')}
                </span>
                <span className="stb-text">{line.text || ' '}</span>
                {showGuilty && <span className="stb-flag">✗ here</span>}
              </button>
              {fb && <p className="stb-feedback">{fb}</p>}
            </div>
          );
        })}
      </div>

      <div className="stb-verdict-row">
        {!over && (
          <button
            type="button"
            className="stb-file"
            disabled={selection.length !== guilty.length}
            onClick={file}
          >
            File suspicion
          </button>
        )}
        <span role="status" className="stb-verdict">
          {last && (
            <span className={`stb-stamp ${last.correct ? 'stb-stamp-found' : 'stb-stamp-miss'}`}>
              {last.correct
                ? 'Found'
                : exhausted
                  ? 'Out of filings'
                  : `Keep looking — ${maxGuesses - filings.length} left`}
            </span>
          )}
        </span>
      </div>

      {over && (
        <div
          className="stb-reveal"
          ref={revealRef}
          tabIndex={-1}
          role="region"
          aria-label={reveal.title}
        >
          <p className="stb-reveal-title">{reveal.title}</p>
          {reveal.body.map((para, i) => (
            <p key={i}>{para}</p>
          ))}
          {!found && (
            <p className="stb-reveal-honest">
              Marked unfound in your journal — that is the point of the bench: this is the class
              of bug eyes miss and machinery below does not.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
