/**
 * openers.mjs — the unit-opener spot illustrations (design/02 §Asset
 * production; §Layout §1: "one ink line-art spot illustration that
 * stroke-draws on first view"). Launch units A–C; D–F stay uncharted
 * until wave 3.
 *
 * Each plate is a 340×200 scene at 48px-grid weights (2.5 primary /
 * 1.5 detail), instruments and objects only — no humans, per the emblem
 * rule's spirit. STROKE-DRAWABLE CONTRACT: every piece of linework is a
 * continuous stroked path carrying `pathLength="1"` plus a `data-draw`
 * order index (1 = primary structure, 2 = detail), so the `.ink-draw`
 * utility (src/styles/global.css + src/scripts/ink-draw.ts) can run the
 * Tier-M stroke-dashoffset draw with nothing but CSS transitions.
 * Fills, patterns and the single accent carry `data-fade` and fade in
 * as the linework finishes. With no JS (or in the gallery) the SVGs are
 * simply static engravings — the hooks are inert.
 */

import { T, W } from './svg.mjs';

const P = `fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-linejoin="round"`;
const D = `fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"`;

/** A drawable path: normalized length + draw-order hook on the element
 *  itself (not the group), so SVGO's group collapsing can never strand
 *  the hook. Adjacent drawables with identical attrs may merge — the
 *  merged path still draws sequentially, which is exactly the quill. */
const dp = (order, d) => `<path pathLength="1" data-draw="${order}" d="${d}"/>`;
const dc = (order, cx, cy, r) =>
  `<circle pathLength="1" data-draw="${order}" cx="${cx}" cy="${cy}" r="${r}"/>`;
const de = (order, cx, cy, rx, ry) =>
  `<ellipse pathLength="1" data-draw="${order}" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;

/* ════════════════════════════════════════════════════════════════════════
 * A — THE HARBOR. Arrival: the packet ship made fast at the dock, gangway
 * down, a sea chest landed, signal flags flying. Accent: one rubric flag.
 * ════════════════════════════════════════════════════════════════════════ */

const HULL = 'M44 116Q120 128 192 120L188 154Q124 162 64 154Q48 138 44 116Z';

const harborA = {
  accent: 'rubric (the hoisted signal flag)',
  title:
    'Unit A opener — The Harbor. The packet ship made fast, gangway down; a sea chest waits on the dock and the signal flags say a survey is beginning.',
  patterns: ['hatch'],
  art: `
<g data-fade="1" stroke="none">
  <path d="${HULL}" fill="${T.p100}"/>
  <path d="M44 116Q120 128 192 120L190 130Q120 138 46 126Z" fill="url(#pat-hatch)"/>
  <path d="M258 140v-12q13-7 26 0v12z" fill="${T.p200}"/>
</g>
<g data-fade="1" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round">
  <path d="M109.6 37 118.3 39.3 118.3 49.3 109.6 47Z" fill="${T.rubric}" stroke="none"/>
  <path d="M123.2 40.5 131.9 42.8 131.9 52.8 123.2 50.5Z" fill="${T.p300}"/>
  <path d="M136.8 44 145.5 46.3 139.5 53.5Z" fill="${T.p200}"/>
</g>
<g ${P}>
  ${dp(1, 'M6 160h328')}
  ${dp(1, HULL)}
  ${dp(1, 'M98 122V34M152 122V48')}
  ${dp(1, 'M76 54h44M68 70h60M126 62h52')}
  ${dp(1, 'M46 118L12 100')}
  ${dp(1, 'M208 140h126M208 146h126')}
  ${dp(1, 'M214 146v32M250 146v30M288 146v28M326 146v26')}
  ${dp(1, 'M172 122l46 20M167 128l46 20')}
  ${dp(1, 'M258 140v-12M284 140v-12M258 128q13-7 26 0M258 140h26')}
  ${dc(1, 18, 157, 5)}
