/**
 * System Player — the step-through animator (design/04 §Widget catalog
 * row 3: the cartesian.app mechanic applied to agent workflows). Caption
 * panel + diagram highlight + code-line highlight advance in LOCKSTEP from
 * a single step index.
 *
 * The island owns transport + caption + code panel. The diagram is static
 * build-time SVG OUTSIDE the island (SystemPlayer.astro inlines it),
 * addressed here by element id and highlighted via CSS class toggles on
 * its [data-node]/[data-edge] groups. Motion (motion/mini) animates ONLY
 * the gilt-wash enter/exit; edge ink-draws are CSS stroke-dashoffset
 * (player.css); everything else is instant class state.
 *
 * Button-driven, NEVER scroll-hijacked: hydration (client:visible — the
 * player has just scrolled into view) starts a gentle autoplay at
 * 2.8s/step that stops on the final beat, and ANY interaction pauses it.
 * Page scroll is never read, never written. Reduced motion: no autoplay,
 * instant transitions, no edge-draw animation.
 */
import { useEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';

import { animate } from 'motion/mini';

import type { RenderedFilmStep } from './render-film';
import {
  AUTOPLAY_MS,
  autoplayNext,
  scrubToStep,
  stepFor,
  stepLabel,
  type TransportAction,
} from './transport';

/** Gilt wash strength on the active paper-card (design/02: gilt never text). */
const WASH_OPACITY = 0.16;
/** Tier-M "quill" easing for the wash enter (design/02 §Motion language). */
const QUILL: [number, number, number, number] = [0.22, 1, 0.36, 1];

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  filmId: string;
  title: string;
  /** DOM id of the inlined diagram <figure> rendered by SystemPlayer.astro. */
  diagramId: string;
  steps: RenderedFilmStep[];
}

