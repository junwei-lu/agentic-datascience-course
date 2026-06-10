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
 */
export function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase().replace(/\s+/g, '');
  if (q.length === 0) return 1;
  const t = text.toLowerCase();
  let score = 0;
  let from = 0;
  let prevHit = -2;
  let firstHit = -1;
  for (const ch of q) {
    const idx = t.indexOf(ch, from);
    if (idx === -1) return 0;
    if (idx === prevHit + 1) score += 4; // contiguous run — the strongest signal
    else if (idx === 0 || !/[a-z0-9]/.test(t.charAt(idx - 1))) score += 3; // word start
    else score += 1; // scattered
    if (firstHit === -1) firstHit = idx;
    prevHit = idx;
    from = idx + 1;
  }
  return score + (firstHit === 0 ? 1 : 0);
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
