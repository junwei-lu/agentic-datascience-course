/**
 * build-atlas.mjs — regenerates every SVG in the Expedition Atlas asset kit
 * from scripts/atlas/* (single drawn source; see docs/assets.md).
 *
 *   pnpm build:atlas              # writes src/assets/atlas/** + favicon
 *   ATLAS_GEO_DIR=/path pnpm build:atlas   # custom shapefile-derivative dir
 *
 * The map's land/parks layers require the traced geometry from
 * figures-pipeline/out/geo (taxi_zones.zip derivatives). Everything else
 * builds without it.
 */

import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { T, W, doc, patternDefs, rng } from './atlas/svg.mjs';
import {
  landmarks,
  stops,
  marginalia,
  compassRose,
  fleurons,
  asterism,
  stamps,
  waxSeal,
  milestoneTicket,
  cartoucheFrame,
} from './atlas/artwork.mjs';
import { buildMap, buildRosterMap } from './atlas/map.mjs';
import { openers } from './atlas/openers.mjs';
import { emblems } from './atlas/emblems.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (...p) => join(root, 'src/assets/atlas', ...p);
const geoDir = process.env.ATLAS_GEO_DIR ?? join(root, '../figures-pipeline/out/geo');

const written = [];
function write(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
  written.push(path.replace(root + '/', ''));
}

/* ── 1. The map ───────────────────────────────────────────────────────── */

if (existsSync(geoDir)) {
  write(out('world-map.svg'), buildMap(geoDir));
  // The Roster drawer's compact Manhattan locator (#121) — same stop/route
  // coords as the world map, scaled into a small viewBox.
  write(out('roster-map.svg'), buildRosterMap(geoDir));
} else {
  console.warn(`! geo dir not found (${geoDir}) — skipping world-map.svg + roster-map.svg`);
}

/* ── 2. Landmarks: 48px icons + 96px opener crops ─────────────────────── */

for (const [id, lm] of Object.entries(landmarks)) {
  write(
    out('landmarks', `${id}.svg`),
    doc({
      viewBox: '0 0 48 48',
      grid: 48,
      accent: 'none',
      title: lm.title,
      body: `${patternDefs(...lm.patterns)}\n${lm.art}`,
    }),
  );
  // Opener crop: the same artwork at native scale, set in a map-detail
  // vignette (route stub + water) — display at 96px.
  write(
    out('landmarks', `${id}-96.svg`),
    doc({
      viewBox: '0 0 96 96',
      grid: 96,
      accent: 'none',
      title: lm.title,
      body: `${patternDefs(...lm.patterns)}
<circle cx="48" cy="48" r="45" fill="${T.p300}" stroke="${T.ink700}" stroke-width="${W.detail48}"/>
<path d="M10 80q14 6 28 2t30 2" fill="none" stroke="${T.ink500}" stroke-width="${W.detail48}" stroke-dasharray="2.5 6"/>
<g transform="translate(24 20)">${lm.art}</g>
<circle cx="14" cy="76" r="4" fill="${T.p50}" stroke="${T.ink700}" stroke-width="${W.detail48}"/>
<circle cx="82" cy="80" r="4" fill="${T.p50}" stroke="${T.ink700}" stroke-width="${W.detail48}"/>`,
    }),
  );
}

/* ── 2b. Unit-opener spot illustrations (340×200, stroke-drawable) ────── */

for (const [unit, op] of Object.entries(openers)) {
  write(
    out('openers', `${unit}.svg`),
    doc({
      viewBox: '0 0 340 200',
      grid: '340x200 opener plate',
      accent: op.accent,
      title: op.title,
      body: `${patternDefs(...op.patterns)}\n${op.art}`,
    }),
  );
}

/* ── 2c. Role emblems (64px ovals, the Roster's engraved positions) ───── */

for (const [slug, em] of Object.entries(emblems)) {
  write(
    out('emblems', `${slug}.svg`),
    doc({
      viewBox: '0 0 64 64',
      grid: '64px emblem oval',
      accent: 'none',
      title: em.title,
      body: em.art,
    }),
  );
}

/* ── 3. Lesson-stop mini-icons (24px) ─────────────────────────────────── */

for (const [code, s] of Object.entries(stops)) {
  write(
    out('stops', `${code}.svg`),
    doc({ viewBox: '0 0 24 24', grid: 24, accent: 'none', title: s.title, body: s.art }),
  );
}

/* ── 4. Stamp / seal kit ──────────────────────────────────────────────── */