</g>
<g ${D}>
  ${dp(2, 'M16 170q9-6 18 0t18 0t18 0M140 182q9-6 18 0t18 0t18 0M262 172q9-6 18 0t18 0M8 188q9-6 18 0t18 0M286 186q8-5 16 0t16 0')}
  ${dp(2, 'M78 56q20 7 40 0M70 72q26 9 52 0M128 64q24 8 48 0')}
  ${dp(2, 'M46 126Q120 138 190 130')}
  ${dp(2, 'M98 34L16 102M98 34L152 48M152 48L190 116')}
  ${dp(2, 'M152 48q8-4 14-1')}
  ${dp(2, 'M196 44q4-5 8 0q4-5 8 0M218 32q3-4 6 0q3-4 6 0')}
  ${dp(2, 'M44 120Q30 140 21 153M18 152v-4')}
  ${dp(2, 'M183.5 127 178.5 132M195 132 190 137M206.5 137 201.5 142')}
  ${dp(2, 'M266.5 126v14M275.5 126v14')}
  ${dp(2, 'M224 140v6M240 140v6M250 140v6M294 140v6M312 140v6')}
  ${dp(2, 'M214 156l36 18M250 156l-36 18')}
</g>`,
};

/* ════════════════════════════════════════════════════════════════════════
 * B — THE LIBRARY. The lab manual open on its reading stand, charts rolled
 * and waiting, the rare-books gate ajar. Accent: the rubric ribbon
 * bookmark.
 * ════════════════════════════════════════════════════════════════════════ */

const PAGE_L = 'M170 92q-17-8-33 0l2 21q15-7 31-1z';
const PAGE_R = 'M170 92q17-8 33 0l-2 21q-15-7-31-1z';
const DESK = 'M132 116h76l8 16H124z';
const VAULT = 'M246 178V107q34-25 68 0v71z';

const libraryB = {
  accent: 'rubric (the manual’s ribbon bookmark)',
  title:
    'Unit B opener — The Library. The lab manual lies open on its reading stand, the charts are rolled and waiting, and the rare-books gate stands ajar.',
  patterns: ['hatch'],
  art: `
<g data-fade="1" stroke="none">
  <path d="${VAULT}" fill="url(#pat-hatch)"/>
  <path d="${DESK}" fill="${T.p200}"/>
  <path d="M58 156h44v22H58z" fill="url(#pat-hatch)"/>
  <path d="${PAGE_L}" fill="${T.p50}"/>
  <path d="${PAGE_R}" fill="${T.p50}"/>
  <path d="M166 114l-2 22 4-4 4 4-1-22z" fill="${T.rubric}"/>
</g>
<g ${P}>
  ${dp(1, 'M10 178h320')}
  ${dp(1, 'M240 178V104q40-30 80 0v74')}
  ${dp(1, 'M320 106L272 114V186L320 178Z')}
  ${dp(1, `${PAGE_L}M170 92q17-8 33 0l-2 21q-15-7-31-1`)}
  ${dp(1, DESK)}
  ${dp(1, 'M162 171l4-39M178 171l-4-39M144 178v-7h48v7')}
  ${dp(1, 'M56 178v-24M102 178v-24M54 154h50')}
  ${dp(1, 'M66 154V112M78 154V114')}
  ${dp(1, 'M86 154L96 116M98 154L106 120')}
  ${dp(1, 'M40 178L60 134M47 178L67 137')}
  ${dp(1, 'M110 34h20l-4 7h-12z')}
