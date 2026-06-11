/**
 * Pure helpers for DiffExplorer.astro, kept side-effect-free for unit
 * testing (lines.test.ts) — the component itself is build-time only.
 */
import type { DivergenceRegion } from '../../schemas/diff';

/**
 * Split rendered slot HTML into transcript lines: each TOP-LEVEL element is
 * one line (the slot contract — see DiffExplorer.astro header). Implemented
 * as a small depth counter so nested markup (em, code, a, …) stays inside
 * its line; bare top-level text between elements is ignored (MDX wraps
 * prose in <p> anyway). Void elements (<br>, <img>, …) and self-closing
 * tags do not change depth.
 */
const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);

export function splitTopLevel(html: string): string[] {
  const lines: string[] = [];
  const tag = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let depth = 0;
  let start = -1;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(html)) !== null) {
    const isClose = m[0].startsWith('</');
    const name = (m[1] as string).toLowerCase();
    const selfClosing = m[0].endsWith('/>') || VOID_TAGS.has(name);
    if (isClose) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        lines.push(html.slice(start, m.index + m[0].length));
        start = -1;
      }
    } else if (selfClosing) {
      if (depth === 0) lines.push(m[0]);
    } else {
      if (depth === 0) start = m.index;
      depth += 1;
    }
  }
  return lines.map((l) => l.trim()).filter((l) => l.length > 0);
}

/** Per-line divergence lookup: line number (1-based) → region index (1-based). */
export function regionByLine(
  side: 'a' | 'b',
  total: number,
  divergence: DivergenceRegion[],
): (number | undefined)[] {
  const map = new Array<number | undefined>(total + 1);
  divergence.forEach((d, i) => {
    const r = d[side];
    if (!r) return;
    const [from, to] = r;
    for (let n = from; n <= Math.min(to, total); n++) {
      if (map[n] === undefined) map[n] = i + 1;
    }
  });
  return map;
}

/** Deterministic uid suffix for slot-path instances (no Math.random in builds). */
let instances = 0;
export const nextInstance = (): number => ++instances;

/** First divergent line number of a side (the jump-link target), or undefined. */
export function firstDivergentLine(
  side: 'a' | 'b',
  divergence: DivergenceRegion[],
): number | undefined {
  let first: number | undefined;
  for (const d of divergence) {
    const r = d[side];
    if (r && (first === undefined || r[0] < first)) first = r[0];
  }
  return first;
}
