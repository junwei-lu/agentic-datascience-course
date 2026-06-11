import { describe, expect, it } from 'vitest';

import {
  AUTOPLAY_MS,
  autoplayNext,
  clampStep,
  scrubToStep,
  stepFor,
  stepLabel,
} from './transport';

describe('clampStep', () => {
  it('clamps into [0, total)', () => {
    expect(clampStep(-3, 7)).toBe(0);
    expect(clampStep(0, 7)).toBe(0);
    expect(clampStep(6, 7)).toBe(6);
    expect(clampStep(99, 7)).toBe(6);
  });

  it('truncates fractional indices and survives garbage', () => {
    expect(clampStep(2.9, 7)).toBe(2);
    expect(clampStep(Number.NaN, 7)).toBe(0);
    expect(clampStep(Number.POSITIVE_INFINITY, 7)).toBe(0);
  });

  it('clamps to 0 for empty films', () => {
    expect(clampStep(3, 0)).toBe(0);
  });
});

describe('stepFor (transport buttons)', () => {
  it('first/last jump to the ends', () => {
    expect(stepFor('first', 4, 7)).toBe(0);
    expect(stepFor('last', 4, 7)).toBe(6);
  });

  it('prev/next move one beat and stop at the rails', () => {
    expect(stepFor('next', 2, 7)).toBe(3);
    expect(stepFor('prev', 2, 7)).toBe(1);
    expect(stepFor('next', 6, 7)).toBe(6);
    expect(stepFor('prev', 0, 7)).toBe(0);
  });
});

describe('scrubToStep (1-based slider → 0-based step)', () => {
  it('maps slider values to steps', () => {
    expect(scrubToStep(1, 7)).toBe(0);
    expect(scrubToStep(7, 7)).toBe(6);
  });

  it('rounds mid-drag floats and clamps overshoot', () => {
    expect(scrubToStep(3.4, 7)).toBe(2);
    expect(scrubToStep(3.6, 7)).toBe(3);
    expect(scrubToStep(0, 7)).toBe(0);
    expect(scrubToStep(99, 7)).toBe(6);
  });
});

describe('stepLabel (the mono "step 3/7" readout)', () => {
  it('renders 1-based over total', () => {
    expect(stepLabel(2, 7)).toBe('step 3/7');
    expect(stepLabel(0, 7)).toBe('step 1/7');
    expect(stepLabel(6, 7)).toBe('step 7/7');
  });
});

describe('autoplayNext (stop on the final beat, never loop)', () => {
  it('advances until the last step, then signals stop', () => {
    expect(autoplayNext(0, 7)).toBe(1);
    expect(autoplayNext(5, 7)).toBe(6);
    expect(autoplayNext(6, 7)).toBeNull();
  });

  it('keeps the autoplay cadence near the spec (~2.8s/step)', () => {
    expect(AUTOPLAY_MS).toBe(2800);
  });
});
