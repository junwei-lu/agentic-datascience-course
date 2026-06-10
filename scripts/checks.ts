/**
 * Pure check logic for scripts/validate-content.ts, kept side-effect-free
 * so it can be unit-tested (scripts/checks.test.ts) without touching the
 * filesystem or the MDX pipeline.
 */

export interface SectionRef {
  name: string;
  line: number;
}

/** The six template sections + the journal prompt, in mandatory order. */
export const REQUIRED_SECTIONS = [
  'Pain',
  'WhyWhen',
  'Mechanics',
  'Exercise',
  'Pitfalls',
  'JournalPrompt',
  'ParityNote',
] as const;

/** Quiz is optional, but may only sit between Pitfalls and JournalPrompt. */
export const OPTIONAL_SECTION = 'Quiz';

const TRACKED = new Set<string>([...REQUIRED_SECTIONS, OPTIONAL_SECTION]);

/**
 * Assert the lesson's top-level section skeleton:
 * Pain → WhyWhen → Mechanics → Exercise → Pitfalls → (Quiz) →
 * JournalPrompt → ParityNote. Unknown elements (TerminalScenario, Callout,
 * SystemPlayer, …) are ignored. Returns human-readable errors with lines.
 */
export function checkSectionOrder(topLevel: SectionRef[]): string[] {
  const errors: string[] = [];
  const found = topLevel.filter((s) => TRACKED.has(s.name));

  // Duplicates first — order comparison assumes one of each.
  const seen = new Map<string, SectionRef>();
  for (const s of found) {
    const first = seen.get(s.name);
    if (first) {
      errors.push(
        `${s.line}: duplicate <${s.name}> (first at line ${first.line}) — each section appears exactly once`,
      );
    } else {
      seen.set(s.name, s);
    }
  }

  for (const name of REQUIRED_SECTIONS) {
    if (!seen.has(name)) {
      errors.push(`1: missing required section <${name}>`);
    }
  }
  if (errors.length > 0) return errors;

  const expected: string[] = [...REQUIRED_SECTIONS];
  if (seen.has(OPTIONAL_SECTION)) {
    expected.splice(expected.indexOf('JournalPrompt'), 0, OPTIONAL_SECTION);
  }
  const actual = found.map((s) => s.name);
  for (let i = 0; i < expected.length; i++) {
    if (actual[i] !== expected[i]) {
      const ref = found[i];
      errors.push(
        `${ref.line}: section order broken — found <${actual[i]}> where <${expected[i]}> was expected ` +
          `(required order: ${expected.join(' → ')})`,
      );
      break;
    }
  }
  return errors;
}

export interface DialectPair {
  concept: string;
  /** Regex source matching the Claude Code dialect term. */
  cc: string;
  /** Regex source matching the Codex dialect term. */
  cx: string;
}

export interface DialectViolation {
  concept: string;
  /** The offending matched text. */
  term: string;
  /** The tool whose dialect the term belongs to (NOT the tab it sat in). */
  belongsTo: 'cc' | 'cx';
}

/**
 * Dialect-term lint: inside a <ToolTab tool="cx"> the CC column's terms must
 * never appear, and vice versa (02-parallel-coverage-policy dialect table).
 */
export function dialectViolations(
  text: string,
  tabTool: 'cc' | 'cx',
  pairs: DialectPair[],
): DialectViolation[] {
  const wrong = tabTool === 'cc' ? 'cx' : 'cc';
  const violations: DialectViolation[] = [];
  for (const pair of pairs) {
    const match = new RegExp(pair[wrong], 'm').exec(text);
    if (match) {
      violations.push({ concept: pair.concept, term: match[0].trim(), belongsTo: wrong });
    }
  }
  return violations;
}
