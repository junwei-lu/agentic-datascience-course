/**
 * svg.mjs — shared conventions for every generated Atlas asset.
 *
 * THE ENGRAVER'S RULES (design/02 §Asset production), encoded once:
 *   - stroke system: 1.75px primary on the 24px grid, 2.5px primary on the
 *     48px grid; exactly one second weight per grid — the 60% detail stroke
 *     (1.05 / 1.5). Nothing else, ever.
 *   - butt caps (SVG default), round joins.
 *   - shading only via the three shared <pattern> defs: pat-hatch,
 *     pat-stipple, pat-contour — identical parameters in every file.
 *   - fills: parchment tones + at most ONE accent (gilt, rubric, or wax)
 *     per asset; every color is a token reference with a literal fallback
 *     (`var(--token, #hex)`) so the asset renders standalone AND re-inks
 *     itself when inlined on the site.
 *   - no gradients; no filters (the two texture recipes are the only
 *     sanctioned feTurbulence sources, and they live outside this kit).
 */

/* ── Token palette (always var() with the design-system fallback) ─────── */
export const T = {
  ink900: 'var(--ink-900, #2B1F17)',
  ink700: 'var(--ink-700, #52402C)',
  ink500: 'var(--ink-500, #7A6953)',
  rubric: 'var(--rubric, #9E2B25)',
  wax: 'var(--wax, #A33D2F)',
  gilt: 'var(--gilt, #C9A227)',
  success: 'var(--success, #3A7A4A)',
  paper: 'var(--paper, #FCFAF5)',
  p50: 'var(--parchment-50, #FBF6EA)',
  p100: 'var(--parchment-100, #F3EAD3)',
  p200: 'var(--parchment-200, #EADDBE)',
  p300: 'var(--parchment-300, #E4D4AC)',
  p400: 'var(--parchment-400, #C4A875)',
  /** Derived map-local tone: parchment-300 tinted ~18% toward verdigris. */
  park: 'var(--map-park-fill, #C5C49A)',
  fontDisplay: `var(--font-display, 'EB Garamond', Georgia, serif)`,
  fontMono: `var(--font-mono, 'IBM Plex Mono', Menlo, monospace)`,
};

/* ── Stroke system ────────────────────────────────────────────────────── */
export const W = {
  primary48: 2.5,
  detail48: 1.5,
  primary24: 1.75,
  detail24: 1.05,
};

/**
 * The Engraver's Rules header. `<!--!` (legal-comment marker) survives the
 * SVGO pass — every shipped SVG carries its contract.
 */
export function header(grid, accent = 'none') {
  const strokes =
    grid === 24
      ? '1.75 primary / 1.05 detail (60%)'
      : grid === 48 || grid === 96
        ? '2.5 primary / 1.5 detail (60%)'
        : grid === 'mask'
          ? 'none (solid alpha-mask fill)'
          : '2.5 primary / 1.5 detail (60%) at 48px-grid weights';
  // NB: XML comments must not contain "--"; tokens are written var(token).
  return `<!--!
  ENGRAVER'S RULES - Expedition Atlas asset kit (design/02 SS Asset production)
  grid ${typeof grid === 'number' ? `${grid}px` : grid} | stroke ${strokes} | butt caps, round joins
  shading: shared patterns pat-hatch / pat-stipple / pat-contour only
  fills: parchment tones | accent (max 1): ${accent} | color via var(token, literal fallback)
  generated: edit scripts/atlas/* and run \`pnpm build:atlas\` - do not hand-edit
-->`;
}

/**
 * The three shared shading patterns (sprite-free assets must stand alone);
 * parameters are identical everywhere by construction. NB: SVGO drops unused
 * defs, so a shipped file carries only the patterns it actually references —
 * pat-hatch is byte-identical in every file that shades.
 */
export function patternDefs(...names) {
  const all = {
    hatch: `<pattern id="pat-hatch" width="7" height="7" patternUnits="userSpaceOnUse"><path d="M0 7 7 0M-1 1 1 -1M6 8 8 6" fill="none" stroke="${T.ink700}" stroke-width="1.05"/></pattern>`,
    stipple: `<pattern id="pat-stipple" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2.2" cy="2.2" r=".8" fill="${T.ink500}"/><circle cx="6.6" cy="6.2" r=".8" fill="${T.ink500}"/></pattern>`,
    contour: `<pattern id="pat-contour" width="22" height="9" patternUnits="userSpaceOnUse"><path d="M0 4.5q5.5-3.5 11 0t11 0" fill="none" stroke="${T.ink500}" stroke-width="1.05"/></pattern>`,
  };
  const wanted = names.length ? names : Object.keys(all);
  return `<defs>${wanted.map((n) => all[n]).join('')}</defs>`;
}

/** Standalone SVG document wrapper (intrinsic size from the viewBox so the
 *  asset renders at native size as <img> and inline; CSS may still resize). */
export function doc({ viewBox, grid, accent, title, body, attrs = '' }) {
  const [, , w, h] = viewBox.split(' ');
  return `${header(grid, accent)}
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}" fill="none" stroke-linejoin="round"${attrs ? ' ' + attrs : ''}>
${title ? `<title>${title}</title>` : ''}${body}
</svg>
`;
}

/* ── Geometry helpers ─────────────────────────────────────────────────── */

const r1 = (n) => Math.round(n * 10) / 10;

/**
 * Catmull-Rom -> cubic Bezier smoothing through every point (the expedition
 * route passes exactly through each landmark and stop).
 */
export function smoothPath(points, tension = 1) {
  if (points.length < 2) return '';
  const p = points;
  let d = `M${r1(p[0][0])} ${r1(p[0][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = [p1[0] + ((p2[0] - p0[0]) / 6) * tension, p1[1] + ((p2[1] - p0[1]) / 6) * tension];
    const c2 = [p2[0] - ((p3[0] - p1[0]) / 6) * tension, p2[1] - ((p3[1] - p1[1]) / 6) * tension];
    d += `C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}

/** Deterministic PRNG (mulberry32) — deckle edges regenerate identically. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
