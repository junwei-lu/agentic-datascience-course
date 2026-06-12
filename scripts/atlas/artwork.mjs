/**
 * artwork.mjs — the drawn line of the Expedition Atlas, in one place.
 *
 * Every landmark, stop glyph, marginalia curiosity, ornament and stamp is
 * defined here and reused verbatim by the map and the standalone files, so
 * one hand demonstrably drew everything. Coordinates live on the 48px grid
 * (landmarks, ornaments, marginalia) or the 24px grid (lesson stops).
 */

import { T, W } from './svg.mjs';

const P48 = `fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-linejoin="round"`;
const D48 = `fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"`;
const P24 = `fill="none" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round"`;
const D24 = `fill="none" stroke="${T.ink700}" stroke-width="${W.detail24}" stroke-linejoin="round"`;

/* ════════════════════════════════════════════════════════════════════════
 * LANDMARKS — six engraved buildings on the 48px grid (ground line y=42).
 * Shading: pat-hatch on one roof face each; fills parchment only.
 * ════════════════════════════════════════════════════════════════════════ */

export const landmarks = {
  harbor: {
    unit: 'a',
    name: 'The Harbor',
    title: 'Unit A — Day One: The Harbor. Arrival; you hire your first hand at the dock.',
    patterns: ['hatch'],
    art: `<path d="M11 20l10-9 10 9z" fill="url(#pat-hatch)" stroke="none"/>
<g ${P48}><path d="M4 36h40M13 36V20h16v16M11 20l10-9 10 9M36 36V18l8 5"/></g>
<g ${D48}><path d="M8 36v6M16 36v6M32 36v6M40 36v6M19 36v-7h4v7M44 23v6a2 2 0 0 1-4 0M2 45q4-3 8 0t8 0t8 0t8 0t8 0"/><circle cx="26" cy="26" r="2"/></g>`,
  },
  library: {
    unit: 'b',
    name: 'The Library',
    title: 'Unit B — Onboarding: The Library. The Lab Manual is written; the rare-books vault holds the guardrails.',
    patterns: ['hatch'],
    art: `<path d="M7 16l17-10 17 10z" fill="url(#pat-hatch)" stroke="none"/>
<g ${P48}><path d="M4 42h40M7 38h34M9 34h30M13 34V21M20 34V21M28 34V21M35 34V21M9 21V16h30v5zM7 16l17-10 17 10"/></g>
<g ${D48}><path d="M11.6 21h2.8M18.6 21h2.8M26.6 21h2.8M33.6 21h2.8M11 38v-2.2M37 38v-2.2"/><circle cx="24" cy="11.5" r="1.8"/></g>`,
  },
  waterworks: {
    unit: 'c',
    name: 'The Waterworks',
    title: 'Unit C — The Methods: The Waterworks. SOPs codified; contracts filter at the pipe; plumbed into the data systems.',
    patterns: ['hatch'],
    art: `<path d="M6.5 15L14 6l7.5 9z" fill="url(#pat-hatch)" stroke="none"/>
<g ${P48}><path d="M4 42h40M8 36V15M20 36V15M6.5 15L14 6l7.5 9H6.5M24 36V24h14v12M38 30h7"/></g>
<g ${D48}><path d="M8 22h12M8 29h12M14 6V3M28.5 36v-5a2.5 2.5 0 0 1 5 0v5M26 45q4-3 8 0t8 0"/><circle cx="42.5" cy="30" r="2.2"/></g>`,
  },
  'grand-central': {
    unit: 'd',
    name: 'Grand Central',
    title: 'Unit D — The Lab at Scale: Grand Central. RAs dispatched; parallel tracks; overnight trains; the fleet timetable and the referee.',
    patterns: ['hatch'],
    art: `<path d="M8 20v-4h32v4z" fill="url(#pat-hatch)" stroke="none"/>
<g ${P48}><path d="M4 42h40M6 38V20h36v18M4 20h40M8 16h32"/><circle cx="24" cy="10.5" r="4.5"/></g>
<g ${D48}><path d="M10 38v-8a4.5 4.5 0 0 1 9 0v8M19.5 38v-8a4.5 4.5 0 0 1 9 0v8M29 38v-8a4.5 4.5 0 0 1 9 0v8M24 10.5V7.9M24 10.5l2 1.4M17.5 16l-2.2-2.2M30.5 16l2.2-2.2"/></g>`,
  },
  lighthouse: {
    unit: 'e',
    name: 'The Lighthouse',
    title: 'Unit E — Autopilot: The Lighthouse. The beacon mechanism; the keeper’s schedule; the lamp design, shipped.',
    patterns: ['hatch'],
    art: `<path d="M20 9q4-5 8 0z" fill="url(#pat-hatch)" stroke="none"/>
<g ${P48}><path d="M19 37.5L21.5 15h5L29 37.5M20 15V9h8v6M20 9q4-5 8 0M17.5 15h13M11 41q3-5 8-4.5h10q5-.5 8 4.5"/></g>
<g ${D48}><path d="M30.5 10l9.5-2.5M30.5 13l9.5 2.5M17.5 10L8 7.5M17.5 13L8 15.5M20.6 23h6.8M20 30h8M24 15V9M22.7 37.5v-4a1.3 1.3 0 0 1 2.6 0v4M2 45q4-3 8 0t8 0t8 0t8 0t8 0"/></g>`,
  },
  'printing-house': {
    unit: 'f',
    name: 'The Printing House',
    title: 'Unit F — The Payoff: The Printing House. The press that runs itself — research orchestrated on a loop, refereed, shipped as a report.',
    patterns: ['hatch'],
    art: `<path d="M10 16v-4h24v4z" fill="url(#pat-hatch)" stroke="none"/>
<g ${P48}><path d="M4 42h40M8 42V16h28v26M6 16h32M10 12h24M28 12V8h4v4"/></g>
<g ${D48}><path d="M18 42v-8a4 4 0 0 1 8 0v8M12 22h4v5h-4zM22 22h4v5h-4zM30 22h4v5h-4zM12 31h4v5h-4zM30 31h4v5h-4zM36 20h7M40.5 20v1.5M38.5 21.5h4v4.5h-4zM12.5 38.7l4-1.4 1 2.3-4 1.4z"/></g>`,
  },
};

