/**
 * artifact/v1 — annotated-artifact-explorer data (design/04 §Widget catalog
 * row 9: "specimen file with manuscript-style hotspots → explanation
 * overlays" — worked-example study of configs as *documents*; carries the
 * parchment-hotspot aesthetic with real load: C1 SKILL.md, B1 CLAUDE.md,
 * D4 manifest, F1 referee report).
 *
 * A specimen is a verbatim file listing whose lines carry optional hotspots.
 * A hotspot anchors a number on its line; activating it reveals a margin
 * note (the "this is why it's here" gloss). Static-first: the full listing
 * is server-rendered and readable with JS off; the hotspot toggles are a
 * progressive enhancement (a <details>-equivalent reveal driven by a small
 * island so the active note can also render in the right-rail margin and be
 * keyboard-cycled).
 *
 * Rendered by `components/artifact/ArtifactExplorer.astro` → island. Authors
 * write `<ArtifactExplorer id="c1-skill-md" />` (injected via LessonPage's
 * components map — no imports); data lives in src/content/artifacts/<id>.yaml.
 */
import { z } from 'astro/zod';

const lineSchema = z.object({
  /** Verbatim file text for this line (rendered in Plex Mono; may be ''). */
  text: z.string(),
  /** Optional hotspot: a numbered mark + a margin note revealed on activate. */
  note: z.string().optional(),
  /** Short label for the hotspot's pin / aria-name, e.g. "the trigger". */
  label: z.string().optional(),
  /** Note tone — drives the pin colour (matches the callout family). */
  tone: z.enum(['note', 'win', 'warn']).default('note'),
});

export const artifactSchema = z
  .object({
    schema: z.literal('artifact/v1').default('artifact/v1'),
    id: z.string(),
    /** Owning lesson code, e.g. "C1". */
    lesson: z.string().regex(/^[A-F]\d$/),
    title: z.string(),
    /** The specimen's filename, shown in the ledger header. */
    filename: z.string(),
    /** One-line framing under the title. */
    caption: z.string().optional(),
    /** Syntax hint for the listing (markdown | json | toml | yaml | text). */
    language: z.enum(['markdown', 'json', 'toml', 'yaml', 'text']).default('text'),
    lines: z.array(lineSchema).min(1),
  })
  .refine((a) => a.lines.some((l) => l.note), {
    message: 'an annotated artifact needs at least one hotspot (a line with a note)',
  });

export type ArtifactEntry = z.infer<typeof artifactSchema>;
export type ArtifactLine = z.infer<typeof lineSchema>;
