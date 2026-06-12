import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { enhanceWorldMap, groupEnd, type MapLink } from './map-inline';

const svg = readFileSync(new URL('../assets/atlas/world-map.svg', import.meta.url), 'utf8');

const LINKS: MapLink[] = [
  { kind: 'unit', id: 'a', href: '/base/units/a/', label: 'Unit A — Day One: The Harbor, 2 lessons' },
  { kind: 'lesson', id: 'a1', href: null, label: 'A1 — in preparation' },
  { kind: 'unit', id: 'b', href: '/base/units/b/', label: 'Unit B — Onboarding: The Library, 3 lessons' },
  { kind: 'lesson', id: 'b2', href: '/base/units/b/b2/', label: 'B2 — A Reproducible Home, beginner, about 45 minutes' },
  { kind: 'unit', id: 'c', href: null, label: 'Unit C' },
  { kind: 'unit', id: 'd', href: null, label: 'Unit D' },
  { kind: 'unit', id: 'e', href: null, label: 'Unit E' },
  { kind: 'unit', id: 'f', href: null, label: 'Unit F' },
];

describe('groupEnd', () => {
  it('finds the balanced close of a nested group', () => {
    const s = '<g id="x"><g><circle/></g><g/></g><g id="y"></g>';
    expect(s.slice(0, groupEnd(s, 0))).toBe('<g id="x"><g><circle/></g><g/></g>');
  });

  it('throws on unbalanced input', () => {
    expect(() => groupEnd('<g><g></g>', 0)).toThrow(/unbalanced/);
  });
});

describe('enhanceWorldMap', () => {
  const out = enhanceWorldMap(svg, LINKS, 'Six landmarks on a dotted route.');

  it('adds the described-by sentence and re-exposes the root as a group', () => {
    expect(out).toContain('aria-labelledby="map-title" aria-describedby="map-desc"');
    expect(out).toContain('<desc id="map-desc">Six landmarks on a dotted route.</desc>');
    // role=img may not contain focusable anchors (axe nested-interactive).
    expect(out).toContain('role="group"');
    expect(out).not.toContain('role="img"');
  });

  it('hides the decorative layers from the accessibility tree', () => {
    expect(out).toContain('<g id="layer-plate" aria-hidden="true"');
    expect(out).toContain('<g id="layer-marginalia" aria-hidden="true"');
    // The interactive layers stay exposed.
    expect(out).not.toMatch(/<g id="layer-stops" aria-hidden/);
    expect(out).not.toMatch(/<g id="layer-landmarks" aria-hidden/);
  });

  it('wraps published landmarks and stops in real anchors, route-ordered', () => {
    expect(out).toMatch(
      /<a href="\/base\/units\/a\/" class="map-anchor" data-kind="unit" data-id="a" data-ri="0"[^>]*><g id="lm-harbor"/,
    );
    expect(out).toMatch(/data-id="b" data-ri="1"/);
    expect(out).toMatch(/data-id="b2" data-ri="2"[^>]*><g data-lesson="b2"/);
  });

  it('relocates anchors so DOM reading order IS route order (no-JS contract)', () => {
    // Reading order is what a virtual cursor walks: the source-order
    // positions of the anchors must follow data-ri, not SVG layer order
    // (layer-stops paints before layer-landmarks).
    const positions = LINKS.filter((l) => l.href).map((l) => out.indexOf(`data-id="${l.id}"`));
    expect(positions.every((p) => p !== -1)).toBe(true);
    expect([...positions].sort((x, y) => x - y)).toEqual(positions);
    // All relocated anchors live in the dedicated waypoints group, which
    // sits at the landmarks layer's paint position.
    const wp = out.indexOf('<g id="layer-waypoints">');
    expect(wp).toBeGreaterThan(out.indexOf('<g id="layer-landmarks"'));
    expect(positions.every((p) => p > wp && p < groupEnd(out, wp))).toBe(true);
  });

  it('leaves unshipped groups as plain engravings', () => {
    expect(out).not.toMatch(/<a [^>]*data-id="a1"/);
    expect(out).not.toMatch(/<a [^>]*data-id="c"/);
    // E and F were uncovered at A6 (the D fog went at A5) — no units remain
    // fogged, so the asset carries no uncharted hooks at all. Their landmark
    // and stop groups are still left as plain engravings (not anchors) until
    // those lessons publish, because the links above pass href:null for them
    // — gating lives in the route data, not the fog.
    expect(out).not.toContain('data-uncharted-for');
    expect(out).not.toMatch(/<a [^>]*data-id="e"/);
    expect(out).not.toMatch(/<a [^>]*data-id="f"/);
  });

  it('gives every landmark its halo and wax-seal overlay', () => {
    expect(out.match(/class="map-halo"/g)).toHaveLength(6);
    expect(out.match(/class="map-seal"/g)).toHaveLength(6);
    // The seal sits INSIDE the landmark group (before its close).
    const harborStart = out.indexOf('<g id="lm-harbor"');
    const harborEnd = groupEnd(out, harborStart);
    expect(out.slice(harborStart, harborEnd)).toContain('class="map-seal"');
  });

  it('keeps the SVG parseable (balanced anchors)', () => {
    expect(out.match(/<a /g)?.length).toBe(out.match(/<\/a>/g)?.length);
  });
});