/* ════════════════════════════════════════════════════════════════════════
 * LESSON STOPS — sixteen instrument/object glyphs on the 24px grid.
 * ════════════════════════════════════════════════════════════════════════ */

export const stops = {
  a1: {
    name: 'Dock bollard',
    title: 'A1 — first hands shaken at the dock.',
    art: `<g ${P24}><path d="M8.5 18v-7a3.5 3.5 0 0 1 7 0v7M6 18h12v2.5H6z"/></g>
<g ${D24}><path d="M3 13.5c3.5-2.5 14.5-2.5 18 0M3 13.5l1.8 1.6M21 13.5l-1.8 1.6"/></g>`,
  },
  a2: {
    name: 'Speaking trumpet',
    title: 'A2 — the speaking trumpet: say it plainly, the crew repeats it back.',
    art: `<g ${P24}><path d="M6.8 15.2L15 5.5l4.6 4L11 19.2zM19.6 9.5a3 3 0 0 1-1 4.4"/></g>
<g ${D24}><circle cx="5.6" cy="17.2" r="1.7"/><path d="M14 16.5l2.5 3M17 13.5l3 2.5M11.5 19.5l1 3"/></g>`,
  },
  b1: {
    name: 'Bound manual',
    title: 'B1 — the Lab Manual, written and bound.',
    art: `<g ${P24}><path d="M6 20.5V4.5a1 1 0 0 1 1-1h11.5v16H7a1.5 1.5 0 0 0 0 3h11.5v-2"/></g>
<g ${D24}><path d="M9.5 3.5v14M12.5 8h3.5M12.5 11h3.5"/></g>`,
  },
  b2: {
    name: "Surveyor's tripod",
    title: 'B2 — the reproducible home: the survey is set up the same way every time.',
    art: `<g ${P24}><path d="M12 9.5L5 21M12 9.5L19 21M12 10v11M7.5 5.5h9v3h-9z"/></g>
<g ${D24}><circle cx="12" cy="9.7" r="1.3"/><path d="M16.5 7H21M7.5 7H5M8.9 17.5h6.2"/></g>`,
  },
  b3: {
    name: 'Padlock',
    title: 'B3 — the rare-books vault: the guardrails.',
    art: `<g ${P24}><path d="M8 11V8a4 4 0 0 1 8 0v3M5.5 11h13v9.5h-13z"/></g>
<g ${D24}><circle cx="12" cy="14.6" r="1.5"/><path d="M12 16.1v2.4"/></g>`,
  },
  c1: {
    name: 'Quill and scroll',
    title: 'C1 — the standing orders, codified.',
    art: `<g ${P24}><path d="M4 14h12.5v5.5H4zM4 14a2.75 2.75 0 1 0 0 5.5M16.5 14a2.75 2.75 0 1 1 0 5.5"/></g>
<g ${D24}><path d="M8 16.5L19.5 3.5q1.5 3-1 5.5l-8 9M17 6.5l1.6 1.4"/></g>`,
  },
  c2: {
    name: 'Gate valve',
    title: 'C2 — the gate at the pipe: rules that enforce themselves.',
    art: `<g ${P24}><circle cx="12" cy="7.5" r="3.8"/><path d="M12 11.3v3.2M7 14.5h10v6H7zM3 17.5h4M17 17.5h4"/></g>
<g ${D24}><path d="M12 3.7v7.6M8.2 7.5h7.6M3 15.7v3.6M21 15.7v3.6"/></g>`,
  },
  c3: {
    name: 'Pipe junction',
    title: 'C3 — plumbed in: the warehouse joins the waterworks.',
    art: `<g ${P24}><path d="M3 9.5h18M3 14.5h7v6.5M14 14.5h7M14 14.5v6.5"/></g>
<g ${D24}><path d="M5 7.5v9M19 7.5v9M8 21h8M3 7.5v2M21 7.5v2"/></g>`,
  },
  d1: {
    name: 'Magnifier',
    title: 'D1 — research assistants dispatched to look closely.',
    art: `<g ${P24}><circle cx="10" cy="10" r="5.5"/><path d="M14 14l6.5 6.5"/></g>
<g ${D24}><path d="M7 9a3 3 0 0 1 2-2.6"/></g>`,
  },
  d2: {
    name: 'Parallel tracks',
    title: 'D2 — parallel tracks: worktrees never collide.',
    art: `<g ${P24}><path d="M8 3v18M16 3v18"/></g>
<g ${D24}><path d="M5.5 6.5h13M5.5 11.5h13M5.5 16.5h13"/></g>`,
  },
  d3: {
    name: 'Lantern',
    title: 'D3 — the overnight train runs by lantern light.',
    art: `<g ${P24}><path d="M8 7h8v9H8zM9 16h6l1 3H8zM10 7l.8-2.5h2.4L14 7M12 2.5v2"/></g>
<g ${D24}><path d="M12 10q1.6 1.5 0 3.5-1.6-2 0-3.5M8 11.5h8"/></g>`,
  },
  d4: {
    name: 'Timetable board',
    title: 'D4 — the fleet timetable, and the referee who reads it.',
    art: `<g ${P24}><path d="M4.5 4h15v12h-15zM12 16v5M9 21h6"/></g>
<g ${D24}><path d="M7 7.5h6M15.5 7.5h2M7 10.5h6M15.5 10.5h2M7 13h4"/></g>`,
  },
  e1: {
    name: 'Beacon',
    title: 'E1 — the beacon mechanism: lit without a keeper at the switch.',
    art: `<g ${P24}><path d="M7 12a5 5 0 0 0 10 0M12 3.5q2.2 2.7 0 5.5-2.2-2.8 0-5.5M12 17v2.5M8 19.5h8M9 21.5h6"/></g>
<g ${D24}><path d="M4.5 7.5l2.3 1.5M19.5 7.5l-2.3 1.5"/></g>`,
  },
  e2: {
    name: "Keeper's clock",
    title: 'E2 — the keeper’s schedule: rounds on the hour, kept by the clock.',
    art: `<g ${P24}><circle cx="12" cy="13" r="6.5"/><path d="M10.8 4h2.4M12 4v2.5"/></g>
<g ${D24}><path d="M12 13V9.2M12 13l2.8 1.4M12 2.5a1.5 1.5 0 0 1 0 3"/></g>`,
  },
  e3: {
    name: 'Crate',
    title: 'E3 — the lamp design, crated and shipped to other labs.',
    art: `<g ${P24}><path d="M4.5 6.5h15v13h-15zM4.5 10h15"/></g>
<g ${D24}><path d="M4.5 10l15 9.5M19.5 10l-15 9.5M10.5 6.5h3v3.5h-3z"/></g>`,
  },
  f1: {
    name: 'Hand press',
    title: 'F1 — the press runs itself; the loop ships the report.',
    art: `<g ${P24}><path d="M5.5 20.5V5h13v15.5M5.5 5L7 3.5h10L18.5 5M9 11h6v3.5H9zM3.5 20.5h17"/></g>
<g ${D24}><path d="M12 5v6M8.5 8h7M9.5 16.5h5v4h-5z"/></g>`,
  },
};

