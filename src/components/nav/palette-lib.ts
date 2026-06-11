/**
 * palette-lib.ts — pure logic behind the command palette: the fuzzy matcher
 * for the static route/action lists and the "Resume where I left off"
 * derivation over the journal store. DOM-free and unit-tested
 * (palette-lib.test.ts); CommandPalette.tsx owns all rendering and effects.
 */
import type { JournalState } from '../../lib/journal';

/** One static route in the palette's Pages group (built in Base.astro). */
export interface PageItem {
  kind: 'lesson' | 'unit' | 'meta';
  /** Engraved chip text, e.g. "C2" / "Unit C"; meta routes carry none. */
  code?: string;
  title: string;
  /** Unit letter for lessons/units, e.g. "c". */
  unit?: string;
  level?: string;
  /** Frontmatter feature tags — palette filters (design/03 §Lesson frontmatter). */
  features?: string[];
  /** Guided scenario ids (the resume derivation maps these to lessons). */
  scenarioIds?: string[];
  /** Already withBase'd at build time. */
  href: string;
}

/**
 * Subsequence fuzzy score: 0 = no match, higher = better. Per-character
 * weights: continuing a contiguous run (4) > starting at a word boundary
 * (3) > scattered mid-word (1) — so a contiguous-substring run always
 * outranks the same number of scattered word-start hits ("hook" prefers
 * "hooks" over "h… o… o… k…"); pinned in palette-lib.test.ts. A match that
 * begins at the very start of the haystack gets a small tiebreak bonus.
 * Query whitespace is ignored so "c 2" still finds "C2".
 *
 * Placement is OPTIMAL, not greedy-leftmost: a dynamic program maximises the
 * total over every valid subsequence placement, so a later contiguous run is
 * preferred even when an earlier partial match exists ('c2' in "catch c2
 * drift" finds the real "c2" run rather than the stray 'c' of "catch").
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase().replace(/\s+/g, '');
  if (q.length === 0) return 1;
  const t = text.toLowerCase();

  const isWordChar = (i: number): boolean => /[a-z0-9]/.test(t.charAt(i));
  // Weight of matching q-char `qi` at text position `i`, given the previous
  // q-char matched at `prev` (-1 = none yet).
  const weight = (i: number, prev: number): number => {
    if (prev >= 0 && i === prev + 1) return 4; // contiguous run
    if (i === 0 || !isWordChar(i - 1)) return 3; // word start
    return 1; // scattered
  };

  // prevRow[i] = best score for placing q[0..qi] with qi landing at text
  // index i (−Infinity = unreachable); startRow[i] carries the text index
  // where that best path began, so the start-of-haystack tiebreak survives
  // optimal (non-greedy) placement.
  let prevRow: number[] = new Array(t.length).fill(-Infinity);
  let startRow: number[] = new Array(t.length).fill(-1);
  for (let i = 0; i < t.length; i++) {
    if (t.charAt(i) === q.charAt(0)) {
      prevRow[i] = weight(i, -1);
      startRow[i] = i;
    }
  }

  for (let qi = 1; qi < q.length; qi++) {
    const ch = q.charAt(qi);
    const row: number[] = new Array(t.length).fill(-Infinity);
    const starts: number[] = new Array(t.length).fill(-1);
    // For each landing `i`, the best comes from EITHER a contiguous step from
    // i-1 (weight 4), or any earlier non-adjacent placement (word-start /
    // scattered weight). Track the best non-adjacent prior placement in O(n).
    let bestPrior = -Infinity; // max prevRow[k] for k ≤ i-2
    let bestPriorStart = -1;
    for (let i = 1; i < t.length; i++) {
      if (i >= 2 && prevRow[i - 2] > bestPrior) {
        bestPrior = prevRow[i - 2];
        bestPriorStart = startRow[i - 2];
      }
      if (t.charAt(i) !== ch) continue;
      let best = -Infinity;
      let start = -1;
      if (prevRow[i - 1] > -Infinity) {
        best = prevRow[i - 1] + 4; // contiguous run
        start = startRow[i - 1];
      }
      if (bestPrior > -Infinity && bestPrior + weight(i, -1) > best) {
        best = bestPrior + weight(i, -1);
        start = bestPriorStart;
      }
      row[i] = best;
      starts[i] = start;
    }
    prevRow = row;
    startRow = starts;
  }

  let score = -Infinity;
  let start = -1;
  for (let i = 0; i < t.length; i++) {
    if (prevRow[i] > score) {
      score = prevRow[i];
      start = startRow[i];
    }
  }
  if (score === -Infinity) return 0;
  // Start-of-haystack tiebreak: a match anchored at the very start (the
  // original's firstHit === 0).
  return score + (start === 0 ? 1 : 0);
}

/** Everything a page can be found by: code, title, unit, level, features. */
export const pageHaystack = (p: PageItem): string =>
  [p.code, p.title, p.unit !== undefined ? `unit ${p.unit}` : undefined, p.level]
    .concat(p.features ?? [])
    .filter((s): s is string => typeof s === 'string' && s !== '')
    .join(' ');

/**
 * Rank pages for a query. Empty query returns the list as authored
 * (collection order — the course's own itinerary), capped at `limit`.
 */
export function rankPages(pages: PageItem[], query: string, limit: number): PageItem[] {
  if (query.trim() === '') return pages.slice(0, limit);
  return pages
    .map((p) => ({ p, s: fuzzyScore(query, pageHaystack(p)) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.p);
}

/* ── "Resume where I left off" ───────────────────────────────────────── */

export interface ResumeLesson {
  /** Lowercase lesson code, e.g. "c2". */
  code: string;
  title: string;
  href: string;
  scenarioIds: string[];
}

export interface ResumeTarget {
  code: string;
  title: string;
  href: string;
}

/**
 * The most recently active lesson, derived from raw journal events:
 * lesson readAt, completedAt of the lesson's scenarios, and dated journal
 * entries (prompt check-offs, incidents, notes). ISO-8601 strings compare
 * lexicographically, so no Date parsing is needed. Returns null when the
 * journal shows no datable activity.
 */
export function resumeTarget(journal: JournalState, lessons: ResumeLesson[]): ResumeTarget | null {
  let best: ResumeTarget | null = null;
  let bestAt = '';
  for (const lesson of lessons) {
    let at = '';
    const readAt = journal.lessons[lesson.code]?.readAt;
    if (typeof readAt === 'string' && readAt > at) at = readAt;
    for (const id of lesson.scenarioIds) {
      const completedAt = journal.scenarios[id]?.completedAt;
      if (typeof completedAt === 'string' && completedAt > at) at = completedAt;
    }
    for (const entry of journal.journal) {
      if (entry.lesson === lesson.code && typeof entry.at === 'string' && entry.at > at) {
        at = entry.at;
      }
    }
    if (at !== '' && at > bestAt) {
      bestAt = at;
      best = { code: lesson.code, title: lesson.title, href: lesson.href };
    }
  }
  return best;
}
