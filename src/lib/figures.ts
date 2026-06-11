/**
 * Build-time loader for the real-data figure exhibits (see
 * src/schemas/figures.ts for the data contract and the committed-copy
 * layout). Everything here runs at build: the manifest and receipts are
 * Zod-parsed once at module load, SVG asset URLs come from Vite
 * (`?url` → hashed `/_astro/…` paths, base-prefixed by Astro), and each
 * SVG's intrinsic width/height is read from the asset for CLS-stable
 * markup. No client JS is produced.
 */
import manifestJson from '../content/figures/manifest.json';
import {
  figureManifestSchema,
  figureReceiptsSchema,
  type FigureEntry,
  type FigureReceipts,
} from '../schemas/figures';

const manifest = figureManifestSchema.parse(manifestJson);

/* Receipts sidecars, keyed by figure id. */
const receiptFiles = import.meta.glob<{ default: unknown }>('../content/figures/receipts/*.json', {
  eager: true,
});
const receiptsById = new Map<string, FigureReceipts>();
for (const mod of Object.values(receiptFiles)) {
  const parsed = figureReceiptsSchema.parse(mod.default);
  receiptsById.set(parsed.id, parsed);
}

/* Hashed asset URLs (base-prefixed by the build) + intrinsic dimensions. */
const svgUrls = import.meta.glob<string>('../assets/figures/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});
const svgSources = import.meta.glob<string>('../assets/figures/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export interface FigureAsset {
  url: string;
  width: number;
  height: number;
}

function asset(file: string): FigureAsset {
  const key = `../assets/figures/${file}`;
  const url = svgUrls[key];
  const raw = svgSources[key];
  if (!url || !raw) {
    throw new Error(`figures: missing SVG asset src/assets/figures/${file}`);
  }
  const width = /<svg[^>]*\bwidth="(\d+)"/.exec(raw)?.[1];
  const height = /<svg[^>]*\bheight="(\d+)"/.exec(raw)?.[1];
  if (!width || !height) {
    throw new Error(`figures: src/assets/figures/${file} has no integer width/height`);
  }
  return { url, width: Number(width), height: Number(height) };
}

export interface FigureExhibitData {
  entry: FigureEntry;
  receipts: FigureReceipts;
  svg720: FigureAsset;
  svg1000: FigureAsset;
}

export const figureIds: readonly string[] = manifest.figures.map((f) => f.id);

/** Resolve one exhibit by manifest id; throws at build time on a bad id. */
export function getFigureExhibit(id: string): FigureExhibitData {
  const entry = manifest.figures.find((f) => f.id === id);
  if (!entry) {
    throw new Error(
      `figures: id "${id}" is not in src/content/figures/manifest.json ` +
        `(known: ${figureIds.join(', ')})`,
    );
  }
  const receipts = receiptsById.get(id);
  if (!receipts) {
    throw new Error(`figures: no receipts sidecar src/content/figures/receipts/${id}.json`);
  }
  return {
    entry,
    receipts,
    svg720: asset(entry.files.svg_720),
    svg1000: asset(entry.files.svg_1000),
  };
}

/* ── receipt formatting helpers (used by FigureExhibit.astro) ─────────── */

/** 4555.4598… → "4,555.46"; integers keep commas, no decimals. */
export function formatNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/** Dedent + trim the pipeline's embedded SQL for display. */
export function formatSql(sql: string): string {
  const lines = sql.replace(/^\n+|\s+$/g, '').split('\n');
  const indents = lines.filter((l) => l.trim()).map((l) => /^\s*/.exec(l)![0].length);
  const cut = Math.min(...indents);
  return lines.map((l) => l.slice(cut)).join('\n');
}
