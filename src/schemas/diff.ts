/**
 * diff/v1 — before/after diff-explorer transcript data (design/04 §Widget
 * catalog row 7: "toggle two transcripts/outputs; divergence highlighted").
 *
 * A diff entry carries TWO pre-rendered transcripts of the same task (side
 * `a` and side `b`) plus a divergence map of 1-based inclusive line ranges.
 * The component (`components/diff/DiffExplorer.astro`) renders this data
 * when given an `id`; authors can instead supply their own slot content —
 * see the component header for the slot contract.
 */
import { z } from 'astro/zod';

/** Field-Terminal line vocabulary, statically rendered (no engine). */
export const DIFF_LINE_KINDS = [
  'prompt', // the user's line — gets the tool-ink `claude ❯` / `codex ❯` prefix
  'banner',
  'system',
  'agent', // agent prose
  'tool_call', // ledger-indented behind a vertical rule
  'tool_result',
  'success',
  'error',
  'note',
] as const;

export const diffLineSchema = z.object({
  kind: z.enum(DIFF_LINE_KINDS).default('agent'),
  text: z.string(),
});

const sideSchema = z.object({
  /** Pane heading, e.g. "WITH the lab manual". */
  label: z.string(),
  /** One quiet line under the label, e.g. "CLAUDE.md present". */
  sublabel: z.string().optional(),
  lines: z.array(diffLineSchema).min(1),
});

/** 1-based inclusive [start, end] into one side's lines. */
const range = z.tuple([z.number().int().positive(), z.number().int().positive()]);

export const divergenceSchema = z.object({
  /** Range in side a; omit when the region exists only in b. */
  a: range.optional(),
  /** Range in side b; omit when the region exists only in a. */
  b: range.optional(),
  /** One sentence on what diverged and why it matters. */
  note: z.string().optional(),
});

export const diffSchema = z
  .object({
    schema: z.literal('diff/v1').default('diff/v1'),
    id: z.string(),
    /** Owning lesson code, e.g. "B1". */
    lesson: z.string().regex(/^[A-F]\d$/),
    tool: z.enum(['cc', 'cx', 'both']).default('cc'),
    lang: z.enum(['py', 'r', 'any']).default('any'),
    title: z.string(),
    /** The single prompt both transcripts answer (rendered in the header). */
    prompt: z.string(),
    a: sideSchema,
    b: sideSchema,
    divergence: z.array(divergenceSchema).min(1),
  })
  .superRefine((diff, ctx) => {
    // Ranges must index existing lines — a dangling range fails CI, not the user.
    const check = (side: 'a' | 'b', r: [number, number] | undefined, i: number) => {
      if (!r) return;
      const [start, end] = r;
      const max = diff[side].lines.length;
      if (start > end || end > max) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            `divergence[${i}].${side} = [${start}, ${end}] dangles — ` +
            `side ${side} has ${max} line(s) (ranges are 1-based inclusive)`,
        });
      }
    };
    diff.divergence.forEach((d, i) => {
      check('a', d.a, i);
      check('b', d.b, i);
      if (!d.a && !d.b) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `divergence[${i}] names neither side — give it an a: and/or b: range`,
        });
      }
    });
  });

export type DiffEntry = z.infer<typeof diffSchema>;
export type DiffLine = z.infer<typeof diffLineSchema>;
export type DivergenceRegion = z.infer<typeof divergenceSchema>;