/* ════════════════════════════════════════════════════════════════════════
 * MARGINALIA — weather-motif curiosities (48px grid weights, drawn in a
 * loose 36x32 box so they sit quietly between map features).
 * ════════════════════════════════════════════════════════════════════════ */

export const marginalia = {
  'storm-front': {
    title:
      'A storm front off the Narrows. The research question begins here: when the weather turns, who still rides?',
    art: `<g ${P48}><path d="M9 17a5 5 0 0 1 5-5 6.5 6.5 0 0 1 12.4-1.4A4.5 4.5 0 0 1 26 19.5H10.5A4 4 0 0 1 9 17M29 13.5l-4.5 6.5h3.6l-4.1 7"/></g>
<g ${D48}><path d="M12 23l-2 5M17 23l-2 5M22 23l-2 5"/></g>`,
  },
  'weather-vane': {
    title:
      'The weather vane — Open-Meteo, the survey’s sky-watcher. Hourly observations, no key required.',
    art: `<g ${P48}><path d="M6 10h16l5 3-5 3H6l-4-3zM16 16v12M11 28h10"/></g>
<g ${D48}><path d="M6 10v6M16 5.5V10M16 3.5a1.6 1.6 0 0 1 0 3.2"/></g>`,
  },
  'sea-serpent': {
    title:
      'HERE BE OUTLIERS — negative fares, 90-mph crossings, trips that end before they begin. The deep water of every taxi month.',
    art: `<g ${P48}><path d="M4 22a6 6 0 0 1 12 0M20 22a6 6 0 0 1 12 0M36 22q0-9 7-9"/></g>
<g ${D48}><path d="M43 10q3 0 3 3l-3 1.5M43 13h2M2 22q-2.5-3 .5-5.5M2 27q4-3 8 0t8 0t8 0t8 0t8 0"/><circle cx="43.6" cy="11.6" r=".5" fill="${T.ink700}" stroke="none"/></g>`,
  },
  'pigeon-post': {
    title:
      'The pigeon post — an MCP courier. Letters pass between tools that never met, and arrive in the same envelope format.',
    art: `<g ${P48}><path d="M5 12q7-7 12-2 6-6 11 0-6-1-8 3l-3 6-3-6q-4-4-9-1M17 21l-1.5 4"/></g>
<g ${D48}><path d="M11 25h10v7H11zM11 25l5 3.5 5-3.5"/></g>`,
  },
  'ticker-tape': {
    title:
      'The ticker at the Printing House — results wired out as fast as the press can set them. Mind what you publish.',
    art: `<g ${P48}><circle cx="11" cy="12" r="6"/><circle cx="11" cy="12" r="1.8"/><path d="M17 12h7q4 0 4 4t-4 4h-7q-3.5 0-3.5 3.5"/></g>
<g ${D48}><path d="M19.5 10.2v3.6M23 10.2v3.6M26.5 11v4.4"/></g>`,
  },
  'survey-balloon': {
    title:
      'The Central Park station has watched the sky since 1869 — every storm in the demand panel passed over this meadow.',
    art: `<g ${P48}><circle cx="16" cy="10" r="7.5"/><path d="M13.5 23.5h5v4.5h-5z"/></g>
<g ${D48}><path d="M16 2.5v15M10 5.5q6 4 12 0M10 14.5q6-4 12 0M11.7 16.5l1.8 7M20.3 16.5l-1.8 7"/></g>`,
  },
  barometer: {
    title:
      'The barometer falls before the storm — and that fall is the experiment. D3 runs an event study around each weather shock, reading demand the days before and after, the storm standing in for the trial nobody could run on purpose.',
    art: `<g ${P48}><circle cx="16" cy="14" r="11"/><path d="M16 25v6M11 31h10"/></g>
<g ${D48}><circle cx="16" cy="14" r="6.5"/><path d="M16 14l4-5M16 14v-1.5M10.5 14h-1.5M23 14h-1.5M16 21.5V20"/><circle cx="16" cy="14" r="1" fill="${T.ink700}" stroke="none"/></g>`,
  },
  'pilot-chart': {
    title:
      'A pilot chart of the whole survey — sixteen stops, six landmarks, one expedition. The itinerary ledger below the map is the real route; this drawn world is the flourish laid over it. Follow either; arrive the same.',
    art: `<g ${P48}><path d="M5 7l8-3 9 3 4-2v22l-4 2-9-3-8 3z"/><path d="M13 4v22M22 7v22"/></g>
<g ${D48}><path d="M8 12q3-1 4 1M17 14q3 1 5-1M9 19h2M18 21h3"/><circle cx="9" cy="9.5" r="1.1" fill="${T.ink700}" stroke="none"/><circle cx="25" cy="18" r="1.1" fill="${T.ink700}" stroke="none"/></g>`,
  },
  'bridge-toll': {
    title:
      'The toll-house on the bridge approach — every crossing pays a fare. The demand panel counts those fares: each East-River span is a column in the join, each trip a row that already settled up.',
    art: `<g ${P48}><path d="M6 30V14h20v16M6 14l10-7 10 7M2 30h28M9 30V20h4v10M19 30V20h4v10"/></g>
<g ${D48}><path d="M16 11.5v-2M14 9.5h4M11 17h2M21 17h2"/></g>`,
  },
  'el-train': {
    title:
      'The elevated railway over the waterfront — the line that never touches the street. The agents run on rails like these: dispatched overnight, refereed at the platform, arriving while the city sleeps.',
    art: `<g ${P48}><path d="M5 13h22v9H5zM7 22v6M25 22v6M9 28v-3M23 28v-3M2 16l3-3M30 16l-3-3"/></g>
<g ${D48}><path d="M9 16.5h4v2.5h-4zM19 16.5h4v2.5h-4zM16 13v9"/></g>`,
  },
};

