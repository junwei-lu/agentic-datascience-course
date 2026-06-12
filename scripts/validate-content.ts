/**
 * validate-content.ts — the lesson-content CI gate (design/03 §CI
 * enforcement). Parses every lesson MDX into an AST (remark + remark-mdx +
 * remark-frontmatter) and asserts:
 *
 *  1. the six template sections present, exactly once, in order
 *     Pain → WhyWhen → Mechanics → Exercise → Pitfalls → (Quiz optional) →
 *     JournalPrompt → ParityNote;
 *  2. ≥1 <Pitfall research> (research-specific pitfall);
 *  3. every frontmatter scenarioId / quizId resolves to a file in the
 *     scenarios / quizzes collections;
 *  4. every lesson has a roster row and a milestone file matching its code;
 *  5. tier 'spotlight' lessons contain a <NearestEquivalent>;
 *  6. rCoverage 'full' ⇒ body contains ≥1 <Lang lang="r">;
 *  7. dialect-term lint: CC terms never appear inside <ToolTab tool="cx">
 *     and vice versa (pair list in scripts/dialect-pairs.json);
 *  8. every scenario callout anchor resolves at build time (authoring §4,
 *     frozen): `frame:<n>` indexes an existing main frame of its step;
 *     `line:/re/` compiles and matches ≥1 main frame's text in BOTH
 *     language resolutions (base text and text_r where present) — a
 *     dangling anchor fails CI, not the user;
 *  9. (warning, non-fatal) a step authoring >2 hints — the ladder is
 *     nudge → shape → ghost-type, so a 3rd authored hint is never shown;
 * 10. every <FigureExhibit id> resolves against the committed figure
 *     manifest (src/content/figures/manifest.json), and the manifest
 *     itself is intact: each entry's 720/1000 SVGs exist under
 *     src/assets/figures/ and its receipts sidecar under
 *     src/content/figures/receipts/;
 * 11. every System Player film resolves at build time (film/v1): the
 *     diagram SVG exists, every step's `active` id matches a data-node/
 *     data-edge in it, inline code highlights stay in bounds, code `ref`s
 *     exist, and the film id equals its filename stem — a dangling id
 *     fails CI, not the learner;
 * 12. every quiz `source_anchor` (`/units/<u>/<lesson>/#<frag>`) resolves
 *     against the target lesson's real anchor ids — the github-slugger ids
 *     of its headings (same slugger Astro mints heading ids with) plus the
 *     fixed component section ids (#pain … #parity-note). A dead fragment
 *     (#13/#47, the escaped em-dash bug class) fails CI naming the quiz,
 *     the question id, and the anchor;
 * 13. the dialect lint (rule 7) also scans diff side-a/side-b lines and
 *     tool-tagged scenario frames for cross-dialect leakage — a cc asset
 *     naming AGENTS.md / config.toml, a cx asset naming CLAUDE.md /
 *     settings.json (neutral `tool: both` diffs / untagged frames exempt);
 * 14. <IncidentReport> appears only in the reserved planted-bug lessons
 *     (C2 hook, D4 referee) — any other lesson using it fails CI (#34).
 *
 * (Rule 7's CC skill-invocation match exempts built-in/shared slash commands
 * — see scripts/checks.ts BUILTIN_SLASH_COMMANDS, #47.)
 *
 * Output: `file:line  message` per violation; exit 1 on any.
 * Run via `pnpm validate:content` (tsx); wired into ci.yml and deploy.yml.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

import type { Root, RootContent } from 'mdast';
import type { MdxJsxAttribute, MdxJsxFlowElement, MdxJsxTextElement } from 'mdast-util-mdx-jsx';
import { remark } from 'remark';
import remarkFrontmatter from 'remark-frontmatter';
import remarkMdx from 'remark-mdx';
import { visit } from 'unist-util-visit';
import { parse as parseYaml } from 'yaml';

import {
  calloutAnchorErrors,
  checkSectionOrder,
  COMPONENT_ANCHOR_IDS,
  diagramIds,
  diagramLabelOverflowErrors,
  dialectViolations,
  filmStepErrors,
  hintLadderWarnings,
  incidentReportErrors,
  quizPresenceErrors,
  lessonHeadingSlugs,
  quizAnchorErrors,
  type DialectPair,
  type FilmStepRef,
  type QuizAnchorRef,
  type ScenarioStepRef,
  type SectionRef,
} from './checks';
import { toString as mdastToString } from 'mdast-util-to-string';

const root = fileURLToPath(new URL('..', import.meta.url));
const content = join(root, 'src', 'content');

/* ── helpers ─────────────────────────────────────────────────────────── */

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true })
    .map((f) => join(dir, String(f)))
    .filter((f) => statSync(f).isFile());
}

