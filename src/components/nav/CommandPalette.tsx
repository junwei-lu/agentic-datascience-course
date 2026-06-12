/**
 * CommandPalette.tsx — the Cmd+K search-and-command island (design/03
 * §Navigation). Mounted ONCE in Base.astro (client:idle); opened by
 * Cmd/Ctrl+K or any `[data-palette-open]` button (the visible "Search ⌘K"
 * in the Base top strip — the keyboard-discoverable mobile path).
 *
 * Three result groups:
 *  - Pages    — static route list from the lessons/units collections,
 *               passed as props and fuzzy-filtered (palette-lib.ts);
 *  - Actions  — global switcher writes ($tool/$lang), the journal-derived
 *               "Resume where I left off", Field Journal, Playground;
 *  - Full text — the Pagefind JS API, lazy-imported on FIRST open from the
 *               built site's /pagefind/ (withBase + @vite-ignore). In dev
 *               there is no pagefind bundle (design/03 §Build): the import is
 *               skipped/try-caught and the group silently omitted — a
 *               one-line note explains, in dev only.
 *
 * Manual-side furniture (design/02): paper panel, double rules, mono
 * labels, 0 radius; the backdrop is a WARM UMBER alpha, never a dark/cool
 * scrim. Combobox ARIA: input[role=combobox] → listbox via aria-controls +
 * aria-activedescendant; arrow keys move, Enter runs, Escape closes, focus
 * is trapped while open and restored on close. Persists nothing.
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';

import { readJournal } from '../../lib/journal';
import { withBase } from '../../lib/paths';
import { applyPrefParams } from '../../lib/pref-url';
import { $lang, $tool, getPrefs, LANG_LABELS, TOOL_LABELS } from '../../lib/store';
import { rankPages, resumeTarget, fuzzyScore, type PageItem } from './palette-lib';
import './palette.css';

export type { PageItem } from './palette-lib';

export interface CommandPaletteProps {
  pages: PageItem[];
  /** import.meta.env.DEV at build — gates the "built site only" note. */
  dev: boolean;
}

/* ── Pagefind JS API (loaded lazily; types kept local) ───────────────── */

interface PagefindDoc {
  url: string;
  excerpt: string;
  meta?: { title?: string };
}

interface PagefindModule {
  options(opts: Record<string, unknown>): Promise<void>;
  init(): void;
  debouncedSearch(query: string): Promise<{ results: { data(): Promise<PagefindDoc> }[] } | null>;
}

interface FullTextHit {
  title: string;
  excerpt: string;
  href: string;
}

type ActionItem = { label: string; note?: string; run: () => void };

const OPT_ID = 'ads-cp-opt-';
const MIN_FULLTEXT_QUERY = 3;

