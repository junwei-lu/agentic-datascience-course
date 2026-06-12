/**
 * Open Graph / social-share cards — single source of truth (issue #97).
 *
 * Every shareable page declares one `ogSlug`; this module maps that slug to
 * (a) the built PNG's base-path-correct URL and (b) the card's text content.
 * `Base.astro` reads it to emit the `<meta>` tags; `scripts/build-og.mjs`
 * reads the SAME `OG_CARDS` list to render the PNGs at build time. Defining
 * the page set once means the meta tags and the generated files can never
 * drift apart.
 *
 * Per-page cards for the home, the six unit hubs, all sixteen lessons, and
 * the four standalone reference pages; the 404 and dev/gallery pages fall
 * back to the home card (`OG_FALLBACK_SLUG`). Cards are derived from the
 * canonical course outline (`lib/course.ts`) so a new lesson gets a card with
 * no extra wiring.
 */
import { LESSONS, UNITS } from './course';
import { withBase } from './paths';

/** OG/Twitter card pixel dimensions (summary_large_image). */
export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** The card every page falls back to when it declares no `ogSlug`. */
export const OG_FALLBACK_SLUG = 'home';

/** A renderable card: the build script lays these out, Base.astro labels them. */
export interface OgCard {
  /** File stem → `/og/<slug>.png`. Stable; used in committed meta + filenames. */
  slug: string;
  /** Small-caps mono eyebrow (rubric) — unit + landmark, or the section. */
  kicker: string;
  /** EB Garamond display line. */
  title: string;
  /** One-line Source-Serif-register subtitle (EB Garamond in the raster). */
  subtitle: string;
}

const unitBySlug = new Map(UNITS.map((u) => [u.unit, u]));

/** Home (the cover). */
const homeCard: OgCard = {
  slug: 'home',
  kicker: 'A Graduate Course in Sixteen Lessons',
  title: 'Agentic Data Science',
  subtitle:
    'Run a one-person data science lab with Claude Code and Codex — an NYC taxi-and-weather expedition from the Harbor to the Printing House.',
};

/** The course map. */
const mapCard: OgCard = {
  slug: 'map',
  kicker: 'The Expedition',
  title: 'Atlas of Agents',
  subtitle:
    'Six landmarks, sixteen stops — the course map of New York, inked as you go.',
};

/** Six unit hubs. */
const unitCards: OgCard[] = UNITS.map((u) => ({
  slug: `unit-${u.unit}`,
  kicker: `Unit ${u.unit.toUpperCase()} · ${u.landmark}`,
  title: u.title,
  subtitle: u.tagline,
}));

/** Sixteen lessons. */
const lessonCards: OgCard[] = LESSONS.map((l) => {
  const unit = unitBySlug.get(l.unit);
  return {
    slug: `lesson-${l.code.toLowerCase()}`,
    kicker: `${l.code} · ${unit ? unit.landmark : `Unit ${l.unit.toUpperCase()}`}`,
    title: l.title,
    subtitle: l.absorbs
      ? `Absorbs ${l.absorbs}.`
      : `Unit ${l.unit.toUpperCase()} — ${unit?.title ?? ''}.`,
  };
});

/** Standalone reference pages. */
const pageCards: OgCard[] = [
  {
    slug: 'get-data',
    kicker: 'Start Here · The Field Kit',
    title: 'Get the Data',
    subtitle: 'One command pulls the NYC taxi slice every lesson is built on — no API keys.',
  },
  {
    slug: 'cheatsheet',
    kicker: 'Reference · The Dialect',
    title: 'Dialect Cheat Sheet',
    subtitle: 'The same primitive in Claude Code and Codex, grouped by concept area.',
  },
  {
    slug: 'parity-matrix',
    kicker: 'Reference · The Colophon',
    title: 'Feature-Parity Matrix',
    subtitle: 'Claude Code ↔ Codex, three tiers laid out honestly — every claim dated.',
  },
  {
    slug: 'journal',
    kicker: 'The Expedition',
    title: 'Field Journal',
    subtitle: 'Your running record: incidents, prompt check-offs, notes, observed hours.',
  },
  {
    slug: 'playground',
    kicker: 'The Field Terminal',
    title: 'Playground',
    subtitle: 'The terminal off its rails — free-type the agents over the course project tree.',
  },
];

/** Every card rendered at build time, keyed by slug. */
export const OG_CARDS: readonly OgCard[] = [
  homeCard,
  mapCard,
  ...unitCards,
  ...lessonCards,
  ...pageCards,
];

const CARD_BY_SLUG = new Map(OG_CARDS.map((c) => [c.slug, c]));

/** The set of valid slugs (used by the build script + a unit test). */
export const OG_SLUGS: readonly string[] = OG_CARDS.map((c) => c.slug);

/**
 * Resolve a page's `ogSlug` to its built image URL. Unknown/undefined slugs
 * fall back to the home card so every page still emits a valid `og:image`.
 */
export function ogImageUrl(slug: string | undefined): string {
  const safe = slug && CARD_BY_SLUG.has(slug) ? slug : OG_FALLBACK_SLUG;
  return withBase(`/og/${safe}.png`);
}

/** Convenience helpers for the per-archetype slug. */
export const ogSlugForUnit = (unit: string): string => `unit-${unit}`;
export const ogSlugForLesson = (code: string): string => `lesson-${code.toLowerCase()}`;
