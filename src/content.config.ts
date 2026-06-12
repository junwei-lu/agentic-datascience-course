/**
 * Content collections — single source of truth for every collection schema
 * (design/03 §Repository layout). MDX collections (lessons, units) carry
 * narrative; YAML collections (scenarios, registry, quizzes, roster,
 * milestones, journal-prompts, parity, films) carry interactive *data* —
 * authorable and reviewable without touching components.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

import { artifactSchema } from './schemas/artifact';
import { benchSchema } from './schemas/bench';
import { diffSchema } from './schemas/diff';
import { filmSchema } from './schemas/film';
import { milestoneSchema } from './schemas/milestone';
import { parityRowSchema } from './schemas/parity';
import { quizSchema } from './schemas/quiz';
import { rosterRowSchema } from './schemas/roster';
import { rubricSchema } from './schemas/rubric';
import { registrySchema, scenarioSchema } from './schemas/scenario';
import { specManifestSchema } from './schemas/spec-manifest';

/**
 * Lesson frontmatter (design/03 §Lesson frontmatter). Chips, breadcrumbs,
 * roster rows, prev/next and milestone gates render FROM this frontmatter —
 * authors cannot get them wrong. `scripts/validate-content.ts` enforces the
 * cross-collection invariants (scenarioIds/quizId resolve, roster row +
 * milestone exist, section order, dialect terms…).
 */
const lessons = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/lessons' }),
  schema: z.object({
    title: z.string(),
    unit: z.enum(['a', 'b', 'c', 'd', 'e', 'f']),
    /** Lesson code as rendered on the engraved plate chip, e.g. "C2". */
    lesson: z.string().regex(/^[A-F]\d$/),
    level: z.enum(['beginner', 'intermediate', 'advanced', 'capstone']),
    /** Minutes. */
    duration: z.number().int().positive(),
    /** Lab role absorbed → RoleSeal; null for lessons that absorb none. */
    absorbs: z.string().nullable(),
    /** Milestone code → MilestoneTicket + gate, e.g. "C2". */
    milestone: z.string().regex(/^[A-F]\d$/),
    /** Dominant coverage shape (hub badge; body components are authoritative). */
    tier: z.enum(['tabs', 'dual-spotlight', 'spotlight', 'mixed', 'shared']),
    spotlightOwner: z.enum(['cc', 'cx']).nullable(),
    /** Drives the page-level R-mode banner ('none') / header chip ('partial'). */
    rCoverage: z.enum(['full', 'partial', 'none']),
    /** Tags → parity-matrix deep links + palette filters. */
    features: z.array(z.string()),
    /** Must resolve in the scenarios collection (CI-enforced). */
    scenarioIds: z.array(z.string()),
    /** Must resolve in the quizzes collection (CI-enforced). */
    quizId: z.string().nullable(),
    draft: z.boolean().default(false),
    /** KaTeX CSS is included only on pages that declare math. */
    math: z.boolean().default(false),
  }),
});

/** Unit-hub entries: opener narrative body + hub frontmatter. */
const units = defineCollection({
  loader: glob({ pattern: '*.mdx', base: './src/content/units' }),
  schema: z.object({
    unit: z.enum(['a', 'b', 'c', 'd', 'e', 'f']),
    title: z.string(),
    /** Overworld landmark, e.g. "The Waterworks". */
    landmark: z.string(),
    tagline: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

/**
 * Terminal scenarios (tsim/v1), CC/CX variants under unit-* directories.
 * Entry ids come from `meta.id` so `scenarioIds: [c2-hook-drift-cc]`
 * resolves directly via getEntry().
 */
const scenarios = defineCollection({
  loader: glob({
    pattern: 'unit-*/**/*.{yaml,yml}',
    base: './src/content/scenarios',
    generateId: ({ entry, data }) => {
      const meta = data.meta as { id?: string } | undefined;
      return meta?.id ?? entry.replace(/\.(yaml|yml)$/, '');
    },
  }),
  schema: scenarioSchema,
});

/** Free-type command packs: core, claude, codex, duckdb, git, make. */
const registry = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/scenarios/registry' }),
  schema: registrySchema,
});

const quizzes = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/quizzes' }),
  schema: quizSchema,
});

const roster = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/roster' }),
  schema: rosterRowSchema,
});

const milestones = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/milestones' }),
  schema: milestoneSchema,
});

/**
 * Per-lesson journal prompt text — also inlined in the lesson MDX; this data
 * copy feeds the Journal page.
 */
const journalPrompts = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/journal-prompts' }),
  schema: z.object({
    lesson: z.string().regex(/^[a-f]\d$/),
    prompt: z.string(),
  }),
});

const parity = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/parity' }),
  schema: parityRowSchema,
});

/** diff/v1 — before/after transcript pairs for <DiffExplorer id=…>. */
const diffs = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/diffs' }),
  schema: diffSchema,
});

/** bench/v1 — spot-the-bug review benches for <SpotTheBug id=…>. */
const benches = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/benches' }),
  schema: benchSchema,
});

/** rubric/v1 — decision-rubric navigators for <DecisionRubric id=…>. */
const rubrics = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/rubrics' }),
  schema: rubricSchema,
});

/** artifact/v1 — annotated-artifact specimens for <ArtifactExplorer id=…>. */
const artifacts = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/artifacts' }),
  schema: artifactSchema,
});

/**
 * System Player films (film/v1, schemas/film.ts). Entry id = filename stem
 * (= data.id, CI-enforced), so `<SystemPlayer id="f2-hook-lifecycle" />`
 * resolves directly via getEntry(). validate-content additionally proves
 * every step's active ids against the referenced diagram SVG at build.
 */
const films = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/films' }),
  schema: filmSchema,
});

/**
 * spec-manifest/v1 (schemas/spec-manifest.ts) — the D4 experiment-contract
 * manifest shared by both D4 widgets. Entry id = data.id (CI-enforced =
 * filename stem), so `<FleetBoard manifest="weather-mobility" />` and
 * `<CostCalculator manifest="weather-mobility" />` resolve via getEntry().
 */
const specs = defineCollection({
  loader: glob({ pattern: '*.{yaml,yml}', base: './src/content/specs' }),
  schema: specManifestSchema,
});

export const collections = {
  lessons,
  units,
  specs,
  scenarios,
  registry,
  quizzes,
  roster,
  milestones,
  'journal-prompts': journalPrompts,
  parity,
  diffs,
  benches,
  rubrics,
  artifacts,
  films,
};
