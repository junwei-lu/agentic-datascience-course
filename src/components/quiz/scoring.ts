/**
 * Pure quiz logic — scoring, ordering, shuffling, tallies. No React, no
 * DOM, no store: unit-tested directly (scoring.test.ts) and shared by the
 * island. Keep this file dependency-free; it is most of the island's brain.
 */
import type { ConceptTally } from '../../lib/journal';
import type { RenderedQuestion } from './types';

/* ── Answer checking ────────────────────────────────────────────────────── */

const sameSet = (a: string[], b: string[]): boolean =>
  a.length === b.length && new Set(a).size === a.length && a.every((x) => b.includes(x));

const sameSequence = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i]);

/**
 * Exact-match scoring, one rule per response model (no partial credit —
 * the verdict language is CORRECT / TRY AGAIN, and retries are unlimited):
 *   - choose-one types: the single selected id equals the answer;
 *   - multi / spot_flaw: selected ids equal the answer as a SET;
 *   - order: selected item ids equal the answer as a SEQUENCE;
 *   - match: position i carries pair i's own id (pairs are scored in
 *     authored order; only the right-hand sides are shuffled for display).
 */
export function isCorrect(question: RenderedQuestion, selection: string[]): boolean {
  switch (question.type) {
    case 'multi':
    case 'spot_flaw':
      return sameSet(selection, question.answer);
    case 'order':
    case 'match':
      return sameSequence(selection, question.answer);
    default:
      return selection.length === 1 && selection[0] === question.answer[0];
  }
}

/** Can this selection be filed at all? (Drives the File-answer button.) */
export function isFileable(question: RenderedQuestion, selection: string[]): boolean {
  switch (question.type) {
    case 'multi':
    case 'spot_flaw':
      return selection.length > 0;
    case 'order':
      return selection.length === (question.items?.length ?? 0);
    case 'match':
      return (
        selection.length === (question.pairs?.length ?? 0) && selection.every((s) => s !== '')
      );
    default:
      return selection.length === 1;
  }
}

/* ── Deterministic shuffle (identical on server and client → no hydration
      mismatch; seeded per question id so reloads look stable) ───────────── */

function hashSeed(text: string): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle<T>(items: readonly T[], seedText: string): T[] {
  const out = [...items];
  let seed = hashSeed(seedText) || 1;
  for (let i = out.length - 1; i > 0; i--) {
    // Mulberry32 step.
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    const j = Math.floor(r * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Shuffled start state for `order` — never accidentally the solution. */
export function initialOrder(question: RenderedQuestion): string[] {
  const ids = (question.items ?? []).map((i) => i.id);
  const shuffled = seededShuffle(ids, question.id);
  if (sameSequence(shuffled, question.answer) && shuffled.length > 1) {
    shuffled.push(shuffled.shift()!); // rotate off the answer
  }
  return shuffled;
}

/* ── Tool-aware ordering (design/04 §Placement & policy) ────────────────── */

/**
 * The active tool's tool-specific question is ordered first; the other
 * tool's question follows (labeled "dialect check" by CSS, NEVER hidden).
 * Shared (`both`) questions keep their authored slots: only the indices
 * occupied by tool-specific questions are reordered among themselves.
 */
export function orderForTool(
  questions: readonly RenderedQuestion[],
  tool: 'cc' | 'cx',
): RenderedQuestion[] {
  const slots: number[] = [];
  const toolQs: RenderedQuestion[] = [];
  questions.forEach((q, i) => {
    if (q.tool !== 'both') {
      slots.push(i);
      toolQs.push(q);
    }
  });
  const reordered = [
    ...toolQs.filter((q) => q.tool === tool),
    ...toolQs.filter((q) => q.tool !== tool),
  ];
  const out = [...questions];
  slots.forEach((slot, i) => {
    out[slot] = reordered[i]!;
  });
  return out;
}

/* ── Bank summary + per-concept tallies ─────────────────────────────────── */

export interface QuestionResult {
  /** Correct on the very first filing of this run. */
  firstTryCorrect: boolean;
  /** Eventually correct this run (always true once resolved). */
  correct: boolean;
}

export interface BankSummary {
  total: number;
  firstTryCount: number;
  firstTryPct: number;
  finalPct: number;
  /** ≥ threshold eventually correct. */
  passed: boolean;
  /** ≥ threshold on first filings — first-attempt mastery. */
  mastered: boolean;
}

export function summarize(
  results: readonly QuestionResult[],
  passThreshold: number,
): BankSummary {
  const total = results.length;
  const firstTryCount = results.filter((r) => r.firstTryCorrect).length;
  const finalCount = results.filter((r) => r.correct).length;
  const firstTryPct = total === 0 ? 0 : firstTryCount / total;
  const finalPct = total === 0 ? 0 : finalCount / total;
  return {
    total,
    firstTryCount,
    firstTryPct,
    finalPct,
    passed: finalPct >= passThreshold,
    mastered: firstTryPct >= passThreshold,
  };
}

/** Per-concept_tag seen/firstCorrect deltas for one completed run. */
export function conceptTallies(
  questions: readonly RenderedQuestion[],
  results: ReadonlyMap<string, QuestionResult>,
): Record<string, ConceptTally> {
  const tallies: Record<string, ConceptTally> = {};
  for (const q of questions) {
    const result = results.get(q.id);
    if (!result) continue;
    for (const tag of q.conceptTags) {
      const t = (tallies[tag] ??= { seen: 0, firstCorrect: 0 });
      t.seen += 1;
      if (result.firstTryCorrect) t.firstCorrect += 1;
    }
  }
  return tallies;
}
