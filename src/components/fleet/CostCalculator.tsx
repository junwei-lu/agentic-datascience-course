/**
 * Token-cost calculator island (design/04 §Widget catalog #12: "fleet size ×
 * model tier × tokens/run → cost + wall-clock; preset = the 12-spec
 * manifest"). The D4 budget-first rule made tangible (syllabus §D4: fan-out
 * multiplies token costs; robustness is parallel, but one researcher
 * serializes it — the concurrency cap is the payoff).
 *
 * A live form: fleet size, model tier (cheap/frontier with EDITABLE $/Mtok),
 * tokens per run, seconds per run, concurrency cap → total cost + serial vs
 * concurrent wall-clock + speed-up. A preset button loads the manifest's spec
 * count as the fleet size. All math lives in cost.ts (tested); recompute is
 * synchronous on every change. Keyboard-operable native inputs; results in an
 * aria-live region so screen readers hear the recompute.
 */
import { useMemo, useState } from 'react';

import { computeCost, DEFAULT_TIERS, formatDuration, formatUsd, type Tier } from './cost';

export interface CostCalculatorProps {
  /** Spec count from the linked manifest — the "load the 12-spec manifest" preset. */
  presetFleetSize: number;
  presetLabel: string;
}

const num = (s: string): number => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};

export default function CostCalculator({ presetFleetSize, presetLabel }: CostCalculatorProps) {
  const [fleetSize, setFleetSize] = useState(presetFleetSize);
  const [tokensPerRun, setTokensPerRun] = useState(120_000);
  const [secondsPerRun, setSecondsPerRun] = useState(90);
  const [concurrency, setConcurrency] = useState(16);
  const [tierId, setTierId] = useState<string>(DEFAULT_TIERS[1].id);
  const [prices, setPrices] = useState<Record<string, number>>(
    Object.fromEntries(DEFAULT_TIERS.map((t) => [t.id, t.pricePerMtok])),
  );

  const tier: Tier =
    DEFAULT_TIERS.find((t) => t.id === tierId) ?? DEFAULT_TIERS[0];
  const pricePerMtok = prices[tier.id] ?? tier.pricePerMtok;

  const result = useMemo(
    () =>
      computeCost({ fleetSize, tokensPerRun, pricePerMtok, concurrency, secondsPerRun }),
    [fleetSize, tokensPerRun, pricePerMtok, concurrency, secondsPerRun],
  );

  const loadPreset = () => setFleetSize(presetFleetSize);
  const atPreset = fleetSize === presetFleetSize;

  return (
    <div className="cc-calc">
      <header className="cc-head">
        <span className="cc-label">Orchestration economics</span>
        <span className="cc-title">Token-cost calculator</span>
      </header>

      <div className="cc-body">
        <form className="cc-form" aria-label="Fleet cost inputs">
          <p className="cc-field">
            <label htmlFor="cc-fleet">Fleet size (runs)</label>
            <input
              id="cc-fleet"
              type="number"
              min={0}
              inputMode="numeric"
              value={fleetSize}
              onChange={(e) => setFleetSize(Math.max(0, Math.floor(num(e.target.value))))}
            />
          </p>

          <fieldset className="cc-tiers">
            <legend>Model tier ($/Mtok — editable)</legend>
            {DEFAULT_TIERS.map((t) => (
              <span className="cc-tier" key={t.id}>
                <input
                  type="radio"
                  id={`cc-tier-${t.id}`}
                  name="cc-tier"
                  checked={tierId === t.id}
                  onChange={() => setTierId(t.id)}
                />
                <label htmlFor={`cc-tier-${t.id}`}>{t.label}</label>
                <input
                  type="number"
                  className="cc-price"
                  aria-label={`${t.label} dollars per million tokens`}
                  min={0}
                  step="0.01"
                  value={prices[t.id]}
                  onChange={(e) =>
                    setPrices((p) => ({ ...p, [t.id]: Math.max(0, num(e.target.value)) }))
                  }
                />
              </span>
            ))}
          </fieldset>

          <p className="cc-field">
            <label htmlFor="cc-tokens">Tokens per run</label>
            <input
              id="cc-tokens"
              type="number"
              min={0}
              inputMode="numeric"
              value={tokensPerRun}
              onChange={(e) => setTokensPerRun(Math.max(0, Math.floor(num(e.target.value))))}
            />
          </p>

          <p className="cc-field">
            <label htmlFor="cc-secs">Seconds per run</label>
            <input
              id="cc-secs"
              type="number"
              min={0}
              inputMode="numeric"
              value={secondsPerRun}
              onChange={(e) => setSecondsPerRun(Math.max(0, num(e.target.value)))}
            />
          </p>

          <p className="cc-field">
            <label htmlFor="cc-conc">Concurrency cap</label>
            <input
              id="cc-conc"
              type="number"
              min={1}
              inputMode="numeric"
              value={concurrency}
              onChange={(e) => setConcurrency(Math.max(1, Math.floor(num(e.target.value))))}
            />
          </p>

          <button type="button" className="cc-preset" onClick={loadPreset} disabled={atPreset}>
            {atPreset ? `✓ at preset (${presetLabel})` : `Load the ${presetFleetSize}-spec manifest`}
          </button>
        </form>

        <output className="cc-out" aria-live="polite">
          <div className="cc-stat cc-stat-lead">
            <span className="cc-stat-label">Total cost</span>
            <span className="cc-stat-val">{formatUsd(result.totalCost)}</span>
            <span className="cc-stat-sub">
              {formatUsd(result.costPerRun)} / run · {result.totalTokens.toLocaleString('en-US')} tokens
            </span>
          </div>

          <div className="cc-clocks">
            <div className="cc-stat">
              <span className="cc-stat-label">Serial wall-clock</span>
              <span className="cc-stat-val">{formatDuration(result.serialSeconds)}</span>
              <span className="cc-stat-sub">one researcher, one run at a time</span>
            </div>
            <div className="cc-stat">
              <span className="cc-stat-label">Concurrent (cap {concurrency})</span>
              <span className="cc-stat-val">{formatDuration(result.concurrentSeconds)}</span>
              <span className="cc-stat-sub">
                {result.waves} {result.waves === 1 ? 'wave' : 'waves'} · {result.speedup.toFixed(1)}× faster
              </span>
            </div>
          </div>

          <p className="cc-note">
            Same dollars either way — fan-out buys <strong>wall-clock</strong>, not a discount.
            Budget the tokens first; the cap is how the fleet stays affordable and fast at once.
          </p>
        </output>
      </div>
    </div>
  );
}
