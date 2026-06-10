/**
 * FreeTerminal.tsx — the Playground's standalone free-type Field Terminal.
 *
 * A THIN wrapper over the free-type registry (design/04 §Free-type
 * registry): no scenario, no steps — every input is answered by
 * evalRegistry against a FIXED seeded fs (the C2 project tree) with
 * `milestone: null`, exactly the "scenario-less playground" contract
 * registry.ts documents. Typing `claude` / `codex` opens a simulated
 * session so the session-context packs (/help, /compact, …) are reachable;
 * `exit` returns to the shell prompt. The Terminal island has no clean
 * standalone free-mode entry (its chrome is built around scenario steps),
 * so this wrapper exists instead — it only CONSUMES registry.ts, matcher's
 * `normalize`, FsPanel, and the shared terminal.css classes; engine /
 * matcher / frames / Terminal internals are untouched.
 */
import { useEffect, useRef, useState } from 'react';

import { TOOL_LABELS, type Tool } from '../../lib/store';
import FsPanel from './FsPanel';
import { normalize } from './matcher';
import {
  evalRegistry,
  registryFallback,
  type FsView,
  type RegistryPackData,
} from './registry';

export interface FreeTerminalProps {
  /** All registry packs, shell-context packs first (first match wins). */
  packs: RegistryPackData[];
  /** Seeded project tree (the c2 fs_initial shape). */
  fs: FsView[];
  /** First line on the printout — what this sandbox answers. */
  intro: string;
}

type Entry =
  | { kind: 'input'; text: string; prompt: string; shell: boolean }
  | { kind: 'output'; text: string }
  | { kind: 'system'; text: string };

const PROMPT: Record<Tool, string> = { cc: 'claude ❯', cx: 'codex ❯' };
/** Pack id that carries each tool's in-session commands. */
const SESSION_PACK: Record<Tool, string> = { cc: 'claude', cx: 'codex' };
const EXIT_WORDS = ['exit', '/exit', 'quit', '/quit'];

export default function FreeTerminal({ packs, fs, intro }: FreeTerminalProps) {
  const [session, setSession] = useState<Tool | null>(null);
  const [entries, setEntries] = useState<Entry[]>([{ kind: 'system', text: intro }]);
  const [value, setValue] = useState('');
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  /** In-session pack order: the active tool's session pack answers first;
   *  the OTHER tool's session pack is excluded (a session is one tool). */
  const packsFor = (tool: Tool | null): RegistryPackData[] => {
    if (tool === null) return packs;
    const own = packs.find((p) => p.id === SESSION_PACK[tool]);
    const rest = packs.filter((p) => p.context !== 'session');
    return own ? [own, ...rest] : rest;
  };

  const submit = () => {
    const text = normalize(value);
    if (text === '') return;
    const next: Entry[] = [
      { kind: 'input', text, prompt: session ? PROMPT[session] : '$', shell: session === null },
    ];
    if (session === null && (text === 'claude' || text === 'codex')) {
      const tool: Tool = text === 'claude' ? 'cc' : 'cx';
      setSession(tool);
      next.push({
        kind: 'system',
        text: `${TOOL_LABELS[tool]} (simulated) — /help lists wired commands · exit returns to the shell.`,
      });
    } else if (session !== null && EXIT_WORDS.includes(text.toLowerCase())) {
      setSession(null);
      next.push({ kind: 'system', text: 'Session closed — back to the shell.' });
    } else {
      const context = session === null ? 'shell' : 'session';
      const enabled = packsFor(session);
      const out =
        evalRegistry(text, enabled, { context, fs, milestone: null }) ??
        registryFallback(enabled, context);
      next.push({ kind: 'output', text: out });
    }
    setEntries((e) => [...e, ...next]);
    setValue('');
  };

  return (
    <div className="ft" data-tool={session ?? 'cc'}>
      <header className="ft-header">
        <span className="ft-title">
          Field Terminal — <span className="ft-session">session: playground</span>
        </span>
        <span className="ft-chip">
          {session ? (
            <>
              <span aria-hidden="true">{session === 'cc' ? '✳' : '⬡'}</span>{' '}
              {TOOL_LABELS[session]}
            </>
          ) : (
            'free run · shell'
          )}
        </span>
      </header>

      <div className="ft-body">
        <div className="ft-paper">
          <div className="ft-gutter" aria-hidden="true" />
          <div className="ft-feed">
            <div
              className="ft-log"
              ref={logRef}
              tabIndex={0}
              role="log"
              aria-live="polite"
              aria-label="Terminal transcript"
            >
              {entries.map((entry, i) => {
                if (entry.kind === 'input') {
                  return (
                    <div key={i} className={`ft-line ${entry.shell ? 'ft-in-shell' : 'ft-in-session'}`}>
                      <span className="ft-prompt">{entry.prompt}</span>{' '}
                      <span className="ft-typedtext">{entry.text}</span>
                    </div>
                  );
                }
                if (entry.kind === 'system') {
                  return (
                    <div key={i} className="ft-frame ft-system">
                      {entry.text}
                    </div>
                  );
                }
                return (
                  <div key={i} className="ft-frame ft-registry-out">
                    {entry.text}
                  </div>
                );
              })}
            </div>

            <div className="ft-controls">
              <div className="ft-inputrow">
                <label
                  className="ft-prompt"
                  htmlFor="ft-free-input"
                  aria-label={session ? `Prompt to ${TOOL_LABELS[session]} (simulated)` : 'Shell command (simulated)'}
                >
                  {session ? PROMPT[session] : '$'}
                </label>
                <input
                  id="ft-free-input"
                  className="ft-input"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') submit();
                  }}
                />
                <button type="button" className="ft-run" onClick={submit}>
                  Send
                </button>
              </div>
            </div>
          </div>
          <div className="ft-gutter" aria-hidden="true" />
        </div>

        <FsPanel fs={fs} />
      </div>
    </div>
  );
}
