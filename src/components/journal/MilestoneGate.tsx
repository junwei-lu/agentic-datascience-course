/**
 * The milestone-gate checklist island (design/04 §Milestone gates): the
 * lesson's milestones/<code>.yaml items as self-certify check-offs, writing
 * raw events into ads:journal:v1 (checkMilestoneItem). When every item is
 * checked the ticket is PUNCHED — the one quiet state change; no confetti,
 * by charter. P1's simulated `make check-…` output reuses `command` later.
 */
import {
  checkMilestoneItem,
} from '../../lib/journal';
import { useJournal } from './hooks';
import './journal.css';

export interface GateItem {
  text: string;
  hint?: string;
}

interface Props {
  /** Milestone code as printed on the ticket, e.g. "C2". */
  code: string;
  /** The verifiable-artifact command, e.g. "make check-c2". */
  command: string;
  feeds?: string;
  items: GateItem[];
}

export default function MilestoneGate({ code, command, feeds, items }: Props) {
  const journal = useJournal();
  const record = journal.milestones[code];
  const checked = items.map((_, i) => record?.items?.[i] === true);
  const punched = checked.length > 0 && checked.every(Boolean);

  return (
    <section className="mgate" aria-label={`Milestone gate ${code}`}>
      <header className="mgate-head">
        <span className="mgate-title">
          Milestone gate · <code>{command}</code>
        </span>
        <span className="mgate-ticket" data-punched={punched ? '' : undefined}>
          {punched ? `ticket punched — ${code}` : `advances ${code}`}
        </span>
      </header>
      <ol className="mgate-items">
        {items.map((item, i) => (
          <li key={i}>
            <label className="mgate-row">
              <input
                type="checkbox"
                checked={checked[i]}
                onChange={(e) => checkMilestoneItem(code, i, e.target.checked, items.length)}
              />
              <span className="mgate-text">{item.text}</span>
            </label>
            {item.hint && <p className="mgate-hint">{item.hint}</p>}
          </li>
        ))}
      </ol>
      <p className="mgate-foot">
        {punched
          ? feeds
            ? `Punched. ${feeds}.`
            : 'Punched — recorded in your field journal.'
          : 'Check each item only once it is true of YOUR repo — the gate is self-certified, like the rest of your methodology.'}
      </p>
    </section>
  );
}
