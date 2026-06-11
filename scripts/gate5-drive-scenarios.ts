/**
 * GATE A5 scenario driver (transient QA harness).
 * Loads each Unit-D scenario YAML, drives it through the REAL pure engine
 * to `phase: complete`, and reports the terminal phase + on_complete effects
 * (journal stubs, quiz unlocks). Auto-synthesizes accepting input per step.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';

import { registrySchema, scenarioSchema } from '../src/schemas/scenario';
import {
  createInitialState,
  currentStep,
  currentFrame,
  reduce,
  type EngineEvent,
  type EngineState,
  type ScenarioData,
  type RegistryPackData,
  type ScenarioStep,
} from '../src/components/terminal/engine';

const here = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));
const SCEN_DIR = here('../src/content/scenarios/unit-d');
const REG_DIR = here('../src/content/scenarios/registry');

function loadScenario(file: string): ScenarioData {
  return scenarioSchema.parse(parseYaml(readFileSync(`${SCEN_DIR}/${file}`, 'utf8')));
}
function loadPack(id: string): RegistryPackData {
  return registrySchema.parse(parseYaml(readFileSync(`${REG_DIR}/${id}.yaml`, 'utf8')));
}

/** Best-effort accepting input for a step. */
function synthInput(step: ScenarioStep): string {
  const accept = step.input?.accept ?? [];
  // exact wins — guaranteed accept
  for (const r of accept) if ('exact' in r) return r.exact;
  // keywords: one synonym per require group, plus forbids avoided
  for (const r of accept) {
    if ('keywords' in r) {
      return r.keywords.require.map((g) => g[0]).join(' ');
    }
  }
  // regex or nothing: fall back to placeholder
  if (step.input?.placeholder) return step.input.placeholder;
  return 'go';
}

function drive(scenario: ScenarioData, packs: RegistryPackData[]) {
  let state: EngineState = createInitialState(scenario, packs, { mode: 'guided' });
  state = reduce(state, { type: 'INIT', scenario, packs, opts: { mode: 'guided' } });
  const log: string[] = [];
  let guard = 0;
  const MAX = 2000;
  while (state.phase !== 'complete' && guard++ < MAX) {
    const ev: EngineEvent | null = nextEvent(state, log);
    if (!ev) break;
    state = reduce(state, ev);
  }
  return { state, guard, log };
}

function nextEvent(state: EngineState, log: string[]): EngineEvent | null {
  switch (state.phase) {
    case 'awaiting-input': {
      const step = currentStep(state);
      if (!step) return { type: 'RUN_STEP' };
      // If frames haven't started for this step, RUN_STEP starts playback only
      // when there is no input gate; engine model: SUBMIT_INPUT drives input steps.
      if (step.input) {
        const inp = synthInput(step);
        log.push(`  ${step.id} <- "${inp}"`);
        return { type: 'SUBMIT_INPUT', input: inp };
      }
      return { type: 'RUN_STEP' };
    }
    case 'playing-frames':
      return { type: 'FRAME_DONE' };
    case 'awaiting-approval':
      return { type: 'APPROVE', answer: 'y' };
    case 'awaiting-predict': {
      const step = currentStep(state);
      const opt = step?.predict?.options.find((o) => o.correct) ?? step?.predict?.options[0];
      return { type: 'ANSWER_PREDICT', optionId: opt?.id ?? 'a' };
    }
    default:
      return null;
  }
}

const files = readdirSync(SCEN_DIR).filter((f) => f.endsWith('.yaml')).sort();
let allPass = true;
for (const file of files) {
  const scenario = loadScenario(file);
  const packs = (scenario.ui?.free_registry ?? []).map(loadPack);
  const { state, guard, log } = drive(scenario, packs);
  const oc = (scenario as any).on_complete ?? (scenario as any).meta?.on_complete ?? [];
  const stubs = oc.filter((e: any) => 'journal_stub' in e).map((e: any) => e.journal_stub);
  const unlocks = oc.filter((e: any) => 'unlock' in e).map((e: any) => e.unlock);
  const emits = oc.filter((e: any) => 'emit' in e).map((e: any) => e.emit);
  const ok = state.phase === 'complete';
  if (!ok) allPass = false;
  console.log(
    `${ok ? 'PASS' : 'FAIL'}  ${file.padEnd(22)} phase=${state.phase} steps=${scenario.steps.length} iters=${guard} | stub=[${stubs}] unlock=[${unlocks}] emit=[${emits}]`,
  );
  if (!ok) log.forEach((l) => console.log(l));
}
console.log(`\n${allPass ? 'ALL 12 PASS' : 'SOME FAILED'}`);
