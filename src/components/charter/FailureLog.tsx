/**
 * Failure-log explorer (design/02 §Lab Roster "the honest column"; design/04
 * §charter). Lists every journal failure-log entry — where a human had to
 * step in, the symptom that predicted it, and which mechanism caught it — the
 * honest accounting made browsable. Reads ads:journal:v1 at runtime; ledger
 * vocabulary, no points/badges. Authors drop `<FailureLog />` into the F1 MDX.
 */
import { failureLog } from '../../lib/charter';
import { useJournal } from '../journal/hooks';
import './charter.css';

const entryDate = (at: string): string => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? at : d.toISOString().slice(0, 10);
};

export default function FailureLog() {
  const journal = useJournal();
  const rows = failureLog(journal);

  return (
    <section className="faillog" aria-labelledby="faillog-title">
      <h2 id="faillog-title" className="faillog-title">
        The honest column
      </h2>
      <p className="faillog-lede">
        Every place a human had to step in — what predicted it, which mechanism caught it. The
        accounting is browsable so the one-person-lab claim stays truthful.
      </p>
      {rows.length === 0 ? (
        <p className="faillog-empty" role="status">
          No interventions logged yet. The simulations file these as they happen — and a clean
          column is itself an honest result.
        </p>
      ) : (
        <div className="faillog-scroll">
        <table className="faillog-table">
          <caption className="sr-only">Failure log: human interventions</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Lesson</th>
              <th scope="col">What happened</th>
              <th scope="col">Predicted by</th>
              <th scope="col">Caught by</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={`${r.at}-${i}`}>
                <td className="faillog-date">{entryDate(r.at)}</td>
                <th scope="row" className="faillog-lesson">
                  {r.lesson ? r.lesson.toUpperCase() : '—'}
                </th>
                <td>{r.text}</td>
                <td className="faillog-predicted">{r.predicted ?? '—'}</td>
                <td className="faillog-mechanism">{r.mechanism ?? '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="faillog-sum">
              <th scope="row" colSpan={2}>
                Interventions
              </th>
              <td colSpan={3}>
                {rows.length} {rows.length === 1 ? 'time a human stepped in' : 'times a human stepped in'}
              </td>
            </tr>
          </tfoot>
        </table>
        </div>
      )}
    </section>
  );
}
