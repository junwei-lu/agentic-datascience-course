/**
 * registry.ts unit tests — ordered rules, per-context packs, and the
 * fs-derived templates (filetree_ls / cat_from_fs / milestone_check).
 */
import { describe, expect, it } from 'vitest';

import {
  evalRegistry,
  registryFallback,
  GENERIC_FALLBACK,
  type FsView,
  type RegistryEnv,
  type RegistryPackData,
} from './registry';

const fs: FsView[] = [
  { path: 'CLAUDE.md' },
  { path: '.claude/settings.json', note: 'no hooks yet' },
  { path: 'src/ingest.py' },
  { path: 'data/raw/yellow_2024-02.parquet' },
  { path: 'warehouse.duckdb', badge: '+3.5M rows' },
];

const core: RegistryPackData = {
  id: 'core',
  context: 'shell',
  rules: [
    { match: { regex: '^ls(\\s+-[a-zA-Z]+)*(\\s+\\S+)?$' }, template: 'filetree_ls' },
    { match: { regex: '^cat\\s+\\S+$' }, template: 'cat_from_fs' },
    { match: { regex: '^make check-[a-f]\\d$' }, template: 'milestone_check' },
    { match: { exact: 'pwd' }, output: '/home/lab/weather-mobility' },
  ],
  fallback: 'Command not in this simulation.',
};

const claude: RegistryPackData = {
  id: 'claude',
  context: 'session',
  rules: [
    { match: { exact: '/help' }, output: 'help text' },
    { match: { regex: '^/\\S+' }, output: 'unknown slash command' },
  ],
};

const env = (over: Partial<RegistryEnv> = {}): RegistryEnv => ({
  context: 'shell',
  fs,
  milestone: { lesson: 'c2', done: 2, total: 6 },
  ...over,
});

describe('contexts', () => {
  it('session packs never answer at the shell prompt', () => {
    expect(evalRegistry('/help', [core, claude], env({ context: 'shell' }))).toBeNull();
  });
  it('session prompts understand session AND shell packs (ls between steps)', () => {
    expect(evalRegistry('/help', [core, claude], env({ context: 'session' }))).toBe('help text');
    expect(evalRegistry('pwd', [core, claude], env({ context: 'session' }))).toBe(
      '/home/lab/weather-mobility',
    );
  });
  it('ordered rules: the slash catch-all fires only after specific rules', () => {
    expect(evalRegistry('/compactt', [claude], env({ context: 'session' }))).toBe(
      'unknown slash command',
    );
  });
});

describe('filetree_ls', () => {
  it('lists top-level entries from the derived fs, dotfiles hidden', () => {
    expect(evalRegistry('ls', [core], env())).toBe('CLAUDE.md  data/  src/  warehouse.duckdb');
  });
  it('shows dotfiles with -a', () => {
    expect(evalRegistry('ls -a', [core], env())).toContain('.claude/');
  });
  it('lists a subdirectory', () => {
    expect(evalRegistry('ls data/raw', [core], env())).toBe('yellow_2024-02.parquet');
  });
  it('reports unknown directories gently', () => {
    expect(evalRegistry('ls nope', [core], env())).toBe(
      'ls: nope: no such path in this simulation',
    );
  });
});

describe('cat_from_fs', () => {
  it('answers from the CURRENT derived fs, including notes and badges', () => {
    expect(evalRegistry('cat .claude/settings.json', [core], env())).toBe(
      '── .claude/settings.json ──\nno hooks yet',
    );
    expect(evalRegistry('cat warehouse.duckdb', [core], env())).toContain('[+3.5M rows]');
  });
  it('misses files that do not (yet) exist', () => {
    expect(evalRegistry('cat journal/2024-03-drift.md', [core], env())).toBe(
      'cat: journal/2024-03-drift.md: no such file in this simulation',
    );
  });
});

describe('milestone_check', () => {
  it('reports progress mid-run', () => {
    expect(evalRegistry('make check-c2', [core], env())).toContain('✗ BLOCKED — 2/6');
  });
  it('passes once every step has applied', () => {
    expect(
      evalRegistry('make check-c2', [core], env({ milestone: { lesson: 'c2', done: 6, total: 6 } })),
    ).toContain('✓ PASSED');
  });
  it('declines politely for other lessons', () => {
    expect(evalRegistry('make check-d4', [core], env())).toContain('no checks wired');
  });
  it('declines in the scenario-less playground', () => {
    expect(evalRegistry('make check-c2', [core], env({ milestone: null }))).toContain(
      'no checks wired',
    );
  });
});

describe('fallback', () => {
  it('uses the first applicable pack fallback', () => {
    expect(registryFallback([core, claude], 'shell')).toBe('Command not in this simulation.');
  });
  it('skips inapplicable packs and ends generic', () => {
    expect(registryFallback([claude], 'shell')).toBe(GENERIC_FALLBACK);
  });
});