const yamlFiles = (dir: string) => walk(dir).filter((f) => /\.ya?ml$/.test(f));

const stem = (file: string) => file.replace(/^.*\//, '').replace(/\.[^.]+$/, '');

type JsxElement = MdxJsxFlowElement | MdxJsxTextElement;

function attrValue(node: JsxElement, name: string): string | boolean | undefined {
  const attr = node.attributes.find(
    (a): a is MdxJsxAttribute => a.type === 'mdxJsxAttribute' && a.name === name,
  );
  if (!attr) return undefined;
  if (attr.value == null) return true; // bare flag, e.g. <Pitfall research>
  if (typeof attr.value === 'string') return attr.value;
  // Attribute value expression, e.g. research={true}.
  return attr.value.value?.trim() === 'true' ? true : attr.value.value ?? undefined;
}

/** Concatenated human/code text inside a subtree (for the dialect lint). */
function subtreeText(node: JsxElement): { text: string; line: number }[] {
  const chunks: { text: string; line: number }[] = [];
  visit(node, ['text', 'inlineCode', 'code'], (child) => {
    const value = (child as { value?: string }).value;
    if (value) chunks.push({ text: value, line: child.position?.start.line ?? 0 });
  });
  return chunks;
}

/* ── collection indexes (rules 3 & 4) ────────────────────────────────── */

const readYaml = (file: string): Record<string, unknown> => {
  try {
    return (parseYaml(readFileSync(file, 'utf8')) ?? {}) as Record<string, unknown>;
  } catch (e) {
    errors.push(`${relative(root, file)}:1  unparseable YAML: ${(e as Error).message}`);
    return {};
  }
};

const errors: string[] = [];
const warnings: string[] = [];

/** Best-effort line of the first occurrence of `needle` (1 if not found). */
const lineOf = (src: string, needle: string): number => {
  const at = src.indexOf(needle);
  return at < 0 ? 1 : src.slice(0, at).split('\n').length;
};

const scenarioIds = new Set<string>();
let calloutAnchorCount = 0;
for (const file of yamlFiles(join(content, 'scenarios'))) {
  if (file.includes(`${join('scenarios', 'registry')}/`)) continue; // command packs ≠ scenarios
  const data = readYaml(file);
  const id = (data.meta as { id?: string } | undefined)?.id ?? stem(file);
  scenarioIds.add(id);

  // (8) + (9): resolve every callout anchor; warn on over-long hint ladders.
  const rel = relative(root, file);
  const src = readFileSync(file, 'utf8');
  const steps: ScenarioStepRef[] = Array.isArray(data.steps) ? (data.steps as ScenarioStepRef[]) : [];
  calloutAnchorCount += steps.reduce((n, s) => n + (s.callouts?.length ?? 0), 0);
  for (const msg of calloutAnchorErrors(steps)) {
    const anchor = /anchor "([^"]*)"/.exec(msg)?.[1];
    errors.push(`${rel}:${anchor !== undefined ? lineOf(src, anchor) : 1}  ${msg}`);
  }
  for (const msg of hintLadderWarnings(steps)) {
    const stepId = /step "([^"]*)"/.exec(msg)?.[1];
    warnings.push(`${rel}:${stepId !== undefined ? lineOf(src, `id: ${stepId}`) : 1}  ${msg}`);
  }
}

