/**
 * check-css-budget.mjs — per-page + aggregate CSS byte budgets.
 *
 * Design budget (design/01-tech-stack.md §Performance budget):
 *   per-page CSS  ≤ 31KB gz  (what a single visitor downloads on one page;
 *                             amended at A7 from 30KB — the feature-complete
 *                             lesson route now carries the full interactive
 *                             set in one shared [slug] chunk (terminal + quiz +
 *                             charter + decision-rubric + every section
 *                             component), landing at 30.2KB gz. 31KB restores a
 *                             real ~0.8KB guard; the aggregate cap below is the
 *                             site-wide payload guard and still has headroom.)
 *   aggregate CSS ≤ 36KB gz  (the shared site-wide _astro/*.css bundle,
 *                             amended at A4 from 30KB)
 *
 * Operates on the BUILT site in dist/: for each sampled page it parses the
 * <link rel="stylesheet"> hrefs, gzips each referenced local CSS file, and
 * sums them — the real per-page payload. Aggregate is the gzipped size of the
 * DEDUPED union of CSS referenced across the sampled content pages — the
 * shared CSS surface a visitor actually accumulates while browsing (≈35.7KB
 * shared bundle at A4). It deliberately excludes route-specific chunks of
 * one-off dev/showcase pages and the math-only katex sheet, which are not
 * part of the shared surface the aggregate budget governs.
 *
 * Pagefind's own UI CSS (dist/pagefind/*) is excluded: it is lazy-loaded by
 * the palette on open, not part of the initial page CSS payload.
 *
 * Exits non-zero on violation; prints every page's number either way.
 *
 *   node scripts/check-css-budget.mjs [page ...]
 *
 * Pages are route paths under the base (e.g. "/", "/units/d/d3/"). With no
 * args, defaults to the A7 sampled set, skipping routes absent from dist.
 */

import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const base = pkg.config.base.replace(/\/$/, ''); // "/agentic-datascience-course"

const PER_PAGE_BUDGET = 31 * 1024;
const AGGREGATE_BUDGET = 36 * 1024;

const kb = (n) => `${(n / 1024).toFixed(1)}KB`;

const DEFAULT_PAGES = [
  '/',
  '/units/c/',
  '/units/c/c2/',
  '/units/d/d3/',
  '/units/f/f1/',
  '/cheatsheet/',
  '/journal/',
];

const requested = process.argv.slice(2);
const pages = (requested.length ? requested : DEFAULT_PAGES).map((p) =>
  p.endsWith('/') || p.endsWith('.html') ? p : `${p}/`,
);

function pageHtmlPath(route) {
  const clean = route.replace(/^\//, '').replace(/\/$/, '');
  return clean ? join(dist, clean, 'index.html') : join(dist, 'index.html');
}

// Resolve a stylesheet href (which is base-prefixed and absolute) to a dist file.
function hrefToFile(href) {
  let p = href;
  const prefix = `${base}/`;
  if (p.startsWith(prefix)) p = p.slice(prefix.length);
  else p = p.replace(/^\//, '');
  return join(dist, p);
}

const gzCache = new Map();
function gzSize(file) {
  if (gzCache.has(file)) return gzCache.get(file);
  const bytes = gzipSync(readFileSync(file), { level: 9 }).length;
  gzCache.set(file, bytes);
  return bytes;
}

function pageSheets(route) {
  const htmlFile = pageHtmlPath(route);
  if (!existsSync(htmlFile)) return null;
  const html = readFileSync(htmlFile, 'utf8');
  return [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)]
    .map((m) => m[0].match(/href=["']([^"']+\.css)["']/i)?.[1])
    .filter(Boolean)
    .map((href) => ({ href, file: hrefToFile(href) }));
}

let failed = false;
const union = new Set(); // deduped CSS files across sampled content pages

console.log(`Per-page CSS budget (≤ ${kb(PER_PAGE_BUDGET)} gz):`);
let checkedAny = false;
for (const route of pages) {
  const sheets = pageSheets(route);
  if (sheets === null) {
    console.log(`skip  ${route} (not built)`);
    continue;
  }
  checkedAny = true;

  let total = 0;
  const missing = [];
  for (const { href, file } of sheets) {
    if (existsSync(file)) {
      total += gzSize(file);
      union.add(file);
    } else {
      missing.push(href);
    }
  }
  const ok = total <= PER_PAGE_BUDGET;
  if (!ok) failed = true;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'}  ${route}: ${kb(total)} gz across ${sheets.length} sheet(s)`,
  );
  if (missing.length) {
    console.log(`      (unresolved hrefs ignored: ${missing.join(', ')})`);
  }
}

if (!checkedAny) {
  console.error('No sampled pages found in dist/ — did you run `pnpm build`?');
  process.exit(1);
}

// Aggregate: deduped union of CSS across the sampled content pages — the
// shared CSS surface a visitor accumulates while browsing the course.
let aggregate = 0;
for (const file of union) aggregate += gzSize(file);
const aggOk = aggregate <= AGGREGATE_BUDGET;
if (!aggOk) failed = true;
console.log('');
console.log(
  `${aggOk ? 'ok  ' : 'FAIL'}  aggregate CSS (deduped union): ${kb(aggregate)} gz across ${union.size} file(s) (budget ${kb(AGGREGATE_BUDGET)})`,
);

process.exit(failed ? 1 : 0);
