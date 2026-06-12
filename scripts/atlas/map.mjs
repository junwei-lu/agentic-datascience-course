/**
 * map.mjs — assembles src/assets/atlas/world-map.svg.
 *
 * Layer contract (stable ids, consumed by the A3 map page):
 *   #layer-water     parchment-50 sea + shared hatch fill
 *   #layer-land      boroughs traced from the taxi-zone shapefile
 *   #layer-parks     the large parks (zone features), verdigris-tinted
 *   #layer-route     dotted expedition route, one path per unit segment
 *                    (data-segment="a".."f") + the C1 ferry shortcut
 *   #layer-stops     16 stop circles, data-lesson="a1".."f1"
 *   #layer-landmarks 6 engraved buildings, <g data-unit="a".."f">
 *   #layer-labels    EB Garamond real-text labels
 *   #layer-marginalia 6 weather curiosities, <g data-curiosity>
 *   #layer-uncharted HIC SVNT DRACONES fog over unshipped units (d/e/f)
 *   #layer-plate     neatline, cartouche, compass rose, scale of miles
 *
 * Landmark/stop positions are *narrative geography*: hand-placed near their
 * real anchors (the Battery, Bryant Park, the East-River works, 42nd St,
 * the Blackwell Island light, Printing-House Square), then nudged apart so
 * six 48px buildings read at map scale. Documented in docs/assets.md.
 */

import { T, W, header, patternDefs, smoothPath } from './svg.mjs';
import { landmarks, marginalia, compassRose, bridges } from './artwork.mjs';
import { loadGeo, featureToPath, PARK_ZONES } from './geo.mjs';

/* ── Narrative geography (px in the 1200x1400 viewBox) ────────────────── */

const LM = {
  a: { id: 'harbor', x: 215, y: 1285 },
  b: { id: 'library', x: 375, y: 930 },
  c: { id: 'waterworks', x: 450, y: 1090 },
  d: { id: 'grand-central', x: 500, y: 875 },
  e: { id: 'lighthouse', x: 640, y: 720 },
  f: { id: 'printing-house', x: 265, y: 1220 },
};

/** Route points; entries tagged with the stop code or landmark unit. The
 *  expedition runs south at the Battery, up the island's spine through the
 *  Library, loops east to the Lighthouse, then takes the long Hudson return. */
const ROUTE = [
  { p: [215, 1285], lm: 'a' },
  { p: [250, 1228], stop: 'a1' },
  { p: [285, 1170], stop: 'a2' },
  { p: [312, 1110], stop: 'b1', seg: 'b' },
  { p: [332, 1050], stop: 'b2' },
  { p: [352, 990], stop: 'b3' },
  { p: [375, 930], lm: 'b' },
  { p: [400, 985], stop: 'c1', seg: 'c' },
  { p: [420, 1022], stop: 'c2' },
  { p: [435, 1056], stop: 'c3' },
  { p: [450, 1090], lm: 'c' },
  { p: [478, 1030], stop: 'd1', seg: 'd' },
  { p: [484, 982], stop: 'd2' },
  { p: [490, 935], stop: 'd3' },
  { p: [495, 905], stop: 'd4' },
  { p: [500, 875], lm: 'd' },
  { p: [540, 830], stop: 'e1', seg: 'e' },
  { p: [575, 795], stop: 'e2' },
  { p: [608, 758], stop: 'e3' },
  { p: [640, 720], lm: 'e' },
  { p: [600, 700], seg: 'f' },
  { p: [520, 690] },
  { p: [440, 720] },
  { p: [380, 790] },
  { p: [330, 880] },
  { p: [300, 980] },
  { p: [285, 1080] },
  { p: [290, 1160], stop: 'f1' },
  { p: [265, 1220], lm: 'f' },
];

/** The C1 ferry shortcut: around the Battery and up the East River. */
const FERRY = [
  [215, 1285],
  [262, 1300],
  [312, 1278],
  [352, 1228],
  [378, 1168],
  [396, 1100],
  [406, 1040],
  [412, 988],
];