const quizIds = new Set<string>(yamlFiles(join(content, 'quizzes')).map(stem));

const rosterLessons = new Set<string>();
for (const file of yamlFiles(join(content, 'roster'))) {
  const data = readYaml(file);
  if (typeof data.lesson === 'string') rosterLessons.add(data.lesson);
}

const milestoneCodes = new Set<string>();
for (const file of yamlFiles(join(content, 'milestones'))) {
  const data = readYaml(file);
  if (typeof data.code === 'string') milestoneCodes.add(data.code);
}

/* ── lesson MDX parse + heading-anchor index (for quiz source_anchors) ── */

const parser = remark().use(remarkFrontmatter).use(remarkMdx);

const lessonFiles = walk(join(content, 'lessons')).filter((f) => f.endsWith('.mdx'));
if (lessonFiles.length === 0) {
  console.error('validate-content: no lesson MDX files found under src/content/lessons/.');
  process.exit(1);
}

/** Parse trees memoised so the per-lesson loop below reuses this pass. */
const lessonTrees = new Map<string, Root | null>();
/** lesson code (lowercase, e.g. "a1") → resolvable anchor ids on its page. */
const lessonAnchorIndex = new Map<string, Set<string>>();

for (const file of lessonFiles) {
  let tree: Root | null = null;
  try {
    tree = parser.parse(readFileSync(file, 'utf8'));
  } catch {
    /* parse error is reported (with line) in the per-lesson loop below */
  }
  lessonTrees.set(file, tree);
  if (!tree) continue;

  // Lesson code from frontmatter `lesson` (matches the /units/<u>/<lesson>/
  // route, which lowercases the code).
  const fmNode = tree.children.find((c): c is RootContent & { value: string } => c.type === 'yaml');
  const code =
    typeof (fmNode ? (parseYaml(fmNode.value) as { lesson?: unknown })?.lesson : undefined) ===
    'string'
      ? String((parseYaml(fmNode!.value) as { lesson?: string }).lesson).toLowerCase()
      : undefined;
  if (!code) continue;

  // Heading text in document order → github-slugger ids (Astro's anchors).
  const headingTexts: string[] = [];
  visit(tree, 'heading', (node) => {
    headingTexts.push(mdastToString(node));
  });
  const ids = new Set<string>(lessonHeadingSlugs(headingTexts));
  for (const id of COMPONENT_ANCHOR_IDS) ids.add(id);
  lessonAnchorIndex.set(code, ids);
}

/* ── quiz source_anchor resolution (#13/#47) ─────────────────────────── */

const quizAnchorRefs: QuizAnchorRef[] = [];
const quizAnchorLine = new Map<string, number>(); // `${quiz} ${qid}` → line
for (const file of yamlFiles(join(content, 'quizzes'))) {
  const quiz = stem(file);
  const src = readFileSync(file, 'utf8');
  const data = readYaml(file);
  const questions = Array.isArray(data.questions) ? data.questions : [];
  for (const q of questions as { id?: unknown; source_anchor?: unknown }[]) {
    if (typeof q.source_anchor !== 'string') continue;
    const questionId = typeof q.id === 'string' ? q.id : '(unknown)';
    quizAnchorRefs.push({ quiz, questionId, sourceAnchor: q.source_anchor });
    quizAnchorLine.set(`${quiz} ${questionId}`, lineOf(src, q.source_anchor));
  }
}
const quizAnchorCount = quizAnchorRefs.length;
for (const res of quizAnchorErrors(quizAnchorRefs, (lesson) => lessonAnchorIndex.get(lesson))) {
  const qid = /question "([^"]*)"/.exec(res.message)?.[1] ?? '';
  const quiz = /quiz "([^"]*)"/.exec(res.message)?.[1] ?? '';
  const rel = join('src', 'content', 'quizzes', `${quiz}.yaml`);
  errors.push(`${rel}:${quizAnchorLine.get(`${quiz} ${qid}`) ?? 1}  ${res.message}`);
}

