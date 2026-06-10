/**
 * Build-time enhancement of the inlined world map (src/assets/atlas/
 * world-map.svg → WorldMap.astro). The asset is generated and never
 * hand-edited; everything navigational is layered on here, as strings, at
 * build:
 *
 *   - each published unit landmark / lesson stop is wrapped in a REAL SVG
 *     `<a href>` (the no-JS contract: landmarks are anchors in route order;
 *     design/03 §a11y §Map) carrying an aria-label and a route index
 *     (`data-ri`) for the roving-tabindex script;
 *   - every landmark gains a gilt halo (current-unit pulse) and a wax-seal
 *     overlay (completion stamp) — both hidden until runtime state arrives;
 *   - the root gains `aria-describedby` + a one-sentence `<desc>`, and is
 *     re-exposed as `role="group"`: the asset ships `role="img"`, correct
 *     for standalone use, but an img-role node may not contain focusable
 *     anchors (axe `nested-interactive`) — the description contract is
 *     kept, the anchors stay exposed, and the purely decorative layers
 *     (water/land/route/labels/plate/marginalia/uncharted) are
 *     aria-hidden so the reading order is landmarks and stops only;
 *
 * Progress states themselves are runtime CSS/JS (src/scripts/map.ts) on the
 * stable layer contract (docs/assets.md) — nothing here bakes state in.
 */

export interface MapLink {
  /** `g[data-unit]` value ("a") or `g[data-lesson]` value ("c2"). */
  kind: 'unit' | 'lesson';
  id: string;
  /** null = not yet shipped → stays a plain group, not an anchor. */
  href: string | null;
  label: string;
}

/** Find the end index (exclusive) of the balanced `<g …>…</g>` at `start`. */
export function groupEnd(svg: string, start: number): number {
  const token = /<g[\s>]|<\/g>/g;
  token.lastIndex = start;
  let depth = 0;
  for (let m = token.exec(svg); m; m = token.exec(svg)) {
    if (m[0] === '</g>') {
      depth -= 1;
      if (depth === 0) return m.index + m[0].length;
    } else {
      depth += 1;
    }
  }
  throw new Error(`map-inline: unbalanced <g> starting at ${start}`);
}

/** Locate the balanced group whose open tag contains `marker`. */
function findGroup(svg: string, marker: string): { start: number; end: number } {
  const at = svg.indexOf(marker);
  if (at === -1) throw new Error(`map-inline: "${marker}" not found in world-map.svg`);
  const start = svg.lastIndexOf('<g', at);
  return { start, end: groupEnd(svg, start) };
}

/* ── Overlays (Engraver's vocabulary, kept self-contained: no defs/ids) ── */

/** Gilt halo behind a landmark — `.is-current` reveals and pulses it. */
const HALO =
  '<circle class="map-halo" cx="24" cy="22" r="34" fill="var(--gilt)" aria-hidden="true"/>';

/**
 * Wax-seal overlay, top-right of the 48px landmark box (the RoleSeal blob
 * at map scale). Outer g positions; inner g is the stamp-animation target.
 */
const SEAL =
  '<g class="map-seal" transform="translate(30 -12)" aria-hidden="true">' +
  '<g class="map-seal-art">' +
  '<g fill="var(--wax)"><circle cx="14" cy="14" r="11"/><circle cx="4.8" cy="17.3" r="2.5"/>' +
  '<circle cx="23.3" cy="9.6" r="2.2"/><circle cx="17.9" cy="24.5" r="1.9"/>' +
  '<circle cx="8.2" cy="5.5" r="1.8"/></g>' +
  '<circle cx="14" cy="14" r="8.3" stroke="var(--parchment-50)" stroke-width="1.05"/>' +
  '<path d="M14 8.2l1.7 4.1 4.1 1.7-4.1 1.7-1.7 4.1-1.7-4.1-4.1-1.7 4.1-1.7z" ' +
  'stroke="var(--parchment-50)" stroke-width="1.75" stroke-linejoin="round"/>' +
  '<circle cx="14" cy="14" r="0.9" fill="var(--parchment-50)"/>' +
  '</g></g>';