const STOP_LABEL_OFFSET = {
  a1: [-9, 4, 'end'],
  a2: [-9, 4, 'end'],
  b1: [-9, 4, 'end'],
  b2: [-9, 4, 'end'],
  b3: [-9, 4, 'end'],
  c1: [10, 4],
  c2: [10, 4],
  c3: [10, 4],
  d1: [10, 4],
  d2: [10, 4],
  d3: [10, 4],
  d4: [10, 4],
  e1: [6, -9],
  e2: [6, -9],
  e3: [6, -9],
  f1: [-9, 4, 'end'],
};

const LM_LABELS = {
  a: { lines: ['The Harbor', 'UNIT A'], x: 215, y: 1333, anchor: 'middle' },
  b: { lines: ['The Library', 'UNIT B'], x: 403, y: 922, anchor: 'start' },
  c: { lines: ['The Waterworks', 'UNIT C'], x: 478, y: 1098, anchor: 'start' },
  d: { lines: ['Grand Central', 'UNIT D'], x: 528, y: 868, anchor: 'start' },
  e: { lines: ['The Lighthouse', 'UNIT E'], x: 668, y: 712, anchor: 'start' },
  f: { lines: ['The Printing House', 'UNIT F'], x: 237, y: 1244, anchor: 'end' },
};

/* ── Build ────────────────────────────────────────────────────────────── */