/* ════════════════════════════════════════════════════════════════════════
 * BRIDGES — the East-River crossings, engraved as suspension/cantilever
 * profiles on the 48px grid (drawn small, ~36px wide, set at the river so
 * they read at map scale). Placed in scripts/atlas/map.mjs #layer-land.
 * ════════════════════════════════════════════════════════════════════════ */

export const bridges = {
  brooklyn: {
    title:
      'The Brooklyn Bridge — the granite-towered crossing to Brooklyn, the first span on the lower river.',
    art: `<g ${P48}><path d="M2 30h44M9 30V8M37 30V8M7 12h4M35 12h4"/></g>
<g ${D48}><path d="M9 12q14 10 28 0M9 18q14 8 28 0M9 8v-2M37 8v-2M15 30v-9M23 30v-7M31 30v-9"/></g>`,
  },
  manhattan: {
    title:
      'The Manhattan Bridge — the steel suspension span, its towers in line behind the Brooklyn Bridge.',
    art: `<g ${P48}><path d="M2 28h44M10 28V9M36 28V9"/></g>
<g ${D48}><path d="M10 11q13 12 26 0M2 19q8-8 8 8M44 19q-8-8-8 8M10 9v-3M36 9v-3M17 28v-7M23 28v-6M29 28v-7"/></g>`,
  },
  williamsburg: {
    title:
      'The Williamsburg Bridge — the great trussed crossing upriver, the longest of the three lower spans.',
    art: `<g ${P48}><path d="M2 27h44M11 27V8M35 27V8"/></g>
<g ${D48}><path d="M11 10q12 11 24 0M11 27l24-17M35 27L11 10M11 8v-2M35 8v-2"/></g>`,
  },
  queensboro: {
    title:
      'The Queensboro Bridge — the cantilever span out to Queens, vaulting the Lighthouse island midstream.',
    art: `<g ${P48}><path d="M2 28h44M12 28V9M36 28V9M24 12v16"/></g>
<g ${D48}><path d="M12 28L24 12l12 16M12 13l12 6 12-6M12 9v-2M36 9v-2"/></g>`,
  },
};