/* ── films (rule 11): every film resolves against its diagram ────────── */

let filmCount = 0;
let filmActiveIdCount = 0;
// Each diagram is overflow-checked once even if several films share it (#116).
const overflowCheckedSvgs = new Set<string>();
let diagramLabelCount = 0;
for (const file of yamlFiles(join(content, 'films'))) {
  filmCount += 1;
  const rel = relative(root, file);
  const src = readFileSync(file, 'utf8');
  const data = readYaml(file);

  if (typeof data.id === 'string' && data.id !== stem(file)) {
    errors.push(
      `${rel}:${lineOf(src, 'id:')}  film id "${data.id}" must equal the filename stem "${stem(file)}"`,
    );
  }

  const steps: FilmStepRef[] = Array.isArray(data.steps) ? (data.steps as FilmStepRef[]) : [];
  filmActiveIdCount += steps.reduce((n, s) => n + (s.active?.length ?? 0), 0);

  const svgRel = typeof data.svg === 'string' ? data.svg : undefined;
  if (svgRel === undefined || !existsSync(join(root, svgRel))) {
    errors.push(
      `${rel}:${lineOf(src, 'svg:')}  diagram "${svgRel ?? '(missing)'}" does not exist (repo-relative path)`,
    );
  } else {
    const svgSrc = readFileSync(join(root, svgRel), 'utf8');
    const ids = diagramIds(svgSrc);
    for (const msg of filmStepErrors(steps, ids)) {
      const anchor = /active id "([^"]*)"/.exec(msg)?.[1];
      errors.push(`${rel}:${anchor !== undefined ? lineOf(src, anchor) : 1}  ${msg}`);
    }

    // (#116/R7) card labels must fit their card-face at the design scale —
    // an authoring-time overflow that player.css's scale can never rescue.
    // Check each diagram once; mono overflow fails CI, serif/display warns.
    if (!overflowCheckedSvgs.has(svgRel)) {
      overflowCheckedSvgs.add(svgRel);
      diagramLabelCount += (svgSrc.match(/class="[^"]*\bcard-(?:label|sub)\b/g) ?? []).length;
      for (const o of diagramLabelOverflowErrors(svgSrc, svgRel)) {
        if (o.severity === 'error') errors.push(`${svgRel}:1  diagram label overflow — ${o.message}`);
        else warnings.push(`${svgRel}:1  diagram label overflow (serif/display, soft) — ${o.message}`);
      }
    }
  }

  // code.ref must resolve (inline content bounds live in filmStepErrors).
  steps.forEach((s, i) => {
    if (s.code?.ref !== undefined && !existsSync(join(root, s.code.ref))) {
      errors.push(
        `${rel}:${lineOf(src, s.code.ref)}  step ${i + 1} code ref "${s.code.ref}" does not exist`,
      );
    }
  });
}

const { pairs } = JSON.parse(readFileSync(join(root, 'scripts', 'dialect-pairs.json'), 'utf8')) as {
  pairs: DialectPair[];
};

/* ── figure manifest index (rule 10) ─────────────────────────────────── */

interface FigureManifestEntry {
  id?: string;
  files?: { svg_720?: string; svg_1000?: string };
}

