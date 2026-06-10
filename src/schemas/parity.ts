/**
 * Feature-parity row — the dated matrix behind /parity-matrix/ and the
 * dialect table behind /cheatsheet/ (syllabus/02-parallel-coverage-policy).
 * Individual pages link here instead of restating claims; rows are revisited
 * quarterly (quarterly-review.yml opens the refresh issue).
 */
import { z } from 'astro/zod';

export const parityRowSchema = z
  .object({
    /** The concept/job being compared, e.g. "hooks", "skill invocation". */
    feature: z.string(),
    /** Coverage tier per the parallel-coverage policy. */
    tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    /** Tier-3 only: which tool owns the feature outright. */
    owner: z.enum(['cc', 'cx']).nullable().default(null),
    /** Claude Code side of the row (primitive / dialect term). */
    cc: z.string(),
    /** Codex side of the row (primitive / dialect term / nearest equivalent). */
    cx: z.string(),
    /** "As of" date, YYYY-MM — every parity claim is dated. */
    date: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
    notes: z.string().optional(),
    /** Version-sensitive claims get a watch-this-space note. */
    watchThisSpace: z.string().optional(),
    /** Lesson codes that deep-link to this row, e.g. ["C2"]. */
    lessons: z.array(z.string().regex(/^[A-F]\d$/)).default([]),
  })
  .strict();

export type ParityRow = z.infer<typeof parityRowSchema>;