/* ════════════════════════════════════════════════════════════════════════
 * ORNAMENTS — compass rose, fleurons, asterism.
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * The compass rose (brand mark / back-to-map button). Centered on (48,48),
 * outer ring r44. Accent: the north needle's east half fills rubric.
 */
export function compassRose({ accent = true, idPrefix = 'cp' } = {}) {
  const fillN = accent ? T.rubric : T.ink700;
  const pt = `${idPrefix}-pt`;
  const pt2 = `${idPrefix}-pt2`;
  return `<defs>
<g id="${pt}"><path d="M48 6l4.5 28L48 48z" fill="${fillN}" stroke="none"/><path d="M48 6l-4.5 28L48 48z" fill="${T.p100}" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"/></g>
<g id="${pt2}"><path d="M48 25l3 17-3 6z" fill="${T.ink700}" stroke="none"/><path d="M48 25l-3 17 3 6z" fill="${T.p100}" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"/></g>
</defs>
<circle cx="48" cy="48" r="44" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}"/>
<circle cx="48" cy="48" r="34" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}"/>
<circle cx="48" cy="48" r="39" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" pathLength="256" stroke-dasharray="2 6"/>
<use href="#${pt2}" transform="rotate(45 48 48)"/><use href="#${pt2}" transform="rotate(135 48 48)"/><use href="#${pt2}" transform="rotate(225 48 48)"/><use href="#${pt2}" transform="rotate(315 48 48)"/>
<use href="#${pt}"/><use href="#${pt}" transform="rotate(90 48 48)"/><use href="#${pt}" transform="rotate(180 48 48)"/><use href="#${pt}" transform="rotate(270 48 48)"/>
<circle cx="48" cy="48" r="4" fill="${T.p50}" stroke="${T.ink700}" stroke-width="${W.detail48}"/>`;
}

