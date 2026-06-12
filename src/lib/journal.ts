/**
 * ads:journal:v1 — the versioned learner-progress store (design/03 §Stores).
 *
 * One localStorage key, JSON, `version` field, migrate-on-read (pattern
 * stubbed for v2+). RAW EVENTS are stored; COMPLETION IS DERIVED here
 * (design/04 §Journal: read ≥90% or explicit mark + quiz passed if present
 * + guided scenarios done + journal prompt checked) so the definition can
 * evolve without a data migration.
 *
 * Sharing contract: the terminal engine's bridge writes the same key (its
 * own scenario/journal entries) and dispatches the same `ads:journal`
 * CustomEvent after each write. Everything here therefore:
 *   - parses defensively (a malformed value never throws past readJournal),
 *   - PRESERVES UNKNOWN KEYS at every level it rewrites (top-level, per
 *     record, settings/roster) — a field this module didn't write survives
 *     a read-modify-write round trip,
 *   - re-reads from storage whenever any writer announces a change
 *     (`ads:journal` locally, `storage` cross-tab).
 *
 * SSR/test-safe: storage and window are touched lazily and guarded.
 */

export const JOURNAL_KEY = 'ads:journal:v1';
/** CustomEvent name dispatched on window after EVERY write. */
export const JOURNAL_EVENT = 'ads:journal';
/** Scroll fraction at which a lesson counts as read (design/04). */
export const READ_THRESHOLD = 0.9;

/* ── Shape (design/03 §Stores — copied exactly; unknown keys tolerated) ── */

export interface LessonProgress {
  readAt?: string;
  scrollMax?: number;
  promptChecked?: boolean;
  [key: string]: unknown;
}

export interface ScenarioRecord {
  completedAt?: string;
  mode?: string;
  hintsUsed?: number;
  predictCorrect?: boolean;
  [key: string]: unknown;
}

export interface QuizRecord {
  passed?: boolean;
  mastered?: boolean;
  firstAttemptPct?: number;
  attempts?: number;
  /** Set by the quiz's "skip the simulation" link — unlocks without a scenario. */
  unlockOverride?: boolean;
  [key: string]: unknown;
}

export interface ConceptTally {
  seen: number;
  firstCorrect: number;
}

/** One spot-the-bug review bench (additive container, contract-v1.1). */
export interface BenchRecord {
  /** The bug was found on SOME completed run (sticky once true). */
  found?: boolean;
  /** Filings used on the most recent completed run. */
  guesses?: number;
  /** Found on the FIRST run — the bench's "mastered" analogue (frozen). */
  firstRunFound?: boolean;
  attempts?: number;
  [key: string]: unknown;
}

export interface MilestoneRecord {
  checkedAt?: string;
  items?: boolean[];
  [key: string]: unknown;
}

export type JournalEntryKind = 'incident' | 'prompt' | 'note';

export interface JournalEntry {
  at: string;
  lesson: string;
  kind: JournalEntryKind;
  text: string;
  /**
   * Failure-log fields (optional, additive). An incident entry that records a
   * place a human had to step in carries `intervention: true` so the charter's
   * honesty line ("including N interventions where a human had to step in")
   * and the failure-log explorer can count and explain it. `predicted` =
   * the symptom that flagged it; `mechanism` = what caught it (hook/referee/…).
   */
  intervention?: boolean;
  predicted?: string;
  mechanism?: string;
  [key: string]: unknown;
}

/**
 * One recorded iteration of the F1 research loop (the rescope's "payoff,
 * accounted" second axis). The F1 research-loop scenario files these via the
 * terminal journal bridge as `loopLog` entries; the charter reads them to
 * print the loop's improvement record. Shape is the documented contract the
 * content agent emits — see the bridge's store-shape comment.
 *
 *   { "loopLog": [
 *       { "iteration": 1, "severityBefore": 2, "severityAfter": 1, "humanGated": false },
 *       { "iteration": 2, "severityBefore": 1, "severityAfter": 0, "humanGated": true }
 *   ] }
 *
 * `severityBefore`/`severityAfter` are the max referee severity at the start
 * and end of the iteration (e.g. count of high-severity findings); `humanGated`
 * is true when a substantive decision paused the loop for human approval.
 */
export interface LoopLogEntry {
  iteration: number;
  severityBefore: number;
  severityAfter: number;
  humanGated?: boolean;
  /** Optional note, e.g. "1 spec dropped (post-treatment control)". */
  note?: string;
  at?: string;
  [key: string]: unknown;
}