/* ── The enhancement pass ───────────────────────────────────────────────── */

export function enhanceWorldMap(svg: string, links: readonly MapLink[], describedBy: string): string {
  let out = svg;

  // Root: aria-describedby → the one-sentence description (design/03 §Map);
  // role group so the real anchors stay in the accessibility tree. Each
  // replace must land — a silent no-op here means the generated asset
  // drifted and the a11y contract quietly broke.
  const mustReplace = (s: string, find: string | RegExp, sub: string): string => {
    const next = s.replace(find, sub);
    if (next === s) throw new Error(`map-inline: root mutation "${find}" found nothing — asset drift?`);
    return next;
  };
  out = mustReplace(out, 'aria-labelledby="map-title"', `aria-labelledby="map-title" aria-describedby="map-desc"`);
  out = mustReplace(out, ' role="img" ', ' role="group" ');
  out = mustReplace(
    out,
    '</title>',
    `</title><desc id="map-desc">${describedBy}</desc>`,
  );

  // Decorative layers leave the accessibility tree (their lore reaches AT
  // through the Curiosities group and the landmark/stop labels instead).
  for (const layer of [
    'layer-water',
    'layer-land',
    'layer-parks',
    'layer-route',
    'layer-labels',
    'layer-marginalia',
    'layer-uncharted',
    'layer-plate',
  ]) {
    out = out.replace(`<g id="${layer}"`, `<g id="${layer}" aria-hidden="true"`);
  }

  // Landmark furniture first (positions shift; do all insertions per group).
  for (const lm of links.filter((l) => l.kind === 'unit')) {
    const { start, end } = findGroup(out, `data-unit="${lm.id}"`);
    const open = out.indexOf('>', start) + 1;
    out =
      out.slice(0, open) +
      HALO +
      out.slice(open, end - '</g>'.length) +
      SEAL +
      out.slice(end - '</g>'.length);
  }

  // Anchor wrapping, in the given (route) order so `data-ri` is the route.
  let ri = 0;
  for (const link of links) {
    const marker = link.kind === 'unit' ? `data-unit="${link.id}"` : `data-lesson="${link.id}"`;
    const { start, end } = findGroup(out, marker);
    if (!link.href) continue; // unshipped: stays a plain engraving
    const a =
      `<a href="${link.href}" class="map-anchor" data-kind="${link.kind}" ` +
      `data-id="${link.id}" data-ri="${ri}" aria-label="${escapeAttr(link.label)}">`;
    out = out.slice(0, start) + a + out.slice(start, end) + '</a>' + out.slice(end);
    ri += 1;
  }

  // Reading order = route order (design/03 §Map: "real anchors in route
  // order"). Wrapping alone leaves anchors in SVG *layer* order (stops
  // paint before landmarks), which is what no-JS/virtual-cursor users get —
  // so relocate every anchor, in route order, into a waypoints group at the
  // landmarks layer's paint position. Unshipped engravings stay put.
  const anchors: string[] = [];
  for (const link of links) {
    if (!link.href) continue;
    const at = out.indexOf(`data-id="${link.id}"`);
    if (at === -1) throw new Error(`map-inline: anchor for "${link.id}" lost during relocation`);
    const start = out.lastIndexOf('<a ', at);
    const end = out.indexOf('</a>', at) + '</a>'.length;
    anchors.push(out.slice(start, end));
    out = out.slice(0, start) + out.slice(end);
  }
  const lmLayer = out.indexOf('<g id="layer-landmarks"');
  if (lmLayer === -1) throw new Error('map-inline: layer-landmarks not found');
  const lmOpen = out.indexOf('>', lmLayer) + 1;
  out = out.slice(0, lmOpen) + `<g id="layer-waypoints">${anchors.join('')}</g>` + out.slice(lmOpen);

  return out;
}

const escapeAttr = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
