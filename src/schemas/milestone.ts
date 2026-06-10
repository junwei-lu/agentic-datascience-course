/**
 * Milestone checklist — one per lesson, mirroring `make check-<lesson>`
 * (design/03 repo layout; design/04 §Milestone gates). The checklist is the
 * self-certify gate; the simulated check output is P1 and reuses `command`.
 */
import { z } from 'astro/zod';

export const milestoneSchema = z
  .object({
    /** Milestone code as printed on the ticket, e.g. "C2". */
    code: z.string().regex(/^[A-F]\d$/),
    /** The verifiable-artifact command, e.g. "make check-c2". */
    command: z.string(),
    /** What passing this milestone feeds next (route-strip context). */
    feeds: z.string().optional(),
    items: z
      .array(
        z
          .object({
            text: z.string(),
            /** Optional hint shown when the learner can't check it off. */
            hint: z.string().optional(),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();

export type Milestone = z.infer<typeof milestoneSchema>;
