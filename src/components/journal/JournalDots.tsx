/**
 * Top-strip journal dots (design/03 §Lesson pages) — four per-lesson marks:
 * read · simulation · check · journal prompt, derived live from
 * ads:journal:v1. Because this tiny island is on every lesson page anyway,
 * it also carries the page's journal WIRING:
 *   - scroll tracking → recordScrollMax (read ≥90% definition), with one
 *     write at the threshold crossing and a flush on pagehide/tab-hide;
 *   - the JournalPrompt slip's checkbox ↔ checkJournalPrompt (the slip
 *     itself stays a zero-JS .astro component).
 */
import { useEffect } from 'react';

import {
  READ_THRESHOLD,
  checkJournalPrompt,
  lessonCompletion,
  recordScrollMax,
} from '../../lib/journal';
import { useJournal } from './hooks';
import './journal.css';

interface Props {
  /** Lowercase lesson code, e.g. "c2". */
  lesson: string;
  scenarioIds: string[];
  quizId: string | null;
}

const promptBox = (): HTMLInputElement | null =>
  document.querySelector<HTMLInputElement>('[data-journal-prompt] input[type="checkbox"]');

export default function JournalDots({ lesson, scenarioIds, quizId }: Props) {
  const journal = useJournal();
  const c = lessonCompletion(journal, lesson, { scenarioIds, quizId });

  /* Scroll tracking: ratchet a local max; write once at the read threshold
     and once on the way out (recordScrollMax itself never writes downward). */
  useEffect(() => {
    let max = 0;
    let crossed = false;
    let raf = 0;
    const measure = (): void => {
      raf = 0;
      const doc = document.documentElement;
      const span = doc.scrollHeight - window.innerHeight;
      const frac = span <= 0 ? 1 : Math.min(1, window.scrollY / span);
      if (frac > max) max = frac;
      if (max >= READ_THRESHOLD && !crossed) {
        crossed = true;
        recordScrollMax(lesson, max);
      }
    };
    const onScroll = (): void => {
      if (!raf) raf = window.requestAnimationFrame(measure);
    };
    const flush = (): void => recordScrollMax(lesson, max);
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') flush();
    };
    measure(); // short pages count as read without any scrolling
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [lesson]);

  /* The journal-prompt slip: learner's checkbox → store. */
  useEffect(() => {
    const box = promptBox();
    if (!box) return;
    const slipText = box
      .closest('[data-journal-prompt]')
      ?.querySelector('.slip-text')
      ?.textContent?.trim();
    const onChange = (): void => checkJournalPrompt(lesson, box.checked, slipText);
    box.addEventListener('change', onChange);
    return () => box.removeEventListener('change', onChange);
  }, [lesson]);

  /* …and store → checkbox (initial state, imports, other tabs, /journal). */
  useEffect(() => {
    const box = promptBox();
    if (box) box.checked = journal.lessons[lesson]?.promptChecked === true;
  }, [journal, lesson]);

  const dots = [
    { key: 'read', label: 'read', done: c.read, na: false },
    { key: 'scenario', label: 'simulation', done: c.scenarios, na: scenarioIds.length === 0 },
    { key: 'quiz', label: 'check', done: c.quiz, na: quizId === null },
    { key: 'prompt', label: 'journal prompt', done: c.prompt, na: false },
  ];
  const summary = dots
    .map((d) => `${d.label}: ${d.na ? 'not part of this lesson' : d.done ? 'done' : 'open'}`)
    .join(', ');

  return (
    <span
      className="jdots"
      data-complete={c.complete ? '' : undefined}
      role="img"
      aria-label={`Lesson progress — ${summary}`}
    >
      {dots.map((d) => (
        <span
          key={d.key}
          className="jdots-dot"
          data-state={d.na ? 'na' : d.done ? 'done' : 'open'}
          title={d.label}
        />
      ))}
    </span>
  );
}