for (const [id, st] of Object.entries(stamps)) {
  write(
    out('stamps', `${id}.svg`),
    doc({
      viewBox: `0 0 ${st.w} ${st.h}`,
      grid: 48,
      accent: st.accent,
      title: st.title,
      body: st.body(),
    }),
  );
}
write(
  out('stamps', 'wax-seal.svg'),
  doc({
    viewBox: '0 0 96 96',
    grid: 48,
    accent: 'wax',
    title: 'Wax seal base — the lab’s mark (the Roster’s per-role emblems live in atlas/emblems).',
    body: waxSeal(),
  }),
);
write(
  out('stamps', 'milestone-ticket.svg'),
  doc({
    viewBox: '0 0 180 60',
    grid: 48,
    accent: 'none',
    title: 'Milestone ticket — punched when the exercise gate completes.',
    body: milestoneTicket({ code: 'C2' }),
  }),
);

/* ── 5. Furniture ─────────────────────────────────────────────────────── */

for (const [id, art] of Object.entries(fleurons)) {
  write(
    out('furniture', `${id}.svg`),
    doc({ viewBox: '0 0 28 28', grid: 24, accent: 'none', title: `Fleuron ornament ${id.slice(-1)}`, body: art }),
  );
}
write(
  out('furniture', 'asterism.svg'),
  doc({
    viewBox: '0 0 48 32',
    grid: 24,
    accent: 'none',
    title: 'Asterism — the parity colophon’s ⁂, drawn',
    body: asterism(),
  }),
);
write(
  out('furniture', 'compass-rose.svg'),
  doc({
    viewBox: '0 0 96 96',
    grid: 48,
    accent: 'rubric',
    title: 'Compass rose — brand mark and back-to-map button',
    body: compassRose({ accent: true }),
  }),
);
write(
  out('furniture', 'cartouche.svg'),
  doc({
    viewBox: '0 0 480 220',
    grid: 48,
    accent: 'none',
    title: 'Title cartouche frame (empty slot)',
    body: `${patternDefs('hatch')}\n${cartoucheFrame()}`,
  }),
);

/* Deckle-edge masks: black-on-transparent strips for CSS mask-image.
   Deterministic wobble (seeded) — regenerates byte-identical. */
function deckle(seed, edge /* 'bottom' | 'top' */) {
  const r = rng(seed);
  const Wd = 1200;
  const H = 32;
  const step = 16;
  const pts = [];
  for (let x = 0; x <= Wd; x += step) {
    pts.push([x, Math.round((8 + r() * 14 + Math.sin(x / 71) * 3) * 10) / 10]);
  }
  let wob = `M0 ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i];
    const [px, py] = pts[i - 1];
    wob += `Q${px + step / 2} ${Math.round((py + (r() - 0.5) * 9) * 10) / 10} ${x} ${y}`;
  }
  // The torn line is traversed left->right; the solid side closes the region.
  return edge === 'bottom' ? `${wob}V0H0Z` : `${wob}V${H}H0Z`;
}
write(
  out('furniture', 'deckle-edge-bottom.svg'),
  doc({
    viewBox: '0 0 1200 32',
    grid: 'mask',
    accent: 'none',
    title: 'Deckle mask — bottom edge torn (CSS mask-image)',
    body: `<path d="${deckle(7, 'bottom')}" fill="#000" stroke="none"/>`,
    attrs: 'preserveAspectRatio="none"',
  }),
);
write(
  out('furniture', 'deckle-edge-top.svg'),
  doc({
    viewBox: '0 0 1200 32',
    grid: 'mask',
    accent: 'none',
    title: 'Deckle mask — top edge torn (CSS mask-image)',
    body: `<path d="${deckle(23, 'top')}" fill="#000" stroke="none"/>`,
    attrs: 'preserveAspectRatio="none"',
  }),
);

/* ── 6. Favicon (standalone: literal inks + dark-tab flip) ────────────── */

const favicon = `<!--!
  ENGRAVER'S RULES - compass rose favicon (literal hex: favicons cannot
  resolve site tokens; flips to parchment in dark browser chrome).
  generated: edit scripts/atlas/* and run \`pnpm build:atlas\`
-->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none" stroke-linejoin="round">
<style>:root{--ink-700:#2B1F17;--rubric:#9E2B25;--parchment-100:#F3EAD3;--parchment-50:#FBF6EA}@media (prefers-color-scheme:dark){:root{--ink-700:#F3EAD3;--parchment-100:#2B1F17;--parchment-50:#2B1F17}}</style>
${compassRose({ accent: true, idPrefix: 'fv' })}
</svg>
`;
write(join(root, 'public/favicon.svg'), favicon);

console.log(`atlas: wrote ${written.length} files`);
for (const f of written) console.log('  ' + f);

/* Marginalia inventory check — the map build imports these too. The design
   (design/02 §The overworld map) calls for 6–8 weather-motif curiosities; the
   Manhattan crop (#120) adds two bridge/rail curiosities for the new river
   crossings, so the kit now carries up to ten. */
const mgCount = Object.keys(marginalia).length;
if (mgCount < 6 || mgCount > 10) {
  throw new Error(`expected 6–10 marginalia glyphs, found ${mgCount}`);
}