const figureIds = new Set<string>();
const figureManifestPath = join(content, 'figures', 'manifest.json');
if (existsSync(figureManifestPath)) {
  const relManifest = relative(root, figureManifestPath);
  const manifestSrc = readFileSync(figureManifestPath, 'utf8');
  let figures: FigureManifestEntry[] = [];
  try {
    figures = (JSON.parse(manifestSrc) as { figures?: FigureManifestEntry[] }).figures ?? [];
  } catch (e) {
    errors.push(`${relManifest}:1  unparseable JSON: ${(e as Error).message}`);
  }
  for (const fig of figures) {
    if (typeof fig.id !== 'string') {
      errors.push(`${relManifest}:1  figure entry without a string "id"`);
      continue;
    }
    figureIds.add(fig.id);
    const line = lineOf(manifestSrc, `"${fig.id}"`);
    for (const svg of [fig.files?.svg_720, fig.files?.svg_1000]) {
      if (typeof svg !== 'string' || !existsSync(join(root, 'src', 'assets', 'figures', svg))) {
        errors.push(
          `${relManifest}:${line}  figure "${fig.id}": SVG "${svg}" missing from src/assets/figures/`,
        );
      }
    }
    if (!existsSync(join(content, 'figures', 'receipts', `${fig.id}.json`))) {
      errors.push(
        `${relManifest}:${line}  figure "${fig.id}": no receipts sidecar ` +
          `src/content/figures/receipts/${fig.id}.json`,
      );
    }
  }
}

/* ── dialect lint over diff / scenario YAML (cross-dialect leakage) ──── */
/*
 * The MDX ToolTab lint (rule 7) catches leakage in prose, but the same
 * dialect contract binds the *interactive* assets: a diff side or a scenario
 * frame tagged cc must not name AGENTS.md / config.toml, and a cx one must
 * not name CLAUDE.md / settings.json. We reuse the same pair table, scoped to
 * the asset's declared tool; neutral assets (a diff with tool: both, or any
 * untagged frame) are exempt — only an explicit cc/cx tag is enforced.
 */

interface TextChunk {
  text: string;
  line: number;
}

const flagDialect = (chunks: TextChunk[], tool: 'cc' | 'cx', rel: string, where: string) => {
  for (const chunk of chunks) {
    if (!chunk.text) continue;
    for (const v of dialectViolations(chunk.text, tool, pairs)) {
      errors.push(
        `${rel}:${chunk.line}  dialect violation: ${v.belongsTo.toUpperCase()} term "${v.term}" ` +
          `(${v.concept}) in ${where} tagged tool="${tool}" — ` +
          `see syllabus/02-parallel-coverage-policy.md`,
      );
    }
  }
};

// Diffs: each side's lines carry the diff's single tool tag (skip `both`).
let diffScanCount = 0;
for (const file of yamlFiles(join(content, 'diffs'))) {
  const rel = relative(root, file);
  const src = readFileSync(file, 'utf8');
  const data = readYaml(file);
  const tool = data.tool;
  if (tool !== 'cc' && tool !== 'cx') continue; // `both` / neutral is exempt
  diffScanCount += 1;
  for (const sideKey of ['a', 'b'] as const) {
    const side = data[sideKey] as { lines?: { text?: unknown }[] } | undefined;
    for (const ln of side?.lines ?? []) {
      if (typeof ln.text !== 'string') continue;
      flagDialect([{ text: ln.text, line: lineOf(src, ln.text) }], tool, rel, `diff side "${sideKey}"`);
    }
  }
}

// Scenarios: every frame inherits the file's meta.tool (cc/cx). Walk steps'
// main frames, predict frames, and approval-branch detour frames.
let scenarioScanCount = 0;
for (const file of yamlFiles(join(content, 'scenarios'))) {
  if (file.includes(`${join('scenarios', 'registry')}/`)) continue;
  const rel = relative(root, file);
  const src = readFileSync(file, 'utf8');
  const data = readYaml(file);
  const tool = (data.meta as { tool?: unknown } | undefined)?.tool;
  if (tool !== 'cc' && tool !== 'cx') continue; // untagged is exempt
  scenarioScanCount += 1;

  const chunks: TextChunk[] = [];
  const pushFrame = (f: { text?: unknown; text_r?: unknown }) => {
    for (const t of [f.text, f.text_r]) {
      if (typeof t === 'string') chunks.push({ text: t, line: lineOf(src, t) });
    }
  };
  const walkFrames = (frames: unknown): void => {
    if (!Array.isArray(frames)) return;
    for (const f of frames as Record<string, unknown>[]) {
      pushFrame(f);
      const branch = f.branch as Record<string, { frames?: unknown }> | undefined;
      if (branch) for (const arm of Object.values(branch)) walkFrames(arm?.frames);
    }
  };
  for (const step of (Array.isArray(data.steps) ? data.steps : []) as Record<string, unknown>[]) {
    walkFrames(step.frames);
    const predict = step.predict as { options?: { text?: unknown }[] } | undefined;
    for (const o of predict?.options ?? []) {
      if (typeof o.text === 'string') chunks.push({ text: o.text, line: lineOf(src, o.text) });
    }
  }
  flagDialect(chunks, tool, rel, 'scenario frame');
}