export default function SystemPlayer({ filmId, title, diagramId, steps }: Props) {
  const total = steps.length;
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const current = steps[step] ?? steps[0];

  // Autoplay on hydrate — client:visible means the learner just reached the
  // player. Reduced motion: stay still until a button is pressed.
  useEffect(() => {
    if (!prefersReducedMotion()) setPlaying(true);
  }, []);

  // The autoplay clock. Advancing stops on the final beat (no looping).
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      setStep((s) => autoplayNext(s, total) ?? s);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(t);
  }, [playing, total]);
  useEffect(() => {
    if (playing && step >= total - 1) setPlaying(false);
  }, [playing, step, total]);

  // LOCKSTEP, diagram leg: toggle .is-active on [data-node]/[data-edge] in
  // the build-time SVG; Motion enters/exits the gilt wash.
  useEffect(() => {
    const root = document.getElementById(diagramId);
    if (!root) return;
    const instant = prefersReducedMotion();
    const active = new Set(steps[step]?.active ?? []);
    const els = root.querySelectorAll<SVGGraphicsElement>('[data-node], [data-edge]');
    for (const el of els) {
      const id = el.getAttribute('data-node') ?? el.getAttribute('data-edge') ?? '';
      const on = active.has(id);
      const was = el.classList.contains('is-active');
      el.classList.toggle('is-active', on);
      if (on === was) continue;
      const wash = el.querySelector<SVGRectElement>('.card-wash');
      if (!wash) continue;
      if (instant) {
        wash.style.opacity = on ? String(WASH_OPACITY) : '0';
      } else {
        animate(
          wash,
          { opacity: on ? WASH_OPACITY : 0 },
          { duration: on ? 0.32 : 0.16, ease: QUILL },
        );
      }
    }
  }, [step, steps, diagramId]);

  /** Transport button: pause the clock, move the needle. */
  const act = (action: TransportAction): void => {
    setPlaying(false);
    setStep((s) => stepFor(action, s, total));
  };

  /** Play/pause toggle; play pressed on the final beat restarts the film. */
  const togglePlay = (): void => {
    if (!playing && step >= total - 1) {
      setStep(0);
      setPlaying(true);
      return;
    }
    setPlaying((p) => !p);
  };

  // ANY interaction pauses autoplay — except the play/pause button, which
  // manages the clock itself (otherwise pressing "pause" would un-pause).
  const onPointerDownCapture = (e: PointerEvent): void => {
    if ((e.target as HTMLElement).closest('[data-sp-toggle]')) return;
    setPlaying(false);
  };

  // Keyboard transport when focus is inside the player: arrows step,
  // Home/End jump, Space toggles play. The scrub slider keeps its native
  // arrow/Home/End behavior (which fires onChange → scrub) — only pause.
  const onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement;
    const onSlider = target instanceof HTMLInputElement && target.type === 'range';
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        if (onSlider) return setPlaying(false);
        e.preventDefault();
        act('next');
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        if (onSlider) return setPlaying(false);
        e.preventDefault();
        act('prev');
        break;
      case 'Home':
        if (onSlider) return setPlaying(false);
        e.preventDefault();
        act('first');
        break;
      case 'End':
        if (onSlider) return setPlaying(false);
        e.preventDefault();
        act('last');
        break;
      case ' ':
        // On a button, Space is the button's own activation — let it fire.
        if (target.closest('button')) return;
        e.preventDefault();
        togglePlay();
        break;
    }
  };

  const atStart = step === 0;
  const atEnd = step >= total - 1;
  const code = current?.code;
  // Reserve the tallest snippet's height: stepping between code docs of
  // different lengths must never pump the page layout (CLS 0).
  const maxCodeLines = steps.reduce((n, s) => Math.max(n, s.code?.lines.length ?? 0), 0);

  return (
    <div
      className="sp-player"
      data-film={filmId}
      onPointerDownCapture={onPointerDownCapture}
      onKeyDown={onKeyDown}
    >
      <div className="sp-transport">
        {/* Rail buttons stay enabled (clamped no-ops): disabling them would
            drop keyboard focus to <body> mid-traversal. */}
        <div className="sp-buttons" role="group" aria-label={`${title} — transport`}>
          <button type="button" className="sp-btn" onClick={() => act('first')} data-at-rail={atStart || undefined} aria-label="First step">
            «
          </button>
          <button type="button" className="sp-btn" onClick={() => act('prev')} data-at-rail={atStart || undefined} aria-label="Previous step">
            ‹
          </button>
          <span className="sp-sep" aria-hidden="true">
            ·
          </span>
          <button
            type="button"
            className="sp-btn sp-btn-play"
            data-sp-toggle
            onClick={togglePlay}
            aria-pressed={playing}
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? 'pause' : 'play'}
          </button>
          <span className="sp-sep" aria-hidden="true">
            ·
          </span>
          <button type="button" className="sp-btn" onClick={() => act('next')} data-at-rail={atEnd || undefined} aria-label="Next step">
            ›
          </button>
          <button type="button" className="sp-btn" onClick={() => act('last')} data-at-rail={atEnd || undefined} aria-label="Last step">
            »
          </button>
        </div>
        <input
          className="sp-scrub"
          type="range"
          min={1}
          max={total}
          step={1}
          value={step + 1}
          onChange={(e) => {
            setPlaying(false);
            setStep(scrubToStep(Number(e.target.value), total));
          }}
          aria-label={`Scrub through ${title}`}
          aria-valuetext={`step ${step + 1} of ${total}`}
        />
        <span className="sp-count">{stepLabel(step, total)}</span>
      </div>

      {/* LOCKSTEP, caption leg — polite live region announces each beat. */}
      <div className="sp-caption" aria-live="polite">
        <p className="sp-sr">
          Step {step + 1} of {total}.
        </p>
        <div className="sp-caption-body" dangerouslySetInnerHTML={{ __html: current?.captionHtml ?? '' }} />
      </div>

      {/* LOCKSTEP, code leg — line highlight follows the step. */}
      {code && (
        <div className="sp-code">
          <div className="sp-code-head">
            <span className="sp-code-lang">{code.lang}</span>
          </div>
          <pre tabIndex={0} style={{ minHeight: `calc(${maxCodeLines * 1.5}em + 20px)` }}>
            <code>
              {code.lines.map((ln, i) => (
                <span
                  key={i}
                  className={i + 1 === code.line ? 'sp-code-line is-active' : 'sp-code-line'}
                >
                  {ln === '' ? ' ' : ln}
                </span>
              ))}
            </code>
          </pre>
        </div>
      )}
    </div>
  );
}
