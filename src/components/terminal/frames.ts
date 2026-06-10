/**
 * frames.ts — owns ALL timing for the terminal simulator (design/02
 * §Motion, Tier T "the instrument"): typewriter 14–22ms/char, 40ms line
 * pause, authored `delay_ms` honored. The engine stays timer-free; this
 * module reveals one frame's text progressively and reports FRAME_DONE
 * via `onDone`.
 *
 * `prefers-reduced-motion` (and the Skip control) renders instantly —
 * the final transcript is identical either way because the engine commits
 * whole frame texts, never partials.
 */

export interface FrameTimingSource {
  delay_ms?: number;
  /** Characters per second, or `false` to print instantly (after delay). */
  typing?: number | false;
}

export interface PlayFrameOptions {
  reducedMotion?: boolean;
  /** Progressive text reveal (called with the visible prefix). */
  onProgress: (visible: string) => void;
  /** Frame fully revealed — dispatch FRAME_DONE. */
  onDone: () => void;
}

export interface PlayHandle {
  /** Stop without finishing (unmount / engine-level skip takes over). */
  cancel(): void;
  /** Reveal everything now and fire onDone. */
  flush(): void;
}

/** Tier-T bounds: typing 14–22ms/char; 40ms pause at each line break. */
export const MIN_MS_PER_CHAR = 14;
export const MAX_MS_PER_CHAR = 22;
export const LINE_PAUSE_MS = 40;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** ms/char for an authored cps value, clamped into the Tier-T band. */
export const msPerChar = (cps: number): number =>
  clamp(Math.round(1000 / cps), MIN_MS_PER_CHAR, MAX_MS_PER_CHAR);

/**
 * Reveal steps for a frame: each step is [visiblePrefix, delayBeforeMs].
 * - `typing: <cps>` → per-character reveal, +40ms at newlines;
 * - `typing: false` → whole text at once (after delay_ms);
 * - no `typing`     → line-by-line, 40ms pause per additional line.
 */
export function revealSchedule(text: string, frame: FrameTimingSource): [string, number][] {
  const delay = frame.delay_ms ?? 0;
  if (frame.typing === false || text.length === 0) return [[text, delay]];

  if (typeof frame.typing === 'number') {
    const per = msPerChar(frame.typing);
    const steps: [string, number][] = [];
    for (let i = 1; i <= text.length; i += 1) {
      const wait = (i === 1 ? delay : per) + (text[i - 1] === '\n' ? LINE_PAUSE_MS : 0);
      steps.push([text.slice(0, i), wait]);
    }
    return steps;
  }

  const lines = text.split('\n');
  return lines.map((_, i) => [
    lines.slice(0, i + 1).join('\n'),
    i === 0 ? delay : LINE_PAUSE_MS,
  ]);
}

/**
 * Play one frame's (already language-resolved) text. Returns a handle to
 * cancel or flush. Uses setTimeout chains; only ever one pending timer.
 */
export function playFrame(
  text: string,
  frame: FrameTimingSource,
  opts: PlayFrameOptions,
): PlayHandle {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    opts.onProgress(text);
    opts.onDone();
  };

  if (opts.reducedMotion) {
    // Instant — but still async, so the caller's dispatch never re-enters.
    timer = setTimeout(finish, 0);
    return {
      cancel: () => {
        if (timer !== null) clearTimeout(timer);
        finished = true;
      },
      flush: finish,
    };
  }

  const steps = revealSchedule(text, frame);
  let i = 0;
  const tick = () => {
    const step = steps[i];
    if (!step) {
      finish();
      return;
    }
    timer = setTimeout(() => {
      if (finished) return;
      opts.onProgress(step[0]);
      i += 1;
      if (i >= steps.length) finish();
      else tick();
    }, step[1]);
  };
  tick();

  return {
    cancel: () => {
      if (timer !== null) clearTimeout(timer);
      finished = true;
    },
    flush: () => {
      if (timer !== null) clearTimeout(timer);
      finish();
    },
  };
}
