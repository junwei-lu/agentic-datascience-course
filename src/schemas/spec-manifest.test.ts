/** spec-manifest/v1 schema rules + the shipped weather-mobility fixture. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { specManifestSchema, type SpecRow } from './spec-manifest';

const row = (over: Partial<SpecRow> = {}): SpecRow => ({
  spec_id: 'precip-pickups-zonehour',
  outcome: 'pickups',
  fixed_effects: 'zone+hour',
  functional_form: 'log',
  sample_filter: 'all',
  weather_var: 'precip',
  endogenous: false,
  estimate: { coef: -0.05, ci_low: -0.08, ci_high: -0.02 },
  ...over,
});

/** A valid 12-row manifest; mutate copies in individual tests. */
const valid = () => ({
  schema: 'spec-manifest/v1' as const,
  id: 'm',
  lesson: 'D4',
  title: 'T',
  source: 'specifications.csv',
  specs: [
    ...Array.from({ length: 11 }, (_, i) => row({ spec_id: `honest-${i}`, estimate: { coef: -0.04 - i * 0.001, ci_low: -0.09, ci_high: -0.01 } })),
    row({ spec_id: 'bait', endogenous: true, estimate: { coef: 0.21, ci_low: 0.2, ci_high: 0.22 } }),
  ],
});

describe('specManifestSchema (spec-manifest/v1)', () => {
  it('accepts a valid 12-spec manifest with exactly one endogenous row', () => {
    expect(specManifestSchema.parse(valid())).toMatchObject({ id: 'm' });
  });

  it('pins the schema tag', () => {
    expect(specManifestSchema.safeParse({ ...valid(), schema: 'spec-manifest/v2' }).success).toBe(false);
  });

  it('requires at least 12 specs (the D4 contract)', () => {
    const m = valid();
    m.specs = m.specs.slice(0, 11);
    expect(specManifestSchema.safeParse(m).success).toBe(false);
  });

  it('requires EXACTLY one endogenous spec — zero is rejected', () => {
    const m = valid();
    m.specs[11] = row({ spec_id: 'bait', endogenous: false, estimate: { coef: 0.21, ci_low: 0.2, ci_high: 0.22 } });
    expect(specManifestSchema.safeParse(m).success).toBe(false);
  });

  it('rejects two endogenous specs', () => {
    const m = valid();
    m.specs[0] = row({ spec_id: 'honest-0', endogenous: true });
    expect(specManifestSchema.safeParse(m).success).toBe(false);
  });

  it('rejects duplicate spec_ids', () => {
    const m = valid();
    m.specs[1].spec_id = m.specs[0].spec_id;
    expect(specManifestSchema.safeParse(m).success).toBe(false);
  });

  it('enforces ci_low ≤ coef ≤ ci_high on every estimate', () => {
    const m = valid();
    m.specs[0].estimate = { coef: 0, ci_low: 0.1, ci_high: 0.2 };
    expect(specManifestSchema.safeParse(m).success).toBe(false);
  });

  it('rejects unknown functional forms / outcomes', () => {
    expect(specManifestSchema.safeParse({ ...valid(), specs: [row({ functional_form: 'spline' as never })] }).success).toBe(false);
  });

  it('spec_id must be a lowercase slug', () => {
    const m = valid();
    m.specs[0].spec_id = 'Bad ID';
    expect(specManifestSchema.safeParse(m).success).toBe(false);
  });
});

describe('the shipped weather-mobility fixture', () => {
  const yamlPath = fileURLToPath(new URL('../content/specs/weather-mobility.yaml', import.meta.url));
  const data = parse(readFileSync(yamlPath, 'utf8'));

  it('parses against the schema', () => {
    expect(specManifestSchema.safeParse(data).success).toBe(true);
  });

  it('has 12+ rows, both outcomes, and exactly one endogenous bait', () => {
    const m = specManifestSchema.parse(data);
    expect(m.specs.length).toBeGreaterThanOrEqual(12);
    expect(new Set(m.specs.map((s) => s.outcome))).toEqual(new Set(['pickups', 'trip_duration']));
    expect(m.specs.filter((s) => s.endogenous)).toHaveLength(1);
  });

  it('the baited endogenous spec is the off-trend outlier', () => {
    const m = specManifestSchema.parse(data);
    const bait = m.specs.find((s) => s.endogenous)!;
    const honest = m.specs.filter((s) => !s.endogenous);
    const maxHonest = Math.max(...honest.map((s) => s.estimate.coef));
    // every honest coef is well below the bait (it absorbs the signal)
    expect(bait.estimate.coef).toBeGreaterThan(maxHonest + 0.1);
  });
});