export interface JournalState {
  version: 1;
  lessons: Record<string, LessonProgress>;
  scenarios: Record<string, ScenarioRecord>;
  quizzes: Record<string, QuizRecord>;
  concepts: Record<string, ConceptTally>;
  milestones: Record<string, MilestoneRecord>;
  /** Spot-the-bug benches (added in contract-v1.1; absent in older exports). */
  benches: Record<string, BenchRecord>;
  journal: JournalEntry[];
  /**
   * The F1 research loop's recorded iterations (added in contract-v1.2;
   * absent in older exports). Written by the F1 scenario via the journal
   * bridge; read by the Lab Charter's improvement record.
   */
  loopLog: LoopLogEntry[];
  roster: { observedHours: Record<string, number>; [key: string]: unknown };
  settings: { reduceFlourish?: boolean; charterName?: string; [key: string]: unknown };
  /** Unknown top-level keys from other writers/newer versions survive. */
  [key: string]: unknown;
}

/* ── Defensive parse + migrate-on-read ──────────────────────────────────── */

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function emptyJournal(): JournalState {
  return {
    version: 1,
    lessons: {},
    scenarios: {},
    quizzes: {},
    concepts: {},
    milestones: {},
    benches: {},
    journal: [],
    loopLog: [],
    roster: { observedHours: {} },
    settings: {},
  };
}

/**
 * Coerce anything found in storage into a usable v1 state. Unknown keys —
 * top-level and inside roster — are spread through untouched; known
 * containers are shape-checked individually so one bad entry never poisons
 * the rest. v1→v2 migrations will chain here (deliberately stubbed).
 */
function migrate(raw: unknown): JournalState {
  if (!isRecord(raw)) return emptyJournal();
  // Future: if (raw.version === 1) raw = migrateV1toV2(raw); …
  const base = emptyJournal();
  const state: JournalState = { ...base, ...raw, version: 1 };
  state.lessons = isRecord(raw.lessons) ? (raw.lessons as JournalState['lessons']) : {};
  state.scenarios = isRecord(raw.scenarios) ? (raw.scenarios as JournalState['scenarios']) : {};
  state.quizzes = isRecord(raw.quizzes) ? (raw.quizzes as JournalState['quizzes']) : {};
  state.concepts = isRecord(raw.concepts) ? (raw.concepts as JournalState['concepts']) : {};
  state.milestones = isRecord(raw.milestones)
    ? (raw.milestones as JournalState['milestones'])
    : {};
  state.benches = isRecord(raw.benches) ? (raw.benches as JournalState['benches']) : {};
  state.journal = Array.isArray(raw.journal)
    ? (raw.journal.filter(isRecord) as JournalEntry[])
    : [];
  state.loopLog = Array.isArray(raw.loopLog)
    ? (raw.loopLog.filter(
        (e): e is LoopLogEntry =>
          isRecord(e) && typeof (e as LoopLogEntry).iteration === 'number',
      ) as LoopLogEntry[])
    : [];
  const roster = isRecord(raw.roster) ? raw.roster : {};
  state.roster = {
    ...roster,
    observedHours: isRecord(roster.observedHours)
      ? (roster.observedHours as Record<string, number>)
      : {},
  };
  state.settings = isRecord(raw.settings) ? raw.settings : {};
  return state;
}

/* ── Storage plumbing (lazy, guarded, cached) ───────────────────────────── */

const storage = (): Storage | undefined => {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined; // storage disabled (private mode, sandbox)
  }
};

/**
 * Parsed-state cache: gives useSyncExternalStore a stable snapshot identity
 * between writes. Invalidated on every announced change (ours or another
 * writer's) — see subscribeJournal.
 */
let cache: JournalState | null = null;

const invalidate = (): void => {
  cache = null;
};

// Invalidate at MODULE level, independent of any subscriber: another writer
// (the terminal bridge, another island) may announce a change before a
// consumer island has hydrated and subscribed — its first readJournal()
// must not see a stale cache. Subscriber callbacks attach on top of this.
if (typeof window !== 'undefined') {
  window.addEventListener(JOURNAL_EVENT, invalidate);
  window.addEventListener('storage', (e: StorageEvent) => {
    if (e.key === null || e.key === JOURNAL_KEY) invalidate();
  });
}

export function readJournal(): JournalState {
  if (cache) return cache;
  let parsed: unknown;
  try {
    const text = storage()?.getItem(JOURNAL_KEY);
    parsed = text ? JSON.parse(text) : undefined;
  } catch {
    parsed = undefined; // malformed JSON → fresh journal, never a throw
  }
  cache = migrate(parsed);
  return cache;
}

