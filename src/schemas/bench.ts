/**
 * bench/v1 — spot-the-bug review-bench data (design/04 §Widget catalog
 * row 5: "annotated code/config; click suspect lines before the reveal" —
 * productive failure ahead of each planted-bug beat; C2 and D4).
 *
 * A bench is a static listing (code, config, or probe output) with a guilty
 * line set, per-line feedback for filed suspicions, and a reveal that
 * unfolds after the learner finds the bug or exhausts their filings.
 * Rendered by `components/bench/SpotTheBug.astro` → island.
 */
import { z } from 'astro/zod';

export const benchLineSchema = z.object({
  /** Verbatim listing text (rendered in Plex Mono; may be ''). */
  text: z.string(),
  /** Part of the planted bug. Omitted = innocent. */
  guilty: z.boolean().default(false),
  /**
   * Shown when a filed suspicion includes this line: for innocent lines,
   * why the eye is forgiven (or nudged); for guilty lines it is unused —
   * the reveal speaks for them.
   */
  feedback: z.string().optional(),
});

export const benchSchema = z
  .object({
    schema: z.literal('bench/v1').default('bench/v1'),
    id: z.string(),
    /** Owning lesson code, e.g. "C2". */
    lesson: z.string().regex(/^[A-F]\d$/),
    title: z.string(),
    /** The instruction line above the listing ("Mark the line that…"). */
    prompt: z.string(),
    /** Listing header, e.g. the command whose output this is. */
    source: z.string().optional(),
    /** Filings before the bench gives the answer away. */
    max_guesses: z.number().int().positive().default(3),
    /** Frozen taxonomy tags (docs/authoring.md §5) — journal tallies. */
    concept_tags: z.array(z.string()).default([]),
    lines: z.array(benchLineSchema).min(2),
    reveal: z.object({
      /** Stamp-adjacent heading, e.g. "The casing flip". */
      title: z.string(),
      /** Paragraphs (plain text; rendered as <p> each). */
      body: z.array(z.string()).min(1),
    }),
  })
  .refine((bench) => bench.lines.some((l) => l.guilty), {
    message: 'a bench needs at least one guilty line',
  });

export type BenchEntry = z.infer<typeof benchSchema>;
export type BenchLine = z.infer<typeof benchLineSchema>;
