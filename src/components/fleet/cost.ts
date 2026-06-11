/**
 * cost.ts — pure orchestration economics for the token-cost calculator
 * (design/04 §Widget catalog #12; the D4 budget-first rule made tangible).
 * Side-effect-free so it unit-tests without a DOM (cost.test.ts).
 *
 * The model: a fleet of N runs, each spending `tokensPerRun` tokens at a tier
 * priced in $/Mtok (a million tokens). Cost is linear; the interesting part is
 * WALL-CLOCK — serial runs add up, but a concurrency cap turns the fleet into
 * ⌈N/cap⌉ waves, which is the whole point of fan-out (syllabus §D4: robustness
 * is embarrassingly parallel, but one researcher serializes it).
 */

/** A model tier: a label + an editable price per million tokens. */
export interface Tier {
  id: string;
  label: string;
  /** USD per million tokens. */
  pricePerMtok: number;
}

/** Default tiers — illustrative round numbers, both editable in the form. */
export const DEFAULT_TIERS: Tier[] = [
  { id: 'cheap', label: 'Cheap (small)', pricePerMtok: 1 },
  { id: 'frontier', label: 'Frontier', pricePerMtok: 15 },
];

export interface CostInputs {
  /** Number of runs (= fleet size; preset loads the manifest's spec count). */
  fleetSize: number;
  /** Tokens spent per run. */
  tokensPerRun: number;
  /** USD per million tokens for the chosen tier. */
  pricePerMtok: number;
  /** Max runs in flight at once (the fan-out cap, e.g. 16 from §D4). */
  concurrency: number;
  /** Seconds one run takes wall-clock. */
  secondsPerRun: number;
}

export interface CostResult {
  /** Total tokens across the whole fleet. */
  totalTokens: number;
  /** Total cost in USD. */
  totalCost: number;
  /** Per-run cost in USD. */
  costPerRun: number;
  /** Wall-clock if runs go one at a time, in seconds. */
  serialSeconds: number;
  /** Wall-clock at the concurrency cap, in seconds (= waves × secondsPerRun). */
  concurrentSeconds: number;
  /** Number of waves at the cap: ⌈fleetSize / concurrency⌉. */
  waves: number;
  /** serialSeconds / concurrentSeconds (≥1); the fan-out payoff. */
  speedup: number;
}

/** Clamp to a finite, non-negative number (form inputs can be NaN/blank). */
const nn = (x: number): number => (Number.isFinite(x) && x > 0 ? x : 0);

export function computeCost(input: CostInputs): CostResult {
  const fleetSize = Math.floor(nn(input.fleetSize));
  const tokensPerRun = nn(input.tokensPerRun);
  const pricePerMtok = nn(input.pricePerMtok);
  const concurrency = Math.max(1, Math.floor(nn(input.concurrency) || 1));
  const secondsPerRun = nn(input.secondsPerRun);

  const totalTokens = fleetSize * tokensPerRun;
  const costPerRun = (tokensPerRun / 1_000_000) * pricePerMtok;
  const totalCost = costPerRun * fleetSize;

  const serialSeconds = fleetSize * secondsPerRun;
  const waves = fleetSize === 0 ? 0 : Math.ceil(fleetSize / concurrency);
  const concurrentSeconds = waves * secondsPerRun;
  const speedup = concurrentSeconds > 0 ? serialSeconds / concurrentSeconds : 1;

  return {
    totalTokens,
    totalCost,
    costPerRun,
    serialSeconds,
    concurrentSeconds,
    waves,
    speedup,
  };
}

/** Format USD with cents (or 4 decimals under a cent, so per-run reads). */
export function formatUsd(n: number): string {
  if (!Number.isFinite(n)) return '$0.00';
  if (n > 0 && n < 0.01) return `$${n.toFixed(4)}`;
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** Human wall-clock from seconds: "45s", "3m 20s", "1h 04m". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.round(nn(totalSeconds));
  if (s === 0) return '0s';
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) {
    const rem = s % 60;
    return rem ? `${m}m ${rem}s` : `${m}m`;
  }
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${String(remM).padStart(2, '0')}m`;
}