function writeJournal(state: JournalState): void {
  cache = state;
  try {
    storage()?.setItem(JOURNAL_KEY, JSON.stringify(state));
  } catch {
    /* quota/disabled: keep the in-memory copy working */
  }
  if (typeof dispatchEvent === 'function') {
    dispatchEvent(new CustomEvent(JOURNAL_EVENT, { detail: { state } }));
  }
}

/** Read-modify-write. The mutator gets a deep-enough fresh copy to mutate. */
function update(mutate: (state: JournalState) => void): JournalState {
  const current = readJournal();
  const next: JournalState = {
    ...current,
    lessons: { ...current.lessons },
    scenarios: { ...current.scenarios },
    quizzes: { ...current.quizzes },
    concepts: { ...current.concepts },
    milestones: { ...current.milestones },
    benches: { ...current.benches },
    journal: [...current.journal],
    loopLog: [...current.loopLog],
    roster: { ...current.roster, observedHours: { ...current.roster.observedHours } },
    settings: { ...current.settings },
  };
  mutate(next);
  writeJournal(next);
  return next;
}

const now = (): string => new Date().toISOString();

/* ── Typed accessors (raw events in, derivation stays below) ────────────── */

/** Record the deepest scroll position seen; ratchets up, never down. */
export function recordScrollMax(lesson: string, fraction: number): void {
  const clamped = Math.min(1, Math.max(0, fraction));
  const prev = readJournal().lessons[lesson];
  if ((prev?.scrollMax ?? 0) >= clamped) return; // no-op writes stay silent
  update((s) => {
    const entry = { ...s.lessons[lesson] };
    entry.scrollMax = clamped;
    if (clamped >= READ_THRESHOLD && !entry.readAt) entry.readAt = now();
    s.lessons[lesson] = entry;
  });
}

/** Explicit "mark as read" (the scroll-free path in the design). */
export function markLessonRead(lesson: string): void {
  update((s) => {
    s.lessons[lesson] = { ...s.lessons[lesson], readAt: s.lessons[lesson]?.readAt ?? now() };
  });
}

export function recordScenarioComplete(
  id: string,
  detail: Omit<ScenarioRecord, 'completedAt'> = {},
): void {
  update((s) => {
    const prev = s.scenarios[id];
    s.scenarios[id] = { ...prev, ...detail, completedAt: prev?.completedAt ?? now() };
  });
}

export interface QuizAttempt {
  /** Fraction of questions answered correctly on their FIRST filing this run. */
  firstTryPct: number;
  /** Fraction eventually correct this run (1.0 when the learner finishes). */
  finalPct: number;
  /** The bank's pass_threshold (0.8 by default). */
  passThreshold: number;
  /** Per-concept_tag tallies for this run (seen/firstCorrect deltas). */
  concepts?: Record<string, ConceptTally>;
}

/**
 * Record one completed run through a bank. `passed` = ≥threshold eventually
 * (sticky once true); `mastered` = ≥threshold on the FIRST filing of the
 * FIRST recorded attempt — the charter reports mastery, the route strip
 * reports passed (design/04 §Placement & policy). Per-concept tallies
 * accumulate across attempts; unit-closer review sampling keys on them.
 */
export function recordQuizAttempt(quizId: string, attempt: QuizAttempt): void {
  update((s) => {
    const prev: QuizRecord = { ...s.quizzes[quizId] };
    const attempts = (typeof prev.attempts === 'number' ? prev.attempts : 0) + 1;
    const next: QuizRecord = {
      ...prev,
      attempts,
      passed: prev.passed === true || attempt.finalPct >= attempt.passThreshold,
    };
    if (attempts === 1) {
      next.firstAttemptPct = attempt.firstTryPct;
      next.mastered = attempt.firstTryPct >= attempt.passThreshold;
    }
    s.quizzes[quizId] = next;
    for (const [tag, tally] of Object.entries(attempt.concepts ?? {})) {
      const t = s.concepts[tag];
      s.concepts[tag] = {
        seen: (t?.seen ?? 0) + tally.seen,
        firstCorrect: (t?.firstCorrect ?? 0) + tally.firstCorrect,
      };
    }
  });
}

/** The "skip the simulation and unlock" escape hatch — recorded honestly. */
export function recordQuizUnlockOverride(quizId: string): void {
  update((s) => {
    s.quizzes[quizId] = { ...s.quizzes[quizId], unlockOverride: true };
  });
}

