/**
 * matcher.ts — tsim/v1 input matching (design/04 §Terminal simulator;
 * frozen rulings in docs/authoring.md §4).
 *
 * Normalization: trim + collapse internal whitespace for everything;
 * lowercasing applies to KEYWORD matching only (commands stay
 * case-sensitive, like the shells they imitate).
 *
 * Rule shapes (schemas/scenario.ts `acceptRuleSchema`):
 *  - `{ exact }`    — equal after whitespace normalization;
 *  - `{ regex }`    — RegExp source as authored, tested against the
 *                     trimmed input (no implicit flags);
 *  - `{ keywords }` — CNF: `require` is AND-of-OR groups (every group
 *                     must have ≥1 synonym present as a substring of the
 *                     lowercased input); `forbid` terms must all be absent.
 */

export interface KeywordSpec {
  /** Outer array = AND groups; inner array = OR synonyms. */
  require: string[][];
  forbid?: string[];
}

export type AcceptRule = { exact: string } | { regex: string } | { keywords: KeywordSpec };

/** Trim and collapse runs of whitespace to single spaces. */
export const normalize = (s: string): string => s.replace(/\s+/g, ' ').trim();

const matchKeywords = (input: string, spec: KeywordSpec): boolean => {
  const haystack = normalize(input).toLowerCase();
  const hit = (term: string) => haystack.includes(term.toLowerCase());
  if (!spec.require.every((group) => group.some(hit))) return false;
  return !(spec.forbid ?? []).some(hit);
};

export function matchesRule(input: string, rule: AcceptRule): boolean {
  if ('exact' in rule) return normalize(input) === normalize(rule.exact);
  if ('regex' in rule) {
    try {
      return new RegExp(rule.regex).test(input.trim());
    } catch {
      return false; // invalid authored regex never matches (validator's job to catch)
    }
  }
  return matchKeywords(input, rule.keywords);
}

/** True when any accept rule matches (rules are alternatives). */
export const matchesAccept = (input: string, accept: AcceptRule[]): boolean =>
  accept.some((rule) => matchesRule(input, rule));
