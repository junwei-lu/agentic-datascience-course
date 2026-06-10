/**
 * Figure-exhibit schemas — the contract between `figures-pipeline/out/`
 * and `<FigureExhibit>`.
 *
 * Two files per exhibit are committed VERBATIM from the pipeline (no
 * transformation step, so re-syncing is `cp`, never a build):
 *
 *   src/content/figures/manifest.json      — the pipeline manifest
 *     (captions, data window, honesty notes, file names per id);
 *   src/content/figures/receipts/<id>.json — the per-figure sidecar
 *     (the generating queries + row counts — the receipts).
 *
 * This is deliberately a typed import + Zod parse (src/lib/figures.ts),
 * not an Astro content collection: the manifest is one document keyed by
 * figure id, not a folder of homogeneous entries, and the receipts are
 * 1:1 satellites of it. `scripts/validate-content.ts` (rule 10) checks
 * every `<FigureExhibit id>` in lesson MDX against the same manifest.
 */
import { z } from 'astro/zod';

/**
 * One receipt line: a sidecar query record. The pipeline writes
 * heterogeneous shapes — `sql` + `rows`, `sql` + `count`, `sql` +
 * `result` (object or array), bare `value`, or a probe pointer
 * (`result_file` + `months_probed`) — so every evidence field is
 * optional and rendering branches on what is present.
 */
export const receiptQuerySchema = z
  .object({
    label: z.string(),
    sql: z.string().optional(),
    /** Row count returned by the query. */
    rows: z.number().optional(),
    /** Scalar count result. */
    count: z.number().optional(),
    /** Scalar measured value (e.g. snowfall in cm). */
    value: z.number().optional(),
    /** Structured result: a record of scalars or a small ledger table. */
    result: z
      .union([
        z.record(z.union([z.number(), z.string(), z.null()])),
        z.array(z.record(z.union([z.number(), z.string(), z.null()]))),
      ])
      .optional(),
    /** Remote-probe receipts (c2-drift): pointer + coverage. */
    result_file: z.string().optional(),
    months_probed: z.number().optional(),
    total_trips: z.number().optional(),
  })
  .passthrough();

/** A per-figure sidecar: `src/content/figures/receipts/<id>.json`. */
export const figureReceiptsSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    caption: z.string(),
    script: z.string(),
    data_window: z.string(),
    queries: z.array(receiptQuerySchema),
    honesty_notes: z.string().nullable(),
    files: z.object({
      svg_720: z.string(),
      svg_1000: z.string(),
      png: z.string(),
    }),
  })
  .passthrough();

/** A manifest entry: caption + files; receipts live in the sidecar. */
export const figureEntrySchema = z
  .object({
    id: z.string(),
    title: z.string(),
    caption: z.string(),
    script: z.string(),
    data_window: z.string(),
    honesty_notes: z.string().nullable(),
    files: z.object({
      svg_720: z.string(),
      svg_1000: z.string(),
      png: z.string(),
    }),
    sidecar: z.string(),
    query_summary: z.string(),
  })
  .passthrough();

/** `src/content/figures/manifest.json` — committed verbatim. */
export const figureManifestSchema = z
  .object({
    generated_at: z.string(),
    data_window: z.string(),
    figures: z.array(figureEntrySchema),
  })
  .passthrough();

export type ReceiptQuery = z.infer<typeof receiptQuerySchema>;
export type FigureReceipts = z.infer<typeof figureReceiptsSchema>;
export type FigureEntry = z.infer<typeof figureEntrySchema>;
export type FigureManifest = z.infer<typeof figureManifestSchema>;