export interface BenchResult {
  /** The guilty line set was found before the filings ran out. */
  found: boolean;
  /** Filings used this run (1–max_guesses). */
  guesses: number;
  /** Per-concept_tag tallies for this run (seen/firstCorrect deltas). */
  concepts?: Record<string, ConceptTally>;
}

/**
 * Record one completed spot-the-bug run (recordQuizAttempt's sibling,
 * contract-v1.1 additive). `found` is sticky once true; `firstRunFound`
 * freezes after the first recorded run — productive failure is the point,
 * so a later success never rewrites the first encounter. Concept tallies
 * accumulate into the same `concepts` ledger the quizzes feed; unit-closer
 * review sampling keys on them.
 */
export function recordBenchResult(benchId: string, result: BenchResult): void {
  update((s) => {
    const prev: BenchRecord = { ...s.benches[benchId] };
    const attempts = (typeof prev.attempts === 'number' ? prev.attempts : 0) + 1;
    const next: BenchRecord = {
      ...prev,
      attempts,
      guesses: result.guesses,
      found: prev.found === true || result.found,
    };
    if (attempts === 1) next.firstRunFound = result.found;
    s.benches[benchId] = next;
    for (const [tag, tally] of Object.entries(result.concepts ?? {})) {
      const t = s.concepts[tag];
      s.concepts[tag] = {
        seen: (t?.seen ?? 0) + tally.seen,
        firstCorrect: (t?.firstCorrect ?? 0) + tally.firstCorrect,
      };
    }
  });
}

/**
 * Check off one milestone item (the MilestoneGate card). `total` sizes the
 * items array so a partially-checked list keeps its length; `checkedAt` is
 * set when every item is true ("punches the ticket") and cleared otherwise.
 */
export function checkMilestoneItem(
  code: string,
  index: number,
  checked: boolean,
  total: number,
): void {
  update((s) => {
    const prev = s.milestones[code];
    const items = Array.from(
      { length: Math.max(total, index + 1, prev?.items?.length ?? 0) },
      (_, i) => prev?.items?.[i] === true,
    );
    items[index] = checked;
    const next: MilestoneRecord = { ...prev, items };
    if (items.length > 0 && items.every(Boolean)) {
      next.checkedAt = prev?.checkedAt ?? now();
    } else {
      delete next.checkedAt;
    }
    s.milestones[code] = next;
  });
}

/**
 * The journal-prompt slip check-off. Checking files a dated `prompt` entry
 * (once); unchecking clears the flag and withdraws the entry — the ledger
 * stays truthful.
 */
export function checkJournalPrompt(lesson: string, checked: boolean, promptText?: string): void {
  update((s) => {
    s.lessons[lesson] = { ...s.lessons[lesson], promptChecked: checked };
    const already = s.journal.some((e) => e.kind === 'prompt' && e.lesson === lesson);
    if (checked && !already) {
      s.journal.push({
        at: now(),
        lesson,
        kind: 'prompt',
        text: promptText ?? 'Journal prompt checked off.',
      });
    } else if (!checked) {
      s.journal = s.journal.filter((e) => !(e.kind === 'prompt' && e.lesson === lesson));
    }
  });
}

/** Free note from the Field Journal's add box. */
export function addNote(lesson: string, text: string): void {
  addJournalEntry({ at: now(), lesson, kind: 'note', text });
}

/** Generic entry append (the terminal bridge files `incident` stubs). */
export function addJournalEntry(entry: JournalEntry): void {
  update((s) => {
    s.journal.push(entry);
  });
}

/**
 * Learner-logged observed hours for a lesson — these override course
 * estimates in their own roster (design/03). Non-positive/invalid clears.
 */
export function logHours(lesson: string, hours: number): void {
  update((s) => {
    if (Number.isFinite(hours) && hours > 0) {
      s.roster.observedHours[lesson] = hours;
    } else {
      delete s.roster.observedHours[lesson];
    }
  });
}

export function setReduceFlourish(value: boolean): void {
  update((s) => {
    s.settings = { ...s.settings, reduceFlourish: value };
  });
}

/**
 * The learner's name on the Lab Charter (persisted in settings; the charter
 * is theirs to keep). Blank/whitespace clears it back to the placeholder.
 */
export function setCharterName(name: string): void {
  const trimmed = name.trim();
  update((s) => {
    s.settings = { ...s.settings };
    if (trimmed) s.settings.charterName = trimmed;
    else delete s.settings.charterName;
  });
}

