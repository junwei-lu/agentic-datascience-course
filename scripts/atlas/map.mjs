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
import { landmarks, marginalia, compassRose } from './artwork.mjs';
import { loadGeo, featureToPath, PARK_ZONES } from './geo.mjs';

/* ── Narrative geography (px in the 1200x1400 viewBox) ────────────────── */

const LM = {
  a: { id: 'harbor', x: 250, y: 924 },
  b: { id: 'library', x: 330, y: 650 },
  c: { id: 'waterworks', x: 390, y: 790 },
  d: { id: 'grand-central', x: 412, y: 680 },
  e: { id: 'lighthouse', x: 526, y: 580 },
  f: { id: 'printing-house', x: 293, y: 856 },
};

/** Route points; entries tagged with the stop code or landmark unit. */
const ROUTE = [
  { p: [250, 924], lm: 'a' },
  { p: [264, 886], stop: 'a1' },
  { p: [280, 836], stop: 'a2' },
  { p: [298, 762], stop: 'b1', seg: 'b' },
  { p: [314, 706], stop: 'b2' },
  { p: [322, 676], stop: 'b3' },
  { p: [330, 650], lm: 'b' },
  { p: [346, 682], stop: 'c1', seg: 'c' },
  { p: [360, 712], stop: 'c2' },
  { p: [372, 744], stop: 'c3' },
  { p: [390, 790], lm: 'c' },
  { p: [394, 758], stop: 'd1', seg: 'd' },
  { p: [398, 737], stop: 'd2' },
  { p: [402, 716], stop: 'd3' },
  { p: [406, 698], stop: 'd4' },
  { p: [412, 680], lm: 'd' },
  { p: [444, 654], stop: 'e1', seg: 'e' },
  { p: [470, 632], stop: 'e2' },
  { p: [498, 608], stop: 'e3' },
  { p: [526, 580], lm: 'e' },
  { p: [520, 614], seg: 'f' },
  { p: [499, 656] },
  { p: [477, 700] },
  { p: [457, 745] },
  { p: [438, 790] },
  { p: [414, 828] },
  { p: [378, 860] },
  { p: [342, 876] },
  { p: [318, 868], stop: 'f1' },
  { p: [293, 856], lm: 'f' },
];

const FERRY = [
  [250, 924],
  [284, 942],
  [316, 922],
  [336, 902],
  [356, 886],
  [380, 868],
  [398, 850],
  [408, 830],
  [406, 810],
  [396, 796],
];

const STOP_LABEL_OFFSET = {
  a1: [10, 4],
  a2: [10, 4],
  b1: [10, 4],
  b2: [10, 4],
  b3: [10, 4],
  c1: [-9, 4, 'end'],
  c2: [-9, 4, 'end'],
  c3: [-9, 4, 'end'],
  d1: [10, 4],
  d2: [10, 4],
  d3: [10, 4],
  d4: [10, 4],
  e1: [6, -9],
  e2: [6, -9],
  e3: [6, -9],
  f1: [2, 16],
};

