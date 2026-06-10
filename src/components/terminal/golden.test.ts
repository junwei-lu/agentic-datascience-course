/**
 * GOLDEN PLAYTHROUGH — the tsim/v1 conformance test.
 *
 * Runs the committed event script (golden-playthrough.ts) against the REAL
 * c2-hook-drift-cc YAML through the pure engine and asserts the final
 * transcript equals the committed fixture byte-for-byte, in both timed
 * (FRAME_DONE) and flushed (SKIP_TYPING) playback. If this test breaks,
 * either the engine semantics changed (PM decision + contract bump) or the
 * golden scenario YAML drifted (content review) — never "just update it".
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { deriveFs } from './engine';
import { runGolden } from './golden-playthrough';

const fixture = readFileSync(
  fileURLToPath(new URL('./__fixtures__/c2-hook-drift-cc.transcript.txt', import.meta.url)),
  'utf8',
).replace(/\n$/, '');

describe('golden playthrough: c2-hook-drift-cc', () => {
  it('timed playback reproduces the committed transcript fixture', () => {
    const { state, text } = runGolden(false);
    expect(text).toBe(fixture);

    // The run actually finished, with the side-effect handshake pending.
    expect(state.phase).toBe('complete');
    expect(state.pendingCompletion).toBe(true);

    // fs effects landed exactly once each, in step order.
    expect(state.appliedFsSteps).toEqual([
      'launch',
      'ingest-march',
      'null-audit',
      'add-hook',
      'rerun-march',
      'journal',
    ]);
    const fs = deriveFs(state);
    expect(fs.find((f) => f.path === 'journal/2024-03-drift.md')).toBeDefined();
    expect(fs.find((f) => f.path === '.claude/settings.json')?.badge).toBe('hooks');
    expect(fs.find((f) => f.path === 'warehouse.duckdb')?.badge).toBe('+3.5M rows');

    // The script's bookkeeping: one miss, one hint, one correct predict.
    expect(state.attempts['ingest-march']).toBe(1);
    expect(state.hintsUsed).toBe(1);
    expect(state.predictions['rerun-march']).toEqual({ optionId: 'b', correct: true });
  });

  it('flushed playback (SKIP_TYPING) is transcript-identical', () => {
    const timed = runGolden(false);
    const flushed = runGolden(true);
    expect(flushed.text).toBe(timed.text);
    expect(flushed.state.appliedFsSteps).toEqual(timed.state.appliedFsSteps);
  });

  it('R mode overrides only the lang_sensitive frames', () => {
    const py = runGolden(false, 'py');
    const r = runGolden(false, 'r');
    expect(r.text).toContain('Rscript');
    expect(r.text).toContain('R/standardize.R');
    // Non-sensitive frames are untouched; py never shows the R dialect.
    expect(r.text).toContain('PostToolUse:Bash → validate_contracts.py');
    expect(py.text).not.toContain('Rscript');
  });
});