</g>
<g ${D}>
  ${dp(2, 'M14 184h312')}
  ${dp(2, 'M246 178V107q34-25 68 0v71')}
  ${dp(2, 'M308 108V180M296 110V182M284 112V184M320 140L272 148')}
  ${dc(2, 278, 148, 4)}
  ${dp(2, 'M278 152v6')}
  ${dp(2, 'M248 132h20M248 152h20')}
  ${dp(2, 'M251 132v-9M255 132v-11M259 132v-8M263 132v-10M251 152v-9M256 152v-11M261 152v-8')}
  ${dp(2, 'M145 99q11-5 21-2M145 106q11-5 21-2M195 99q-11-5-21-2M195 106q-11-5-21-2M170 92v21')}
  ${dp(2, 'M164 145h12')}
  ${dp(2, 'M56 166h46')}
  ${de(2, 72, 112, 6, 2.8)}
  ${dc(2, 101, 117, 5)}
  ${dc(2, 101, 117, 1.8)}
  ${dc(2, 63.5, 135, 4.5)}
  ${dc(2, 63.5, 135, 1.6)}
  ${dp(2, 'M65 130l13 1')}
  ${dp(2, 'M120 4v22M120 26q3.5 3.5 0 8-3.5-4.5 0-8')}
</g>`,
};

/* ════════════════════════════════════════════════════════════════════════
 * C — THE WATERWORKS. The great valve wheel over the junction, the
 * contract sealed in wax on its face, water running through the filter
 * grate (two coarse lines in, three fine lines out). Accent: wax.
 * ════════════════════════════════════════════════════════════════════════ */

const waterworksC = {
  accent: 'wax (the contract seal on the junction)',
  title:
    'Unit C opener — The Waterworks. The great valve wheel stands over the junction, the contract is sealed in wax on its face, and the water runs out through the filter grate cleaner than it came in.',
  patterns: ['hatch'],
  art: `
<g data-fade="1" stroke="none">
  <path d="M8 118h324v28H8z" fill="${T.p100}"/>
  <path d="M140 108h40v48h-40z" fill="${T.p200}"/>
  <path d="M168 108h12v48h-12z" fill="url(#pat-hatch)"/>
</g>
<g data-fade="1" stroke="none">
  <g fill="${T.wax}">
    <circle cx="160" cy="130" r="10.5"/>
    <circle cx="151.5" cy="135" r="3"/>
    <circle cx="168" cy="124.5" r="2.6"/>
    <path d="M155 139l-4 14 5-3z"/>
    <path d="M165 139l4 14-5-3z"/>
  </g>
  <g fill="none" stroke="${T.p50}" stroke-width="${W.detail48}" stroke-linejoin="round">
    <circle cx="160" cy="130" r="7"/>
    <path d="M160 124.5l1.6 3.9 3.9 1.6-3.9 1.6-1.6 3.9-1.6-3.9-3.9-1.6 3.9-1.6z"/>
  </g>
</g>
<g ${P}>
  ${dp(1, 'M8 184h324')}
  ${dp(1, 'M8 118h132M8 146h132M180 118h62M180 146h62M266 118h66M266 146h66')}
  ${dp(1, 'M140 108h40v48h-40z')}
  ${dp(1, 'M136 112v36M184 112v36')}
  ${dp(1, 'M160 84v24M152 100h16')}
  ${dc(1, 160, 58, 26)}
  ${dc(1, 160, 58, 4.5)}
  ${dp(1, 'M242 112h24v40h-24z')}
  ${dp(1, 'M60 118v-9')}
  ${dc(1, 60, 100, 9)}
  ${dp(1, 'M52 146l-8 38M68 146l8 38M282 146l-8 38M298 146l8 38')}
</g>
<g ${D}>
  ${dc(2, 160, 58, 21)}
  ${dp(2, 'M160 37v16.5M160 79V62.5M178.2 47.5 163.9 55.7M141.8 47.5 156.1 55.7M178.2 68.5 163.9 60.3M141.8 68.5 156.1 60.3')}
  ${dp(2, 'M248 116v32M254 116v32M260 116v32')}
  ${dp(2, 'M52 118v28M56 118v28M300 118v28M304 118v28')}
  ${dp(2, 'M16 127q10-5 20 0t20 0t20 0t20 0M20 139q10-5 20 0t20 0t20 0t20 0')}
  ${dp(2, 'M186 127q9-5 18 0t18 0M188 139q8-5 16 0t16 0')}
  ${dp(2, 'M272 124q8-4 16 0t16 0t16 0M272 133q8-4 16 0t16 0t16 0M272 142q8-4 16 0t16 0t16 0')}
  ${dp(2, 'M60 100l5-5M60 93v3M54 97l2 2M66 97l-2 2')}
  ${dc(2, 60, 100, 1.2)}
  ${dp(2, 'M46 170h30M276 170h30')}
  ${dp(2, 'M160 161q-2.4 3.6 0 6.6 2.4-3 0-6.6M160 173q-1.8 2.7 0 5 1.8-2.3 0-5')}
