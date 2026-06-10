/**
 * Global 4-way switcher state (design/03 §The 4-way switcher).
 *
 * `$tool` / `$lang` are persistent atoms with the DEFAULT codec — values are
 * PLAIN STRINGS in localStorage ('cc', not '"cc"'), which is exactly the raw
 * format the inline no-flash head script in Base.astro reads and writes.
 * @nanostores/persistent also re-syncs the atoms on cross-tab `storage`
 * events for free.
 *
 * A subscriber mirrors the atoms onto `<html data-tool data-lang>` (the CSS
 * in variants.css does all panel switching) and dispatches an `ads:pref`
 * CustomEvent so tab bars / terminals / quizzes can resync.
 */
import { persistentAtom } from '@nanostores/persistent';

export type Tool = 'cc' | 'cx';
export type Lang = 'py' | 'r';

export const TOOLS = ['cc', 'cx'] as const;
export const LANGS = ['py', 'r'] as const;

export const TOOL_LABELS: Record<Tool, string> = { cc: 'Claude Code', cx: 'Codex' };
export const LANG_LABELS: Record<Lang, string> = { py: 'Python', r: 'R' };

export const isTool = (v: unknown): v is Tool => v === 'cc' || v === 'cx';
export const isLang = (v: unknown): v is Lang => v === 'py' || v === 'r';

/** Keys are shared verbatim with the inline head script — do not rename. */
export const $tool = persistentAtom<Tool>('ads:tool', 'cc');
export const $lang = persistentAtom<Lang>('ads:lang', 'py');

export interface PrefDetail {
  tool: Tool;
  lang: Lang;
}

/** Current (sanitized) preference pair. */
export const getPrefs = (): PrefDetail => {
  const tool = $tool.get();
  const lang = $lang.get();
  return { tool: isTool(tool) ? tool : 'cc', lang: isLang(lang) ? lang : 'py' };
};

if (typeof document !== 'undefined') {
  const mirror = () => {
    const { tool, lang } = getPrefs();
    const el = document.documentElement;
    el.dataset.tool = tool;
    el.dataset.lang = lang;
    window.dispatchEvent(new CustomEvent<PrefDetail>('ads:pref', { detail: { tool, lang } }));
  };
  // subscribe() fires immediately, re-asserting whatever the inline head
  // script set pre-paint; later it fires on local set() AND on cross-tab
  // storage events (handled inside @nanostores/persistent).
  $tool.subscribe(mirror);
  $lang.subscribe(mirror);
}
