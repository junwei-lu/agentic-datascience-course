/**
 * build-og.ts — render the Open Graph / Twitter share cards (issue #97).
 *
 *   pnpm build:og        # writes public/og/<slug>.png for every OG_CARDS entry
 *
 * Static-only by design (GitHub Pages has no serverless): the PNGs are
 * pre-rendered at build time and served as plain files under the base path.
 * `OG_CARDS` (src/lib/og.ts) is the single source of truth for the page set
 * and each card's text, shared with Base.astro so the <meta> tags and the
 * files can never drift.
 *
 * Pipeline: satori lays the card out to SVG using the site's own EB Garamond
 * + IBM Plex Mono subsets (decompressed WOFF2 → TTF via wawoff2, because
 * satori's font parser wants TTF/OTF/WOFF, not WOFF2), then @resvg/resvg-js
 * rasterises to a 1200×630 PNG. Art follows design/02: parchment ground,
 * a double-rule engraved frame, the compass-rose brand mark, EB Garamond
 * display title, a rubric mono eyebrow, a Plex Mono footer. One ink.
 */
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import wawoff from 'wawoff2';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { OG_CARDS, OG_HEIGHT, OG_WIDTH, type OgCard } from '../src/lib/og';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontDir = join(root, 'src/assets/fonts');
const outDir = join(root, 'public/og');

// design/02 §Tokens — literals (satori/resvg do not resolve CSS vars).
const PAPER = '#fbf6ea'; // --parchment-50, the card ground
const INK = '#2b1f17'; // --ink-900, the display title
const INK7 = '#52402c'; // --ink-700, rules + secondary text
const RUBRIC = '#9e2b25'; // --rubric, the eyebrow

// wawoff2 runs a single shared wasm instance, so decompress calls MUST be
// sequential — running them through Promise.all corrupts the output buffers.
const toTtf = async (file: string): Promise<Buffer> =>
  Buffer.from(await wawoff.decompress(readFileSync(join(fontDir, file))));

const garamond = await toTtf('EBGaramond-Regular.woff2');
const mono = await toTtf('IBMPlexMono-Regular.woff2');

// Compass-rose brand mark, var(--token, fallback) collapsed to its literal
// fallback so it renders standalone, embedded as a data URI for satori <img>.
const compassSvg = readFileSync(
  join(root, 'src/assets/atlas/furniture/compass-rose.svg'),
  'utf8',
)
  .replace(/<!--[\s\S]*?-->/, '')
  .replace(/var\([^,]+,\s*([^)]+)\)/g, '$1');
const compassUri = `data:image/svg+xml;base64,${Buffer.from(compassSvg).toString('base64')}`;

/** Satori takes a minimal React-element shape; build it without JSX. */
type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, props: Record<string, unknown>): Node => ({ type, props });

function card({ kicker, title, subtitle }: OgCard): Node {
  return el('div', {
    style: {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      display: 'flex',
      position: 'relative',
      backgroundColor: PAPER,
      fontFamily: 'EB Garamond',
    },
    children: [
      // The engraved double rule (3px outer, 1px inner) — the lesson frame.
      el('div', {
        style: { position: 'absolute', top: 28, left: 28, right: 28, bottom: 28, border: `3px solid ${INK7}` },
      }),
      el('div', {
        style: { position: 'absolute', top: 35, left: 35, right: 35, bottom: 35, border: `1px solid ${INK7}` },
      }),
      // Compass-rose brand mark, bottom-right.
      el('img', {
        src: compassUri,
        width: 132,
        height: 132,
        style: { position: 'absolute', right: 70, bottom: 64, opacity: 0.92 },
      }),
      // Content column.
      el('div', {
        style: {
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 92,
          width: '100%',
        },
        children: [
          el('div', {
            style: {
              fontFamily: 'IBM Plex Mono',
              fontSize: 26,
              letterSpacing: 4,
              color: RUBRIC,
              textTransform: 'uppercase',
            },
            children: kicker,
          }),
          el('div', {
            style: { display: 'flex', flexDirection: 'column', maxWidth: 880 },
            children: [
              el('div', { style: { fontSize: 86, color: INK, lineHeight: 1.04 }, children: title }),
              el('div', {
                style: { marginTop: 22, fontSize: 32, color: INK7, lineHeight: 1.3 },
                children: subtitle,
              }),
            ],
          }),
          el('div', {
            style: {
              fontFamily: 'IBM Plex Mono',
              fontSize: 21,
              letterSpacing: 2,
              color: INK7,
              textTransform: 'uppercase',
            },
            children: 'Agentic Data Science · Claude Code & Codex',
          }),
        ],
      }),
    ],
  });
}

async function render(c: OgCard): Promise<number> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const svg = await satori(card(c) as any, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: [
      { name: 'EB Garamond', data: garamond, weight: 400, style: 'normal' },
      { name: 'IBM Plex Mono', data: mono, weight: 400, style: 'normal' },
    ],
  });
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH } }).render().asPng();
  writeFileSync(join(outDir, `${c.slug}.png`), png);
  return png.length;
}

mkdirSync(outDir, { recursive: true });
let total = 0;
for (const c of OG_CARDS) {
  total += await render(c);
}
console.log(
  `build-og: ${OG_CARDS.length} card(s) → public/og/ (${(total / 1024).toFixed(0)}KB total, ` +
    `~${Math.round(total / OG_CARDS.length / 1024)}KB each)`,
);
