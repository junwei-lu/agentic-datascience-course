/**
 * The canonical expedition route (syllabus/00-overview §Course map) — the
 * single build-time source for every navigation surface: the world map's
 * anchors, the itinerary ledger, unit-hub mini-routes, the roster drawer.
 *
 * Published lesson/unit MDX frontmatter is AUTHORITATIVE where it exists;
 * these entries are the fallback so the full sixteen-stop route renders
 * before every lesson ships (unshipped stops list as "in preparation" and
 * never link). Pure data + pure helpers — no astro imports — so vitest can
 * cover the merge.
 */

export type UnitId = 'a' | 'b' | 'c' | 'd' | 'e' | 'f';
export type Level = 'beginner' | 'intermediate' | 'advanced' | 'capstone';

export interface UnitInfo {
  unit: UnitId;
  title: string;
  /** Overworld landmark, e.g. "The Waterworks". */
  landmark: string;
  /** Landmark group id inside world-map.svg (`#lm-…`). */
  landmarkId: string;
  tagline: string;
}

export interface LessonInfo {
  /** Lesson code as on the engraved plate chip, e.g. "C2". */
  code: string;
  unit: UnitId;
  title: string;
  level: Level;
  /** Minutes. */
  duration: number;
  /** Lab role the lesson absorbs (null = the "before" picture). */
  absorbs: string | null;
}

export const UNITS: readonly UnitInfo[] = [
  {
    unit: 'a',
    title: 'Day One',
    landmark: 'The Harbor',
    landmarkId: 'lm-harbor',
    tagline: 'Arrival; you hire your first hand at the dock.',
  },
  {
    unit: 'b',
    title: 'Onboarding',
    landmark: 'The Library',
    landmarkId: 'lm-library',
    tagline: 'The lab manual written; a reproducible home; the rare-books vault fenced.',
  },
  {
    unit: 'c',
    title: 'The Methods',
    landmark: 'The Waterworks',
    landmarkId: 'lm-waterworks',
    tagline: 'SOPs codified; contracts filter at the pipe; plumbed into the data systems.',
  },
  {
    unit: 'd',
    title: 'The Lab at Scale',
    landmark: 'Grand Central',
    landmarkId: 'lm-grand-central',
    tagline: 'RAs dispatched; parallel tracks; overnight trains; the fleet timetable.',
  },
  {
    unit: 'e',
    title: 'Autopilot',
    landmark: 'The Lighthouse',
    landmarkId: 'lm-lighthouse',
    tagline: 'The beacon mechanism; the keeper’s schedule; the lamp design, shipped.',
  },
  {
    unit: 'f',
    title: 'The Payoff',
    landmark: 'The Printing House',
    landmarkId: 'lm-printing-house',
    tagline: 'The press that runs itself — research orchestrated on a loop, refereed, shipped as a report.',
  },
] as const;

