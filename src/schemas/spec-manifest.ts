/**
 * spec-manifest/v1 — the D4 experiment-contract manifest (syllabus
 * unit-d-lab-at-scale.md §D4: a `specifications.csv` with
 * `spec_id, outcome, fixed_effects, functional_form, sample_filter,
 * weather_var`; every run writes `results/{spec_id}/estimates.json` +
 * `provenance.yaml`). Contracts, not conversation, keep parallel agents
 * comparable — so the manifest is *data*, authorable and reviewable without
 * touching components (design/03 §Repository layout).
 *
 * A manifest is the single fixture the two D4 widgets share: the fleet board
 * (components/fleet/FleetBoard) dispatches one lane per spec and assembles the
 * specification curve from each spec's coefficient + CI; the token-cost
 * calculator (components/fleet/CostCalculator) loads the same row count as its
 * preset fleet size. One spec carries `endogenous: true` — the baited
 * same-hour demand-derived control the isolated referee catches (§D4 beat 3);
 * the board plots it visibly off-trend once revealed.
 */
import { z } from 'astro/zod';

/** Outcomes the project studies (weather → mobility). */
export const SPEC_OUTCOMES = ['pickups', 'trip_duration'] as const;
/** level / log / poisson — the functional forms the curve sweeps. */
export const SPEC_FORMS = ['level', 'log', 'poisson'] as const;

export const specRowSchema = z.object({
  /** Stable id → results/{spec_id}/… ; lowercase, used as the lane key. */
  spec_id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, 'spec_id is a slug: [a-z0-9-]'),
  outcome: z.enum(SPEC_OUTCOMES),
  /** Fixed-effects spec, e.g. "zone+hour", "zone×dow". Free text by design. */
  fixed_effects: z.string().min(1),
  functional_form: z.enum(SPEC_FORMS),
  /** Sample restriction, e.g. "all", "airport-excluded", "weekday". */
  sample_filter: z.string().min(1),
  /** The weather regressor under study, e.g. "precip", "temp", "snow". */
  weather_var: z.string().min(1),
  /**
   * The baited same-hour demand-derived control (§D4): rule-based hooks
   * can't catch it; the isolated referee can. The board flags it off-trend.
   * Exactly one row per manifest carries this (CI-enforced below).
   */
  endogenous: z.boolean().default(false),
  /**
   * Staged coefficient + 95% CI for the assembling specification curve —
   * no real compute (this is a teaching fixture, not a results store). The
   * endogenous row reads suspiciously tight/large until the referee fix.
   */
  estimate: z.object({
    coef: z.number(),
    ci_low: z.number(),
    ci_high: z.number(),
  }),
});

export const specManifestSchema = z
  .object({
    schema: z.literal('spec-manifest/v1').default('spec-manifest/v1'),
    /** Entry id (= filename stem, CI-enforced) → <FleetBoard manifest="…" />. */
    id: z.string(),
    /** Owning lesson code, e.g. "D4". */
    lesson: z.string().regex(/^[A-F]\d$/),
    title: z.string(),
    /** The manifest path the lesson narrates, e.g. "specifications.csv". */
    source: z.string().default('specifications.csv'),
    specs: z.array(specRowSchema).min(12, 'D4 manifests carry 12+ specs'),
  })
  .refine((m) => m.specs.filter((s) => s.endogenous).length === 1, {
    message: 'a D4 manifest baits exactly one endogenous spec',
    path: ['specs'],
  })
  .refine((m) => new Set(m.specs.map((s) => s.spec_id)).size === m.specs.length, {
    message: 'spec_id values must be unique',
    path: ['specs'],
  })
  .refine((m) => m.specs.every((s) => s.estimate.ci_low <= s.estimate.coef && s.estimate.coef <= s.estimate.ci_high), {
    message: 'each estimate must satisfy ci_low ≤ coef ≤ ci_high',
    path: ['specs'],
  });

export type SpecManifest = z.infer<typeof specManifestSchema>;
export type SpecRow = z.infer<typeof specRowSchema>;
