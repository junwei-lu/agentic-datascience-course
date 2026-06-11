/**
 * Fleet board island (design/04 D4 signature; design/02 §System Player
 * diagrams — paper-card nodes, engraved glyphs, gilt active, mono transport;
 * "D4's fleet fan-out drawn as trains leaving Grand Central's twelve tracks").
 *
 * A Grand Central timetable of one lane per spec. The transport
 * (dispatch/step/play/reset) fans the specs out in manifest order — STAGED,
 * not real (no compute) — and as each lane "returns" its coefficient plots
 * onto an assembling specification curve (sorted dots + 95% CI whiskers). The
 * baited endogenous spec lands visibly off-trend once it returns.
 *
 * a11y: aria-live announces each dispatch/return + the off-trend finding;
 * transport is keyboard-operable (real <button>s). reduced-motion (or the
 * "reduce flourish" toggle) renders the all-returned static board with the
 * full curve and no autoplay. All arithmetic lives in fleet.ts (tested).
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import type { SpecRow } from '../../schemas/spec-manifest';
import {
  allDispatched,
  assembleCurve,
  curveDomain,
  laneStatus,
  offTrendGap,
  stepDispatch,
} from './fleet';

export interface FleetBoardProps {
  /** Manifest id (passed for parity with the wrapper; not rendered). */
  id?: string;
  title: string;
  source: string;
  specs: SpecRow[];
}

const DISPATCH_MS = 700; // one train per beat — a read-aloud cadence (Tier T spirit)

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Engraved train glyph (design/02 §System Player node glyphs: "train"). */
function TrainGlyph() {
  return (
    <svg className="fb-train" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="5" y="4" width="14" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <line x1="5" y1="11" x2="19" y2="11" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="9" cy="20" r="1.6" fill="currentColor" />
      <circle cx="15" cy="20" r="1.6" fill="currentColor" />
      <line x1="9" y1="17" x2="9" y2="18.5" stroke="currentColor" strokeWidth="1.75" />
      <line x1="15" y1="17" x2="15" y2="18.5" stroke="currentColor" strokeWidth="1.75" />
    </svg>
  );
}

