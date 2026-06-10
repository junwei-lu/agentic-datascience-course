/**
 * Build-time bank rendering: quiz/v1 YAML (schemas/quiz.ts) → the island's
 * RenderedQuiz (types.ts). Runs ONLY inside Quiz.astro at build, so the
 * client bundle carries no markdown code at all.
 *
 * Quiz copy uses a deliberately small markdown subset (authoring contract
 * §5: stems/feedback are one-to-few sentences; code lives in code_md):
 * fenced code blocks, inline code, bold, italic, paragraphs. Everything is
 * HTML-escaped first — bank YAML is course-authored, but escaping costs
 * nothing and survives a careless paste.
 */
import type { Quiz, QuizQuestion } from '../../schemas/quiz';
import type {
  RenderedOption,
  RenderedPair,
  RenderedQuestion,
  RenderedQuiz,
} from './types';

const escapeHtml = (text: string): string =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** Inline subset: `code`, **bold**, *italic* — applied to ESCAPED text. */
const inline = (escaped: string): string =>
  escaped
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\s](?:[^*]*[^*\s])?)\*/g, '<em>$1</em>');

/** Single-run copy (options, items, pair sides): inline only, no wrapper. */
export const mdInline = (md: string): string => inline(escapeHtml(md.trim()));

/**
 * Block copy (stems, code_md, transcripts, explanations): fenced code
 * blocks become <pre>, blank-line-separated runs become <p>.
 */
export function mdBlock(md: string): string {
  const parts = md.trim().split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
  let html = '';
  // split() with two capture groups yields [text, lang, code, text, …].
  for (let i = 0; i < parts.length; i += 3) {
    const text = parts[i]?.trim();
    if (text) {
      html += text
        .split(/\n{2,}/)
        .map((p) => `<p>${inline(escapeHtml(p))}</p>`)
        .join('');
    }
    const code = parts[i + 2];
    if (code !== undefined) {
      const lang = parts[i + 1] ? ` data-lang="${escapeHtml(parts[i + 1]!)}"` : '';
      // tabindex: a scrollable code region must be keyboard-reachable
      html += `<pre class="cyb-code" tabindex="0"${lang}><code>${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`;
    }
  }
  return html;
}

const renderOptions = (
  options: { id: string; text_md: string; feedback_md: string }[],
): RenderedOption[] =>
  options.map((o) => ({ id: o.id, html: mdInline(o.text_md), feedbackHtml: mdInline(o.feedback_md) }));

function renderQuestion(
  q: QuizQuestion,
  resolveAnchor: (path: string) => string,
): RenderedQuestion {
  const base: RenderedQuestion = {
    id: q.id,
    type: q.type,
    tool: q.tool,
    difficulty: q.difficulty,
    conceptTags: q.concept_tags,
    stemHtml: mdBlock(q.stem_md),
    explanationHtml: mdBlock(q.explanation_md),
    answer: [],
  };
  if (q.code_md) base.codeHtml = mdBlock(q.code_md);
  if (q.source_anchor) base.sourceAnchor = resolveAnchor(q.source_anchor);

  switch (q.type) {
    case 'order':
      base.items = q.items.map((i) => ({ id: i.id, html: mdInline(i.text_md) }));
      base.answer = q.answer;
      break;
    case 'match': {
      const pairs: RenderedPair[] = q.pairs.map((p, i) => ({
        id: `p${i}`,
        leftHtml: mdInline(p.left_md),
        rightHtml: mdInline(p.right_md),
        ...(p.feedback_md ? { feedbackHtml: mdInline(p.feedback_md) } : {}),
      }));
      base.pairs = pairs;
      base.answer = pairs.map((p) => p.id);
      break;
    }
    case 'what_next':
      base.transcriptHtml = mdBlock(q.transcript_md);
      base.options = renderOptions(q.options);
      base.answer = q.answer;
      break;
    default:
      base.options = renderOptions(q.options);
      base.answer = q.answer;
  }
  return base;
}

/**
 * @param resolveAnchor base-path resolver for source_anchor deep links —
 * pass withBase (paths.ts stays the only reader of BASE_URL).
 */
export const renderQuizBank = (
  bank: Quiz,
  resolveAnchor: (path: string) => string,
): RenderedQuiz => ({
  id: bank.id,
  lesson: bank.lesson,
  passThreshold: bank.pass_threshold,
  questions: bank.questions.map((q) => renderQuestion(q, resolveAnchor)),
});
