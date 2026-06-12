/**
 * Pure helpers for the annotated-artifact explorer, kept side-effect-free for
 * unit testing (hotspots.test.ts). The island owns React state; this owns the
 * derivation of which lines carry hotspots and their stable numbering.
 */
import type { ArtifactLine } from '../../schemas/artifact';

export interface Hotspot {
  /** 0-based line index in the listing. */
  line: number;
  /** 1-based hotspot number (the pin label + margin-note marker). */
  mark: number;
  label?: string;
  note: string;
  tone: ArtifactLine['tone'];
}

/** Extract the ordered hotspots from a listing (lines carrying a note). */
export function hotspots(lines: ArtifactLine[]): Hotspot[] {
  const out: Hotspot[] = [];
  lines.forEach((l, i) => {
    if (l.note) {
      out.push({ line: i, mark: out.length + 1, label: l.label, note: l.note, tone: l.tone });
    }
  });
  return out;
}

/** Line-index → hotspot lookup (undefined for un-annotated lines). */
export function hotspotByLine(lines: ArtifactLine[]): (Hotspot | undefined)[] {
  const map = new Array<Hotspot | undefined>(lines.length);
  for (const h of hotspots(lines)) map[h.line] = h;
  return map;
}
