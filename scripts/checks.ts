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

/* ── tsim/v1 scenario checks (docs/authoring.md §4) ──────────────────── */

export interface ScenarioFrameRef {
  text: string;
  text_r?: string;
  lang_sensitive?: boolean;
}

export interface ScenarioStepRef {
  id: string;
  frames: ScenarioFrameRef[];
  callouts?: { anchor: string }[];
  input?: { hints?: string[] };
}

/** Mirror of engine.ts resolveFrameText — the frozen text_r ruling. */
const frameTextFor = (frame: ScenarioFrameRef, lang: 'py' | 'r'): string =>
  lang === 'r' && frame.lang_sensitive && frame.text_r !== undefined ? frame.text_r : frame.text;

/**
 * Build-time resolution of every callout anchor (§4 frozen ruling: "a
 * dangling anchor fails CI, not the user"). Mirrors the engine exactly:
 *  - `frame:<n>` is 1-based and must index an existing MAIN frame of its
 *    step (branch-detour frames can never carry anchors);
 *  - `line:/re/` must compile, and must match ≥1 main frame's text under
 *    BOTH language resolutions (base text, and text_r where present) —
 *    at runtime the engine lands it on the FIRST matching main frame of
 *    the committed language;
 *  - anything else is malformed (the engine would silently drop it).
 */
export function calloutAnchorErrors(steps: ScenarioStepRef[]): string[] {
  const errors: string[] = [];
  for (const step of steps) {
    for (const c of step.callouts ?? []) {
      const where = `step "${step.id}" callout anchor "${c.anchor}"`;
      const frameMatch = /^frame:(\d+)$/.exec(c.anchor);
      if (frameMatch) {
        const n = Number(frameMatch[1]);
        if (n < 1 || n > step.frames.length) {
          errors.push(
            `${where} dangles — the step has ${step.frames.length} main frame(s) (frame:<n> is 1-based)`,
          );
        }
        continue;
      }
      const lineMatch = /^line:\/(.+)\/$/.exec(c.anchor);
      if (!lineMatch) {
        errors.push(`${where} is malformed — expected "frame:<n>" or "line:/regex/"`);
        continue;
      }
      let re: RegExp;
      try {
        re = new RegExp(lineMatch[1] as string);
      } catch (e) {
        errors.push(`${where} has an invalid regex: ${(e as Error).message}`);
        continue;
      }
      const missing = (['py', 'r'] as const).filter(
        (lang) => !step.frames.some((f) => re.test(frameTextFor(f, lang))),
      );
      if (missing.length > 0) {
        errors.push(
          `${where} dangles — matches no main frame text in ${missing.join(' or ')} resolution`,
        );
      }
    }
  }
  return errors;
}

/* ── film/v1 checks (schemas/film.ts; design/04 §System Player) ──────── */

export interface FilmCodeRef {
  content?: string;
  ref?: string;
  line: number;
}

export interface FilmStepRef {
  active: string[];
  code?: FilmCodeRef;
}

/**
 * Every addressable id in a System Player diagram: the values of its
 * `data-node="…"` / `data-edge="…"` attributes (the runtime highlight
 * contract — SystemPlayer.tsx toggles classes on exactly these hooks).
 */
export function diagramIds(svg: string): Set<string> {
  const ids = new Set<string>();
  const re = /data-(?:node|edge)="([^"]+)"/g;
  for (let m = re.exec(svg); m; m = re.exec(svg)) ids.add(m[1] as string);
  return ids;
}

/**
 * Build-time resolution of a film's steps against its diagram (the frozen
 * ruling extended from scenario anchors: "a dangling id fails CI, not the
 * user"):
 *  - every `active` id must exist in the SVG as data-node/data-edge;
 *  - inline `code.content` must contain the highlighted 1-based `line`
 *    (a `ref`'s bounds can only be checked against the file by the caller).
 */
export function filmStepErrors(steps: FilmStepRef[], ids: Set<string>): string[] {
  const errors: string[] = [];
  steps.forEach((step, i) => {
    const where = `step ${i + 1}`;
    for (const id of step.active ?? []) {
      if (!ids.has(id)) {
        errors.push(
          `${where} active id "${id}" dangles — no data-node/data-edge with that id in the diagram`,
        );
      }
    }
    const code = step.code;
    if (code?.content !== undefined) {
      const lines = code.content.replace(/\n$/, '').split('\n').length;
      if (code.line < 1 || code.line > lines) {
        errors.push(
          `${where} code line ${code.line} is out of bounds — the snippet has ${lines} line(s)`,
        );
      }
    }
  });
  return errors;
}

/**
 * Non-fatal: the hint ladder is nudge → answer shape → ghost-type, so only
 * the first 2 authored hints are ever shown; a schema-legal 3rd vanishes
 * silently at runtime. Warn the author in CI instead of never.
 */
export function hintLadderWarnings(steps: ScenarioStepRef[]): string[] {
  const warnings: string[] = [];
  for (const step of steps) {
    const n = step.input?.hints?.length ?? 0;
    if (n > 2) {
      warnings.push(
        `step "${step.id}" authors ${n} hints — the ladder uses only the first 2 ` +
          `(nudge → shape) before ghost-type; the rest are ignored`,
      );
    }
  }
  return warnings;
}
