/**
 * check-asset-budgets.mjs — the Atlas asset kit's byte budgets
 * (design/01 performance budgets; issue #24):
 *
 *   world-map.svg   ≤ 120KB gzipped (SVGO'd)
 *   textures        ≤ 80KB combined (the two WebP tiles)
 *   favicon.svg     ≤ 8KB raw
 *   openers/*.svg   ≤ 14KB raw each (the unit-opener plates; issue #37)
 *   emblems/*.svg   ≤ 4KB raw each (the Roster's role emblems; issue #37)
 *
 * plus the figure exhibits (issue #36):
 *
 *   src/assets/figures/*.svg  ≤ 60KB gzipped, each (SVGO'd)
 *
 * Exits non-zero on violation; prints the numbers either way.
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const kb = (n) => `${(n / 1024).toFixed(1)}KB`;

let failed = false;
function check(label, bytes, budget) {
  const ok = bytes <= budget;
  if (!ok) failed = true;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${label}: ${kb(bytes)} (budget ${kb(budget)})`);
}

const map = readFileSync(join(root, 'src/assets/atlas/world-map.svg'));
check('world-map.svg gzipped', gzipSync(map, { level: 9 }).length, 120 * 1024);
check('world-map.svg raw', map.length, 400 * 1024);

// The Roster drawer's compact Manhattan locator (#121).
check(
  'roster-map.svg raw',
  statSync(join(root, 'src/assets/atlas/roster-map.svg')).size,
  6 * 1024,
);

const tex =
  statSync(join(root, 'src/assets/textures/parchment-mottle.webp')).size +
  statSync(join(root, 'src/assets/textures/paper-tooth.webp')).size;
check('textures combined', tex, 80 * 1024);

check('favicon.svg', statSync(join(root, 'public/favicon.svg')).size, 8 * 1024);

const figuresDir = join(root, 'src/assets/figures');
for (const f of readdirSync(figuresDir).filter((f) => f.endsWith('.svg')).sort()) {
  const svg = readFileSync(join(figuresDir, f));
  check(`figures/${f} gzipped`, gzipSync(svg, { level: 9 }).length, 60 * 1024);
}

/** Per-file budget over a whole atlas directory (new files are covered
 *  automatically — wave-3 openers/emblems inherit the same ceiling). */
function checkDir(dir, budget) {
  for (const f of readdirSync(join(root, dir)).sort()) {
    check(`${dir}/${f}`, statSync(join(root, dir, f)).size, budget);
  }
}
checkDir('src/assets/atlas/openers', 14 * 1024);
checkDir('src/assets/atlas/emblems', 4 * 1024);

process.exit(failed ? 1 : 0);
