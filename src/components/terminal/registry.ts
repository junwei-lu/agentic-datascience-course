/**
 * registry.ts — free-type command registry (design/04 §Free-type registry).
 *
 * Packs (`src/content/scenarios/registry/*.yaml`) are ordered match rules →
 * static `output` or a `template` computed from the CURRENT derived fs
 * state, so `cat journal/2023-02-drift.md` works only after the step that
 * creates it. Pure: no timers, no DOM — the engine calls `evalRegistry`
 * for between-step interjections (which never consume an attempt,
 * docs/authoring.md §4) and for free-type mode (registry-only).
 *
 * Context: a `session` prompt understands session + shell + any packs
 * (the sim answers `ls` mid-session by design); a `shell` prompt
 * understands shell + any only — slash-command packs stay in-session.
 */
import { matchesRule, normalize, type AcceptRule } from './matcher';

export type RegistryContext = 'shell' | 'session' | 'any';
export type RegistryTemplate = 'filetree_ls' | 'cat_from_fs' | 'milestone_check';

export interface RegistryRule {
  match: AcceptRule;
  output?: string;
  template?: RegistryTemplate;
}

export interface RegistryPackData {
  id: string;
  context: RegistryContext;
  rules: RegistryRule[];
  /** Gentle unknown-command fallback (used in free-type mode). */
  fallback?: string;
}

/** A derived-fs view entry (folded by the engine). */
export interface FsView {
  path: string;
  note?: string;
  badge?: string;
}

export interface MilestoneStatus {
  /** Lowercase lesson code, e.g. "c2". */
  lesson: string;
  /** Steps successfully completed so far. */
  done: number;
  total: number;
}

export interface RegistryEnv {
  context: 'shell' | 'session';
  fs: FsView[];
  /** null in the scenario-less playground. */
  milestone: MilestoneStatus | null;
}

export const GENERIC_FALLBACK =
  'Command not in this simulation. Try: ls, cat <file>, pwd, make check-<lesson>.';

const packApplies = (pack: RegistryPackData, context: 'shell' | 'session'): boolean =>
  pack.context === 'any' || pack.context === context || pack.context === 'shell';
// 'shell' packs answer in-session too (the design promises `ls` between steps);
// 'session' packs never answer at the shell prompt.

/* ── templates ───────────────────────────────────────────────────────── */

const words = (input: string): string[] => normalize(input).split(' ');

/** `ls [-flags] [dir]` over the derived fs; dotfiles hidden unless `-a`. */
function filetreeLs(input: string, fs: FsView[]): string {
  const args = words(input).slice(1);
  const flags = args.filter((a) => a.startsWith('-')).join('');
  const showAll = flags.includes('a');
  const dirArg = args.find((a) => !a.startsWith('-'))?.replace(/\/+$/, '') ?? '';
  const prefix = dirArg ? `${dirArg}/` : '';

  if (dirArg && !fs.some((f) => f.path === dirArg || f.path.startsWith(prefix))) {
    return `ls: ${dirArg}: no such path in this simulation`;
  }
  const names = new Set<string>();
  for (const f of fs) {
    if (dirArg && !f.path.startsWith(prefix)) continue;
    const rest = dirArg ? f.path.slice(prefix.length) : f.path;
    if (!rest) continue;
    const head = rest.split('/')[0] ?? rest;
    if (!showAll && head.startsWith('.')) continue;
    names.add(rest.includes('/') ? `${head}/` : head);
  }
  return names.size === 0 ? '(empty)' : [...names].sort().join('  ');
}

/** `cat <path>` from the derived fs (contents are simulated stubs). */
function catFromFs(input: string, fs: FsView[]): string {
  const path = words(input)[1];
  if (!path) return 'cat: missing file operand';
  const file = fs.find((f) => f.path === path);
  if (!file) return `cat: ${path}: no such file in this simulation`;
  const badge = file.badge ? ` [${file.badge}]` : '';
  const body = file.note ?? '(contents not modeled in this simulation)';
  return `── ${file.path}${badge} ──\n${body}`;
}

/** `make check-<lesson>` — the current milestone's simulated verdict. */
function milestoneCheck(input: string, milestone: MilestoneStatus | null): string {
  const m = /check-([a-f]\d)/.exec(normalize(input).toLowerCase());
  const asked = m?.[1];
  if (!asked) return 'make: specify a target — try `make check-<lesson>`.';
  if (!milestone || milestone.lesson !== asked) {
    return `check-${asked}: no checks wired in this sandbox — open lesson ${asked.toUpperCase()}'s own gate.`;
  }
  if (milestone.done >= milestone.total) {
    return `check-${asked}: ✓ PASSED — all contracts hold. Milestone ${asked.toUpperCase()} advanced.`;
  }
  return (
    `check-${asked}: ✗ BLOCKED — ${milestone.done}/${milestone.total} milestone steps complete. ` +
    'Finish the run; the gate re-checks.'
  );
}

function applyTemplate(template: RegistryTemplate, input: string, env: RegistryEnv): string {
  switch (template) {
    case 'filetree_ls':
      return filetreeLs(input, env.fs);
    case 'cat_from_fs':
      return catFromFs(input, env.fs);
    case 'milestone_check':
      return milestoneCheck(input, env.milestone);
  }
}

/* ── evaluation ──────────────────────────────────────────────────────── */

/**
 * First matching rule across the packs (pack order, then rule order) wins.
 * Returns null when nothing matches — the engine then treats the input as
 * a step attempt (scenario mode) or falls back (free mode).
 */
export function evalRegistry(
  input: string,
  packs: RegistryPackData[],
  env: RegistryEnv,
): string | null {
  for (const pack of packs) {
    if (!packApplies(pack, env.context)) continue;
    for (const rule of pack.rules) {
      if (!matchesRule(input, rule.match)) continue;
      if (rule.template) return applyTemplate(rule.template, input, env);
      return rule.output ?? '';
    }
  }
  return null;
}

/** Free-type fallback: the first applicable pack that authored one. */
export function registryFallback(packs: RegistryPackData[], context: 'shell' | 'session'): string {
  for (const pack of packs) {
    if (packApplies(pack, context) && pack.fallback) return pack.fallback;
  }
  return GENERIC_FALLBACK;
}