</g>`,
};

/* ════════════════════════════════════════════════════════════════════════
 * D — GRAND CENTRAL. The dispatch motif: the terminal concourse — arched
 * facade under the great departure clock, the timetable board chalked with
 * the next departures, and twelve parallel tracks fanning from the throat
 * with the overnight trains pulling out under lantern light. Echoes the D4
 * fleet-board fan-out and the D-stop glyphs (magnifier/parallel-tracks/
 * lantern/timetable). Accent: gilt (the concourse clock face).
 * ════════════════════════════════════════════════════════════════════════ */

/* The terminal concourse on the left: a square head-house, hipped pediment,
 * the great departure clock on the gable, one arched portal. */
const CONCOURSE = 'M20 150V64l30-26 30 26v86z';
const PORTAL = 'M34 150V104q16-16 32 0v46z';

/* The timetable board, centre: a chalked departures schedule on its post. */
const BOARD = 'M120 56h70v52h-70z';

/* Twelve parallel departure tracks fanning from the throat (212,150) out to
 * the right neatline — the D4 fleet-board fan-out and the D2 parallel-tracks
 * glyph in one figure. Splayed evenly across the lower-right quarter. */
const trackFan = (() => {
  const ox = 212;
  let d = '';
  for (let i = 0; i < 12; i++) {
    const oy = Math.round((150 - i * 1.2) * 10) / 10; // throat splays 150..136.8
    const y = Math.round((96 + i * 5.6) * 10) / 10; // 96..158 at x=336
    d += `M${ox} ${oy}L336 ${y}`;
  }
  return d;
})();

/* A small departing locomotive (boiler + cab + stack), (x,y) lower-left. */
const loco = (x, y) =>
  `M${x} ${y}h34v-18h-13l-4-9h-17zM${x} ${y - 8}h34M${x + 21} ${y - 18}V${y - 27}h8v9M${x + 5} ${y - 18}v-5h6v5`;

const grandCentralD = {
  accent: 'gilt (the concourse departure clock)',
  title:
    'Unit D opener — Grand Central. The terminal concourse under the great departure clock, the timetable board chalked with the next departures, and the overnight trains pulling out on twelve parallel tracks.',
  patterns: ['hatch'],
  art: `
<g data-fade="1" stroke="none">
  <path d="${CONCOURSE}" fill="${T.p100}"/>
  <path d="M50 38 80 64H20z" fill="url(#pat-hatch)"/>
  <path d="${PORTAL}" fill="${T.p50}"/>
  <path d="${BOARD}" fill="${T.p200}"/>
  <path d="M120 56h70v11h-70z" fill="url(#pat-hatch)"/>
</g>
<g data-fade="1" stroke="none">
  <circle cx="50" cy="54" r="10" fill="${T.gilt}"/>
  <circle cx="50" cy="54" r="6.8" fill="${T.p50}"/>
</g>
<g ${P}>
  ${dp(1, 'M6 178h328')}
  ${dp(1, `${CONCOURSE}M50 38 20 64h60z`)}
  ${dp(1, PORTAL)}
  ${dc(1, 50, 54, 10)}
  ${dp(1, `${BOARD}M120 67h70`)}
  ${dp(1, 'M155 108v18M140 126h30')}
  ${dp(1, trackFan)}
  ${dp(1, loco(228, 166))}
  ${dp(1, loco(294, 138))}
