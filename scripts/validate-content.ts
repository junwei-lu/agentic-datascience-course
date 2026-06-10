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
 *     and vice versa (pair list in scripts/dialect-pairs.json).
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

import { checkSectionOrder, dialectViolations, type DialectPair, type SectionRef } from './checks';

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

const scenarioIds = new Set<string>();
for (const file of yamlFiles(join(content, 'scenarios'))) {
  if (file.includes(`${join('scenarios', 'registry')}/`)) continue; // command packs ≠ scenarios
  const data = readYaml(file);
  const id = (data.meta as { id?: string } | undefined)?.id ?? stem(file);
  scenarioIds.add(id);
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

const { pairs } = JSON.parse(readFileSync(join(root, 'scripts', 'dialect-pairs.json'), 'utf8')) as {
  pairs: DialectPair[];
};

/* ── per-lesson checks ───────────────────────────────────────────────── */

interface Frontmatter {
  lesson?: string;
  tier?: string;
  rCoverage?: string;
  scenarioIds?: string[];
  quizId?: string | null;
}

const parser = remark().use(remarkFrontmatter).use(remarkMdx);

const lessonFiles = walk(join(content, 'lessons')).filter((f) => f.endsWith('.mdx'));
if (lessonFiles.length === 0) {
  console.error('validate-content: no lesson MDX files found under src/content/lessons/.');
  process.exit(1);
}

for (const file of lessonFiles) {
  const rel = relative(root, file);
  const fail = (line: number | string, msg: string) => errors.push(`${rel}:${line}  ${msg}`);

  let tree: Root;
  try {
    tree = parser.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    fail(1, `MDX parse error: ${(e as Error).message}`);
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

  // Element scans (rules 2, 5, 6, 7).
  let researchPitfalls = 0;
  let nearestEquivalents = 0;
  let rLangBlocks = 0;
  visit(tree, ['mdxJsxFlowElement', 'mdxJsxTextElement'], (node) => {
    const el = node as JsxElement;
    switch (el.name) {
      case 'Pitfall':
        if (attrValue(el, 'research') === true) researchPitfalls += 1;
        break;
      case 'NearestEquivalent':
        nearestEquivalents += 1;
        break;
      case 'Lang':
        if (attrValue(el, 'lang') === 'r') rLangBlocks += 1;
        break;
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
}

/* ── report ──────────────────────────────────────────────────────────── */

if (errors.length > 0) {
  console.error(`validate-content: ${errors.length} violation(s) in ${lessonFiles.length} lesson(s):\n`);
  for (const e of errors.sort()) console.error(`  ${e}`);
  process.exit(1);
}

console.log(
  `validate-content: OK — ${lessonFiles.length} lesson(s); ` +
    `${scenarioIds.size} scenario(s), ${quizIds.size} quiz bank(s), ` +
    `${rosterLessons.size} roster row(s), ${milestoneCodes.size} milestone(s) indexed.`,
);
