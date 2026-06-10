/**
 * quiz/v1 — checkpoint-quiz schema (design/04 §Quiz spec).
 *
 * One bank per lesson; 8 question types as a discriminated union on `type`
 * (~40% must be non-plain-MCQ — enforced editorially, not here).
 * Every option carries feedback; explanation always shown; wrong answers
 * deep-link back via `source_anchor`.
 */
import { z } from 'astro/zod';

export const quizToolSchema = z.enum(['cc', 'cx', 'both']);

const optionSchema = z
  .object({
    id: z.string(),
    text_md: z.string(),
    // Required by policy (design/04): "every option carries feedback".
    feedback_md: z.string(),
  })
  .strict();

/** Fields shared by every question type. */
const questionBase = z.object({
  id: z.string(),
  tool: quizToolSchema.default('both'),
  difficulty: z.enum(['core', 'stretch']).default('core'),
  concept_tags: z.array(z.string()).min(1),
  stem_md: z.string(),
  code_md: z.string().optional(),
  explanation_md: z.string(),
  /** Deep link back into the lesson, e.g. "/units/c/c2#blocking-vs-advisory". */
  source_anchor: z.string().optional(),
});

/** Choose-one types share options + a single-id answer. */
const singleAnswer = {
  options: z.array(optionSchema).min(2),
  answer: z.array(z.string()).length(1),
};

const mcqSchema = questionBase.extend({ type: z.literal('mcq'), ...singleAnswer }).strict();

/** Policy discrimination — several answers may be correct. */
const multiSchema = questionBase
  .extend({
    type: z.literal('multi'),
    options: z.array(optionSchema).min(2),
    answer: z.array(z.string()).min(1),
  })
  .strict();

/** Predict what a config/hook/headless run produces (POE). */
const predictOutputSchema = questionBase
  .extend({ type: z.literal('predict_output'), ...singleAnswer })
  .strict();

/** Transcript ends mid-action — what does the agent do next? */
const whatNextSchema = questionBase
  .extend({
    type: z.literal('what_next'),
    /** The transcript that ends mid-action. */
    transcript_md: z.string(),
    options: z.array(optionSchema).min(2),
    answer: z.array(z.string()).length(1),
  })
  .strict();

/** Two config layers shown — which wins? */
const configReadSchema = questionBase
  .extend({ type: z.literal('config_read'), ...singleAnswer })
  .strict();

/** Rehearses the planted-bug beats: pick the suspect line(s). */
const spotFlawSchema = questionBase
  .extend({
    type: z.literal('spot_flaw'),
    options: z.array(optionSchema).min(2),
    answer: z.array(z.string()).min(1),
  })
  .strict();

/** Drag-to-order: hook event order, filter cascade, workflow stages… */
const orderSchema = questionBase
  .extend({
    type: z.literal('order'),
    items: z.array(z.object({ id: z.string(), text_md: z.string() }).strict()).min(3),
    /** Item ids in the correct order. */
    answer: z.array(z.string()).min(3),
  })
  .strict();

/** CC↔CX dialect pairs, fed by the 02-policy dialect table. */
const matchSchema = questionBase
  .extend({
    type: z.literal('match'),
    pairs: z
      .array(
        z
          .object({
            left_md: z.string(),
            right_md: z.string(),
            feedback_md: z.string().optional(),
          })
          .strict(),
      )
      .min(2),
  })
  .strict();

export const questionSchema = z.discriminatedUnion('type', [
  mcqSchema,
  multiSchema,
  predictOutputSchema,
  whatNextSchema,
  configReadSchema,
  spotFlawSchema,
  orderSchema,
  matchSchema,
]);

export const quizSchema = z
  .object({
    id: z.string(),
    /** Lesson code, e.g. "C2". */
    lesson: z.string().regex(/^[A-F]\d$/),
    pass_threshold: z.number().min(0).max(1).default(0.8),
    questions: z.array(questionSchema).min(1),
  })
  .strict();

export type Quiz = z.infer<typeof quizSchema>;
export type QuizQuestion = z.infer<typeof questionSchema>;