/**
 * Record one research-loop iteration (the F1 scenario's bridge normally
 * writes these as raw `loopLog` entries; this accessor exists for parity and
 * tests). Idempotent on `iteration`: re-filing the same iteration replaces it
 * rather than appending a duplicate (page reload + replay safe).
 */
export function recordLoopIteration(entry: LoopLogEntry): void {
  update((s) => {
    const next = { at: now(), humanGated: false, ...entry };
    const i = s.loopLog.findIndex((e) => e.iteration === entry.iteration);
    if (i >= 0) s.loopLog[i] = { ...s.loopLog[i], ...next };
    else s.loopLog.push(next);
    s.loopLog.sort((a, b) => a.iteration - b.iteration);
  });
}

/* ── Derived completion (the definitions live HERE, not in storage) ─────── */

export interface LessonRequirements {
  /** Guided scenarios the lesson declares (frontmatter scenarioIds). */
  scenarioIds: string[];
  /** Bank id, or null when the lesson has no quiz. */
  quizId: string | null;
}

export interface LessonCompletion {
  read: boolean;
  scenarios: boolean;
  quiz: boolean;
  prompt: boolean;
  complete: boolean;
}

/**
 * A lesson is complete when: read (scroll ≥90% or explicit mark) + quiz
 * passed (if one exists) + guided scenarios done + journal prompt checked
 * (design/04 §Journal, roster, charter).
 */
export function lessonCompletion(
  state: JournalState,
  lesson: string,
  reqs: LessonRequirements,
): LessonCompletion {
  const l = state.lessons[lesson];
  const read = Boolean(l?.readAt) || (typeof l?.scrollMax === 'number' && l.scrollMax >= READ_THRESHOLD);
  const scenarios = reqs.scenarioIds.every((id) => Boolean(state.scenarios[id]?.completedAt));
  const quiz = reqs.quizId === null || state.quizzes[reqs.quizId]?.passed === true;
  const prompt = l?.promptChecked === true;
  return { read, scenarios, quiz, prompt, complete: read && scenarios && quiz && prompt };
}

export const isLessonComplete = (
  state: JournalState,
  lesson: string,
  reqs: LessonRequirements,
): boolean => lessonCompletion(state, lesson, reqs).complete;

/**
 * Scenario completion unlocks the lesson quiz where one exists — gates
 * create sequence, not punishment (design/04). Unlocked when the lesson
 * declares no scenarios, when ANY declared scenario is complete, or when
 * the learner took the always-visible skip link (override flag).
 */
export function isQuizUnlocked(
  state: JournalState,
  quizId: string,
  scenarioIds: string[],
): boolean {
  if (scenarioIds.length === 0) return true;
  if (scenarioIds.some((id) => Boolean(state.scenarios[id]?.completedAt))) return true;
  return state.quizzes[quizId]?.unlockOverride === true;
}

/* ── Export / import (grad students change machines; no backend) ────────── */

export const exportJournal = (): string => JSON.stringify(readJournal(), null, 2);

/** Trigger a browser download of the journal JSON. */
export function downloadJournal(): void {
  const blob = new Blob([exportJournal()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ads-journal-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Replace the journal with an exported file. Throws (with a readable
 * message) on non-JSON or non-object input; unknown keys round-trip intact.
 */
export function importJournal(json: string): JournalState {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('Not a journal file: could not parse JSON.');
  }
  if (!isRecord(parsed)) {
    throw new Error('Not a journal file: expected a JSON object with a version field.');
  }
  const state = migrate(parsed);
  writeJournal(state);
  return state;
}

/* ── Change subscription (same-tab CustomEvent + cross-tab storage) ─────── */

/**
 * Subscribe to journal changes from ANY writer: this module, the terminal
 * bridge (same `ads:journal` event), or another tab (`storage`). The cache
 * is invalidated before the callback so readJournal() returns fresh state.
 */
export function subscribeJournal(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onLocal = (): void => {
    invalidate();
    onChange();
  };
  const onStorage = (e: StorageEvent): void => {
    if (e.key === null || e.key === JOURNAL_KEY) {
      invalidate();
      onChange();
    }
  };
  window.addEventListener(JOURNAL_EVENT, onLocal);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(JOURNAL_EVENT, onLocal);
    window.removeEventListener('storage', onStorage);
  };
}

/** Stable server/initial snapshot for useSyncExternalStore consumers. */
export const EMPTY_JOURNAL: JournalState = Object.freeze(emptyJournal()) as JournalState;