export function buildMap(geoDir) {
  const { boroughs, zones } = loadGeo(geoDir);

  /* land */
  const landPaths = boroughs
    .filter((f) => f.properties.borough !== 'EWR')
    .map((f) => {
      const d = featureToPath(f, f.properties.borough === 'Manhattan' ? 8 : 30);
      return d
        ? `<path id="land-${f.properties.borough.toLowerCase().replace(/ /g, '-')}" d="${d}"/>`
        : '';
    })
    .join('\n');

  /* parks */
  const parkPaths = PARK_ZONES.map((name) => {
    const f = zones.find((z) => z.properties.zone === name);
    if (!f) return '';
    const d = featureToPath(f, 60);
    return d ? `<path d="${d}"><title>${name}</title></path>` : '';
  }).join('\n');

  /* route segments */
  const pts = ROUTE.map((r) => r.p);
  // full catmull-rom control points, then emit per-segment paths
  const segStarts = { a: 0 };
  ROUTE.forEach((r, i) => {
    if (r.seg) segStarts[r.seg] = i - 1 >= 0 ? i - 1 : 0;
  });
  // bezier pieces for interval i -> i+1
  const pieces = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    const f = (n) => Math.round(n * 10) / 10;
    pieces.push({
      from: i,
      d: `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`,
    });
  }
  const segOrder = ['a', 'b', 'c', 'd', 'e', 'f'];
  const segPaths = segOrder
    .map((seg, k) => {
      const start = segStarts[seg];
      const end = k + 1 < segOrder.length ? segStarts[segOrder[k + 1]] : pts.length - 1;
      const d =
        `M${pts[start][0]} ${pts[start][1]}` +
        pieces
          .filter((pc) => pc.from >= start && pc.from < end)
          .map((pc) => pc.d)
          .join('');
      return `<path data-segment="${seg}" d="${d}"/>`;
    })
    .join('\n');

  /* stops */
  const stopCircles = ROUTE.filter((r) => r.stop)
    .map((r) => {
      const [dx, dy, anchor = 'start'] = STOP_LABEL_OFFSET[r.stop];
      return `<g data-lesson="${r.stop}"><title>Lesson ${r.stop.toUpperCase()}</title><circle cx="${r.p[0]}" cy="${r.p[1]}" r="5.5" fill="${T.p50}" stroke="${T.ink700}" stroke-width="${W.primary24}"/><text x="${r.p[0] + dx}" y="${r.p[1] + dy}" text-anchor="${anchor}" font-family="${T.fontMono}" font-size="9" letter-spacing=".5" fill="${T.ink500}" stroke="none">${r.stop.toUpperCase()}</text></g>`;
    })
    .join('\n');

  /* landmarks */
  const lmGroups = Object.entries(LM)
    .map(([unit, { id, x, y }]) => {
      const lm = landmarks[id];
      return `<g id="lm-${id}" data-unit="${unit}" transform="translate(${x - 24} ${y - 24})"><title>${lm.title}</title>\n${lm.art}</g>`;
    })
    .join('\n');

  /* landmark + geographic labels */
  const lmLabels = Object.entries(LM_LABELS)
    .map(([unit, l]) => {
      const [name, code] = l.lines;
      return `<g data-unit-label="${unit}" text-anchor="${l.anchor}"><text x="${l.x}" y="${l.y}" font-family="${T.fontDisplay}" font-size="15" letter-spacing=".8" fill="${T.ink900}" style="font-variant:small-caps">${name.toLowerCase()}</text><text x="${l.x}" y="${l.y + 13}" font-family="${T.fontMono}" font-size="8.5" letter-spacing="1.5" fill="${T.ink500}">${code}</text></g>`;
    })
    .join('\n');

  const place = (x, y, text, { size = 20, rotate = 0, kind = 'land' } = {}) => {
    const fill = kind === 'water' ? T.ink500 : T.ink700;
    const italic = kind === 'water' ? ' font-style="italic"' : ' style="font-variant:small-caps"';
    const t = kind === 'water' ? text : text.toLowerCase();
    return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${T.fontDisplay}" font-size="${size}" letter-spacing="${Math.round(size * 0.25)}"${italic} fill="${fill}"${rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : ''}>${t}</text>`;
  };

  const geoLabels = [
    // The island reads on a slight NE tilt; MANHATTAN rides the upper spine.
    place(430, 640, 'MANHATTAN', { size: 22, rotate: -68 }),
    place(700, 1270, 'BROOKLYN', { size: 20 }),
    place(940, 870, 'QUEENS', { size: 20 }),
    place(880, 150, 'THE BRONX', { size: 20 }),
    place(110, 470, 'NEW JERSEY', { size: 16, rotate: -78 }),
    place(140, 730, 'Hudson River', { size: 17, rotate: -78, kind: 'water' }),
    place(545, 980, 'East River', { size: 15, rotate: -64, kind: 'water' }),
    place(560, 480, 'Harlem River', { size: 13, rotate: -40, kind: 'water' }),
    place(255, 1326, 'Upper Bay', { size: 15, kind: 'water' }),
    place(465, 760, 'CENTRAL PARK', { size: 11, rotate: -68 }),
    // Four neighbourhood small-caps along the spine (the narrative geography).
    place(300, 1090, 'GREENWICH VILLAGE', { size: 9, rotate: -68 }),
    place(300, 980, 'CHELSEA', { size: 9, rotate: -68 }),
    place(560, 560, 'HARLEM', { size: 10, rotate: -68 }),
    place(595, 775, 'YORKVILLE', { size: 9, rotate: -68 }),
  ].join('\n');

  /* marginalia — re-placed into the new sheet's water/edge zones (the Hudson
     column on the left, the Upper Bay below the Battery, the East River and
     the Brooklyn/Queens waterfront). The eight ids are kept verbatim; two new
     curiosities (bridge-toll, el-train) ride the East-River crossings. */
  const MG = {
    'storm-front': [180, 1300],
    'weather-vane': [690, 980],
    'sea-serpent': [150, 1230],
    'pigeon-post': [690, 560],
    'ticker-tape': [690, 1120],
    'survey-balloon': [505, 690],
    // The barometer hangs in the upper Hudson column; the pilot chart tucks
    // into the lower Hudson under the scale bar and compass.
    barometer: [150, 470],
    'pilot-chart': [120, 1180],
    // New curiosities (#120): a bridge toll-house by the East-River spans and
    // an elevated-railway pillar over the Queens waterfront.
    'bridge-toll': [470, 1150],
    'el-train': [840, 940],
  };
  const mgGroups = Object.entries(MG)
    .map(
      ([id, [x, y]]) =>
        `<g id="curio-${id}" data-curiosity="${id}" transform="translate(${x} ${y})"><title>${marginalia[id].title}</title>\n${marginalia[id].art}</g>`,
    )
    .join('\n');

  /* uncharted fog. D uncovered at A5; E (The Lighthouse) and F (The Printing
     House) uncovered at A6 — all six landmarks, their stops and the full
     route now render, the route inks to the end. The E/F lessons are still
     in preparation, so their landmark/stop groups stay non-link engravings
     (the anchors gate on published state in lib/map-inline.ts, proven at D)
     until those lessons publish. No units remain fogged; the array is empty.
     The optional 6th tuple entry shifts a caption east to clear a label. */
  const fog = []
    .map(
      ([u, x, y, rx, ry, tdx = 0]) =>
        `<g data-uncharted-for="${u}"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${T.p100}" opacity=".92"/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="none" stroke="${T.ink500}" stroke-width="${W.detail48}" stroke-dasharray="5 4"/><text x="${x + tdx}" y="${y + 4}" text-anchor="middle" font-family="${T.fontDisplay}" font-style="italic" font-size="11.5" letter-spacing="1.2" fill="${T.rubric}">HIC SVNT DRACONES</text></g>`,
    )
    .join('\n');

  /* ── Cartographic detail (#120): Broadway, a street-grid hint, the engraved
     East-River bridges and a Hudson pier comb. In-style hairlines on #layer-
     land; the grid is a *hint* (opacity .22), not a survey. ─────────────── */

  // Broadway: one dashed diagonal hairline down the spine (Inwood→the Battery,
  // the one street that cuts the grid), with a small textPath caption.
  const broadway = `<path id="rd-broadway" d="M455 700q5 130 -10 250 -22 175 -90 300" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}" stroke-dasharray="6 4"/>
<text font-family="${T.fontDisplay}" font-style="italic" font-size="11" letter-spacing=".5" fill="${T.ink500}"><textPath href="#rd-broadway" startOffset="40%">Broadway</textPath></text>`;

  // A faint Midtown/UWS/UES street-grid hint: ~14 cross-streets stepping up the
  // spine, ~4 avenues running with it. A whisper of the grid kept on the
  // island (short cross-streets), not a survey, no labels.
  const gridLines = [];
  for (let i = 0; i < 14; i++) {
    const y = 1000 - i * 26;
    const x = 408 + i * 11;
    gridLines.push(`M${x} ${y}l84 -42`);
  }
  for (let a = 0; a < 4; a++) {
    const dx = a * 22;
    gridLines.push(`M${430 + dx} 960l110 -226`);
  }
  const gridHint = `<g opacity=".22" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"><path d="${gridLines.join('')}"/></g>`;

  // Hudson pier comb: short ticks off the West-Side waterfront into the river,
  // hugging the island's Hudson shore (which steps in as it runs north).
  const piers = [];
  for (let i = 0; i < 11; i++) {
    const y = 1160 - i * 38;
    const x = 252 + i * 6;
    piers.push(`M${x} ${y}l-24 11`);
  }
  const pierComb = `<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}" stroke-linejoin="round"><path d="${piers.join('')}"/></g>`;

  // East-River bridges, engraved at the crossings (Brooklyn, Manhattan,
  // Williamsburg along the lower river; Queensboro beside the Lighthouse).
  const bridgeAt = (id, x, y, rot = 0) =>
    `<g id="br-${id}" transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}"><title>${bridges[id].title}</title>${bridges[id].art}</g>`;
  const bridgeArt = [
    bridgeAt('brooklyn', 312, 1248, -52),
    bridgeAt('manhattan', 360, 1188, -52),
    bridgeAt('williamsburg', 420, 1120, -52),
    bridgeAt('queensboro', 588, 812, -42),
  ].join('\n');

  const landDetail = `${pierComb}\n${gridHint}\n${broadway}\n${bridgeArt}`;

  /* plate: neatline, cartouche, compass, scale, ship */
  const cartouche = `<g id="cartouche" transform="translate(56 86)">
<path d="M14 6h424l12 12v168l-12 12H14L2 186V18z" fill="${T.p100}" stroke="none" opacity=".96"/>
<path d="M14 6h424l12 12v168l-12 12H14L2 186V18zM20 14h412l10 10v152l-10 10H20l-10-10V24z" fill="url(#pat-hatch)" fill-rule="evenodd" stroke="none" opacity=".45"/>
<path d="M14 6h424l12 12v168l-12 12H14L2 186V18z" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-linejoin="round"/>
<path d="M20 14h412l10 10v152l-10 10H20l-10-10V24z" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"/>
<text x="226" y="80" text-anchor="middle" font-family="${T.fontDisplay}" font-size="38" letter-spacing="3" fill="${T.ink900}" style="font-variant:small-caps">Atlas of Agents</text>
<text x="226" y="116" text-anchor="middle" font-family="${T.fontDisplay}" font-size="15" letter-spacing="2" fill="${T.ink700}" style="font-variant:small-caps">in the city of new york</text>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}"><path d="M106 140h240M106 140l-8 4 8 4M346 140l8 4-8 4" transform="translate(0 -1)"/></g>
<text x="226" y="170" text-anchor="middle" font-family="${T.fontMono}" font-size="10" letter-spacing="3" fill="${T.ink500}">MMXXVI</text>
</g>`;

  // Scale recalibrated to the Manhattan crop: 1 mile ≈ 95px (the survey scale
  // is ~99px/mi; 95 reads cleanly). Show 0 – ½ – 1 mile.
  const scaleBar = `<g id="scale-of-miles" transform="translate(58 1118)">
<text x="95" y="-10" text-anchor="middle" font-family="${T.fontDisplay}" font-size="11" letter-spacing="2" fill="${T.ink700}" style="font-variant:small-caps">scale of miles</text>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.primary24}"><path d="M0 0h190M0 -5V5M95 -5V5M190 -5V5"/></g>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail24}"><path d="M47.5 -3v6M142.5 -3v6"/></g>
<g font-family="${T.fontDisplay}" font-size="10" text-anchor="middle" fill="${T.ink700}"><text x="0" y="16">0</text><text x="95" y="16">½</text><text x="190" y="16">1</text></g>
</g>`;

  const ship = `<g id="plate-ship" transform="translate(96 1196)" aria-hidden="true">
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"><path d="M0 22q10 8 32 0l6-8H-4zM10 12V-8q14 6 0 20M16 12V-4q12 5 0 16M10 -8v20M28 14h-24"/></g>
</g>`;

  // A second sloop riding the Upper Bay, smaller and heeled the other way.
  const sloop = `<g id="plate-sloop" transform="translate(206 1338)" aria-hidden="true">
<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail48}" stroke-linejoin="round"><path d="M0 16q7 6 23 0l4-6H-3zM8 8V-6q10 4 0 14M8 -6v14M19 10h-17"/></g>
</g>`;

  const ferryD = smoothPath(FERRY);

  const svg = `${header('48px (map plate, 1200x1400)', 'rubric')}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1400" width="1200" height="1400" fill="none" stroke-linejoin="round" role="img" aria-labelledby="map-title">
<title id="map-title">Atlas of Agents — a surveyor's map zoomed onto the island of Manhattan, traced from the course's taxi-zone shapefile; six unit landmarks on a dotted expedition route with sixteen lesson stops.</title>
${patternDefs('hatch', 'stipple', 'contour')}
<g id="layer-water">
<rect width="1200" height="1400" fill="${T.paper}"/>
<rect x="16" y="16" width="1168" height="1368" fill="${T.p50}"/>
<rect x="16" y="16" width="1168" height="1368" fill="url(#pat-hatch)" opacity=".10"/>
<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}" opacity=".18" stroke-linejoin="round">
<path d="M150 1300q120 -40 70 -160M120 1140q40 -180 130 -320M210 760q90 -150 150 -300"/>
<path d="M640 1100q90 -40 150 -120M720 880q70 -90 120 -200M620 1230q70 -10 130 -60"/>
</g>
</g>
<g id="layer-land" fill="${T.p300}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round">
<path id="land-new-jersey" fill="${T.p200}" d="M28 28h416l-84 200-70 180-50 142-44 130-32 116-28 117v159H28z"/>
${landPaths}
${landDetail}
</g>
<g id="layer-parks" fill="${T.park}" stroke="${T.ink500}" stroke-width="${W.detail24}">
${parkPaths}
</g>
<g id="layer-route">
<g id="route-main" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-dasharray="2.5 6">
${segPaths}
</g>
<path id="route-ferry" data-route="ferry" d="${ferryD}" fill="none" stroke="${T.ink500}" stroke-width="${W.detail48}" stroke-dasharray="8 5"/>
<text font-family="${T.fontDisplay}" font-style="italic" font-size="11" fill="${T.ink500}"><textPath href="#route-ferry" startOffset="14%">ferry — the working researcher's shortcut to C1</textPath></text>
</g>
<g id="layer-stops">
${stopCircles}
</g>
<g id="layer-landmarks">
${lmGroups}
</g>
<g id="layer-labels">
${lmLabels}
${geoLabels}
</g>
<g id="layer-marginalia">
${mgGroups}
</g>
<g id="layer-uncharted">
${fog}
</g>
<g id="layer-plate">
<rect x="16" y="16" width="1168" height="1368" fill="none" stroke="${T.ink900}" stroke-width="${W.primary48}"/>
<rect x="28" y="28" width="1144" height="1344" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}"/>
${cartouche}
<g id="map-compass" transform="translate(60 1230)">${compassRose({ accent: true })}</g>
${scaleBar}
${ship}
${sloop}
</g>
</svg>
`;
  return svg;
}

