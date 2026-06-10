/**
 * The Field Journal — the /journal page body (design/02 §Field Journal:
 * the progress page as the researcher's journal). Dated ledger entries
 * (auto-stubs the terminal bridge files, prompt check-offs, free notes),
 * a per-lesson ledger with derived completion marks + prompt check-offs +
 * learner-logged observed hours, and export/import. Taste guardrails: no
 * points, streaks, badges, confetti — descriptive capability language only.
 */
import { useEffect, useRef, useState } from 'react';

import {
  addNote,
  checkJournalPrompt,
  downloadJournal,
  importJournal,
  lessonCompletion,
  logHours,
  type JournalEntry,
} from '../../lib/journal';
import { useJournal } from './hooks';
import './journal.css';

export interface LessonRow {
  /** Lowercase code, e.g. "c2". */
  code: string;
  /** Display code, e.g. "C2". */
  lesson: string;
  title: string;
  unit: string;
  scenarioIds: string[];
  quizId: string | null;
  /** Journal-prompt text from src/content/journal-prompts/, if authored. */
  prompt: string | null;
  /** Lesson href (already withBase'd at build). */
  href: string;
}

interface Props {
  lessons: LessonRow[];
}

const KIND_LABELS: Record<string, string> = {
  incident: 'incident',
  prompt: 'prompt',
  note: 'note',
};

const entryDate = (at: string): string => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? at : d.toISOString().slice(0, 10);
};

/** Local text state, committed on blur/Enter; resyncs when the store moves. */
function HoursInput({ lesson, stored }: { lesson: string; stored: number | undefined }) {
  const [text, setText] = useState(stored?.toString() ?? '');
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(stored?.toString() ?? '');
  }, [stored]);
  return (
    <input
      className="fj-hours"
      type="number"
      min="0"
      step="0.5"
      inputMode="decimal"
      value={text}
      aria-label={`Observed hours for ${lesson.toUpperCase()}`}
      onFocus={() => {
        focused.current = true;
      }}
      onChange={(e) => setText(e.target.value)}
      onBlur={(e) => {
        focused.current = false;
        logHours(lesson, Number.parseFloat(e.target.value));
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
    />
  );
}

export default function FieldJournal({ lessons }: Props) {
  const journal = useJournal();
  const [noteLesson, setNoteLesson] = useState(lessons[0]?.code ?? 'lab');
  const [noteText, setNoteText] = useState('');
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const entries = [...journal.journal].sort((a, b) => (a.at < b.at ? 1 : -1));

  const submitNote = (): void => {
    const text = noteText.trim();
    if (!text) return;
    addNote(noteLesson, text);
    setNoteText('');
  };

  const onImportFile = (file: File | undefined): void => {
    if (!file) return;
    file
      .text()
      .then((text) => {
        importJournal(text);
        setNotice('Journal restored from file.');
      })
      .catch((e: unknown) => {
        setNotice(e instanceof Error ? e.message : 'Import failed.');
      })
      .finally(() => {
        if (fileRef.current) fileRef.current.value = '';
      });
  };

  return (
    <div className="fj">
      {/* ── Custody line + export/import ─────────────────────────────── */}
      <div className="fj-custody">
        <p className="fj-privacy">
          Everything stays in this browser — no account, no server. Export before you change
          machines.
        </p>
        <div className="fj-io">
          <button type="button" className="fj-button" onClick={() => downloadJournal()}>
            Export JSON
          </button>
          <button type="button" className="fj-button" onClick={() => fileRef.current?.click()}>
            Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => onImportFile(e.target.files?.[0])}
          />
        </div>
        <p className="fj-notice" role="status">
          {notice}
        </p>
      </div>

      {/* ── Dated entries ledger ─────────────────────────────────────── */}
      <section className="fj-section" aria-label="Journal entries">
        <h2 className="fj-h2">Entries</h2>
        {entries.length === 0 ? (
          <p className="fj-empty">
            No entries yet. They file themselves as you work — scenario incidents, prompt
            check-offs — and you can add your own below.
          </p>
        ) : (
          <ol className="fj-entries">
            {entries.map((e: JournalEntry, i) => (
              <li key={`${e.at}-${i}`} className="fj-entry">
                <span className="fj-entry-date">{entryDate(e.at)}</span>
                <span className="fj-entry-lesson">{e.lesson ? e.lesson.toUpperCase() : '—'}</span>
                <span className="fj-entry-kind" data-kind={e.kind}>
                  {KIND_LABELS[e.kind] ?? String(e.kind)}
                </span>
                <span className="fj-entry-text">{e.text}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="fj-addnote">
          <label className="fj-addnote-lesson">
            <span className="fj-label">Lesson</span>
            <select value={noteLesson} onChange={(e) => setNoteLesson(e.target.value)}>
              <option value="lab">— general —</option>
              {lessons.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.lesson}
                </option>
              ))}
            </select>
          </label>
          <label className="fj-addnote-text">
            <span className="fj-label">New note</span>
            <textarea
              rows={2}
              value={noteText}
              placeholder="What failed, what caught it, what it cost…"
              onChange={(e) => setNoteText(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="fj-button"
            disabled={noteText.trim() === ''}
            onClick={submitNote}
          >
            File note
          </button>
        </div>
      </section>

      {/* ── Per-lesson ledger: derived completion + prompts + hours ──── */}
      <section className="fj-section" aria-label="Lesson ledger">
        <h2 className="fj-h2">Lesson ledger</h2>
        <table className="fj-table">
          <thead>
            <tr>
              <th scope="col">Lesson</th>
              <th scope="col">Read</th>
              <th scope="col">Simulation</th>
              <th scope="col">Check</th>
              <th scope="col">Prompt</th>
              <th scope="col">Observed hours</th>
            </tr>
          </thead>
          <tbody>
            {lessons.map((l) => {
              const c = lessonCompletion(journal, l.code, {
                scenarioIds: l.scenarioIds,
                quizId: l.quizId,
              });
              const mark = (done: boolean, na: boolean): string => (na ? '·' : done ? '✓' : '—');
              return (
                <tr key={l.code} data-complete={c.complete ? '' : undefined}>
                  <th scope="row">
                    <a href={l.href}>
                      <span className="fj-code">{l.lesson}</span> {l.title}
                    </a>
                  </th>
                  <td data-done={c.read}>{mark(c.read, false)}</td>
                  <td data-done={c.scenarios}>{mark(c.scenarios, l.scenarioIds.length === 0)}</td>
                  <td data-done={c.quiz}>{mark(c.quiz, l.quizId === null)}</td>
                  <td className="fj-prompt-cell">
                    <input
                      type="checkbox"
                      checked={journal.lessons[l.code]?.promptChecked === true}
                      aria-label={`Journal prompt for ${l.lesson}${l.prompt ? `: ${l.prompt}` : ''}`}
                      title={l.prompt ?? undefined}
                      onChange={(e) =>
                        checkJournalPrompt(l.code, e.target.checked, l.prompt ?? undefined)
                      }
                    />
                  </td>
                  <td>
                    <HoursInput lesson={l.code} stored={journal.roster.observedHours[l.code]} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="fj-foot">
          Hours you log here override the course estimates in your own roster — the one-person-lab
          claim becomes your measured result.
        </p>
      </section>
    </div>
  );
}
