/**
 * "Check Your Bearings" — the quiz island root (one island per bank,
 * client:visible from Quiz.astro). Owns:
 *   - tool-aware ordering: the active tool's question first, live off the
 *     $tool atom (labels are CSS-driven off html[data-tool] — quiz.css);
 *   - the LOCKED state: a lesson with scenarioIds and none completed shows
 *     the lock note + the always-visible "skip the simulation" link (which
 *     records an unlock-override flag); `ads:journal` events unlock live;
 *   - per-question run state, and recording one completed run into the
 *     journal store: passed (≥ threshold eventually), mastered (≥ threshold
 *     first-attempt, first run only), per-concept_tag tallies.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import {
  isQuizUnlocked,
  recordQuizAttempt,
  recordQuizUnlockOverride,
} from '../../lib/journal';
import { $tool, type Tool } from '../../lib/store';
import { useJournal } from '../journal/hooks';
import Question, { type QuestionRunState } from './Question';
import QuizSummary from './QuizSummary';
import { conceptTallies, orderForTool, summarize, type QuestionResult } from './scoring';
import type { RenderedQuiz } from './types';

const subscribeTool = (cb: () => void): (() => void) => $tool.listen(cb);
const useTool = (): Tool =>
  useSyncExternalStore(
    subscribeTool,
    () => $tool.get(),
    () => 'cc',
  );

interface Props {
  bank: RenderedQuiz;
  /** The owning lesson's frontmatter scenarioIds (build-time lookup). */
  scenarioIds: string[];
}

interface RunRecord extends QuestionRunState {
  firstTryCorrect: boolean;
}

export default function Quiz({ bank, scenarioIds }: Props) {
  const tool = useTool();
  const journal = useJournal();
  const questions = useMemo(() => orderForTool(bank.questions, tool), [bank, tool]);

  /** Bump to remount all questions with fresh selections (retake). */
  const [run, setRun] = useState(0);
  const [results, setResults] = useState<Map<string, RunRecord>>(() => new Map());
  const recorded = useRef(false);

  const unlocked = isQuizUnlocked(journal, bank.id, scenarioIds);

  const onFiled = (id: string, correct: boolean): void => {
    setResults((prev) => {
      const next = new Map(prev);
      const r = next.get(id) ?? { filings: 0, correct: false, firstTryCorrect: false };
      next.set(id, {
        filings: r.filings + 1,
        firstTryCorrect: r.filings === 0 ? correct : r.firstTryCorrect,
        correct: r.correct || correct,
      });
      return next;
    });
  };

  const done =
    questions.length > 0 && questions.every((q) => results.get(q.id)?.correct === true);

  const summary = useMemo(() => {
    const list: QuestionResult[] = questions.map(
      (q) => results.get(q.id) ?? { firstTryCorrect: false, correct: false },
    );
    return summarize(list, bank.passThreshold);
  }, [questions, results, bank.passThreshold]);

  // Record exactly once per completed run — raw events into ads:journal:v1.
  useEffect(() => {
    if (!done || recorded.current) return;
    recorded.current = true;
    recordQuizAttempt(bank.id, {
      firstTryPct: summary.firstTryPct,
      finalPct: summary.finalPct,
      passThreshold: bank.passThreshold,
      concepts: conceptTallies(questions, results),
    });
  }, [done, bank, summary, questions, results]);

  const retake = (): void => {
    recorded.current = false;
    setResults(new Map());
    setRun((r) => r + 1);
  };

  const attempts =
    typeof journal.quizzes[bank.id]?.attempts === 'number'
      ? (journal.quizzes[bank.id]!.attempts as number)
      : 0;

  return (
    <div className="cyb" data-locked={unlocked ? undefined : ''}>
      <header className="cyb-head">
        <h2 className="cyb-title" id={`cyb-${bank.id}-title`}>
          Check Your Bearings
        </h2>
        <span className="cyb-meta">
          {bank.lesson} · {bank.questions.length} questions · unlimited retries, no timer
        </span>
      </header>

      {unlocked ? (
        <>
          <ol className="cyb-questions" aria-labelledby={`cyb-${bank.id}-title`}>
            {questions.map((q, i) => (
              <Question
                key={`${run}-${q.id}`}
                question={q}
                number={i + 1}
                name={`cyb-${bank.id}-${run}`}
                state={results.get(q.id) ?? { filings: 0, correct: false }}
                onFiled={onFiled}
              />
            ))}
          </ol>
          {done && <QuizSummary summary={summary} attempts={attempts} onRetake={retake} />}
        </>
      ) : (
        <div className="cyb-lock">
          <p className="cyb-lock-note">
            This check opens when the guided simulation above is complete — the questions assume
            you have seen the run.
          </p>
          {/* Always visible: gates create sequence, not punishment. */}
          <button
            type="button"
            className="cyb-skip"
            onClick={() => recordQuizUnlockOverride(bank.id)}
          >
            Skip the simulation and unlock the check
          </button>
          <span className="cyb-lock-fine">(noted in your field journal as an override)</span>
        </div>
      )}
    </div>
  );
}