const LM_LABELS = {
  a: { lines: ['The Harbor', 'UNIT A'], x: 250, y: 970, anchor: 'middle' },
  b: { lines: ['The Library', 'UNIT B'], x: 298, y: 642, anchor: 'end' },
  c: { lines: ['The Waterworks', 'UNIT C'], x: 422, y: 796, anchor: 'start' },
  d: { lines: ['Grand Central', 'UNIT D'], x: 452, y: 728, anchor: 'start' },
  e: { lines: ['The Lighthouse', 'UNIT E'], x: 604, y: 566, anchor: 'start' },
  f: { lines: ['The Printing House', 'UNIT F'], x: 220, y: 846, anchor: 'end' },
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
    place(455, 460, 'MANHATTAN', { size: 22, rotate: -64 }),
    place(580, 1080, 'BROOKLYN', { size: 22 }),
    place(856, 668, 'QUEENS', { size: 22 }),
    place(680, 230, 'THE BRONX', { size: 22 }),
    place(150, 480, 'NEW JERSEY', { size: 16, rotate: -78 }),
    place(70, 1262, 'STATEN ISLAND', { size: 11, rotate: -78 }),
    place(310, 560, 'Hudson River', { size: 15, rotate: -75, kind: 'water' }),
    place(444, 836, 'East River', { size: 13, rotate: -72, kind: 'water' }),
    place(222, 1014, 'The Upper Bay', { size: 15, kind: 'water' }),
    // The Lower Bay proper is off-sheet; the on-sheet channel between the
    // Staten Island fragment and Bay Ridge is the Narrows (period-honest).
    place(158, 1318, 'The Narrows', { size: 13, rotate: -75, kind: 'water' }),
    place(1100, 380, 'Long Island Sound', { size: 15, rotate: -25, kind: 'water' }),
    place(553, 398, 'Harlem River', { size: 12, rotate: -52, kind: 'water' }),
    place(905, 1330, 'Jamaica Bay', { size: 13, kind: 'water' }),
    place(400, 572, 'CENTRAL PARK', { size: 10, rotate: -63 }),
    place(422, 1112, 'PROSPECT PARK', { size: 10 }),
  ].join('\n');

  /* marginalia — the south-sheet pieces live in the Narrows/Upper Bay water
     column (the clipped south-Brooklyn landmass closes along the bottom
     neatline, so everything east of x≈170 down there is land tone). */
  const MG = {
    'storm-front': [120, 1190],
    'weather-vane': [600, 940],
    'sea-serpent': [112, 1248],
    'pigeon-post': [566, 470],
    'ticker-tape': [206, 806],
    'survey-balloon': [382, 498],
    // The barometer sits over the Sound (clear NE water); the pilot chart
    // tucks into the lower Hudson/NJ water column under the scale bar.
    barometer: [1020, 470],
    'pilot-chart': [110, 690],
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

  /* plate: neatline, cartouche, compass, scale, ship */
  const cartouche = `<g id="cartouche" transform="translate(56 86)">
<path d="M14 6h424l12 12v168l-12 12H14L2 186V18z" fill="${T.p100}" stroke="none" opacity=".96"/>
<path d="M14 6h424l12 12v168l-12 12H14L2 186V18zM20 14h412l10 10v152l-10 10H20l-10-10V24z" fill="url(#pat-hatch)" fill-rule="evenodd" stroke="none" opacity=".45"/>
<path d="M14 6h424l12 12v168l-12 12H14L2 186V18z" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-linejoin="round"/>
<path d="M20 14h412l10 10v152l-10 10H20l-10-10V24z" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"/>
<text x="226" y="62" text-anchor="middle" font-family="${T.fontDisplay}" font-size="34" letter-spacing="3" fill="${T.ink900}" style="font-variant:small-caps">The Expedition Atlas</text>
<text x="226" y="92" text-anchor="middle" font-family="${T.fontDisplay}" font-style="italic" font-size="15" fill="${T.ink700}">being a survey of weather &amp; the demand for urban mobility</text>
<text x="226" y="114" text-anchor="middle" font-family="${T.fontDisplay}" font-size="14" letter-spacing="2" fill="${T.ink700}" style="font-variant:small-caps">in the city of new york</text>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}"><path d="M106 130h240M106 130l-8 4 8 4M346 130l8 4-8 4" transform="translate(0 -1)"/></g>
<text x="226" y="156" text-anchor="middle" font-family="${T.fontDisplay}" font-style="italic" font-size="12.5" fill="${T.ink500}">drawn from the same taxi-zone shapefile the warehouse loads in C3</text>
<text x="226" y="176" text-anchor="middle" font-family="${T.fontMono}" font-size="10" letter-spacing="3" fill="${T.ink500}">MMXXVI</text>
</g>`;

  const scaleBar = `<g id="scale-of-miles" transform="translate(170 340)">
<text x="96" y="-10" text-anchor="middle" font-family="${T.fontDisplay}" font-size="11" letter-spacing="2" fill="${T.ink700}" style="font-variant:small-caps">scale of miles</text>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.primary24}"><path d="M0 0h192M0 -5V5M64 -5V5M128 -5V5M192 -5V5"/></g>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail24}"><path d="M16 -3v6M32 -3v6M48 -3v6"/></g>
<g font-family="${T.fontDisplay}" font-size="10" text-anchor="middle" fill="${T.ink700}"><text x="0" y="16">0</text><text x="64" y="16">1</text><text x="128" y="16">2</text><text x="192" y="16">3</text></g>
</g>`;

  const ship = `<g id="plate-ship" transform="translate(140 1136)" aria-hidden="true">
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"><path d="M0 22q10 8 32 0l6-8H-4zM10 12V-8q14 6 0 20M16 12V-4q12 5 0 16M10 -8v20M28 14h-24"/></g>
</g>`;

  const ferryD = smoothPath(FERRY);

  const svg = `${header('48px (map plate, 1200x1400)', 'rubric')}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1400" width="1200" height="1400" fill="none" stroke-linejoin="round" role="img" aria-labelledby="map-title">
<title id="map-title">The Expedition Atlas — a surveyor's map of New York traced from the course's taxi-zone shapefile; six unit landmarks on a dotted expedition route with sixteen lesson stops.</title>
${patternDefs('hatch', 'stipple', 'contour')}
<g id="layer-water">
<rect width="1200" height="1400" fill="${T.paper}"/>
<rect x="16" y="16" width="1168" height="1368" fill="${T.p50}"/>
<rect x="16" y="16" width="1168" height="1368" fill="url(#pat-hatch)" opacity=".10"/>
</g>
<g id="layer-land" fill="${T.p300}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round">
<path id="land-new-jersey" fill="${T.p200}" d="M28 28h472l-30 64-44 92-40 92-32 84-26 84-18 78-12 70-8 56-4 60-6 60-8 60-10 50-40 24-60 18-30 30-12 60-10 60-8 55-20 20-54 12v-1129z"/>
${landPaths}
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
<g id="map-compass" transform="translate(142 1027)">${compassRose({ accent: true })}</g>
${scaleBar}
${ship}
</g>
</svg>
`;
  return svg;
}
