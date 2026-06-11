/**
 * fleet.ts — pure dispatch + specification-curve assembly for the fleet board
 * (design/04 D4 row: "12 spec lanes dispatch from Grand Central's timetable,
 * spec curve assembles live"). Side-effect-free so it unit-tests without a DOM
 * (fleet.test.ts). The board (FleetBoard.tsx) owns the timers and the SVG; this
 * file owns the *arithmetic* — which lanes have returned, and where their dots
 * land on the assembling curve.
 *
 * The transport is staged, not real (no compute): a lane is `idle` →
 * `dispatched` → `returned`; "step" advances exactly one lane in manifest
 * order, so dispatch and return are the same beat per lane (the train leaves a
 * track and reports back). reduced-motion = jump straight to all-returned.
 */
import type { SpecRow } from '../../schemas/spec-manifest';

export type LaneStatus = 'idle' | 'dispatched' | 'returned';

/** A point on the assembling specification curve (one returned spec). */
export interface CurvePoint {
  spec_id: string;
  coef: number;
  ci_low: number;
  ci_high: number;
  endogenous: boolean;
  /** Rank on the sorted curve (0-based, by coef ascending). */
  rank: number;
}

/** Per-lane status given how many lanes have been dispatched so far. */
export function laneStatus(laneIndex: number, dispatchedCount: number): LaneStatus {
  if (laneIndex < dispatchedCount) return 'returned';
  return 'idle';
}

/** Next dispatched-count for a transport action; clamped to [0, total]. */
export function stepDispatch(action: 'step' | 'reset' | 'all', current: number, total: number): number {
  switch (action) {
    case 'reset':
      return 0;
    case 'all':
      return total;
    case 'step':
      return Math.min(current + 1, total);
  }
}

export const allDispatched = (dispatchedCount: number, total: number): boolean =>
  total > 0 && dispatchedCount >= total;

/**
 * The specification curve assembled from the first `dispatchedCount` specs
 * (manifest order = dispatch order), sorted ascending by coefficient and
 * ranked. The endogenous spec lands off-trend (its coef is far from the rest)
 * — the lesson reads straight off the sorted dots.
 */
export function assembleCurve(specs: SpecRow[], dispatchedCount: number): CurvePoint[] {
  const returned = specs.slice(0, Math.max(0, Math.min(dispatchedCount, specs.length)));
  const sorted = [...returned].sort((a, b) => a.estimate.coef - b.estimate.coef);
  return sorted.map((s, i) => ({
    spec_id: s.spec_id,
    coef: s.estimate.coef,
    ci_low: s.estimate.ci_low,
    ci_high: s.estimate.ci_high,
    endogenous: s.endogenous,
    rank: i,
  }));
}

/** Min/max across all CI whiskers — the curve's y-domain (stable as it fills). */
export function curveDomain(specs: SpecRow[]): { min: number; max: number } {
  if (specs.length === 0) return { min: 0, max: 1 };
  let min = Infinity;
  let max = -Infinity;
  for (const s of specs) {
    min = Math.min(min, s.estimate.ci_low);
    max = Math.max(max, s.estimate.ci_high);
  }
  // Pad 8% so dots/whiskers don't touch the frame.
  const pad = (max - min) * 0.08 || 0.05;
  return { min: min - pad, max: max + pad };
}

/**
 * The honest-curve summary the board announces once the endogenous spec is
 * revealed: the off-trend gap between the baited coef and the median of the
 * rest. Returns null until the endogenous spec has returned.
 */
export function offTrendGap(specs: SpecRow[], dispatchedCount: number): number | null {
  const returned = specs.slice(0, dispatchedCount);
  const bait = returned.find((s) => s.endogenous);
  if (!bait) return null;
  const honest = returned.filter((s) => !s.endogenous).map((s) => s.estimate.coef).sort((a, b) => a - b);
  if (honest.length === 0) return null;
  const mid = honest.length % 2
    ? honest[(honest.length - 1) / 2]
    : (honest[honest.length / 2 - 1] + honest[honest.length / 2]) / 2;
  return bait.estimate.coef - mid;
}
