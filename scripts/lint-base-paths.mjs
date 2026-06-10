#!/usr/bin/env node
/**
 * lint-base-paths.mjs — fail the build if any built HTML/CSS references a
 * site-absolute URL that bypasses the GitHub Pages base path.
 *
 * Walks dist/**\/*.{html,css} and flags href="/...", src="/..." and
 * url(/...) values whose path does not start with the base path.
 * Allowed: href="/<base>/...", protocol-relative (//host/...) and
 * absolute (https://...) URLs.
 *
 * The base path's single source of truth is package.json `config.base`
 * (astro.config.mjs reads the same field).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const base = pkg.config.base; // e.g. "/agentic-datascience-course"
const distDir = join(root, 'dist');

try {
  statSync(distDir);
} catch {
  console.error(`lint-base-paths: ${distDir} does not exist — run \`pnpm build\` first.`);
  process.exit(1);
}

/** A site-absolute path is OK iff it is the base itself or lives under it. */
const isAllowed = (path) =>
  path.startsWith('//') || // protocol-relative URL
  path === base ||
  path.startsWith(`${base}/`);

// href="/..." / src="/..." / poster="/..." (single or double quotes) in HTML,
// url(/...) (quoted or bare) in CSS or inline styles, and every URL inside
// srcset/imagesrcset lists.
const ATTR_RE = /(?:href|src|poster)\s*=\s*(["'])(\/[^"']*)\1/gi;
const URL_RE = /url\(\s*(["']?)(\/[^"')]+)\1\s*\)/gi;
const SRCSET_RE = /(?:srcset|imagesrcset)\s*=\s*(["'])([^"']*)\1/gi;

const files = readdirSync(distDir, { recursive: true })
  .map((f) => join(distDir, String(f)))
  .filter((f) => /\.(html|css)$/.test(f) && statSync(f).isFile());

const offenders = [];

for (const file of files) {
  const text = readFileSync(file, 'utf8');
  for (const re of [ATTR_RE, URL_RE]) {
    re.lastIndex = 0;
    for (const match of text.matchAll(re)) {
      const path = match[2];
      if (!isAllowed(path)) {
        const line = text.slice(0, match.index).split('\n').length;
        offenders.push(`${relative(root, file)}:${line}  ${match[0].slice(0, 120)}`);
      }
    }
  }
  SRCSET_RE.lastIndex = 0;
  for (const match of text.matchAll(SRCSET_RE)) {
    // srcset = comma-separated "<url> [descriptor]" candidates.
    for (const candidate of match[2].split(',')) {
      const url = candidate.trim().split(/\s+/)[0];
      if (url.startsWith('/') && !isAllowed(url)) {
        const line = text.slice(0, match.index).split('\n').length;
        offenders.push(`${relative(root, file)}:${line}  srcset → ${url.slice(0, 120)}`);
      }
    }
  }
}

if (offenders.length > 0) {
  console.error(
    `lint-base-paths: found ${offenders.length} URL(s) not prefixed with "${base}/":\n`,
  );
  for (const o of offenders) console.error(`  ${o}`);
  console.error('\nRoute internal links through withBase() (src/lib/paths.ts).');
  process.exit(1);
}

console.log(
  `lint-base-paths: OK — ${files.length} file(s) checked, all absolute URLs prefixed with "${base}/".`,
);