export const fleurons = {
  /** Hedera — the ivy leaf. */
  'fleuron-1': `<path d="M14 24q-8-6-8-12 0-7 8-7t8 7q0 6-8 12z" fill="${T.p200}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round"/>
<g ${D24}><path d="M14 24q8 2 10-5M14 9v9"/></g>`,
  /** Aldine sprout — two leaves on an S-curled stem. */
  'fleuron-2': `<path d="M13 13c0-7 4.5-9.5 10-9.5 0 7-4.5 9.5-10 9.5z" fill="${T.p200}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round"/>
<path d="M10.5 17c-6.5 1-9.5-2-9.5-7 6.5-1 9.5 2 9.5 7z" fill="${T.p200}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round"/>
<g ${D24}><path d="M3 26q10 1 11.5-9.5M13 13l5.5-5M10.5 17l-5-4"/></g>`,
  /** Trefoil bud. */
  'fleuron-3': `<path d="M14 12q-4.5-1-4.5-6.5Q14 5.5 14 12z" fill="${T.p200}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round"/>
<path d="M14 12q4.5-1 4.5-6.5Q14 5.5 14 12z" fill="${T.p200}" stroke="${T.ink700}" stroke-width="${W.primary24}" stroke-linejoin="round"/>
<g ${P24}><path d="M14 12v7"/></g>
<g ${D24}><path d="M14 4.5V9M14 19q-5 0-6 4M14 19q5 0 6 4M11 13.5l-3 2.5M17 13.5l3 2.5"/></g>`,
};

/** Asterism ⁂ — three six-ray asterisks set in a triangle (48x32 box). */
export function asterism() {
  const star = (x, y) =>
    `<g transform="translate(${x} ${y})" ${P24}><path d="M0 -5.2V5.2M-4.5 -2.6l9 5.2M4.5 -2.6l-9 5.2"/></g>`;
  return `${star(24, 8.5)}${star(13, 23.5)}${star(35, 23.5)}`;
}

/* ════════════════════════════════════════════════════════════════════════
 * STAMPS — the verdict language. Rectangular double-rule rubber stamps with
 * worn edges (controlled dash gaps), real mono text.
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Rubber-stamp frame: outer primary rule with irregular wear gaps
 * (pathLength + dasharray), inner detail rule.
 */
function stampFrame(w, h, color) {
  return `<rect x="2" y="2" width="${w - 4}" height="${h - 4}" fill="none" stroke="${color}" stroke-width="${W.primary48}" pathLength="400" stroke-dasharray="57 2 88 3 64 2 31 1.5 70 2.5 47 2 26 4"/>
<rect x="7.5" y="7.5" width="${w - 15}" height="${h - 15}" fill="none" stroke="${color}" stroke-width="${W.detail48}" pathLength="400" stroke-dasharray="83 2 41 1.5 95 3 52 2 76 2.5 38 3.5"/>`;
}

