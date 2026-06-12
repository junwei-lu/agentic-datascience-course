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
 *
 * R2.1 sheet: downtown ↔ Central Park (geo.mjs SHEET); everything below is
 * placed against the projection x ≈ 29 + (lon+74.035)·8211,
 * y ≈ 28 + (40.812−lat)·10839 (1 mile ≈ 157px).
 */

import { T, W, header, patternDefs, smoothPath } from './svg.mjs';
import { landmarks, marginalia, compassRose, bridges } from './artwork.mjs';
import { loadGeo, featureToPath, PARK_ZONES } from './geo.mjs';

/* ── Narrative geography (px in the 1200x1400 viewBox) ────────────────── */

const LM = {
  a: { id: 'harbor', x: 200, y: 1215 },
  b: { id: 'library', x: 450, y: 665 },
  c: { id: 'waterworks', x: 540, y: 950 },
  d: { id: 'grand-central', x: 520, y: 700 },
  e: { id: 'lighthouse', x: 805, y: 462 },
  f: { id: 'printing-house', x: 278, y: 1105 },
};

/** Route points; entries tagged with the stop code or landmark unit. The
 *  expedition runs south at the Battery, up the island's spine through the
 *  Library, drops to the East-River works, climbs the riverside to Grand
 *  Central, boards for the Lighthouse, then takes the long Hudson return. */
const ROUTE = [
  { p: [200, 1215], lm: 'a' },
  { p: [240, 1140], stop: 'a1' },
  { p: [280, 1060], stop: 'a2' },
  { p: [315, 985], stop: 'b1', seg: 'b' },
  { p: [350, 905], stop: 'b2' },
  { p: [395, 800], stop: 'b3' },
  { p: [450, 665], lm: 'b' },
  { p: [470, 800], stop: 'c1', seg: 'c' },
  { p: [490, 855], stop: 'c2' },
  { p: [505, 905], stop: 'c3' },
  { p: [540, 950], lm: 'c' },
  { p: [522, 862], stop: 'd1', seg: 'd' },
  { p: [530, 810], stop: 'd2' },
  { p: [538, 760], stop: 'd3' },
  { p: [548, 720], stop: 'd4' },
  { p: [520, 700], lm: 'd' },
  { p: [680, 600], stop: 'e1', seg: 'e' },
  { p: [715, 548], stop: 'e2' },
  { p: [750, 500], stop: 'e3' },
  { p: [805, 462], lm: 'e' },
  { p: [700, 430], seg: 'f' },
  { p: [560, 430] },
  { p: [430, 500] },
  { p: [340, 640] },
  { p: [290, 800] },
  { p: [265, 950] },
  { p: [270, 1040], stop: 'f1' },
  { p: [278, 1105], lm: 'f' },
];

/** The C1 ferry shortcut: around the Battery and up the East River, landing
 *  at the C1 dock (Kips Bay, just inside the river wall). */
