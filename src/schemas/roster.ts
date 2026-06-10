/**
 * Lab-roster row — one per lesson (syllabus/page-template §Recurring page
 * furniture): role | feature | est. human-RA time | observed agent time.
 * Feeds the lesson footer row, the Lab Roster ledger spread, and the F1
 * retrospective. Learner-logged hours (ads:journal:v1) override
 * `agentTime` in their own roster at render time — never here.
 */
import { z } from 'astro/zod';

export const rosterRowSchema = z
  .object({
    /** Lesson code, lowercase — matches the lesson file stem (e.g. "c2"). */
    lesson: z.string().regex(/^[a-f]\d$/),
    /** The lab role this lesson absorbs, e.g. "data manager". */
    role: z.string(),
    /** The feature that absorbs it, e.g. "PostToolUse contract hooks". */
    feature: z.string(),
    /** Course estimate of the human-RA cost, e.g. "2 weeks". */
    humanTime: z.string(),
    /** Course estimate of the agent cost, e.g. "half a day". */
    agentTime: z.string(),
  })
  .strict();

export type RosterRow = z.infer<typeof rosterRowSchema>;
