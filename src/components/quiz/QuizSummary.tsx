/**
 * End-of-bank slip. Taste guardrails (design/04): descriptive capability
 * language, no points/streaks/badges/confetti. The stamp is the system-wide
 * verdict vocabulary; mastery is reported as a fact, not a reward.
 */
import type { BankSummary } from './scoring';

interface Props {
  summary: BankSummary;
  /** Attempts recorded in the journal INCLUDING this run. */
  attempts: number;
  onRetake: () => void;
}

export default function QuizSummary({ summary, attempts, onRetake }: Props) {
  return (
    <footer className="cyb-summary" role="status">
      <span className="cyb-stamp cyb-stamp-correct">Passed</span>
      <p className="cyb-summary-line">
        {summary.firstTryCount} of {summary.total} filed correctly on the first attempt
        {summary.mastered ? ' — mastered on first filing.' : '.'}{' '}
        Recorded in your field journal{attempts > 1 ? ` (attempt ${attempts})` : ''}.
      </p>
      <button type="button" className="cyb-file" onClick={onRetake}>
        Retake the check
      </button>
    </footer>
  );
}
