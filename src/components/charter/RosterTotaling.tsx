/**
 * Roster totaling island (design/02 §Lab Roster; rescope §5). The per-lesson
 * roster rows sum into the full lab — the F1 TOTALED ledger: running counts of
 * positions absorbed, the learner's own measured hours, and the honest column
 * linking the failure log. The closing animation inks the rows in one by one
 * (the one celebratory moment, ledger-quiet — no confetti); reduced-motion
 * renders the whole ledger at once. Reads ads:journal:v1 at runtime.
 */
import { useEffect, useState } from 'react';

import { rosterTotals, type RosterTotalInput } from '../../lib/charter';
import { useJournal } from '../journal/hooks';
import './charter.css';

interface Props {
  rows: RosterTotalInput[];
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const fmtHours = (h: number): string =>
  Number.isInteger(h) ? `${h} h` : `${h.toFixed(1)} h`;

export default function RosterTotaling({ rows }: Props) {
  const journal = useJournal();
  const totals = rosterTotals(journal, rows);

  // The inking animation: reveal rows in sequence. Reduced motion (or the
  // persisted reduce-flourish setting) reveals all rows at once.
  const reduce = prefersReducedMotion() || journal.settings.reduceFlourish === true;
  const [inked, setInked] = useState(() => (reduce ? totals.rows.length : 0));

  useEffect(() => {
    if (reduce) {
      setInked(totals.rows.length);
      return;
    }
    setInked(0);
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setInked(i);
      if (i >= totals.rows.length) window.clearInterval(id);
    }, 90);
    return () => window.clearInterval(id);
    // re-run only when the row count changes, not on every journal write
  }, [reduce, totals.rows.length]);

  return (
    <section className="rtotal" aria-labelledby="rtotal-title">
      <h2 id="rtotal-title" className="rtotal-title">
        The lab, totaled
      </h2>
      <p className="rtotal-lede">
        Every lesson&rsquo;s roster row, summed into the lab you didn&rsquo;t hire. The drawer shows
        these one at a time; here they ink in together.
      </p>

      <div className="rtotal-scroll">
      <table className="rtotal-table">
        <thead>
          <tr>
            <th scope="col">Lesson</th>
            <th scope="col">Role absorbed</th>
            <th scope="col">Est. human-RA</th>
            <th scope="col">Agent (yours when measured)</th>
          </tr>
        </thead>
        <tbody>
          {totals.rows.map((row, i) => (
            <tr
              key={row.lesson}
              className="rtotal-row"
              data-inked={i < inked ? '' : undefined}
              data-absorbed={row.absorbed ? '' : undefined}
            >
              <th scope="row">{row.lesson.toUpperCase()}</th>
              <td>{row.role}</td>
              <td className="rtotal-human">{row.humanTime}</td>
              <td className="rtotal-agent">
                {row.observedHours !== null ? (
                  <span className="rtotal-observed">
                    {fmtHours(row.observedHours)} <span className="rtotal-measured">(measured)</span>
                  </span>
                ) : (
                  row.agentTime
                )}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="rtotal-sum">
            <th scope="row" colSpan={2}>
              Positions absorbed
            </th>
            <td colSpan={2}>
              {totals.absorbed} of {totals.total}
              {totals.measuredCount > 0 && (
                <span className="rtotal-sum-hours">
                  {' · '}
                  {fmtHours(totals.observedHoursTotal)} you measured across {totals.measuredCount}{' '}
                  {totals.measuredCount === 1 ? 'lesson' : 'lessons'}
                </span>
              )}
            </td>
          </tr>
        </tfoot>
      </table>
      </div>

      <p className="rtotal-honest">
        The honest column:{' '}
        {totals.interventions === 0
          ? 'no interventions logged yet'
          : `${totals.interventions} ${totals.interventions === 1 ? 'time a human stepped in' : 'times a human stepped in'}`}
        . Your measured hours override these estimates in your own roster.
      </p>
    </section>
  );
}