</g>
<g ${D}>
  ${dp(2, 'M50 47v7l6 4')}
  ${dp(2, 'M50 36V31M44 54h-4M60 54h-4')}
  ${dp(2, 'M40 100q10-9 20 0M50 100v50')}
  ${dp(2, 'M126 76h26M158 76h26M126 82h30M160 82h24M126 88h22M154 88h30M126 94h26M158 94h22M126 100h30')}
  ${dp(2, 'M155 56v-10M148 46h14')}
  ${dc(2, 238, 166, 3.4)}
  ${dc(2, 252, 166, 3.4)}
  ${dc(2, 304, 138, 3.4)}
  ${dc(2, 318, 138, 3.4)}
  ${dp(2, 'M212 150h124M212 150q-4 4 0 8M212 154h120')}
  ${dp(2, 'M202 132h7v9h-7zM205.5 132v-5M202 129h7M202 141l1.5 4h4l1.5-4')}
</g>`,
};

/* ════════════════════════════════════════════════════════════════════════
 * E — THE LIGHTHOUSE. Autopilot: the beacon that keeps its own watch — the
 * tower on its rocks throwing its beam out to sea (= the headless/CI run, E1),
 * the keeper's schedule clock on the wall (the scheduled routine, E2), and the
 * lamp mechanism on its bench — the Fresnel lens being trued (the lab-kit
 * lamp-design, E3). Accent: gilt (the lit lamp in the lantern room).
 * ════════════════════════════════════════════════════════════════════════ */

/* The tower: a tapered shaft on the rocks, lantern room + gallery on top. */
const TOWER = 'M62 150 70 70h28l8 80z';
const LANTERN = 'M68 70V52h32v18z';
const ROCKS = 'M30 168q14-16 30-12t34-2 32 8 24-2';

const lighthouseE = {
  accent: 'gilt (the lit lamp in the lantern room)',
  title:
    'Unit E opener — The Lighthouse. The beacon keeps its own watch: the tower throws its beam out to sea, the keeper’s schedule-clock hangs on the wall, and the lamp mechanism is trued on the bench — the run that needs no keeper.',
  patterns: ['hatch'],
  art: `
<g data-fade="1" stroke="none">
  <path d="${TOWER}" fill="${T.p100}"/>
  <path d="M62 150 70 70h28l8 80z" fill="none"/>
  <path d="M70 70 74 44h20l4 26z" fill="url(#pat-hatch)"/>
  <path d="${LANTERN}" fill="${T.p50}"/>
  <path d="M106 58 320 36v8L106 70z" fill="${T.p100}" opacity=".55"/>
  <path d="M106 60 320 72v8L106 78z" fill="${T.p100}" opacity=".55"/>
  <path d="M234 100h54v52h-54z" fill="${T.p200}"/>
  <path d="M234 100h54v12h-54z" fill="url(#pat-hatch)"/>
</g>
<g data-fade="1" stroke="none">
  <circle cx="84" cy="61" r="6.5" fill="${T.gilt}"/>
  <circle cx="84" cy="61" r="3.2" fill="${T.p50}"/>
</g>
<g ${P}>
  ${dp(1, 'M6 168h328')}
  ${dp(1, TOWER)}
  ${dp(1, LANTERN)}
  ${dp(1, 'M64 70h40M66 52h36M70 44h28l-4-8H74z')}
  ${dp(1, 'M76 36V24h16v12')}
  ${dp(1, 'M106 56 320 34M106 64 320 86')}
  ${dp(1, ROCKS)}
  ${dp(1, 'M234 100h54v52h-54z')}
  ${dc(1, 261, 132, 17)}
  ${dp(1, 'M252 168h18l-3-16h-12z')}