export default function CommandPalette({ pages, dev }: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [fullText, setFullText] = useState<FullTextHit[]>([]);
  const [pagefindReady, setPagefindReady] = useState(false);
  const [tool, setTool] = useState<'cc' | 'cx'>('cc');
  const [lang, setLang] = useState<'py' | 'r'>('py');

  const inputRef = useRef<HTMLInputElement>(null);
  const pagefindRef = useRef<PagefindModule | 'pending' | 'failed' | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const openRef = useRef(false);
  openRef.current = open;

  /* follow the global atoms so the Switch actions label correctly */
  useEffect(() => {
    const sync = () => {
      const p = getPrefs();
      setTool(p.tool);
      setLang(p.lang);
    };
    sync();
    const offTool = $tool.listen(sync);
    const offLang = $lang.listen(sync);
    return () => {
      offTool();
      offLang();
    };
  }, []);

  /* ── open / close ────────────────────────────────────────────────── */

  const ensurePagefind = () => {
    if (pagefindRef.current !== null) return;
    if (dev) {
      // astro dev never has /pagefind (it is produced after astro build).
      pagefindRef.current = 'failed';
      return;
    }
    pagefindRef.current = 'pending';
    const url = withBase('/pagefind/pagefind.js');
    import(/* @vite-ignore */ url)
      .then(async (mod: PagefindModule) => {
        await mod.options({ baseUrl: withBase('/') });
        mod.init();
        pagefindRef.current = mod;
        setPagefindReady(true);
      })
      .catch(() => {
        pagefindRef.current = 'failed'; // group silently omitted
      });
  };

  const openPalette = () => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery('');
    setFullText([]);
    setActive(0);
    setOpen(true);
    ensurePagefind();
  };
  const openPaletteRef = useRef(openPalette);
  openPaletteRef.current = openPalette;

  const close = () => {
    setOpen(false);
    restoreFocusRef.current?.focus();
  };
  const closeRef = useRef(close);
  closeRef.current = close;

  /* global triggers: Cmd/Ctrl+K toggles; [data-palette-open] opens */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        // close() (not bare setOpen) so the toggle path restores focus
        // to the trigger like Escape/backdrop do
        if (openRef.current) closeRef.current();
        else openPaletteRef.current();
      }
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest('[data-palette-open]')) openPaletteRef.current();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClick);
    };
  }, []);

  /* while open: focus the input, lock body scroll */
  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  /* ── full-text search (≥3 chars, only once Pagefind has loaded) ────── */

  useEffect(() => {
    const pf = pagefindRef.current;
    if (!open || pf === null || pf === 'pending' || pf === 'failed') return;
    if (query.trim().length < MIN_FULLTEXT_QUERY) {
      setFullText([]);
      return;
    }
    let alive = true;
    pf.debouncedSearch(query)
      .then(async (res) => {
        if (res === null || !alive) return; // superseded by a newer keystroke
        const docs = await Promise.all(res.results.slice(0, 5).map((r) => r.data()));
        if (!alive) return;
        setFullText(
          docs.map((d) => ({ title: d.meta?.title ?? d.url, excerpt: d.excerpt, href: d.url })),
        );
      })
      .catch(() => {
        if (alive) setFullText([]);
      });
    return () => {
      alive = false;
    };
  }, [open, query, pagefindReady]);

  /* ── result groups ─────────────────────────────────────────────────── */

  const pageHits = useMemo(
    () => (open ? rankPages(pages, query, query.trim() === '' ? 12 : 8) : []),
    [open, pages, query],
  );

  const resume = useMemo(() => {
    if (!open) return null;
    const lessons = pages
      .filter((p) => p.kind === 'lesson' && typeof p.code === 'string')
      .map((p) => ({
        code: (p.code as string).toLowerCase(),
        title: p.title,
        href: p.href,
        scenarioIds: p.scenarioIds ?? [],
      }));
    return resumeTarget(readJournal(), lessons);
    // re-derived on every open — the palette persists nothing
  }, [open, pages]);

  const navigate = (href: string) => {
    window.location.assign(href);
  };

  const setPref = (axis: 'tool' | 'lang', value: 'cc' | 'cx' | 'py' | 'r') => {
    if (axis === 'tool') $tool.set(value as 'cc' | 'cx');
    else $lang.set(value as 'py' | 'r');
    const p = getPrefs();
    // same shareable-URL contract as scripts/tabs.ts
    history.replaceState(history.state, '', applyPrefParams(location.href, p.tool, p.lang));
  };

  const actionHits = useMemo<ActionItem[]>(() => {
    if (!open) return [];
    const otherTool = tool === 'cc' ? 'cx' : 'cc';
    const otherLang = lang === 'py' ? 'r' : 'py';
    const all: ActionItem[] = [
      {
        label: `Switch to ${TOOL_LABELS[otherTool]}`,
        note: 'agent',
        run: () => setPref('tool', otherTool),
      },
      {
        label: `Switch to ${LANG_LABELS[otherLang]}`,
        note: 'language',
        run: () => setPref('lang', otherLang),
      },
      {
        label: 'Resume where I left off',
        note: resume ? `${resume.code.toUpperCase()} — ${resume.title}` : 'no activity yet — opens the map',
        run: () => navigate(resume?.href ?? withBase('/map/')),
      },
      { label: 'Open the Field Journal', run: () => navigate(withBase('/journal/')) },
      { label: 'Open the Playground', run: () => navigate(withBase('/playground/')) },
    ];
    if (query.trim() === '') return all;
    return all.filter((a) => fuzzyScore(query, `${a.label} ${a.note ?? ''}`) > 0);
  }, [open, query, tool, lang, resume]);

  /* one flat option list for the combobox (ids index into it) */
  const options = useMemo(
    () => [
      ...pageHits.map((p) => ({ kind: 'page' as const, page: p })),
      ...actionHits.map((a) => ({ kind: 'action' as const, action: a })),
      ...fullText.map((h) => ({ kind: 'fulltext' as const, hit: h })),
    ],
    [pageHits, actionHits, fullText],
  );

  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, options.length - 1)));
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${OPT_ID}${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const runOption = (index: number) => {
    const opt = options[index];
    if (!opt) return;
    if (opt.kind === 'page') navigate(opt.page.href);
    else if (opt.kind === 'fulltext') navigate(opt.hit.href);
    else opt.action.run();
    close();
  };

  /* ── keyboard: combobox + Escape + focus trap ──────────────────────── */

  const onPanelKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (options.length > 0) setActive((a) => (a + 1) % options.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (options.length > 0) setActive((a) => (a - 1 + options.length) % options.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      runOption(active);
    } else if (e.key === 'Tab') {
      // The input is the dialog's only tab stop; trap focus on it.
      e.preventDefault();
      inputRef.current?.focus();
    }
  };

  if (!open) return null; // renders nothing closed — and nothing indexable ever

  /* group offsets into the flat option list */
  const actionsOffset = pageHits.length;
  const fullTextOffset = actionsOffset + actionHits.length;
  const activeId = options.length > 0 ? `${OPT_ID}${active}` : undefined;

  const option = (
    index: number,
    body: ReactNode,
    onRun: () => void,
    className = 'cp-option',
  ) => (
    <div
      key={index}
      id={`${OPT_ID}${index}`}
      role="option"
      aria-selected={index === active}
      className={className}
      data-active={index === active || undefined}
      onMouseEnter={() => setActive(index)}
      onMouseDown={(e) => e.preventDefault() /* keep focus on the input */}
      onClick={onRun}
    >
      {body}
    </div>
  );

  return (
    <div className="cp">
      <div className="cp-backdrop" onClick={close} />
      <div
        className="cp-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Search and commands"
        onKeyDown={onPanelKeyDown}
      >
        <div className="cp-inputrow">
          <span className="cp-glyph" aria-hidden="true">
            ⌕
          </span>
          <input
            ref={inputRef}
            className="cp-input"
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="ads-cp-listbox"
            aria-activedescendant={activeId}
            aria-autocomplete="list"
            aria-label="Search pages, actions, and lesson text"
            autoComplete="off"
            spellCheck={false}
            placeholder="Where to? Try a lesson code, a title, an action…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
          />
          <kbd className="cp-esc" aria-hidden="true">
            esc
          </kbd>
        </div>

        <div className="cp-listbox" role="listbox" id="ads-cp-listbox" aria-label="Results">
          {pageHits.length > 0 && (
            <div role="group" aria-labelledby="ads-cp-g-pages">
              <div className="cp-group-label" role="presentation" id="ads-cp-g-pages">
                Pages
              </div>
              {pageHits.map((p, i) =>
                option(
                  i,
                  <>
                    {p.code !== undefined && <span className="cp-chip">{p.code}</span>}
                    <span className="cp-title">{p.title}</span>
                    {p.kind === 'lesson' && (
                      <span className="cp-meta">
                        unit {p.unit} · {p.level}
                      </span>
                    )}
                  </>,
                  () => runOption(i),
                ),
              )}
            </div>
          )}

          {actionHits.length > 0 && (
            <div role="group" aria-labelledby="ads-cp-g-actions">
              <div className="cp-group-label" role="presentation" id="ads-cp-g-actions">
                Actions
              </div>
              {actionHits.map((a, i) =>
                option(
                  actionsOffset + i,
                  <>
                    <span className="cp-chip cp-chip-action" aria-hidden="true">
                      ▸
                    </span>
                    <span className="cp-title">{a.label}</span>
                    {a.note !== undefined && <span className="cp-meta">{a.note}</span>}
                  </>,
                  () => runOption(actionsOffset + i),
                ),
              )}
            </div>
          )}

          {fullText.length > 0 && (
            <div role="group" aria-labelledby="ads-cp-g-fulltext">
              <div className="cp-group-label" role="presentation" id="ads-cp-g-fulltext">
                Full text
              </div>
              {fullText.map((h, i) =>
                option(
                  fullTextOffset + i,
                  <span className="cp-ft">
                    <span className="cp-title">{h.title}</span>
                    {/* Pagefind excerpts carry <mark> highlights; the index is our own built HTML */}
                    <span className="cp-excerpt" dangerouslySetInnerHTML={{ __html: h.excerpt }} />
                  </span>,
                  () => runOption(fullTextOffset + i),
                  'cp-option cp-option-ft',
                ),
              )}
            </div>
          )}

          {options.length === 0 && (
            <p className="cp-empty">Nothing matches — try fewer letters.</p>
          )}
        </div>

        <div className="cp-sronly" role="status">
          {options.length} result{options.length === 1 ? '' : 's'}
        </div>

        <footer className="cp-foot">
          <span aria-hidden="true">↑↓ navigate · ↵ open · esc close</span>
          {dev && query.trim().length >= MIN_FULLTEXT_QUERY && (
            <span className="cp-devnote">full-text search available on the built site</span>
          )}
        </footer>
      </div>
    </div>
  );
}
