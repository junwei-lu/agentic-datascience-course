/**
 * Lab Charter island (design/04 §charter) — the printable, client-side
 * certificate the learner keeps. Reads ads:journal:v1 at runtime and derives
 * the charter (lib/charter): the ~9 absorbed roles each with its absorbing
 * feature + a capability mastery statement, the milestones reached, the two
 * incidents the system caught, the honesty line, and — per the F1 rescope —
 * the research loop's improvement record. Roles from incomplete units print
 * as OPEN POSITIONS (accurate, not aspirational). The learner enters their
 * name (persisted). A print stylesheet renders it ink-on-white.
 *
 * Taste guardrails: a real document — headings, ledger vocabulary, no points,
 * streaks, badges, confetti.
 */
import { useEffect, useRef, useState } from 'react';

import { deriveCharter, type CharterInputs } from '../../lib/charter';
import { setCharterName } from '../../lib/journal';
import { useJournal } from '../journal/hooks';
import './charter.css';

interface Props {
  inputs: CharterInputs;
}

const today = (): string =>
  new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });

/** Name field: local text, committed on blur/Enter; resyncs from the store. */
function NameField({ stored }: { stored: string | undefined }) {
  const [text, setText] = useState(stored ?? '');
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(stored ?? '');
  }, [stored]);
  return (
    <input
      className="charter-name-input"
      type="text"
      value={text}
      placeholder="Your name"
      aria-label="Your name on the charter"
      autoComplete="name"
      onFocus={() => {
        focused.current = true;
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={(e) => {
        focused.current = false;
        setCharterName(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export default function LabCharter({ inputs }: Props) {
  const journal = useJournal();
  const c = deriveCharter(journal, inputs);
  const name = journal.settings.charterName?.trim() || '';
  const possessive = name ? `${name}'s` : 'Your';

  return (
    <section className="charter" aria-labelledby="charter-title">
      {/* ── Controls (not part of the printed certificate) ─────────────── */}
      <div className="charter-controls" data-print-hide>
        <label className="charter-name-field">
          <span className="charter-name-label">Name on the charter</span>
          <NameField stored={journal.settings.charterName} />
        </label>
        <button type="button" className="charter-print" onClick={() => window.print()}>
          Print this charter
        </button>
      </div>

      {/* ── The certificate ────────────────────────────────────────────── */}
      <article className="charter-doc">
        <header className="charter-head">
          <p className="charter-eyebrow">Lab Charter</p>
          <h2 id="charter-title" className="charter-title">
            {possessive} One-Person Research Lab
          </h2>
          <p className="charter-chartered">chartered {today()}</p>
        </header>

        <p className="charter-lede">
          A lab of one, doing the work of a hall of specialists — each role absorbed by a feature
          you installed and can describe. This certificate reports what you have actually done,
          measured from your own field journal. It is accurate, not aspirational.
        </p>

        {/* Roles: absorbed vs OPEN POSITIONS */}
        <section className="charter-roles" aria-label="Roles">
          <h3 className="charter-h3">
            The roster <span className="charter-count">— {c.absorbedCount} of {c.roles.length} positions absorbed</span>
          </h3>
          <ul className="charter-role-list">
            {c.roles.map((r) => (
              <li
                key={r.role}
                className="charter-role"
                data-absorbed={r.absorbed ? '' : undefined}
              >
                <p className="charter-role-name">
                  {r.role}
                  {r.absorbed ? (
                    <span className="charter-role-tag charter-role-absorbed">absorbed</span>
                  ) : (
                    <span className="charter-role-tag charter-role-open">open position</span>
                  )}
                </p>
                {r.absorbed && r.feature && <p className="charter-role-feature">{r.feature}</p>}
                {r.absorbed && r.mastery && <p className="charter-role-mastery">{r.mastery}</p>}
                {!r.absorbed && (
                  <p className="charter-role-open-note">
                    Unfilled — complete {r.lesson.toUpperCase()} to absorb this role.
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Milestones reached */}
        <section className="charter-milestones" aria-label="Milestones reached">
          <h3 className="charter-h3">Milestones reached</h3>
          {c.milestonesReached.length === 0 ? (
            <p className="charter-empty">
              No milestones punched yet — the route begins at A1.
            </p>
          ) : (
            <p className="charter-milestone-line">{c.milestonesReached.join(' · ')}</p>
          )}
        </section>

        {/* Incidents the system caught */}
        <section className="charter-incidents" aria-label="Incidents caught">
          <h3 className="charter-h3">Incidents your system caught</h3>
          <ul className="charter-incident-list">
            {c.incidents.map((inc) => (
              <li key={inc.title} className="charter-incident" data-caught={inc.caught ? '' : undefined}>
                <span className="charter-incident-title">{inc.title}</span>
                <span className="charter-incident-mech">— {inc.mechanism}</span>
                {!inc.caught && (
                  <span className="charter-incident-note"> (not yet reached)</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* The loop's improvement record (the F1 rescope) */}
        <section className="charter-loop" aria-label="The research loop's record">
          <h3 className="charter-h3">The loop&rsquo;s improvement record</h3>
          {c.loop.ran ? (
            <p className="charter-loop-line">
              The research loop ran <strong>{c.loop.iterations}</strong>{' '}
              {c.loop.iterations === 1 ? 'iteration' : 'iterations'} unattended; referee severity
              {c.loop.severityEnd < c.loop.severityStart
                ? ' fell'
                : c.loop.severityEnd > c.loop.severityStart
                  ? ' rose'
                  : ' held'}{' '}
              from <strong>{c.loop.severityStart}</strong> to{' '}
              <strong>{c.loop.severityEnd}</strong>; a human was gated{' '}
              <strong>{c.loop.humanGated}</strong>{' '}
              {c.loop.humanGated === 1 ? 'time' : 'times'}.
            </p>
          ) : (
            <p className="charter-empty">
              The loop has not yet run — F1&rsquo;s research-loop scenario fills this record.
            </p>
          )}
        </section>

        {/* The honesty line */}
        <footer className="charter-honesty">
          <p>
            This lab did its work{' '}
            <strong>
              including {c.interventions} {c.interventions === 1 ? 'intervention' : 'interventions'}{' '}
              where a human had to step in
            </strong>
            . The honest column lives in the field journal&rsquo;s failure log; the one-person-lab
            claim is the measured output of an automatic system, not a boast.
          </p>
        </footer>
      </article>
    </section>
  );
}