export const LESSONS: readonly LessonInfo[] = [
  { code: 'A1', unit: 'a', title: 'Day One: Your First Agent', level: 'beginner', duration: 20, absorbs: null },
  { code: 'A2', unit: 'a', title: 'Directing the Work', level: 'beginner', duration: 30, absorbs: null },
  { code: 'B1', unit: 'b', title: 'The Lab Manual', level: 'beginner', duration: 45, absorbs: 'the lab manual nobody writes' },
  { code: 'B2', unit: 'b', title: 'A Reproducible Home', level: 'beginner', duration: 45, absorbs: 'the careful senior who plans before touching data' },
  { code: 'B3', unit: 'b', title: 'Guardrails', level: 'beginner', duration: 30, absorbs: 'the data manager who guards the raw files' },
  { code: 'C1', unit: 'c', title: 'Methods, Written Down', level: 'intermediate', duration: 60, absorbs: 'the methodologist' },
  { code: 'C2', unit: 'c', title: 'Rules That Enforce Themselves', level: 'intermediate', duration: 60, absorbs: 'the data manager / QA who never sleeps' },
  { code: 'C3', unit: 'c', title: 'Plugging Into Data Systems', level: 'intermediate', duration: 60, absorbs: 'the data engineer' },
  { code: 'D1', unit: 'd', title: 'Research Assistants: Notebooks & Subagents', level: 'intermediate', duration: 75, absorbs: 'the RA pool — and the adviser who critiques from outside' },
  { code: 'D2', unit: 'd', title: 'One Repo, Many Hands: Worktrees', level: 'intermediate', duration: 45, absorbs: 'the lab whose members don’t overwrite each other' },
  { code: 'D3', unit: 'd', title: 'Overnight Work: Loops, Goals & Background Runs', level: 'advanced', duration: 45, absorbs: 'the overnight RA' },
  { code: 'D4', unit: 'd', title: 'Fleets: Orchestrated Robustness', level: 'advanced', duration: 60, absorbs: 'an RA bench and the PI who keeps their results comparable' },
  { code: 'E1', unit: 'e', title: 'Agents as Functions: Headless & CI', level: 'advanced', duration: 45, absorbs: 'the reproducibility checker' },
  { code: 'E2', unit: 'e', title: 'The Lab That Runs Itself', level: 'advanced', duration: 45, absorbs: 'the lab manager’s standing chores' },
  { code: 'E3', unit: 'e', title: 'Methodology in a Box', level: 'advanced', duration: 30, absorbs: 'the onboarding the lab never has to repeat' },
  { code: 'F1', unit: 'f', title: 'Automatic Research: Closing the Loop', level: 'capstone', duration: 150, absorbs: 'the whole lab, orchestrated — the PI who designs the system instead of doing the work' },
] as const;

/** Survey-difficulty marks (LessonChips vocabulary, reused on the routes). */
export const LEVEL_GLYPHS: Record<Level, string> = {
  beginner: '〜',
  intermediate: '◮',
  advanced: '▲',
  capstone: '⚑',
};

/* ── Route assembly (the merge with whatever has actually shipped) ─────── */

/** What a shipped lesson contributes (subset of the frontmatter). */
export interface ShippedLesson {
  code: string;
  title: string;
  level: Level;
  duration: number;
  absorbs: string | null;
  scenarioIds: string[];
  quizId: string | null;
  href: string;
}

/** One itinerary stop: outline + shipped overrides where available. */
export interface RouteStop extends LessonInfo {
  /** Lowercase code, the journal-store key ("c2"). */
  id: string;
  published: boolean;
  href: string | null;
  scenarioIds: string[];
  quizId: string | null;
}

export interface RouteUnit extends UnitInfo {
  /** Hub href when the unit hub has shipped; null = uncharted. */
  href: string | null;
  published: boolean;
  stops: RouteStop[];
}

/**
 * Merge the canonical outline with the shipped collections. `shipped` maps
 * lowercase lesson code → frontmatter subset; `publishedUnits` is the set of
 * non-draft unit hubs (lowercase ids) with their hrefs.
 */
export function buildRoute(
  shipped: ReadonlyMap<string, ShippedLesson>,
  publishedUnits: ReadonlyMap<string, string>,
): RouteUnit[] {
  return UNITS.map((unit) => ({
    ...unit,
    href: publishedUnits.get(unit.unit) ?? null,
    published: publishedUnits.has(unit.unit),
    stops: LESSONS.filter((l) => l.unit === unit.unit).map((outline) => {
      const id = outline.code.toLowerCase();
      const s = shipped.get(id);
      return {
        ...outline,
        ...(s ? { title: s.title, level: s.level, duration: s.duration, absorbs: s.absorbs } : {}),
        id,
        published: Boolean(s),
        href: s?.href ?? null,
        scenarioIds: s?.scenarioIds ?? [],
        quizId: s?.quizId ?? null,
      };
    }),
  }));
}
