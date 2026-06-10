/**
 * Build-time route loader — the bridge between the canonical outline
 * (lib/course.ts) and what has actually shipped (the content collections).
 * Every navigation surface (WorldMap, Itinerary, unit hubs, home) calls
 * this one function so "published" means exactly one thing everywhere:
 * non-draft in production, everything in dev (same rule as getStaticPaths).
 */
import { getCollection } from 'astro:content';

import { buildRoute, type RouteUnit, type ShippedLesson } from './course';
import { withBase } from './paths';

const published = <T extends { data: { draft: boolean } }>(entry: T): boolean =>
  import.meta.env.PROD ? !entry.data.draft : true;

export async function loadRoute(): Promise<RouteUnit[]> {
  const lessons = await getCollection('lessons', published);
  const units = await getCollection('units', published);

  const shipped = new Map<string, ShippedLesson>(
    lessons.map((l) => {
      const id = l.data.lesson.toLowerCase();
      return [
        id,
        {
          code: l.data.lesson,
          title: l.data.title,
          level: l.data.level,
          duration: l.data.duration,
          absorbs: l.data.absorbs,
          scenarioIds: l.data.scenarioIds,
          quizId: l.data.quizId,
          href: withBase(`/units/${l.data.unit}/${id}/`),
        },
      ];
    }),
  );

  const publishedUnits = new Map<string, string>(
    units.map((u) => [u.data.unit, withBase(`/units/${u.data.unit}/`)]),
  );

  return buildRoute(shipped, publishedUnits);
}