/* ── per-lesson checks ───────────────────────────────────────────────── */

interface Frontmatter {
  lesson?: string;
  tier?: string;
  rCoverage?: string;
  scenarioIds?: string[];
  quizId?: string | null;
}

for (const file of lessonFiles) {
  const rel = relative(root, file);
  const fail = (line: number | string, msg: string) => errors.push(`${rel}:${line}  ${msg}`);

  const tree = lessonTrees.get(file) ?? null;
  if (!tree) {
    fail(1, 'MDX parse error: could not parse lesson body');
    continue;
  }

  const fmNode = tree.children.find((c): c is RootContent & { value: string } => c.type === 'yaml');
  const fm: Frontmatter = fmNode ? ((parseYaml(fmNode.value) ?? {}) as Frontmatter) : {};
  if (!fmNode) fail(1, 'missing YAML frontmatter');

  // (1) Section skeleton, in order, each exactly once.
  const topLevel: SectionRef[] = tree.children
    .filter((c): c is MdxJsxFlowElement => c.type === 'mdxJsxFlowElement' && c.name != null)
    .map((c) => ({ name: c.name as string, line: c.position?.start.line ?? 0 }));
  for (const err of checkSectionOrder(topLevel)) {
    const [line, ...msg] = err.split(': ');
    fail(line, msg.join(': '));
  }

  // Element scans (rules 2, 5, 6, 7, 12).
  let researchPitfalls = 0;
  let nearestEquivalents = 0;
  let rLangBlocks = 0;
  let incidentReports = 0;
  let firstIncidentReportLine = 1;
  let quizTags = 0;
  visit(tree, ['mdxJsxFlowElement', 'mdxJsxTextElement'], (node) => {
    const el = node as JsxElement;
    switch (el.name) {
      case 'Pitfall':
        if (attrValue(el, 'research') === true) researchPitfalls += 1;
        break;
      case 'Quiz':
        quizTags += 1;
        break;
      case 'IncidentReport':
        if (incidentReports === 0) firstIncidentReportLine = el.position?.start.line ?? 1;
        incidentReports += 1;
        break;
      case 'NearestEquivalent':
        nearestEquivalents += 1;
        break;
      case 'Lang':
        if (attrValue(el, 'lang') === 'r') rLangBlocks += 1;
        break;
      case 'FigureExhibit': {
        const figId = attrValue(el, 'id');
        const line = el.position?.start.line ?? 0;
        if (typeof figId !== 'string') {
          fail(line, '<FigureExhibit> needs a literal id="…" (a figure manifest id)');
        } else if (!figureIds.has(figId)) {
          fail(
            line,
            `FigureExhibit id "${figId}" does not resolve against ` +
              `src/content/figures/manifest.json (known: ${[...figureIds].join(', ') || 'none'})`,
          );
        }
        break;
      }
      case 'ToolTab': {
        const tool = attrValue(el, 'tool');
        if (tool !== 'cc' && tool !== 'cx') {
          fail(el.position?.start.line ?? 0, '<ToolTab> needs tool="cc" or tool="cx"');
          break;
        }
        for (const chunk of subtreeText(el)) {
          for (const v of dialectViolations(chunk.text, tool, pairs)) {
            fail(
              chunk.line,
              `dialect violation: ${v.belongsTo.toUpperCase()} term "${v.term}" (${v.concept}) ` +
                `inside <ToolTab tool="${tool}"> — see syllabus/02-parallel-coverage-policy.md`,
            );
          }
        }
        break;
      }
    }
  });

  // (2) ≥1 research-specific pitfall.
  if (researchPitfalls === 0) {
    fail(1, 'no research-specific pitfall — at least one <Pitfall research> required per lesson');
  }

  // (3) scenarioIds / quizId resolve.
  for (const id of fm.scenarioIds ?? []) {
    if (!scenarioIds.has(id)) {
      fail(1, `scenarioId "${id}" does not resolve to any file in the scenarios collection`);
    }
  }
  if (fm.quizId != null && !quizIds.has(fm.quizId)) {
    fail(1, `quizId "${fm.quizId}" does not resolve to any file in the quizzes collection`);
  }
  // (3b) quizId ⟺ <Quiz> tag must agree (the D3 escape: a quizId whose <Quiz>
  // tag is missing renders no checkpoint at all).
  for (const msg of quizPresenceErrors(fm.lesson ?? '?', fm.quizId ?? null, quizTags)) {
    fail(1, msg);
  }

  // (4) roster row + milestone file matching the lesson code.
  if (fm.lesson) {
    const code = fm.lesson.toLowerCase();
    if (!rosterLessons.has(code)) {
      fail(1, `no roster row for lesson "${code}" (src/content/roster/) — every lesson needs one`);
    }
    if (!milestoneCodes.has(fm.lesson)) {
      fail(1, `no milestone checklist with code "${fm.lesson}" (src/content/milestones/)`);
    }
  } else {
    fail(1, 'frontmatter is missing `lesson`');
  }

  // (5) Tier-3 honesty: spotlight lessons must show the nearest equivalent.
  if (fm.tier === 'spotlight' && nearestEquivalents === 0) {
    fail(1, "tier 'spotlight' lesson contains no <NearestEquivalent> — never fake parity");
  }

  // (6) rCoverage honesty.
  if (fm.rCoverage === 'full' && rLangBlocks === 0) {
    fail(1, 'rCoverage "full" but the body contains no <Lang lang="r"> block');
  }

  // (12) IncidentReport allowlist (#34): reserved for the planted-bug beats.
  if (fm.lesson) {
    for (const msg of incidentReportErrors(fm.lesson, incidentReports)) {
      fail(firstIncidentReportLine, msg);
    }
  }
}

