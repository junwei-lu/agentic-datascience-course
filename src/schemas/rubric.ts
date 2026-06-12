/**
 * rubric/v1 — decision-rubric navigator data (design/04 §Widget catalog
 * row 10: "answer 3–5 situation questions → recommendation + rationale;
 * inverted quiz mode" — conditional knowledge, the *when* not the *how*).
 *
 * A rubric is a small deterministic decision tree the learner walks by
 * answering one situation question per node; leaves carry a recommendation
 * with its rationale. Unlike a quiz there is no right/wrong on the path —
 * every answer is a legitimate situation, and the navigator returns the
 * ruling that situation earns (operationalizing every "when not to use it").
 *
 * Tool-awareness: a recommendation may name a tool-specific surface via a
 * `dialect: { cc, cx }` map — the island swaps the phrasing off the live
 * $tool atom (CSS can't, the text differs). Omit it for shared rulings.
 *
 * Rendered by `components/rubric/DecisionRubric.astro` → island. Authors
 * write `<DecisionRubric id="c1-instruction-skill-hook" />` (injected via
 * LessonPage's components map — no imports); data lives in
 * src/content/rubrics/<id>.yaml.
 */
import { z } from 'astro/zod';

/** A tool-swapped string: shared `text`, or per-tool `cc`/`cx` overrides. */
const dialectText = z.object({
  cc: z.string(),
  cx: z.string(),
});

/** A leaf ruling: the recommendation the answered situation earns. */
const outcomeSchema = z.object({
  /** Short verdict label, e.g. "Write a skill" — rendered as the stamp. */
  verdict: z.string(),
  /** Verdict tone drives the stamp colour (verdigris / ochre / rubric / steel). */
  tone: z.enum(['recommend', 'caution', 'avoid', 'info']).default('recommend'),
  /** Why this situation earns this ruling — the method, one paragraph. */
  rationale: z.string(),
  /** Optional tool-specific addendum, swapped live off $tool. */
  dialect: dialectText.optional(),
});

/** One branch off a question node. */
const branchSchema = z.object({
  /** The answer label on the button, e.g. "Always-on, every session". */
  label: z.string(),
  /** Optional one-line gloss under the label. */
  hint: z.string().optional(),
  /** Either jump to another node… */
  goto: z.string().optional(),
  /** …or land on an outcome (exactly one of goto / outcome required). */
  outcome: outcomeSchema.optional(),
});

const nodeSchema = z.object({
  id: z.string(),
  /** The situation question posed at this node. */
  question: z.string(),
  /** Optional context line under the question. */
  note: z.string().optional(),
  branches: z.array(branchSchema).min(2),
});

export const rubricSchema = z
  .object({
    schema: z.literal('rubric/v1').default('rubric/v1'),
    id: z.string(),
    /** Owning lesson code, e.g. "C1". */
    lesson: z.string().regex(/^[A-F]\d$/),
    title: z.string(),
    /** One-line framing under the title (the decision being made). */
    prompt: z.string(),
    /** Node id the walk starts at — must exist in `nodes`. */
    start: z.string(),
    nodes: z.array(nodeSchema).min(1),
  })
  .superRefine((r, ctx) => {
    const ids = new Set(r.nodes.map((n) => n.id));
    if (ids.size !== r.nodes.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'duplicate node id' });
    }
    if (!ids.has(r.start)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `start "${r.start}" names no node`,
      });
    }
    r.nodes.forEach((n, ni) => {
      n.branches.forEach((b, bi) => {
        const where = `nodes[${ni}].branches[${bi}]`;
        const hasGoto = b.goto !== undefined;
        const hasOutcome = b.outcome !== undefined;
        if (hasGoto === hasOutcome) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${where} must have exactly one of goto / outcome`,
          });
        }
        if (hasGoto && !ids.has(b.goto as string)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${where}.goto "${b.goto}" names no node — a dangling branch fails CI, not the user`,
          });
        }
      });
    });
  });

export type RubricEntry = z.infer<typeof rubricSchema>;
export type RubricNode = z.infer<typeof nodeSchema>;
export type RubricBranch = z.infer<typeof branchSchema>;
export type RubricOutcome = z.infer<typeof outcomeSchema>;