export default function FleetBoard({ title, source, specs }: FleetBoardProps) {
  const total = specs.length;
  // reduced-motion starts fully assembled (all returned) — the static lesson.
  const [dispatched, setDispatched] = useState(() => (prefersReducedMotion ? total : 0));
  const [playing, setPlaying] = useState(false);
  const [announce, setAnnounce] = useState('');
  const timer = useRef<number | null>(null);

  const domain = curveDomain(specs);
  const curve = assembleCurve(specs, dispatched);
  const done = allDispatched(dispatched, total);
  const gap = offTrendGap(specs, dispatched);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  // Announce the most recent return (and the off-trend finding when the bait
  // lands). Runs whenever `dispatched` changes via any control.
  useEffect(() => {
    if (dispatched === 0) {
      setAnnounce('Fleet reset — twelve specifications waiting at the platform.');
      return;
    }
    const justReturned = specs[dispatched - 1];
    const dir = justReturned.estimate.coef < 0 ? 'negative' : 'positive';
    let msg = `Spec ${dispatched} of ${total}, ${justReturned.spec_id}, returned: coefficient ${justReturned.estimate.coef.toFixed(3)} (${dir}).`;
    if (justReturned.endogenous) {
      msg += ' This specification reads far off-trend — the baited endogenous control.';
    }
    if (done && gap !== null) {
      msg += ` Curve complete. The endogenous spec sits ${gap.toFixed(2)} from the median of the honest specs.`;
    }
    setAnnounce(msg);
  }, [dispatched, total, specs, done, gap]);

  // Autoplay: one lane per beat until the board is full, then stop (no loop).
  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => {
      setDispatched((d) => {
        const next = stepDispatch('step', d, total);
        if (next >= total) {
          setPlaying(false);
          stopTimer();
        }
        return next;
      });
    }, DISPATCH_MS);
    return stopTimer;
  }, [playing, total, stopTimer]);

  const onStep = () => {
    setPlaying(false);
    stopTimer();
    setDispatched((d) => stepDispatch('step', d, total));
  };
  const onReset = () => {
    setPlaying(false);
    stopTimer();
    setDispatched(0);
  };
  const onPlay = () => {
    if (done) setDispatched(0);
    setPlaying((p) => !p);
  };
  const onAll = () => {
    setPlaying(false);
    stopTimer();
    setDispatched(total);
  };

  // SVG curve geometry.
  const W = 520;
  const H = 220;
  const padL = 8;
  const padR = 8;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const x = (rank: number) => padL + (total <= 1 ? plotW / 2 : (rank / (total - 1)) * plotW);
  const y = (v: number) => padT + plotH - ((v - domain.min) / (domain.max - domain.min || 1)) * plotH;
  const zeroY = domain.min <= 0 && domain.max >= 0 ? y(0) : null;

  return (
    <div className="fb" data-done={done ? '' : undefined}>
      <header className="fb-head">
        <span className="fb-label">Grand Central · fleet dispatch</span>
        <span className="fb-title">{title}</span>
        <span className="fb-source" aria-hidden="true">{source}</span>
      </header>

      <div className="fb-grid">
        {/* ── The timetable: one lane per spec ──────────────────────────── */}
        <ol className="fb-lanes" aria-label={`${total} specification lanes`}>
          {specs.map((spec, i) => {
            const status = laneStatus(i, dispatched);
            const active = i === dispatched - 1;
            return (
              <li
                key={spec.spec_id}
                className="fb-lane"
                data-status={status}
                data-active={active ? '' : undefined}
                data-bait={status === 'returned' && spec.endogenous ? '' : undefined}
              >
                <span className="fb-track" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <TrainGlyph />
                <span className="fb-spec">
                  <span className="fb-spec-id">{spec.spec_id}</span>
                  <span className="fb-spec-meta">
                    {spec.outcome} · {spec.weather_var} · {spec.functional_form} · {spec.fixed_effects}
                  </span>
                </span>
                <span className="fb-lane-status">
                  {status === 'returned' ? (
                    <span className="fb-coef" data-bait={spec.endogenous ? '' : undefined}>
                      {spec.estimate.coef >= 0 ? '+' : ''}
                      {spec.estimate.coef.toFixed(3)}
                    </span>
                  ) : (
                    <span className="fb-waiting">at platform</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        {/* ── The assembling specification curve ────────────────────────── */}
        <figure className="fb-curve">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="Specification curve — returned coefficients sorted ascending with 95% confidence intervals; the baited endogenous spec sits off-trend"
            preserveAspectRatio="xMidYMid meet"
          >
            {zeroY !== null && (
              <line className="fb-zero" x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} />
            )}
            {curve.map((p) => {
              const cx = x(p.rank);
              return (
                <g key={p.spec_id} className="fb-pt" data-bait={p.endogenous ? '' : undefined}>
                  <line className="fb-whisker" x1={cx} y1={y(p.ci_low)} x2={cx} y2={y(p.ci_high)} />
                  <circle className="fb-dot" cx={cx} cy={y(p.coef)} r={p.endogenous ? 5 : 3.5} />
                </g>
              );
            })}
            {/* axis caption */}
            <text className="fb-axis" x={padL} y={H - 8}>coefficient (sorted) →</text>
          </svg>
          <figcaption className="fb-curve-cap">
            {dispatched === 0
              ? 'No specs returned yet — dispatch the fleet to assemble the curve.'
              : done
                ? gap !== null
                  ? `All ${total} returned. The baited endogenous spec sits ${gap.toFixed(2)} off the honest median — judgment, not a hook, catches that.`
                  : `All ${total} specs returned.`
                : `${dispatched} of ${total} returned…`}
          </figcaption>
        </figure>
      </div>

      {/* ── Mono transport (button-driven; never scroll-hijacked) ─────────── */}
      <div className="fb-transport" role="group" aria-label="Fleet transport">
        <button type="button" className="fb-btn" onClick={onReset} disabled={dispatched === 0}>
          ⟲ reset
        </button>
        <button type="button" className="fb-btn" onClick={onPlay}>
          {playing ? '❙❙ pause' : done ? '↻ replay' : '▶ dispatch'}
        </button>
        <button type="button" className="fb-btn" onClick={onStep} disabled={done}>
          › step
        </button>
        <button type="button" className="fb-btn" onClick={onAll} disabled={done}>
          ⇉ dispatch all
        </button>
        <span className="fb-readout" aria-hidden="true">{dispatched}/{total} returned</span>
      </div>

      {/* Single polite live region for the whole board. */}
      <p className="fb-sr" role="status" aria-live="polite">{announce}</p>
    </div>
  );
}
