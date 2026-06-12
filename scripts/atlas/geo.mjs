/**
 * geo.mjs — traces the overworld map's land + park geometry from the course's
 * own taxi-zone shapefile derivatives (figures-pipeline/out/geo/), per
 * design/00-roadmap decision 2: "the map was drawn from the same shapefile
 * your warehouse loads in C3."
 *
 * The map is a survey-plate illustration, not GIS: a plain equirectangular
 * projection (x scaled by cos of the mid-latitude), a hard crop to the
 * "survey sheet" zoomed onto the island of Manhattan, and aggressive
 * quantization to integers. Rings clipped by the sheet edge run straight
 * along the neatline — exactly how period plates crop.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The survey sheet: hand-chosen crop (see docs/assets.md "geography liberties").
 *  Zoomed onto Manhattan: the Hudson + an NJ sliver on the left, the East River
 *  + the Brooklyn/Queens waterfront on the right, the Battery up to Inwood. The
 *  span is ~1.5× the old harbor crop, so the island fills the plate. */
export const SHEET = {
  lonMin: -74.045,
  lonMax: -73.835,
  latMin: 40.69,
  latMax: 40.886,
  /** Map content box inside the 1200x1400 viewBox: land runs flush into the
   *  inner neatline (inset 28), the period way to crop a survey sheet. */
  px: { x0: 28, y0: 28, x1: 1172, y1: 1372 },
};

const COS_MID = Math.cos(((SHEET.latMin + SHEET.latMax) / 2) * (Math.PI / 180));

/** Uniform scale: fit the sheet's latitude span to the content box height. */
const SCALE = (SHEET.px.y1 - SHEET.px.y0) / (SHEET.latMax - SHEET.latMin);
const X_EXTENT = (SHEET.lonMax - SHEET.lonMin) * COS_MID * SCALE;
const X_OFFSET = SHEET.px.x0 + ((SHEET.px.x1 - SHEET.px.x0) - X_EXTENT) / 2;

/** lon/lat -> map px (unrounded). */
export function project([lon, lat]) {
  return [
    X_OFFSET + (lon - SHEET.lonMin) * COS_MID * SCALE,
    SHEET.px.y0 + (SHEET.latMax - lat) * SCALE,
  ];
}

/* ── Sutherland–Hodgman clip of a ring against the sheet rect ─────────── */

function clipRing(ring) {
  const edges = [
    (p) => p[0] >= SHEET.lonMin,
    (p) => p[0] <= SHEET.lonMax,
    (p) => p[1] >= SHEET.latMin,
    (p) => p[1] <= SHEET.latMax,
  ];
  const cross = [
    (a, b) => lerpAt(a, b, 0, SHEET.lonMin),
    (a, b) => lerpAt(a, b, 0, SHEET.lonMax),
    (a, b) => lerpAt(a, b, 1, SHEET.latMin),
    (a, b) => lerpAt(a, b, 1, SHEET.latMax),
  ];
  let out = ring;
  for (let e = 0; e < 4; e++) {
    const input = out;
    out = [];
    for (let i = 0; i < input.length; i++) {
      const cur = input[i];
      const prev = input[(i + input.length - 1) % input.length];
      const curIn = edges[e](cur);
      const prevIn = edges[e](prev);
      if (curIn) {
        if (!prevIn) out.push(cross[e](prev, cur));
        out.push(cur);
      } else if (prevIn) {
        out.push(cross[e](prev, cur));
      }
    }
    if (out.length === 0) return null;
  }
  return out;
}

function lerpAt(a, b, axis, v) {
  const t = (v - a[axis]) / (b[axis] - a[axis]);
  return axis === 0 ? [v, a[1] + t * (b[1] - a[1])] : [a[0] + t * (b[0] - a[0]), v];
}

/* ── Path building ────────────────────────────────────────────────────── */

function ringAreaPx(pts) {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    s += x1 * y2 - x2 * y1;
  }
  return Math.abs(s / 2);
}

/** Drop consecutive duplicate integer points; close with Z. */
function ringToPath(pts) {
  const q = pts.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const kept = [];
  for (const p of q) {
    const last = kept[kept.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) kept.push(p);
  }
  if (kept.length < 3) return null;
  let d = `M${kept[0][0]} ${kept[0][1]}`;
  for (let i = 1; i < kept.length; i++) {
    const dx = kept[i][0] - kept[i - 1][0];
    const dy = kept[i][1] - kept[i - 1][1];
    if (dy === 0) d += `h${dx}`;
    else if (dx === 0) d += `v${dy}`;
    else d += `l${dx} ${dy}`;
  }
  return d + 'Z';
}

/**
 * GeoJSON feature -> single path `d` (all polygons + holes; even-odd fill).
 * Rings smaller than minAreaPx (in projected px^2) are dropped — sub-pixel
 * islets only add bytes.
 */
export function featureToPath(feature, minAreaPx = 30) {
  const geom = feature.geometry;
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
  const parts = [];
  for (const poly of polys) {
    for (const ring of poly) {
      const clipped = clipRing(ring);
      if (!clipped) continue;
      const px = clipped.map(project);
      if (ringAreaPx(px) < minAreaPx) continue;
      const d = ringToPath(px);
      if (d) parts.push(d);
    }
  }
  return parts.length ? parts.join('') : null;
}

/* ── Loaders ──────────────────────────────────────────────────────────── */

export function loadGeo(geoDir) {
  const read = (f) => JSON.parse(readFileSync(join(geoDir, f), 'utf8'));
  return {
    boroughs: read('boroughs_simplified.geojson').features,
    zones: read('taxi_zones_simplified.geojson').features,
  };
}

/** The large parks rendered on #layer-parks (TLC zone names). Trimmed to the
 *  Manhattan sheet: Prospect Park (off the bottom), Van Cortlandt Park (off the
 *  top) and Pelham Bay Park (off the right) fall outside the new crop. Central
 *  Park lands wholly on-sheet (~166×247px) — its rectangle is a feature. */
export const PARK_ZONES = [
  'Central Park',
  'Bronx Park',
  'Crotona Park',
  'Flushing Meadows-Corona Park',
  'Forest Park/Highland Park',
  'Inwood Hill Park',
  'Highbridge Park',
];
