/** Token-cost economics — serial/concurrent wall-clock, tiers, preset math. */
import { describe, expect, it } from 'vitest';

import { computeCost, DEFAULT_TIERS, formatDuration, formatUsd } from './cost';

describe('computeCost — cost', () => {
  it('is linear in fleet size and tokens; per-Mtok pricing', () => {
    const r = computeCost({
      fleetSize: 12,
      tokensPerRun: 100_000,
      pricePerMtok: 15,
      concurrency: 16,
      secondsPerRun: 90,
    });
    expect(r.totalTokens).toBe(1_200_000);
    // 100k tokens * $15/Mtok = $1.50 per run
    expect(r.costPerRun).toBeCloseTo(1.5, 6);
    expect(r.totalCost).toBeCloseTo(18, 6);
  });

  it('cheap vs frontier tiers scale cost by the price ratio', () => {
    const base = { fleetSize: 10, tokensPerRun: 200_000, concurrency: 4, secondsPerRun: 60 };
    const cheap = computeCost({ ...base, pricePerMtok: DEFAULT_TIERS[0].pricePerMtok });
    const frontier = computeCost({ ...base, pricePerMtok: DEFAULT_TIERS[1].pricePerMtok });
    expect(frontier.totalCost / cheap.totalCost).toBeCloseTo(15, 6);
  });
});

describe('computeCost — wall-clock', () => {
  it('serial adds every run; concurrent runs in ceil(N/cap) waves', () => {
    const r = computeCost({
      fleetSize: 12,
      tokensPerRun: 1,
      pricePerMtok: 1,
      concurrency: 16,
      secondsPerRun: 90,
    });
    expect(r.serialSeconds).toBe(12 * 90);
    expect(r.waves).toBe(1); // 12 ≤ 16 → one wave
    expect(r.concurrentSeconds).toBe(90);
    expect(r.speedup).toBeCloseTo(12, 6);
  });

  it('rounds waves up when fleet exceeds the cap', () => {
    const r = computeCost({
      fleetSize: 40,
      tokensPerRun: 1,
      pricePerMtok: 1,
      concurrency: 16,
      secondsPerRun: 30,
    });
    expect(r.waves).toBe(3); // ceil(40/16)
    expect(r.concurrentSeconds).toBe(90);
    expect(r.serialSeconds).toBe(1200);
  });

  it('a cap of 1 makes concurrent == serial (no speedup)', () => {
    const r = computeCost({
      fleetSize: 8,
      tokensPerRun: 1,
      pricePerMtok: 1,
      concurrency: 1,
      secondsPerRun: 10,
    });
    expect(r.concurrentSeconds).toBe(r.serialSeconds);
    expect(r.speedup).toBeCloseTo(1, 6);
  });

  it('the preset fleet size (12) computes with no NaNs', () => {
    const r = computeCost({
      fleetSize: 12,
      tokensPerRun: 120_000,
      pricePerMtok: 15,
      concurrency: 16,
      secondsPerRun: 90,
    });
    expect(Number.isFinite(r.totalCost)).toBe(true);
    expect(Number.isFinite(r.concurrentSeconds)).toBe(true);
    expect(r.waves).toBe(1);
  });

  it('guards blank/zero inputs (no division by zero, no NaN)', () => {
    const r = computeCost({
      fleetSize: 0,
      tokensPerRun: NaN,
      pricePerMtok: -5,
      concurrency: 0,
      secondsPerRun: NaN,
    });
    expect(r.totalCost).toBe(0);
    expect(r.waves).toBe(0);
    expect(r.concurrentSeconds).toBe(0);
    expect(r.speedup).toBe(1);
  });
});

describe('formatters', () => {
  it('formatUsd shows cents, and 4 decimals below a cent', () => {
    expect(formatUsd(18)).toBe('$18.00');
    expect(formatUsd(1234.5)).toBe('$1,234.50');
    expect(formatUsd(0.0015)).toBe('$0.0015');
  });
  it('formatDuration reads in s / m / h', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(45)).toBe('45s');
    expect(formatDuration(200)).toBe('3m 20s');
    expect(formatDuration(3840)).toBe('1h 04m');
  });
});