</g>
<g ${D}>
  ${dp(2, 'M72 88h24M74 108h22M76 128h20')}
  ${dp(2, 'M84 52v-8M80 40h8')}
  ${dp(2, 'M110 50 318 22M110 70 318 98')}
  ${dc(2, 261, 132, 13)}
  ${dp(2, 'M261 121v11l8 5M261 119v-3M261 145v3M250 132h-3M275 132h3')}
  ${dp(2, 'M240 100v-6h42v6')}
  ${dp(2, 'M255 152h12')}
  ${dp(2, 'M36 158q9-5 18 0t18 0t18 0t18 0M30 166q8-5 16 0t16 0')}
  ${dp(2, 'M70 90q10-4 20 0M72 110q9-4 18 0M74 130q8-4 16 0')}
</g>`,
};

/* ════════════════════════════════════════════════════════════════════════
 * F — THE PRINTING HOUSE. The payoff: the press that runs itself. A platen
 * press with its great fly-wheel, a belt looping back on itself off a second
 * wheel (the research loop — the system feeding its own output back in, F1),
 * and a proof / ticker sheet running off the cylinder. Accent: rubric (the
 * fresh impression — the proof mark on the sheet).
 * ════════════════════════════════════════════════════════════════════════ */

/* The cast-iron press frame: twin side posts under a top cap, the platen bar
 * across the bed. The fly-wheel is the drive; a belt loops down and back
 * through a smaller idler — the visible feedback loop. A proof sheet runs out
 * to the right carrying the struck impression. */
const FRAME = 'M40 150V52h70v98z';
const PLATEN = 'M50 132h50v14H50z';

const printingHouseF = {
  accent: 'rubric (the fresh impression on the proof sheet)',
  title:
    'Unit F opener — The Printing House. The press that runs itself: the platen press driven by its fly-wheel, a belt looping back through an idler — the research loop that feeds its own output in again — and the proof sheet running off the bed, the impression already struck.',
  patterns: ['hatch'],
  art: `
<g data-fade="1" stroke="none">
  <path d="${FRAME}" fill="${T.p100}"/>
  <path d="M40 52h70v14H40z" fill="url(#pat-hatch)"/>
  <path d="M50 78h50v40H50z" fill="${T.p50}"/>
  <path d="${PLATEN}" fill="${T.p200}"/>
  <path d="M232 100h96v52h-96z" fill="${T.p50}"/>
  <path d="M232 100h96v8h-96z" fill="url(#pat-hatch)"/>
</g>
<g data-fade="1" stroke="none">
  <path d="M252 116l3.2 7.2 7.8.6-6 5 1.9 7.6-6.9-4.2-6.9 4.2 1.9-7.6-6-5 7.8-.6z" fill="${T.rubric}"/>
</g>
<g ${P}>
  ${dp(1, 'M6 168h328')}
  ${dp(1, FRAME)}
  ${dp(1, 'M36 52h78M40 150h70M50 78h50v40H50z')}
  ${dp(1, PLATEN)}
  ${dp(1, 'M56 150v18M94 150v18')}
  ${dc(1, 158, 96, 30)}
  ${dc(1, 206, 138, 14)}
  ${dp(1, 'M232 100h96v52h-96z')}
  ${dp(1, 'M110 118h28l24 20')}
</g>
<g ${D}>
  ${dc(2, 158, 96, 24)}
  ${dc(2, 158, 96, 5)}
  ${dp(2, 'M158 71v6M158 115v6M133 96h6M177 96h6M141 79l4 4M171 109l4 4M141 113l4-4M171 83l4-4')}
  ${dc(2, 206, 138, 9)}
  ${dc(2, 206, 138, 3)}
  ${dp(2, 'M132 84 196 132M184 90 218 150')}
  ${dp(2, 'M75 78V60h12v18')}
  ${dp(2, 'M62 132h26v8H62z')}
  ${dp(2, 'M244 116h76M244 126h60M244 136h80M244 146h52')}
</g>`,
};

/** unit id → opener plate (launch wave: A, B, C; D ships at A5; E–F at A6). */
export const openers = {
  a: harborA,
  b: libraryB,
  c: waterworksC,
  d: grandCentralD,
  e: lighthouseE,
  f: printingHouseF,
};