function stampText(x, y, color, label, size = 13) {
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="${T.fontMono}" font-weight="600" font-size="${size}" letter-spacing="2.2" fill="${color}" stroke="none">${label}</text>`;
}

export const stamps = {
  correct: {
    accent: 'success (verdigris)',
    w: 124,
    h: 40,
    title: 'Verdict stamp: CORRECT',
    body: () =>
      `${stampFrame(124, 40, T.success)}${stampText(69, 24.5, T.success, 'CORRECT', 12.5)}<path d="M14 20.5l3.5 4 6-8" fill="none" stroke="${T.success}" stroke-width="${W.primary48}" stroke-linejoin="round"/>`,
  },
  'try-again': {
    accent: 'rubric',
    w: 138,
    h: 40,
    title: 'Verdict stamp: TRY AGAIN',
    body: () =>
      `${stampFrame(138, 40, T.rubric)}${stampText(76, 24.5, T.rubric, 'TRY AGAIN', 12.5)}<path d="M21 25a6.5 6.5 0 1 1 1.5-7M22.5 12.5v5.5H17" fill="none" stroke="${T.rubric}" stroke-width="${W.primary48}" stroke-linejoin="round"/>`,
  },
  passed: {
    accent: 'success (verdigris)',
    w: 118,
    h: 40,
    title: 'Verdict stamp: PASSED',
    body: () =>
      `${stampFrame(118, 40, T.success)}${stampText(66, 24.5, T.success, 'PASSED', 12.5)}<path d="M14 20.5l3.5 4 6-8" fill="none" stroke="${T.success}" stroke-width="${W.primary48}" stroke-linejoin="round"/>`,
  },
  blocked: {
    accent: 'rubric',
    w: 126,
    h: 40,
    title: 'Verdict stamp: BLOCKED',
    body: () =>
      `${stampFrame(126, 40, T.rubric)}${stampText(70, 24.5, T.rubric, 'BLOCKED', 12.5)}<path d="M14.5 14.5l9 9M23.5 14.5l-9 9" fill="none" stroke="${T.rubric}" stroke-width="${W.primary48}"/>`,
  },
  'caught-by-the-hook': {
    accent: 'rubric',
    w: 252,
    h: 48,
    title: 'Incident stamp: CAUGHT BY THE HOOK (C2)',
    body: () =>
      `${stampFrame(252, 48, T.rubric)}${stampText(134, 23, T.rubric, 'INCIDENT', 9.5)}${stampText(134, 36.5, T.rubric, 'CAUGHT BY THE HOOK', 12.5)}<path d="M22 13v12a5 5 0 0 0 10 0v-2.5M32 24.5l-2.5 2.5M32 24.5l2.5 2.5" fill="none" stroke="${T.rubric}" stroke-width="${W.primary48}" stroke-linejoin="round"/><circle cx="22" cy="11.5" r="1.8" fill="none" stroke="${T.rubric}" stroke-width="${W.detail48}"/>`,
  },
  'caught-by-the-referee': {
    accent: 'rubric',
    w: 272,
    h: 48,
    title: 'Incident stamp: CAUGHT BY THE REFEREE (D4)',
    body: () =>
      `${stampFrame(272, 48, T.rubric)}${stampText(146, 23, T.rubric, 'INCIDENT', 9.5)}${stampText(146, 36.5, T.rubric, 'CAUGHT BY THE REFEREE', 12.5)}<g fill="none" stroke="${T.rubric}" stroke-width="${W.primary48}" stroke-linejoin="round"><path d="M20 15h10l6 4-3.5 6a7 7 0 1 1-12.5-3z"/></g><circle cx="24.5" cy="24.5" r="1.6" fill="${T.rubric}" stroke="none"/>`,
  },
  absorbed: {
    accent: 'wax',
    w: 96,
    h: 96,
    title: 'Roster stamp: ABSORBED — the role is the lab’s now.',
    body: () =>
      `<circle cx="48" cy="48" r="43" fill="none" stroke="${T.wax}" stroke-width="${W.primary48}" pathLength="400" stroke-dasharray="92 3 71 2 105 3.5 64 2 55 2.5"/>
<circle cx="48" cy="48" r="31.5" fill="none" stroke="${T.wax}" stroke-width="${W.detail48}" pathLength="400" stroke-dasharray="118 2.5 86 2 99 3 88 1.5"/>
<defs><path id="abs-arc" d="M12 48a36 36 0 0 1 72 0" fill="none"/></defs>
<text font-family="${T.fontMono}" font-weight="600" font-size="13" letter-spacing="3" fill="${T.wax}" stroke="none" text-anchor="middle"><textPath href="#abs-arc" startOffset="50%">ABSORBED</textPath></text>
<g transform="translate(48 48)" fill="none" stroke="${T.wax}" stroke-width="${W.primary48}" stroke-linejoin="round"><path d="M0 -10l2.6 7.4L10 0l-7.4 2.6L0 10l-2.6-7.4L-10 0l7.4-2.6z"/></g>
<text x="48" y="74" text-anchor="middle" font-family="${T.fontMono}" font-size="7.5" letter-spacing="1.6" fill="${T.wax}" stroke="none">EST. 2026</text>`,
  },
  'date-stamp': {
    accent: 'rubric',
    w: 150,
    h: 58,
    title: 'Date stamp: AS OF [date] — the parity colophon’s rotated mark.',
    body: () =>
      `${stampFrame(150, 58, T.rubric)}${stampText(75, 23, T.rubric, 'AS OF', 9.5)}<path d="M30 28.5h90" stroke="${T.rubric}" stroke-width="${W.detail48}"/><text id="date-text" x="75" y="44" text-anchor="middle" font-family="${T.fontMono}" font-weight="600" font-size="14" letter-spacing="2.4" fill="${T.rubric}" stroke="none">JUNE 2026</text>`,
  },
};

/**
 * The wax seal base (RoleSeal art). Blob silhouette from merged circles,
 * embossed rings + emblem in parchment-50. Accent: wax.
 */
export function waxSeal() {
  return `<g fill="${T.wax}" stroke="none"><circle cx="48" cy="48" r="38"/><circle cx="17" cy="59" r="8.5"/><circle cx="79" cy="33" r="7.5"/><circle cx="62" cy="84" r="6.5"/><circle cx="28" cy="19" r="6"/></g>
<circle cx="48" cy="48" r="28.5" fill="none" stroke="${T.p50}" stroke-width="${W.primary48}"/>
<circle cx="48" cy="48" r="33" fill="none" stroke="${T.p50}" stroke-width="${W.detail48}" stroke-dasharray="2 3.4"/>
<g fill="none" stroke="${T.p50}" stroke-width="${W.primary48}" stroke-linejoin="round"><path d="M48 31l4.4 12.6L65 48l-12.6 4.4L48 65l-4.4-12.6L31 48l12.6-4.4z"/></g>
<circle cx="48" cy="48" r="2.2" fill="${T.p50}" stroke="none"/>`;
}

/**
 * The milestone ticket: perforated short edges (die-cut notches), double
 * rule, punch hole. Real text sample "ADVANCES C2".
 */
export function milestoneTicket({ code = 'C2', punched = false } = {}) {
  // 6 die-cut notches per short edge: 7 straights of 2.8 + 6 arcs of dy 5.4 = 52.
  const notches = (x, sweep) => {
    let d = `M${x} 4`;
    for (let i = 0; i < 6; i++) d += `v2.8a2.7 2.7 0 0 ${sweep} 0 5.4`;
    d += 'v2.8';
    return d;
  };
  return `<path d="M4 4h172M4 56h172" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}"/>
