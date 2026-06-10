/**
 * golden-playthrough.ts — the tsim/v1 CONFORMANCE script for the golden
 * scenario c2-hook-drift-cc (design/04 §The golden scenario). Test-side
 * scaffolding only: imported by golden.test.ts and by the fixture
 * regeneration one-liner — never by the island.
 *
 * The script exercises every engine surface on the real YAML: exact +
 * keyword matching, a registry interjection (ls / cat-before-create), a
 * miss, one hint, an approval refusal with detour-and-rejoin, both
 * approvals, the predict frame, a mid-run and post-completion
 * `make check-c2`, and full completion.
 *
 * Regenerate the fixture after a DELIBERATE format change with:
 *   pnpm tsx -e "import('./src/components/terminal/golden-playthrough.ts')
 *     .then(m => console.log(m.runGolden().text))" > \
 *     src/components/terminal/__fixtures__/c2-hook-drift-cc.transcript.txt
 * …then re-review the diff like content, not like a snapshot.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { parse as parseYaml } from 'yaml';

import { registrySchema, scenarioSchema } from '../../schemas/scenario';
import {
  createInitialState,
  reduce,
  transcriptToText,
  type EngineEvent,
  type EngineState,
  type RegistryPackData,
  type ScenarioData,
} from './engine';

const here = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export function loadGoldenScenario(): ScenarioData {
  const raw = parseYaml(
    readFileSync(here('../../content/scenarios/unit-c/c2-hook-drift-cc.yaml'), 'utf8'),
  ) as unknown;
  return scenarioSchema.parse(raw);
}

export function loadPacks(ids: string[]): RegistryPackData[] {
  return ids.map((id) =>
    registrySchema.parse(
      parseYaml(readFileSync(here(`../../content/scenarios/registry/${id}.yaml`), 'utf8')),
    ),
  );
}

/** The scripted event sequence (frame playback is pumped by the runner). */
export const GOLDEN_SCRIPT: EngineEvent[] = [
  // launch — exact match
  { type: 'SUBMIT_INPUT', input: 'claude' },
  // registry interjection from the derived fs (never consumes an attempt)
  { type: 'SUBMIT_INPUT', input: 'ls' },
  // a genuine miss (attempt + gentle note), then one hint
  { type: 'SUBMIT_INPUT', input: 'tell me a joke' },
  { type: 'REQUEST_HINT' },
  // ingest-march — keyword CNF (step id frozen; the month is 2023-02, the
  // real TLC drift boundary — issue #21)
  { type: 'SUBMIT_INPUT', input: 'Ingest data/raw/yellow_2023-02.parquet into trips_raw' },
  // null-audit
  { type: 'SUBMIT_INPUT', input: 'What fraction of airport_fee is null in February vs January?' },
  // add-hook — refuse first (detour + rejoin), then approve
  {
    type: 'SUBMIT_INPUT',
    input:
      'Add a PostToolUse hook running scripts/validate_contracts.py after warehouse writes; block on failure',
  },
  { type: 'APPROVE', answer: 'n' },
  {
    type: 'SUBMIT_INPUT',
    input:
      'Add a PostToolUse hook running scripts/validate_contracts.py after warehouse writes; block on failure',
  },
  { type: 'APPROVE', answer: 'y' },
  // the journal file does not exist yet — cat answers from the derived fs
  { type: 'SUBMIT_INPUT', input: 'cat journal/2023-02-drift.md' },
  // rerun-march — predict (correct), then approve the rename-map edit
  { type: 'SUBMIT_INPUT', input: 'Re-run the February ingestion' },
  { type: 'ANSWER_PREDICT', optionId: 'b' },
  { type: 'APPROVE', answer: 'y' },
  // mid-run milestone check: 5/6 steps applied → BLOCKED
  { type: 'SUBMIT_INPUT', input: 'make check-c2' },
  // journal — completes the scenario
  { type: 'SUBMIT_INPUT', input: 'Write the incident up in journal/2023-02-drift.md' },
  // the printout stays live: the gate now passes
  { type: 'SUBMIT_INPUT', input: 'make check-c2' },
];

/** Pump playback: FRAME_DONE per frame (timed) or one SKIP_TYPING (flush). */
function settle(s: EngineState, useSkip: boolean): EngineState {
  let guard = 0;
  while (s.phase === 'playing-frames' && guard++ < 500) {
    s = reduce(s, useSkip ? { type: 'SKIP_TYPING' } : { type: 'FRAME_DONE' });
  }
  if (guard >= 500) throw new Error('golden playthrough did not settle');
  return s;
}

export function runGolden(
  useSkip = false,
  lang: 'py' | 'r' = 'py',
): { state: EngineState; text: string } {
  const scenario = loadGoldenScenario();
  const packs = loadPacks(scenario.ui.free_registry);
  let s = createInitialState(scenario, packs, { mode: 'typed', lang });
  for (const event of GOLDEN_SCRIPT) {
    s = settle(reduce(s, event), useSkip);
  }
  return { state: s, text: transcriptToText(s) };
}
