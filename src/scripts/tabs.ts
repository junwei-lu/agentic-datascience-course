/**
 * The ONE delegated listener behind every tab bar on the site (~1KB min+gz;
 * design/03 §The 4-way switcher). Instrument-Plate radiogroup rows and
 * per-Mechanics tab bars are the same mechanism: any `[data-tabbar="tool"]`
 * or `[data-tabbar="lang"]` bar full of `[data-value]` buttons.
 *
 * Clicking (or arrow-keying — selection follows focus, per the APG tabs and
 * radio-group patterns) writes the GLOBAL atom, so the whole site follows;
 * variants.css does the actual panel switching off <html data-tool data-lang>.
 * Only panels ever display-switch — never the bars themselves.
 *
 * Loaded site-wide from Base.astro; pages with zero islands ship only this.
 */
import {
  $lang,
  $tool,
  LANG_LABELS,
  TOOL_LABELS,
  getPrefs,
  isLang,
  isTool,
  type PrefDetail,
} from '../lib/store';
import { applyPrefParams } from '../lib/pref-url';

type Axis = 'tool' | 'lang';

const tabsOf = (bar: HTMLElement): HTMLElement[] =>
  Array.from(bar.querySelectorAll<HTMLElement>('[data-value]'));

/* ── aria-live announcements ─────────────────────────────────────────── */

let live: HTMLElement | undefined;

/** The live region must exist (empty) before the first announcement —
 *  screen readers only monitor regions present at load time. */
function ensureLiveRegion(): HTMLElement {
  if (!live) {
    live = document.createElement('div');
    live.setAttribute('aria-live', 'polite');
    live.className = 'sr-only-announcer';
    document.body.appendChild(live);
  }
  return live;
}

function announce({ tool, lang }: PrefDetail): void {
  ensureLiveRegion().textContent = `Showing ${TOOL_LABELS[tool]} with ${LANG_LABELS[lang]}`;
}

/* ── bar state sync (aria-selected / aria-checked + roving tabindex) ──── */

function syncBars(prefs: PrefDetail = getPrefs()): void {
  for (const bar of document.querySelectorAll<HTMLElement>('[data-tabbar]')) {
    const current = bar.dataset.tabbar === 'lang' ? prefs.lang : prefs.tool;
    const stateAttr = bar.getAttribute('role') === 'tablist' ? 'aria-selected' : 'aria-checked';
    for (const tab of tabsOf(bar)) {
      const selected = tab.dataset.value === current;
      tab.setAttribute(stateAttr, String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
  }
}

/* ── tab ↔ panel ARIA wiring for ToolTabs instances ──────────────────── */

let uid = 0;

function wirePanels(): void {
  const roots = document.querySelectorAll<HTMLElement>('[data-tooltabs]');
  // Multiple ToolTabs on one page would otherwise share accessible names
  // ("Agent" tablists, "Claude Code"/"Codex" panels) and trip axe's
  // landmark-unique rule. When there is more than one, stamp each instance
  // with a 1-based ordinal so every tablist and tabpanel name is unique.
  const multi = roots.length > 1;
  let instance = 0;
  for (const root of roots) {
    const bar = root.querySelector<HTMLElement>('[data-tabbar]');
    if (!bar || bar.dataset.wired) continue;
    bar.dataset.wired = 'true';
    instance += 1;
    const suffix = multi ? ` (${instance})` : '';
    if (suffix) {
      const base = bar.getAttribute('aria-label') ?? 'Agent';
      bar.setAttribute('aria-label', `${base}${suffix}`);
    }
    for (const tab of tabsOf(bar)) {
      const panel = root.querySelector<HTMLElement>(`:scope [data-vt="${tab.dataset.value}"]`);
      if (!panel) continue;
      uid += 1;
      if (!tab.id) tab.id = `ads-tab-${uid}`;
      if (!panel.id) panel.id = `ads-panel-${uid}`;
      tab.setAttribute('aria-controls', panel.id);
      if (suffix) {
        // labelledby would resolve to the tab text alone (duplicated across
        // instances); a unique aria-label disambiguates the panel. Don't set
        // both — aria-labelledby wins, so it must be removed here.
        panel.setAttribute('aria-label', `${tab.textContent?.trim() ?? ''}${suffix}`);
        panel.removeAttribute('aria-labelledby');
      } else {
        panel.setAttribute('aria-labelledby', tab.id);
      }
    }
  }
}

/* ── writes: global atom + shareable URL ─────────────────────────────── */

function setPref(axis: Axis, value: string | undefined): void {
  if (axis === 'tool' && isTool(value) && value !== $tool.get()) $tool.set(value);
  if (axis === 'lang' && isLang(value) && value !== $lang.get()) $lang.set(value);
  const { tool, lang } = getPrefs();
  history.replaceState(history.state, '', applyPrefParams(location.href, tool, lang));
}

/* ── delegated events ────────────────────────────────────────────────── */

document.addEventListener('click', (e) => {
  const tab = (e.target as Element | null)?.closest<HTMLElement>('[data-tabbar] [data-value]');
  if (!tab) return;
  const bar = tab.closest<HTMLElement>('[data-tabbar]');
  if (bar) setPref(bar.dataset.tabbar as Axis, tab.dataset.value);
});

document.addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
  const tab = (e.target as Element | null)?.closest<HTMLElement>('[data-tabbar] [data-value]');
  if (!tab) return;
  const bar = tab.closest<HTMLElement>('[data-tabbar]');
  if (!bar) return;
  const tabs = tabsOf(bar);
  let i = tabs.indexOf(tab);
  if (e.key === 'Home') i = 0;
  else if (e.key === 'End') i = tabs.length - 1;
  else i = (i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + tabs.length) % tabs.length;
  e.preventDefault();
  tabs[i]?.focus();
  setPref(bar.dataset.tabbar as Axis, tabs[i]?.dataset.value);
});

/* ── resync on any preference change (local set OR cross-tab storage) ── */

window.addEventListener('ads:pref', (e) => {
  const detail = (e as CustomEvent<PrefDetail>).detail;
  syncBars(detail);
  announce(detail);
});

wirePanels();
syncBars();
ensureLiveRegion(); // present-but-empty at load so SRs monitor it