/* ── Roster mini-map (#121) ───────────────────────────────────────────────
 * A COMPACT Manhattan locator for the Lab Roster drawer: the same projected
 * Manhattan silhouette and the SAME stop/route coords as the world map,
 * affine-scaled from the 1200x1400 plate into a small viewBox. Stripped to
 * the essentials — land outline, the per-unit route line, 16 stop dots
 * (data-stop="a1".."f1") and 6 landmark ticks (unit letter a–f). No water
 * hatch, parks, marginalia, plate furniture or place labels. Deterministic.
 *
 * Painting: each dot keeps its `data-stop` hook so scripts/map.ts inks the
 * completed stops automatically; the drawer marks the page's lesson with
 * `data-current` for the pulsing halo (Roster.astro / its CSS).
 */

/** Mini viewBox + the world-plate content window we crop to (px in 1200x1400).
 *  The expedition lives in roughly x:200–660, y:690–1310 of the plate; we fit
 *  that window into the mini box with a small inset so dots never touch edges. */
const RM = {
  vb: { w: 300, h: 350 },
  inset: 14,
  // World-plate crop window (content bbox of route + landmarks, padded).
  src: { x0: 188, y0: 668, x1: 672, y1: 1332 },
};

/** Uniform affine map: world-plate px → mini viewBox px (round to 0.1). */
function rosterTransform() {
  const { vb, inset, src } = RM;
  const sw = src.x1 - src.x0;
  const sh = src.y1 - src.y0;
  const s = Math.min((vb.w - inset * 2) / sw, (vb.h - inset * 2) / sh);
  const tx = inset + ((vb.w - inset * 2) - sw * s) / 2 - src.x0 * s;
  const ty = inset + ((vb.h - inset * 2) - sh * s) / 2 - src.y0 * s;
  const r1 = (n) => Math.round(n * 10) / 10;
  return { s, map: ([x, y]) => [r1(x * s + tx), r1(y * s + ty)] };
}

