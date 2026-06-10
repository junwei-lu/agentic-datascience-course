/**
 * render-textures.mjs — bakes the two feTurbulence recipes in
 * src/assets/textures/src/ to tileable WebPs (live feTurbulence over
 * scrolling areas is CPU-expensive; design/02 mandates pre-rendering).
 *
 *   pnpm render:textures
 *
 * Enforces the budget (combined ≤ 80KB) and writes 2x2 seam-check
 * composites to /tmp for eyeballing; the /design-gallery page also tiles
 * each texture live as the standing seam check.
 */

import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'src/assets/textures/src');
const outDir = join(root, 'src/assets/textures');

const TILES = [
  { name: 'parchment-mottle', size: 512 },
  { name: 'paper-tooth', size: 256 },
];

let combined = 0;
for (const { name, size } of TILES) {
  const svg = readFileSync(join(srcDir, `${name}.svg`));
  const png = await sharp(svg, { density: 72 }).resize(size, size).png().toBuffer();
  const webp = await sharp(png).webp({ quality: 78, alphaQuality: 0, effort: 6 }).toBuffer();
  const outFile = join(outDir, `${name}.webp`);
  writeFileSync(outFile, webp);
  combined += webp.length;

  // 2x2 seam-check composite
  const check = await sharp({
    create: { width: size * 2, height: size * 2, channels: 3, background: '#fff' },
  })
    .composite([
      { input: png, left: 0, top: 0 },
      { input: png, left: size, top: 0 },
      { input: png, left: 0, top: size },
      { input: png, left: size, top: size },
    ])
    .png()
    .toBuffer();
  const checkFile = join(tmpdir(), `seam-check-${name}.png`);
  writeFileSync(checkFile, check);
  console.log(
    `${name}.webp  ${(webp.length / 1024).toFixed(1)}KB  (seam check: ${checkFile})`,
  );
}

console.log(`combined: ${(combined / 1024).toFixed(1)}KB (budget 80KB)`);
if (combined > 80 * 1024) {
  console.error('TEXTURE BUDGET EXCEEDED');
  process.exit(1);
}
