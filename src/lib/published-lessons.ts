/**
 * Published-lesson gate for the Meta pages (/parity-matrix/, /cheatsheet/).
 *
 * The parity/cheatsheet "Taught in" chips deep-link to a lesson route
 * (`/units/<u>/<code>/#mechanics`). A chip may only be rendered as a LIVE
 * link once that lesson has actually shipped — otherwise the link 404s (the
 * A4 dead-link class). Historically this was a hardcoded `/^[A-C]/` regex;
 * now that D ships and E/F ship as their lessons merge, the gate must be
 * DATA-DRIVEN: a code is "launched" iff a non-draft lesson with that code
 * exists in the lessons collection.
 *
 * "Published" means exactly what route-data.ts / getStaticPaths mean by it —
 * non-draft in production, everything in dev — so a chip links exactly when
 * its lesson route is actually generated. This guarantees zero 404s: a
 * D-code links now (D shipped), and an E/F chip stays a non-link chip until
 * that lesson's MDX merges, at which point it lights up automatically with no
 * code change here.
 */
import { getCollection } from 'astro:content';

const published = <T extends { data: { draft: boolean } }>(entry: T): boolean =>
  import.meta.env.PROD ? !entry.data.draft : true;

/**
 * Set of UPPERCASE lesson codes (e.g. "D4") that are published — the source
 * of truth for whether a parity/cheatsheet chip is a live link.
 */
export async function publishedLessonCodes(): Promise<ReadonlySet<string>> {
  const lessons = await getCollection('lessons', published);
  return new Set(lessons.map((l) => l.data.lesson.toUpperCase()));
}