export function buildRosterMap(geoDir) {
  const { boroughs } = loadGeo(geoDir);
  const { s, map } = rosterTransform();

  /* Manhattan silhouette only (the borough the crop is zoomed onto), reusing
     the projected island path from geo.mjs then affine-scaled into the mini
     box. A coarser min-area cull (the world map uses 8) at this small size. */
  const manhattan = boroughs.find((f) => f.properties.borough === 'Manhattan');
  // Keep only the main island ring; drop the small bay islets (next ring is
  // ~7.6k px², the island is ~209k) so the locator reads as one clean shape.
  const worldD = manhattan ? featureToPath(manhattan, 9000) : null;
  // Re-express the world-plate path `d` in mini coords by transforming each
  // absolute/relative command's numbers. featureToPath emits only M/h/v/l/Z,
  // so a light tokenizer suffices and stays deterministic.
  const landD = worldD ? scalePathD(worldD, map, s) : '';

  /* Route: reuse the SAME per-segment catmull-rom as the world map, but mapped
     into mini coords. One smooth path through every route point. */
  const routeD = smoothPath(ROUTE.map((r) => map(r.p)));

  /* 16 stop dots — same coords, carrying data-stop for the painter. */
  const stopDots = ROUTE.filter((r) => r.stop)
    .map((r) => {
      const [cx, cy] = map(r.p);
      return `<circle data-stop="${r.stop}" cx="${cx}" cy="${cy}" r="3.4" fill="${T.p50}" stroke="${T.ink700}" stroke-width="${W.detail24}"><title>Lesson ${r.stop.toUpperCase()}</title></circle>`;
    })
    .join('\n');

  /* 6 landmark ticks — a small filled diamond + tiny unit letter. */
  const lmTicks = Object.entries(LM)
    .map(([unit, { x, y }]) => {
      const [cx, cy] = map([x, y]);
      const r1 = (n) => Math.round(n * 10) / 10;
      const d = `M${r1(cx)} ${r1(cy - 4)}L${r1(cx + 4)} ${r1(cy)}L${r1(cx)} ${r1(cy + 4)}L${r1(cx - 4)} ${r1(cy)}Z`;
      return `<g data-landmark="${unit}"><path d="${d}" fill="${T.ink700}" stroke="none"/><text x="${r1(cx)}" y="${r1(cy - 6)}" text-anchor="middle" font-family="${T.fontMono}" font-size="7" letter-spacing=".3" fill="${T.ink500}" stroke="none">${unit}</text></g>`;
    })
    .join('\n');

  return `${header('roster locator (300x350)', 'none')}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${RM.vb.w} ${RM.vb.h}" width="${RM.vb.w}" height="${RM.vb.h}" fill="none" stroke-linejoin="round" role="img" aria-labelledby="rmap-title">
<title id="rmap-title">A compact locator of the island of Manhattan with the expedition route and its sixteen lesson stops.</title>
<g id="rlayer-land" fill="${T.p200}" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round">
<path d="${landD}"/>
</g>
<path id="rlayer-route" d="${routeD}" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-dasharray="2 4"/>
<g id="rlayer-stops">
${stopDots}
</g>
<g id="rlayer-landmarks">
${lmTicks}
</g>
</svg>
`;
}