<path d="${notches(4, 1)}" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}"/>
<path d="${notches(176, 0)}" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}"/>
<rect x="11" y="10.5" width="158" height="39" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}"/>
<text x="82" y="35.5" text-anchor="middle" font-family="${T.fontMono}" font-weight="600" font-size="13" letter-spacing="2.2" fill="${T.ink900}" stroke="none">ADVANCES ${code}</text>
<circle cx="152" cy="30" r="5.5" fill="${punched ? T.paper : 'none'}" stroke="${T.ink700}" stroke-width="${W.detail48}"${punched ? '' : ' stroke-dasharray="2 2.4"'}/>
<g ${D48}><path d="M16 15.5l4 4M164 15.5l-4 4M16 44.5l4-4M164 44.5l-4-4"/></g>`;
}

/**
 * The title cartouche frame (empty slot version for furniture/cartouche.svg).
 * 480x220; double rule, stepped corners, hatched bevel band, top fleuron.
 */
export function cartoucheFrame() {
  return `<path d="M24 10h432l14 14v172l-14 14H24l-14-14V24z" fill="${T.p100}" stroke="none"/>
<path d="M24 10h432l14 14v172l-14 14H24l-14-14V24zM30 18h420l12 12v160l-12 12H30l-12-12V30z" fill="url(#pat-hatch)" fill-rule="evenodd" stroke="none" opacity=".45"/>
<path d="M24 10h432l14 14v172l-14 14H24l-14-14V24z" fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-linejoin="round"/>
<path d="M30 18h420l12 12v160l-12 12H30l-12-12V30z" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"/>
<g ${D48}><path d="M46 32q-14 0-14 14M434 32q14 0 14 14M46 188q-14 0-14-14M434 188q14 0 14 14"/></g>`;
}
