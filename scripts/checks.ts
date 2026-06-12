/**
 * Pure check logic for scripts/validate-content.ts, kept side-effect-free
 * so it can be unit-tested (scripts/checks.test.ts) without touching the
 * filesystem or the MDX pipeline.
 */
import GithubSlugger from 'github-slugger';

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
 * Built-in / shared slash commands that are NOT custom skill invocations
 * (#47). The dialect lint's "skill invocation" pair flags any `/name` as a
 * CC-dialect term, but these are first-party CLI commands — shared between
 * Claude Code and Codex, or Codex-native — so they are legitimately written
 * in CX tabs and must not be read as a CC skill call. Only a genuinely
 * *custom* `/name` (a project skill, e.g. `/clean-trips`) stays flagged.
 *
 * Maintained allowlist (the #47 set plus /status, surfaced in the A2 Codex
 * command tour — model · sandbox · approvals):
 *   /agent /approvals /clear /compact /help /loop /model /new
 *   /permissions /resume /rewind /skills /status
 * Add a command here only if it ships with the CLI itself (built-in), never
 * for a project- or course-authored skill.
 */
export const BUILTIN_SLASH_COMMANDS: ReadonlySet<string> = new Set([
  '/agent',
  '/approvals',
  '/clear',
  '/compact',
  '/help',
  '/loop',
  '/model',
  '/new',
  '/permissions',
  '/resume',
  '/rewind',
  '/skills',
  '/status',
]);

/**
 * Dialect-term lint: inside a <ToolTab tool="cx"> the CC column's terms must
 * never appear, and vice versa (02-parallel-coverage-policy dialect table).
 *
 * The CC "skill invocation" pattern matches any `/name`; we exempt built-in /
 * shared slash commands (BUILTIN_SLASH_COMMANDS, #47) so only custom skills
 * flag as CC-dialect. The exemption is scoped to that one concept — a built-in
 * name can never mask any other dialect pair.
 */
export function dialectViolations(
  text: string,
  tabTool: 'cc' | 'cx',
  pairs: DialectPair[],
): DialectViolation[] {
  const wrong = tabTool === 'cc' ? 'cx' : 'cc';
  const violations: DialectViolation[] = [];
  for (const pair of pairs) {
    const re = new RegExp(pair[wrong], 'mg');
    let match: RegExpExecArray | null;
    while ((match = re.exec(text)) !== null) {
      const term = match[0].trim();
      // The skill-invocation pattern captures a leading delimiter ([\s"'`(])
      // before the slash; normalise to the bare /name for the allowlist test.
      const slashName = pair.concept === 'skill invocation' ? term.replace(/^[^/$]+/, '') : term;
      // #47 carve-out: a built-in CC slash command (/model, /approvals …) is
      // not a custom skill invocation, so it does not leak CC dialect.
      if (
        pair.concept === 'skill invocation' &&
        wrong === 'cc' &&
        BUILTIN_SLASH_COMMANDS.has(slashName)
      ) {
        if (re.lastIndex === match.index) re.lastIndex += 1; // zero-width guard
        continue;
      }
      violations.push({ concept: pair.concept, term, belongsTo: wrong });
      break; // one violation per pair (preserves prior behaviour/messages)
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

/* ── diagram card-label overflow (#116/R7) ───────────────────────────────
 *
 * Authoring-time guard: a card label engraved wider than its box clips at
 * the design scale, and SystemPlayer's `width:100%` scale is text/box
 * ratio-invariant — so a label that overflows at 720×N overflows at every
 * width. player.css needs no change; the fix is in the hand-authored SVG.
 *
 * Each card label `<text class="card-label">` (and the descriptive
 * `card-sub`) lives inside a `<g … data-node="ID">` whose FIRST
 * `<rect class="card-face">` is the box (a shared local coord space — the
 * `transform` on the `<g>` moves the whole card, so label x and box width
 * are in the same frame). We estimate each line's rendered width from its
 * length, font-size, letter-spacing and font-family (IBM Plex Mono is a
 * 0.6-em fixed pitch, so `factor = 0.62` is a hair conservative; serif /
 * display glyphs are narrower and harder to predict, `factor = 0.52` and
 * warn-only). With PAD = 8 the left/right ink edge must stay inside the
 * card-face; a mono line that escapes is an error, a serif/display one a
 * warning (the looser estimate can't carry a hard gate).
 */

/** A label/line that escaped its card box, with the numbers for the message. */
export interface LabelOverflow {
  /** error for mono (IBM Plex Mono) labels, warn for serif/display. */
  severity: 'error' | 'warn';
  message: string;
}

const SVG_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
};

/** Decode the handful of XML entities a hand-authored label can carry. */
function decodeEntities(s: string): string {
  return s.replace(/&(?:amp|lt|gt|quot|apos|#39);/g, (m) => SVG_ENTITIES[m] ?? m);
}

const attrOf = (tag: string, name: string): string | undefined =>
  new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

/** IBM Plex Mono (and Menlo fallback) is a fixed-pitch 0.6-em monospace. */
const isMono = (fontFamily: string | undefined): boolean => /mono/i.test(fontFamily ?? '');

/**
 * Estimate the rendered pixel width of one label line. IBM Plex Mono lays
 * every glyph on a 0.6-em advance, so `len * fs * 0.62` is a hair over the
 * true ink width (the +0.02 absorbs the trailing letter-spacing the engine
 * adds after the last glyph); SVG `letter-spacing` adds `ls` between each of
 * the `len-1` gaps. Serif/display faces are proportional and narrower, so a
 * looser 0.52 only ever drives a warning.
 */
function estimateLineWidth(text: string, fs: number, ls: number, mono: boolean): number {
  const len = text.length;
  if (len === 0) return 0;
  const factor = mono ? 0.62 : 0.52;
  return len * fs * factor + (len - 1) * ls;
}

/**
 * Flag every `card-label` / `card-sub` text that overflows its node's
 * `card-face` box at the design scale. Pure: takes the SVG source and a file
 * label (for messages), returns errors (mono overflow) and warns (serif /
 * display overflow — the estimate is too loose to fail CI on).
 *
 * We walk the SVG with a depth-tracked `<g>` stack so a label is attributed
 * to its nearest enclosing `data-node` group (glyph sub-`<g>`s and nested
 * transforms are skipped — only the group's own first `card-face` sets the
 * box width, and a label with no enclosing card-face node is ignored, e.g.
 * the loose section captions outside any card). Multi-line labels honor each
 * `<tspan>`'s own `x` (falling back to the parent `<text>` x).
 */
export function diagramLabelOverflowErrors(svg: string, file: string): LabelOverflow[] {
  const PAD = 8;
  const out: LabelOverflow[] = [];

  interface Frame {
    node: string;
    boxW: number | undefined;
    depth: number;
  }
  const stack: Frame[] = [];
  let depth = 0;

  const token =
    /<g\b[^>]*>|<\/g>|<rect\b[^>]*?\/?>|<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  for (let m = token.exec(svg); m; m = token.exec(svg)) {
    const s = m[0];
    if (s.startsWith('</g')) {
      if (stack.length > 0 && (stack[stack.length - 1] as Frame).depth === depth) stack.pop();
      depth -= 1;
      continue;
    }
    if (s.startsWith('<g')) {
      depth += 1;
      const node = attrOf(s, 'data-node');
      if (node !== undefined) stack.push({ node, boxW: undefined, depth });
      continue;
    }
    const top = stack[stack.length - 1];
    if (top === undefined) continue; // text/rect outside any addressable node

    if (s.startsWith('<rect')) {
      const cls = attrOf(s, 'class') ?? '';
      if (/\bcard-face\b/.test(cls) && top.boxW === undefined) {
        const w = Number(attrOf(s, 'width'));
        if (Number.isFinite(w)) top.boxW = w;
      }
      continue;
    }

    // <text …>
    const cls = attrOf(s, 'class') ?? '';
    const isLabel = /\bcard-label\b/.test(cls) || /\bcard-sub\b/.test(cls);
    if (!isLabel || top.boxW === undefined) continue;

    const fs = Number(attrOf(s, 'font-size'));
    const ls = Number(attrOf(s, 'letter-spacing') ?? '0') || 0;
    const anchor = attrOf(s, 'text-anchor') ?? 'start';
    const mono = isMono(attrOf(s, 'font-family'));
    const baseX = Number(attrOf(s, 'x'));
    const boxW = top.boxW;
    if (!Number.isFinite(fs)) continue;

    const inner = m[2] ?? '';
    const lines: { text: string; x: number }[] = [];
    const tspanRe = /<tspan\b([^>]*)>([\s\S]*?)<\/tspan>/g;
    let ts = tspanRe.exec(inner);
    if (ts) {
      for (; ts; ts = tspanRe.exec(inner)) {
        const tx = attrOf(ts[0], 'x');
        const x = tx !== undefined ? Number(tx) : baseX;
        lines.push({ text: decodeEntities((ts[2] ?? '').trim()), x });
      }
    } else {
      lines.push({ text: decodeEntities(inner.trim()), x: baseX });
    }

    for (const line of lines) {
      if (line.text.length === 0 || !Number.isFinite(line.x)) continue;
      const w = estimateLineWidth(line.text, fs, ls, mono);
      const left = anchor === 'middle' ? line.x - w / 2 : anchor === 'end' ? line.x - w : line.x;
      const right = left + w;
      if (left < PAD || right > boxW - PAD) {
        out.push({
          severity: mono ? 'error' : 'warn',
          message:
            `${file}: node "${top.node}" label "${line.text}" est ${Math.round(w)}px ` +
            `spans [${Math.round(left)},${Math.round(right)}] outside card 0..${boxW}`,
        });
      }
    }
  }
  return out;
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

/* ── quiz source_anchor resolution (#13/#47; authoring §5) ───────────── */

/**
 * The slug ids Astro/rehype mint for a lesson's headings, in document order.
 *
 * We use the SAME `github-slugger` instance Astro's markdown pipeline uses
 * (@astrojs/markdown-remark → rehype's heading-id step), so its punctuation
 * handling is identical: commas/quotes dropped, em-dash "—" left as the two
 * `--` its surrounding spaces collapse to, and duplicate headings deduped
 * with a `-1`, `-2`, … suffix. Feeding the headings of one lesson through a
 * single fresh slugger reproduces the page's real anchor ids — the exact
 * thing the escaped bug (em-dash heading → `…api--…`) needed checked.
 *
 * `headingTexts` are the heading nodes' plain-text content (inline code and
 * emphasis flattened to their text), in the order they appear in the file.
 */
export function lessonHeadingSlugs(headingTexts: string[]): string[] {
  const slugger = new GithubSlugger();
  return headingTexts.map((t) => slugger.slug(t));
}

/**
 * Component-emitted anchor ids that are NOT MDX headings but are nonetheless
 * legitimate `source_anchor` targets. The six template sections render with
 * fixed ids (Pain → #pain, WhyWhen → #why-when, …) and a quiz can honestly
 * point at one (several banks anchor their dialect intro at #why-when). These
 * are static contracts in src/components/section/*.astro — keep in sync if a
 * section component's wrapper id changes.
 */
export const COMPONENT_ANCHOR_IDS: ReadonlySet<string> = new Set([
  'pain',
  'why-when',
  'mechanics',
  'exercise',
  'pitfalls',
  'parity-note',
  'quiz',
]);

export interface QuizAnchorRef {
  /** Quiz bank id (filename stem). */
  quiz: string;
  /** Question id, for a precise CI message. */
  questionId: string;
  /** The raw `source_anchor` value, e.g. "/units/c/c3/#registering-a-server". */
  sourceAnchor: string;
}

export interface QuizAnchorResult {
  /** Lesson the anchor targets, e.g. "a1" (lowercased unit-less code). */
  lesson: string;
  message: string;
}

/**
 * Resolve a quiz question's `source_anchor` against a target lesson's real
 * anchor ids (#13/#47, the escaped-bug class). An anchor of the canonical
 * form `/units/<u>/<lesson>/#<frag>` must have `<frag>` equal to one of the
 * lesson's heading slugs (lessonHeadingSlugs) OR a known component anchor id
 * (COMPONENT_ANCHOR_IDS). A fragment matching nothing is a dead link in the
 * shipped page — CI failure naming the quiz, question, and dead anchor.
 *
 * `lessonAnchorIds(lesson)` returns the resolvable ids for a lesson code, or
 * `undefined` if no such lesson MDX exists (then we can't resolve — reported
 * as a separate, explicit failure rather than a silent pass).
 */
export function quizAnchorErrors(
  refs: QuizAnchorRef[],
  lessonAnchorIds: (lesson: string) => Set<string> | undefined,
): QuizAnchorResult[] {
  const results: QuizAnchorResult[] = [];
  for (const ref of refs) {
    const where = `quiz "${ref.quiz}" question "${ref.questionId}"`;
    const m = /^\/units\/[a-z]+\/([a-z0-9]+)\/#(.+)$/.exec(ref.sourceAnchor);
    if (!m) {
      results.push({
        lesson: '',
        message: `${where}: source_anchor "${ref.sourceAnchor}" is malformed — expected "/units/<u>/<lesson>/#<fragment>"`,
      });
      continue;
    }
    const lesson = m[1] as string;
    const frag = m[2] as string;
    const ids = lessonAnchorIds(lesson);
    if (ids === undefined) {
      results.push({
        lesson,
        message: `${where}: source_anchor "${ref.sourceAnchor}" targets lesson "${lesson}", which has no MDX file — cannot resolve "#${frag}"`,
      });
      continue;
    }
    if (!ids.has(frag)) {
      results.push({
        lesson,
        message:
          `${where}: source_anchor "#${frag}" resolves to no heading id in lesson "${lesson}" ` +
          `(dead anchor — github-slugger of the lesson's headings yields none matching). ` +
          `Known ids: ${[...ids].sort().join(', ') || 'none'}`,
      });
    }
  }
  return results;
}

/* ── IncidentReport allowlist (#34) ──────────────────────────────────── */

/**
 * IncidentReport is reserved by design for the two planted-bug beats — C2's
 * PostToolUse hook save and D4's referee incident. Any other lesson stamping
 * an <IncidentReport> dilutes the device, so it is a CI failure. D4 doesn't
 * exist yet; it is pre-allowed for when it lands.
 */
export const INCIDENT_REPORT_LESSONS: ReadonlySet<string> = new Set(['c2', 'd4']);

/**
 * Flag any lesson that uses <IncidentReport> outside the reserved lessons.
 * `lesson` is the (case-insensitive) lesson code; `count` how many times the
 * component appears in that lesson's body.
 */
export function incidentReportErrors(
  lesson: string,
  count: number,
): string[] {
  if (count > 0 && !INCIDENT_REPORT_LESSONS.has(lesson.toLowerCase())) {
    return [
      `<IncidentReport> is reserved for the planted-bug beats ` +
        `(${[...INCIDENT_REPORT_LESSONS].map((l) => l.toUpperCase()).join(', ')}) — ` +
        `lesson "${lesson.toUpperCase()}" must not use it`,
    ];
  }
  return [];
}

/**
 * A lesson's quizId and its <Quiz> tag must agree: a quizId with no <Quiz>
 * (the D3 escape — the checkpoint silently never renders) or a <Quiz> with no
 * quizId is a contract break. Same class as a dangling source_anchor.
 */
export function quizPresenceErrors(
  lesson: string,
  quizId: string | null,
  quizTagCount: number,
): string[] {
  if (quizId && quizTagCount === 0) {
    return [
      `lesson "${lesson.toUpperCase()}" declares quizId "${quizId}" but its body ` +
        `has no <Quiz> tag — the checkpoint would never render`,
    ];
  }
  if (!quizId && quizTagCount > 0) {
    return [
      `lesson "${lesson.toUpperCase()}" renders a <Quiz> but declares no quizId in frontmatter`,
    ];
  }
  return [];
}