/* ── report ──────────────────────────────────────────────────────────── */

if (warnings.length > 0) {
  console.warn(`validate-content: ${warnings.length} warning(s) (non-fatal):\n`);
  for (const w of warnings.sort()) console.warn(`  ${w}`);
  console.warn('');
}

if (errors.length > 0) {
  console.error(
    `validate-content: ${errors.length} violation(s) across ` +
      `${lessonFiles.length} lesson(s) + ${scenarioIds.size} scenario(s):\n`,
  );
  for (const e of errors.sort()) console.error(`  ${e}`);
  process.exit(1);
}

console.log(
  `validate-content: OK — ${lessonFiles.length} lesson(s); ` +
    `${scenarioIds.size} scenario(s) (${calloutAnchorCount} callout anchor(s) resolved, ` +
    `${scenarioScanCount} dialect-scanned), ` +
    `${filmCount} film(s) (${filmActiveIdCount} active id(s) resolved, ` +
    `${diagramLabelCount} diagram label(s) overflow-checked), ` +
    `${quizIds.size} quiz bank(s) (${quizAnchorCount} source_anchor(s) resolved), ` +
    `${diffScanCount} diff(s) dialect-scanned, ` +
    `${rosterLessons.size} roster row(s), ${milestoneCodes.size} milestone(s), ` +
    `${figureIds.size} figure(s) indexed.`,
);