const FERRY = [
  [200, 1215],
  [205, 1262],
  [250, 1286],
  [295, 1262],
  [322, 1212],
  [390, 1150],
  [520, 1108],
  [570, 1042],
  [575, 978],
  [568, 922],
  [548, 866],
  [485, 802],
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
  a: { lines: ['The Harbor', 'UNIT A'], x: 168, y: 1166, anchor: 'end' },
  b: { lines: ['The Library', 'UNIT B'], x: 422, y: 658, anchor: 'end' },
  c: { lines: ['The Waterworks', 'UNIT C'], x: 568, y: 958, anchor: 'start' },
  d: { lines: ['Grand Central', 'UNIT D'], x: 548, y: 693, anchor: 'start' },
  e: { lines: ['The Lighthouse', 'UNIT E'], x: 805, y: 405, anchor: 'middle' },
  f: { lines: ['The Printing House', 'UNIT F'], x: 250, y: 1110, anchor: 'end' },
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
    // The island reads on the grid's NE tilt; MANHATTAN rides the spine.
    place(360, 820, 'MANHATTAN', { size: 22, rotate: -62 }),
    place(880, 1290, 'BROOKLYN', { size: 20 }),
    place(1020, 820, 'QUEENS', { size: 20 }),
    place(90, 490, 'NEW JERSEY', { size: 16, rotate: -78 }),
    place(165, 750, 'Hudson River', { size: 17, rotate: -76, kind: 'water' }),
    place(552, 1012, 'East River', { size: 12, rotate: -73, kind: 'water' }),
    place(230, 1250, 'Upper Bay', { size: 15, kind: 'water' }),
    place(595, 335, 'CENTRAL PARK', { size: 15, rotate: -61 }),
    // Four neighbourhood small-caps along the spine (the narrative geography).
    place(300, 880, 'GREENWICH VILLAGE', { size: 9, rotate: -61 }),
    place(288, 737, 'CHELSEA', { size: 9, rotate: -61 }),
    place(415, 580, 'MIDTOWN', { size: 10, rotate: -61 }),
    place(722, 475, 'YORKVILLE', { size: 9, rotate: -61 }),
  ].join('\n');

  /* marginalia — re-placed into the downtown sheet's water/edge zones (the
     Hudson column on the left, the Upper Bay below the Battery, the East
     River and the Brooklyn/Queens waterfront). All ten ids kept verbatim. */
  const MG = {
    'storm-front': [95, 1085],
    'weather-vane': [700, 1290],
    'sea-serpent': [125, 845],
    'pigeon-post': [900, 555],
    'ticker-tape': [545, 1245],
    // The balloon and the barometer ride down the Hudson column; the pilot
    // chart tucks into the lower Hudson above the compass.
    'survey-balloon': [255, 555],
    barometer: [295, 415],
    'pilot-chart': [58, 1062],
    // A bridge toll-house by the lower East-River spans and an elevated-
    // railway pillar over the Queens waterfront.
    'bridge-toll': [555, 1150],
    'el-train': [930, 705],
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

  /* ── Cartographic detail (#120, R2.2): the named street layer, the engraved
     East-River bridges and a Hudson pier comb. In-style ink-500 hairlines on
     #layer-land; labels ≤11px and background-toned — the named streets give
     structure, the unnamed grid hint (opacity .22) gives texture, and none of
     it competes with the route or the stops. Endpoints projected from the
     real street geometry (see the header projection). ──────────────────── */

  const streetLabel = (id, text, offset = '30%', size = 9) =>
    `<text font-family="${T.fontDisplay}" font-style="italic" font-size="${size}" letter-spacing=".5" fill="${T.ink500}" stroke="none"><textPath href="#${id}" startOffset="${offset}">${text}</textPath></text>`;

  // Broadway: the full downtown run — one dashed diagonal from Central Park's
  // SW corner (Columbus Circle), kinking at Union Square, down to the Battery.
  const broadway = `<path id="rd-broadway" d="M465 504L436 613 411 796 395 853 363 967 311 1033 264 1103 206 1192" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}" stroke-dasharray="6 4"/>
${streetLabel('rd-broadway', 'Broadway', '55%', 11)}`;

  // Named avenues: continuous hairlines with tiny italic captions. Fifth runs
  // from the park's SE corner down the spine to Washington Square; Park from
  // 96th through Grand Central to Union Square; Seventh from the park's south
  // rim through Times Square into the Village.
  const avenues = [
    `<path id="rd-fifth" d="M538 544L405 792 358 903" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"/>`,
    streetLabel('rd-fifth', 'Fifth Avenue', '2%'),
    `<path id="rd-park" d="M703 315L504 671 419 843" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"/>`,
    streetLabel('rd-park', 'Park Avenue', '25%'),
    `<path id="rd-seventh" d="M478 521L423 632 325 830 273 938" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"/>`,
    streetLabel('rd-seventh', 'Seventh Avenue', '30%'),
  ].join('\n');

  // Named cross streets, river to river, with tiny mono small-caps labels at
  // the Hudson end (set just inland, above the line).
  const NAMED_STREETS = [
    ['14th', 238, 792, 546, 928],
    ['23rd', 227, 711, 536, 858],
    ['34th', 276, 619, 553, 765],
    ['42nd', 299, 563, 584, 720],
    ['57th', 358, 468, 656, 618],
  ];
  const crossStreets = NAMED_STREETS.map(
    ([name, x1, y1, x2, y2]) =>
      `<path d="M${x1} ${y1}L${x2} ${y2}"/><text x="${x1 + 12}" y="${y1 - 4}" font-family="${T.fontMono}" font-size="7" letter-spacing=".8" fill="${T.ink500}" stroke="none" style="font-variant:small-caps">${name}</text>`,
  ).join('');
  const crossStreetG = `<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}">${crossStreets}</g>`;

  // The unnamed grid hint between/around the named streets: three interpolated
  // parallels per named gap, plus short flanks beside Central Park (UWS to the
  // park's west edge, UES off its east edge). Texture, not survey — no labels.
  const gridLines = [];
  for (let g = 0; g < NAMED_STREETS.length - 1; g++) {
    const [, ax1, ay1, ax2, ay2] = NAMED_STREETS[g];
    const [, bx1, by1, bx2, by2] = NAMED_STREETS[g + 1];
    for (const t of [0.25, 0.5, 0.75]) {
      const x1 = Math.round(ax1 + (bx1 - ax1) * t);
      const y1 = Math.round(ay1 + (by1 - ay1) * t);
      const x2 = Math.round(ax2 + (bx2 - ax2) * t);
      const y2 = Math.round(ay2 + (by2 - ay2) * t);
      gridLines.push(`M${x1} ${y1}L${x2} ${y2}`);
    }
  }
  // UWS flank: Hudson shore to the park's west edge.
  for (const [x1, y1, x2, y2] of [
    [385, 419, 487, 464],
    [412, 367, 516, 413],
    [435, 313, 545, 361],
    [465, 262, 574, 310],
    [493, 210, 603, 258],
  ]) {
    gridLines.push(`M${x1} ${y1}L${x2} ${y2}`);
  }
  // UES flank: the park's east edge to the East River.
  for (const [x1, y1, x2, y2] of [
    [587, 457, 722, 517],
    [616, 404, 758, 467],
    [646, 351, 785, 412],
    [675, 298, 783, 346],
  ]) {
    gridLines.push(`M${x1} ${y1}L${x2} ${y2}`);
  }
  const gridHint = `<g opacity=".22" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"><path d="${gridLines.join('')}"/></g>`;

  // Downtown irregulars: Wall Street, Canal Street and the Bowery — the short
  // named lanes where the grid dissolves.
  const irregulars = [
    `<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"><path d="M225 1162L271 1211M219 989L348 1062"/></g>`,
    `<text x="222" y="1156" text-anchor="end" font-family="${T.fontMono}" font-size="7" letter-spacing=".8" fill="${T.ink500}" stroke="none" style="font-variant:small-caps">wall st</text>`,
    `<text x="240" y="986" font-family="${T.fontMono}" font-size="7" letter-spacing=".8" fill="${T.ink500}" stroke="none" style="font-variant:small-caps">canal st</text>`,
    `<path id="rd-bowery" d="M345 1095L388 928" fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}"/>`,
    streetLabel('rd-bowery', 'the Bowery', '12%', 8),
  ].join('\n');

  // Named squares along Broadway: tiny open-square glyphs + 8px small-caps.
  const squareAt = (x, y, name, lx, ly, anchor = 'end') =>
    `<g><rect x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" transform="rotate(29 ${x} ${y})" fill="${T.p50}" stroke="${T.ink500}" stroke-width="${W.detail24}"/><text x="${lx}" y="${ly}" text-anchor="${anchor}" font-family="${T.fontDisplay}" font-size="8" letter-spacing=".6" fill="${T.ink500}" stroke="none" style="font-variant:small-caps">${name}</text></g>`;
  const squares = [
    squareAt(395, 853, 'union sq', 387, 867),
    squareAt(411, 796, 'madison sq', 422, 788, 'start'),
    squareAt(436, 613, 'times sq', 447, 610, 'start'),
  ].join('\n');

  // Hudson pier comb: short ticks off the West-Side waterfront into the river,
  // following the island's Hudson shore from Tribeca up past 57th.
  const PIERS = [
    [171, 1105],
    [179, 1047],
    [217, 989],
    [224, 931],
    [228, 873],
    [235, 815],
    [224, 757],
    [233, 699],
    [261, 641],
    [276, 583],
    [315, 525],
    [351, 467],
  ];
  const pierComb = `<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}" stroke-linejoin="round"><path d="${PIERS.map(([x, y]) => `M${x} ${y}l-22 9`).join('')}"/></g>`;

  // East-River bridges, engraved at the crossings (Brooklyn, Manhattan,
  // Williamsburg along the lower river; Queensboro beside the Lighthouse).
  const bridgeAt = (id, x, y, rot = 0) =>
    `<g id="br-${id}" transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}"><title>${bridges[id].title}</title>${bridges[id].art}</g>`;
  // Each translate pre-compensates the rotation so the art's deck center
  // lands on the channel midpoint; rotations follow the real crossings.
  const bridgeArt = [
    bridgeAt('brooklyn', 403, 1153, 46),
    bridgeAt('manhattan', 461, 1114, 50),
    bridgeAt('williamsburg', 526, 1067, 16),
    bridgeAt('queensboro', 695, 604, 32),
  ].join('\n');

  const landDetail = `${pierComb}\n${gridHint}\n${crossStreetG}\n${avenues}\n${broadway}\n${irregulars}\n${squares}\n${bridgeArt}`;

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

  // Scale recalibrated to the downtown crop: 1 mile ≈ 157px (the survey scale
  // is 10839px/°lat ÷ 69.05mi/° ≈ 157). Show 0 – ½ – 1 mile, quarter ticks.
  const scaleBar = `<g id="scale-of-miles" transform="translate(96 1345)">
<text x="78.5" y="-10" text-anchor="middle" font-family="${T.fontDisplay}" font-size="11" letter-spacing="2" fill="${T.ink700}" style="font-variant:small-caps">scale of miles</text>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.primary24}"><path d="M0 0h157M0 -5V5M78.5 -5V5M157 -5V5"/></g>
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail24}"><path d="M39.25 -3v6M117.75 -3v6"/></g>
<g font-family="${T.fontDisplay}" font-size="10" text-anchor="middle" fill="${T.ink700}"><text x="0" y="15">0</text><text x="78.5" y="15">½</text><text x="157" y="15">1</text></g>
</g>`;

  const ship = `<g id="plate-ship" transform="translate(185 1290)" aria-hidden="true">
<g fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"><path d="M0 22q10 8 32 0l6-8H-4zM10 12V-8q14 6 0 20M16 12V-4q12 5 0 16M10 -8v20M28 14h-24"/></g>
</g>`;

  // A second sloop riding the Hudson off Greenwich Village, smaller and
  // heeled the other way.
  const sloop = `<g id="plate-sloop" transform="translate(105 935)" aria-hidden="true">
<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail48}" stroke-linejoin="round"><path d="M0 16q7 6 23 0l4-6H-3zM8 8V-6q10 4 0 14M8 -6v14M19 10h-17"/></g>
</g>`;

  const ferryD = smoothPath(FERRY);

  const svg = `${header('48px (map plate, 1200x1400)', 'rubric')}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1400" width="1200" height="1400" fill="none" stroke-linejoin="round" role="img" aria-labelledby="map-title">
<title id="map-title">Atlas of Agents — a surveyor's map of downtown Manhattan, the Battery up to Central Park, traced from the course's taxi-zone shapefile; six unit landmarks on a dotted expedition route with sixteen lesson stops.</title>
${patternDefs('hatch', 'stipple', 'contour')}
<g id="layer-water">
<rect width="1200" height="1400" fill="${T.paper}"/>
<rect x="16" y="16" width="1168" height="1368" fill="${T.p50}"/>
<rect x="16" y="16" width="1168" height="1368" fill="url(#pat-hatch)" opacity=".10"/>
<g fill="none" stroke="${T.ink500}" stroke-width="${W.detail24}" opacity=".18" stroke-linejoin="round">
<path d="M120 1010q30 -180 90 -330M230 560q40 -150 100 -260M250 1310q110 -30 60 -130"/>
<path d="M885 130q20 -40 30 -90M805 395q15 -35 20 -70"/>
</g>
</g>
<g id="layer-land" fill="${T.p300}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round">
<path id="land-new-jersey" fill="${T.p200}" d="M28 28h330l-52 172-43 200-26 70-67 160-60 160-55 160-20 146-7 44z"/>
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
<g id="map-compass" transform="translate(64 1185)">${compassRose({ accent: true })}</g>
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

/** Mini viewBox for the roster locator — LANDSCAPE (owner request): the
 *  drawer is wide, so the island lies horizontally, downtown on the left,
 *  uptown on the right. `rot` turns the plate clockwise so the island's spine
 *  (the Battery → the park, ~21° off vertical on the world plate) runs flat
 *  along the x-axis — a strip-map, the Hudson reading along the top. The fit
 *  window is COMPUTED from the route + landmarks (padded), so future world-
 *  plate re-layouts re-fit automatically. */
const RM = {
  vb: { w: 460, h: 150 },
  inset: 12,
  rot: 69, // degrees clockwise: world-plate spine → horizontal
  pad: 46, // world-px breathing room around the route/landmark bbox
};

/** Rotation + uniform-scale affine: world-plate px → mini viewBox px.
 *  `map` transforms points; `mapDelta` transforms relative path deltas
 *  (rotation + scale, no translation). Deterministic; rounds to 0.1. */
function rosterTransform() {
  const { vb, inset, rot, pad } = RM;
  const r1 = (n) => Math.round(n * 10) / 10;
  const phi = (rot * Math.PI) / 180;
  const c = Math.cos(phi);
  const sn = Math.sin(phi);
  const rotate = ([x, y]) => [x * c - y * sn, x * sn + y * c];

  // Rotated content bbox of every route point + landmark, padded.
  const pts = [...ROUTE.map((r) => r.p), ...Object.values(LM).map(({ x, y }) => [x, y])].map(
    rotate,
  );
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs) - pad;
  const x1 = Math.max(...xs) + pad;
  const y0 = Math.min(...ys) - pad;
  const y1 = Math.max(...ys) + pad;

  const s = Math.min((vb.w - inset * 2) / (x1 - x0), (vb.h - inset * 2) / (y1 - y0));
  const tx = inset + ((vb.w - inset * 2) - (x1 - x0) * s) / 2 - x0 * s;
  const ty = inset + ((vb.h - inset * 2) - (y1 - y0) * s) / 2 - y0 * s;

  return {
    s,
    map: (p) => {
      const [rx, ry] = rotate(p);
      return [r1(rx * s + tx), r1(ry * s + ty)];
    },
    mapDelta: ([dx, dy]) => {
      const [rx, ry] = rotate([dx, dy]);
      return [r1(rx * s), r1(ry * s)];
    },
  };
}

export function buildRosterMap(geoDir) {
  const { boroughs } = loadGeo(geoDir);
  const { map, mapDelta } = rosterTransform();

  /* Manhattan silhouette only (the borough the crop is zoomed onto), reusing
     the projected island path from geo.mjs then affine-scaled into the mini
     box. A coarser min-area cull (the world map uses 8) at this small size. */
  const manhattan = boroughs.find((f) => f.properties.borough === 'Manhattan');
  // Keep only the main island ring; drop the bay/river islets (Randall's and
  // Roosevelt survive a 9k cull at the downtown-sheet scale and read as stray
  // blobs in the strip) so the locator stays one clean shape.
  const worldD = manhattan ? featureToPath(manhattan, 40000) : null;
  // Re-express the world-plate path `d` in mini coords by transforming each
  // absolute/relative command's numbers. featureToPath emits only M/h/v/l/Z,
  // so a light tokenizer suffices and stays deterministic. Under rotation the
  // h/v deltas become 2-D, so relative commands are re-emitted as `l`.
  const landD = worldD ? scalePathD(worldD, map, mapDelta) : '';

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

  return `${header(`roster locator (${RM.vb.w}x${RM.vb.h}, landscape)`, 'none')}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${RM.vb.w} ${RM.vb.h}" width="${RM.vb.w}" height="${RM.vb.h}" fill="none" stroke-linejoin="round" role="img" aria-labelledby="rmap-title">
<title id="rmap-title">A compact strip-map of the island of Manhattan, downtown at the left and uptown at the right, with the expedition route and its sixteen lesson stops.</title>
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

/** Transform every coordinate in a featureToPath() `d` (M/h/v/l/Z only):
 *  absolute M through `map`, relative h/v/l through `mapDelta` (rotation +
 *  scale, so axis-aligned h/v become 2-D and are re-emitted as `l`).
 *  Deterministic, no regex state. Returns mini-coord `d`. */
function scalePathD(d, map, mapDelta) {
  const tokens = d.match(/[MmHhVvLlZz]|-?\d+(?:\.\d+)?/g) ?? [];
  let out = '';
  let i = 0;
  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (cmd === 'M') {
      const x = Number(tokens[i++]);
      const y = Number(tokens[i++]);
      const [mx, my] = map([x, y]);
      out += `M${mx} ${my}`;
    } else if (cmd === 'h') {
      const [rx, ry] = mapDelta([Number(tokens[i++]), 0]);
      out += `l${rx} ${ry}`;
    } else if (cmd === 'v') {
      const [rx, ry] = mapDelta([0, Number(tokens[i++])]);
      out += `l${rx} ${ry}`;
    } else if (cmd === 'l') {
      const dx = Number(tokens[i++]);
      const dy = Number(tokens[i++]);
      const [rx, ry] = mapDelta([dx, dy]);
      out += `l${rx} ${ry}`;
    } else if (cmd === 'Z' || cmd === 'z') {
      out += 'Z';
    }
  }
  return out;
}