/** Transform every coordinate in a featureToPath() `d` (M/h/v/l/Z only) by the
 *  affine `map`; `s` scales the relative h/v/l deltas. Deterministic, no regex
 *  state. Returns mini-coord `d`. */
function scalePathD(d, map, s) {
  const r1 = (n) => Math.round(n * 10) / 10;
  const tokens = d.match(/[MmHhVvLlZz]|-?\d+(?:\.\d+)?/g) ?? [];
  let out = '';
  let i = 0;
  let cur = [0, 0]; // current absolute point in WORLD coords (for h/v/l tracking)
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M') {
      const x = Number(tokens[i++]);
      const y = Number(tokens[i++]);
      cur = [x, y];
      const [mx, my] = map(cur);
      out += `M${mx} ${my}`;
    } else if (cmd === 'h') {
      const dx = Number(tokens[i++]);
      cur = [cur[0] + dx, cur[1]];
      out += `h${r1(dx * s)}`;
    } else if (cmd === 'v') {
      const dy = Number(tokens[i++]);
      cur = [cur[0], cur[1] + dy];
      out += `v${r1(dy * s)}`;
    } else if (cmd === 'l') {
      const dx = Number(tokens[i++]);
      const dy = Number(tokens[i++]);
      cur = [cur[0] + dx, cur[1] + dy];
      out += `l${r1(dx * s)} ${r1(dy * s)}`;
    } else if (cmd === 'Z' || cmd === 'z') {
      out += 'Z';
    }
  }
  return out;
}
