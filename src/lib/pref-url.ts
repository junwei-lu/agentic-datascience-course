/**
 * Pure URL helper for the switcher: mirror the current tool/lang preferences
 * onto `?tool=`/`?lang=` so every view is shareable as a deep link
 * (`…/units/c/c2/?tool=cx&lang=r`). Used with history.replaceState by
 * scripts/tabs.ts; kept pure (and absolute-URL-free) for unit testing.
 */
export function applyPrefParams(href: string, tool: string, lang: string): string {
  const url = new URL(href, 'http://local.invalid');
  url.searchParams.set('tool', tool);
  url.searchParams.set('lang', lang);
  return url.pathname + url.search + url.hash;
}
