/**
 * transport.ts — pure step arithmetic for the System Player, kept
 * side-effect-free so it unit-tests without a DOM (transport.test.ts).
 *
 * The player is BUTTON-driven (design/02 §System Player diagrams: "never
 * scroll-hijacked"): every transition flows through these helpers from a
 * transport control or the autoplay timer — never from scroll position.
 */

/** Autoplay cadence — one beat ≈ a read-aloud caption (design/04 row 3). */
export const AUTOPLAY_MS = 2800;

export type TransportAction = 'first' | 'prev' | 'next' | 'last';

/** Clamp a 0-based step index into [0, total); empty films clamp to 0. */
export function clampStep(i: number, total: number): number {
  if (!Number.isFinite(i) || total <= 0) return 0;
  return Math.min(Math.max(Math.trunc(i), 0), total - 1);
}

/** The step a transport button lands on. */
export function stepFor(action: TransportAction, current: number, total: number): number {
  switch (action) {
    case 'first':
      return clampStep(0, total);
    case 'prev':
      return clampStep(current - 1, total);
    case 'next':
      return clampStep(current + 1, total);
    case 'last':
      return clampStep(total - 1, total);
  }
}

/** Scrub slider value (1-based, may be a float mid-drag) → 0-based step. */
export const scrubToStep = (value: number, total: number): number =>
  clampStep(Math.round(value) - 1, total);

/** The mono transport readout, e.g. "step 3/7" (1-based, by design). */
export const stepLabel = (step: number, total: number): string =>
  `step ${clampStep(step, total) + 1}/${Math.max(total, 1)}`;

/** Next autoplay step, or null to stop on the final beat (no looping). */
export const autoplayNext = (current: number, total: number): number | null =>
  current + 1 < total ? current + 1 : null;
