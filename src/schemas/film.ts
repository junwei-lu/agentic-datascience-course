/**
 * film/v1 — System Player film schema (design/04 §System Player film
 * library; design/02 §System Player diagrams).
 *
 * A film is YAML data, not animation code: a pointer to a diagram SVG whose
 * addressable elements carry `data-node="…"` / `data-edge="…"`, plus an
 * ordered list of steps. Each step is one beat — a caption, the set of
 * diagram ids it lights up, and (optionally) a code panel with the line the
 * beat is "standing on". Caption + diagram highlight + code-line highlight
 * advance in LOCKSTEP; the player owns all timing, the film owns none.
 *
 * `scripts/validate-content.ts` additionally proves at build time that
 * every `active` id exists in the referenced SVG and that every code `ref`
 * resolves — a dangling id fails CI, not the learner.
 */
import { z } from 'astro/zod';

/**
 * Optional per-step code panel. Exactly one of `content` (inline source)
 * or `ref` (repo-relative file path read at build) carries the code;
 * `line` is the 1-based highlighted line, kept in lockstep with the step.
 */
export const filmCodeSchema = z
  .object({
    /** Language chip on the panel header, e.g. "json", "python". */
    lang: z.string().min(1),
    /** Inline code (the common case — films quote short excerpts). */
    content: z.string().min(1).optional(),
    /** Repo-relative path to a source file, e.g. "src/…/hooks.json". */
    ref: z.string().min(1).optional(),
    /** 1-based line to highlight (bounds-checked by validate-content). */
    line: z.number().int().positive(),
  })
  .strict()
  .refine((c) => (c.content === undefined) !== (c.ref === undefined), {
    message: 'code needs exactly one of `content` or `ref`',
  });

export const filmStepSchema = z
  .object({
    /** Caption panel copy (markdown subset: `code`, **bold**, *italic*). */
    caption_md: z.string().min(1),
    /** data-node / data-edge ids lit by this step (≥1 — every beat points). */
    active: z.array(z.string().min(1)).min(1),
    code: filmCodeSchema.optional(),
  })
  .strict();

export const filmSchema = z
  .object({
    schema: z.literal('film/v1'),
    /** Film id — must equal the YAML filename stem (CI-enforced). */
    id: z.string().regex(/^[a-z0-9-]+$/),
    /** Plate title, e.g. "One Agent Turn". */
    title: z.string().min(1),
    /** Owning lesson code, lowercase ("a1") — embeds may precede the lesson. */
    lesson: z.string().regex(/^[a-f]\d$/),
    /** Repo-relative diagram path, e.g. "src/assets/diagrams/f1-agent-turn.svg". */
    svg: z.string().regex(/\.svg$/, 'svg must point at an .svg file'),
    /** A film is a sequence — fewer than 2 steps is a figure, not a film. */
    steps: z.array(filmStepSchema).min(2),
  })
  .strict();

export type Film = z.infer<typeof filmSchema>;
export type FilmStep = z.infer<typeof filmStepSchema>;
export type FilmCode = z.infer<typeof filmCodeSchema>;
