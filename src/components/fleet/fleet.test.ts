/** Fleet dispatch state machine + specification-curve assembly. */
import { describe, expect, it } from 'vitest';

import type { SpecRow } from '../../schemas/spec-manifest';
import {
  allDispatched,
  assembleCurve,
  curveDomain,
  laneStatus,
  offTrendGap,
  stepDispatch,
} from './fleet';

const row = (id: string, coef: number, endogenous = false): SpecRow => ({
  spec_id: id,
  outcome: 'pickups',
  fixed_effects: 'zone+hour',
  functional_form: 'log',
  sample_filter: 'all',
  weather_var: 'precip',
  endogenous,
  estimate: { coef, ci_low: coef - 0.03, ci_high: coef + 0.03 },
});

// Honest specs cluster near -0.05; the bait is far positive (off-trend).
const specs: SpecRow[] = [
  row('a', -0.06),
  row('b', -0.05),
  row('c', -0.07),
  row('bait', 0.21, true),
  row('d', -0.04),
];

describe('dispatch state machine', () => {
  it('step advances one lane and clamps at total', () => {
    expect(stepDispatch('step', 0, 5)).toBe(1);
    expect(stepDispatch('step', 4, 5)).toBe(5);
    expect(stepDispatch('step', 5, 5)).toBe(5);
  });
  it('reset returns to zero; all jumps to total (reduced-motion path)', () => {
    expect(stepDispatch('reset', 3, 5)).toBe(0);
    expect(stepDispatch('all', 0, 5)).toBe(5);
  });
  it('laneStatus is returned for dispatched lanes, idle otherwise', () => {
    expect(laneStatus(0, 2)).toBe('returned');
    expect(laneStatus(1, 2)).toBe('returned');
    expect(laneStatus(2, 2)).toBe('idle');
  });
  it('allDispatched only when the whole fleet has returned', () => {
    expect(allDispatched(4, 5)).toBe(false);
    expect(allDispatched(5, 5)).toBe(true);
    expect(allDispatched(0, 0)).toBe(false);
  });
});

describe('specification-curve assembly', () => {
  it('assembles only the returned specs, sorted ascending by coef and ranked', () => {
    const curve = assembleCurve(specs, 3); // a,b,c returned
    expect(curve.map((p) => p.spec_id)).toEqual(['c', 'a', 'b']); // -0.07,-0.06,-0.05
    expect(curve.map((p) => p.rank)).toEqual([0, 1, 2]);
  });
  it('grows monotonically as more lanes return', () => {
    expect(assembleCurve(specs, 0)).toHaveLength(0);
    expect(assembleCurve(specs, 2)).toHaveLength(2);
    expect(assembleCurve(specs, 5)).toHaveLength(5);
  });
  it('the endogenous spec lands at an extreme rank (visibly off-trend)', () => {
    const curve = assembleCurve(specs, 5);
    const bait = curve.find((p) => p.endogenous)!;
    expect(bait.spec_id).toBe('bait');
    // far positive → it sorts to the very top of the curve
    expect(bait.rank).toBe(curve.length - 1);
  });
  it('curveDomain spans all whiskers with padding, stable as it fills', () => {
    const d = curveDomain(specs);
    expect(d.min).toBeLessThan(-0.07);
    expect(d.max).toBeGreaterThan(0.21 + 0.03);
  });
});

describe('off-trend finding', () => {
  it('is null until the endogenous spec has returned', () => {
    expect(offTrendGap(specs, 3)).toBeNull(); // bait is index 3, not yet returned
  });
  it('reports the gap between the bait and the honest median once revealed', () => {
    const gap = offTrendGap(specs, 5);
    expect(gap).not.toBeNull();
    // honest coefs: -0.06,-0.05,-0.07,-0.04 → median -0.055; bait 0.21
    expect(gap!).toBeCloseTo(0.21 - -0.055, 6);
  });
});
