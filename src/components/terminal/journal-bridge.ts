/**
 * journal-bridge.ts — the terminal's ONLY side-effect surface into the
 * Field Journal. Deliberately writes raw localStorage instead of importing
 * lib/journal.ts (owned by the quiz/journal PR) so the two parallel PRs
 * share no file — only the documented store shape below (design/03
 * §Stores, key `ads:journal:v1`):
 *
 *   { "version": 1,
 *     "scenarios": { "<id>": { "completedAt": ISO, "mode": "guided|typed|free",
 *                              "hintsUsed": n, "predictCorrect": bool|null } },
 *     "journal":   [ { "at": ISO, "lesson": "c2", "kind": "incident",
 *                      "text": "…" } ],
 *     "loopLog":   [ { "iteration": 1, "severityBefore": 2, "severityAfter": 1,
 *                      "humanGated": true, "note": "…", "at": ISO } ],
 *     …other slices owned by other widgets are preserved untouched… }
 *
 * After writing it dispatches `ads:journal` (CustomEvent) so consumers
 * (quiz unlock, journal dots, Field Journal page) resync. Quiz unlocking
 * itself is DERIVED from `scenarios.<id>.completedAt` by lib/journal.ts —
 * the `unlock:` on_complete effect needs no extra storage here.
 *
 * Idempotent by design: a scenario completion is recorded once (first
 * completion wins) and journal stubs are deduped by (lesson, text) — the
 * engine's `completedFired` guard already makes replays rare, this makes
 * page reload + replay safe too.
 */
import type { Mode, OnCompleteEffect, PredictionRecord, ScenarioData } from './engine';

export const JOURNAL_KEY = 'ads:journal:v1';
export const JOURNAL_EVENT = 'ads:journal';

export interface ScenarioCompletionRecord {
  completedAt: string;
  mode: Mode;
  hintsUsed: number;
  /** All predictions correct; null when the scenario has no predict frames. */
  predictCorrect: boolean | null;
}

export interface JournalEntryRecord {
  at: string;
  /** Lowercase lesson code, e.g. "c2". */
  lesson: string;
  kind: 'incident' | 'prompt' | 'note';
  text: string;
}

/** One research-loop iteration record (the F1 charter's improvement record). */
export interface LoopLogRecord {
  iteration: number;
  severityBefore: number;
  severityAfter: number;
  humanGated?: boolean;
  note?: string;
  at?: string;
  [other: string]: unknown;
}

interface JournalStore {
  version: number;
  scenarios: Record<string, ScenarioCompletionRecord>;
  journal: JournalEntryRecord[];
  loopLog: LoopLogRecord[];
  [other: string]: unknown; // slices owned by other widgets — preserved
}

export interface CompletionStats {
  mode: Mode;
  hintsUsed: number;
  predictions: Record<string, PredictionRecord>;
}

function readStore(): JournalStore {
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(localStorage.getItem(JOURNAL_KEY) ?? 'null');
  } catch {
    parsed = null;
  }
  const base =
    parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  return {
    ...base,
    version: 1,
    scenarios:
      base.scenarios !== null && typeof base.scenarios === 'object' && !Array.isArray(base.scenarios)
        ? (base.scenarios as Record<string, ScenarioCompletionRecord>)
        : {},
    journal: Array.isArray(base.journal) ? (base.journal as JournalEntryRecord[]) : [],
    loopLog: Array.isArray(base.loopLog) ? (base.loopLog as LoopLogRecord[]) : [],
  };
}

export const predictOutcome = (predictions: Record<string, PredictionRecord>): boolean | null => {
  const values = Object.values(predictions);
  if (values.length === 0) return null;
  return values.every((p) => p.correct);
};

const journalStubs = (effects: OnCompleteEffect[]): string[] =>
  effects.flatMap((e) => ('journal_stub' in e ? [e.journal_stub] : []));

const loopIterations = (effects: OnCompleteEffect[]): LoopLogRecord[] =>
  effects.flatMap((e) => ('loop_iteration' in e ? [{ ...e.loop_iteration }] : []));

/**
 * File a scenario completion: write `scenarios.<id>`, append the
 * on_complete journal stub(s), dispatch the `ads:journal` event.
 * Safe to call in non-browser contexts (no-op without localStorage).
 */
export function fileScenarioCompletion(scenario: ScenarioData, stats: CompletionStats): void {
  if (typeof localStorage === 'undefined') return;
  const store = readStore();
  const id = scenario.meta.id;
  const lesson = scenario.meta.lesson.toLowerCase();

  if (!store.scenarios[id]) {
    store.scenarios[id] = {
      completedAt: new Date().toISOString(),
      mode: stats.mode,
      hintsUsed: stats.hintsUsed,
      predictCorrect: predictOutcome(stats.predictions),
    };
  }

  for (const text of journalStubs(scenario.meta.on_complete)) {
    const exists = store.journal.some((e) => e.lesson === lesson && e.text === text);
    if (!exists) {
      store.journal.push({ at: new Date().toISOString(), lesson, kind: 'incident', text });
    }
  }

  // Loop-iteration records → loopLog (the F1 charter's improvement record).
  // Idempotent on `iteration`: re-filing the same iteration REPLACES it rather
  // than appending a duplicate, so a page reload + replay never double-counts.
  for (const iter of loopIterations(scenario.meta.on_complete)) {
    const record: LoopLogRecord = { at: new Date().toISOString(), ...iter };
    const i = store.loopLog.findIndex((e) => e.iteration === iter.iteration);
    if (i >= 0) store.loopLog[i] = { ...store.loopLog[i], ...record };
    else store.loopLog.push(record);
  }
  store.loopLog.sort((a, b) => a.iteration - b.iteration);

  try {
    localStorage.setItem(JOURNAL_KEY, JSON.stringify(store));
  } catch {
    return; // storage full/blocked — the run still completed on screen
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(JOURNAL_EVENT, {
        detail: { key: JOURNAL_KEY, scenarioId: id, lesson },
      }),
    );
  }
}
