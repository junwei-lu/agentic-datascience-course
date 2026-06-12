/**
 * check-kit-sync.mjs — assert the served data-fetch script matches the kit's.
 *
 * `public/get_data.py` is served by the live site (students curl it). The
 * canonical source lives in the companion starter kit at
 * `course-kit/get_data.py`. They must be byte-identical so the site never
 * serves a stale fetcher. If the kit folder is absent (e.g. it has been
 * extracted into its own repo), this is a no-op — the committed public/ copy
 * stands alone.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const served = join(root, 'public', 'get_data.py');
const canonical = join(root, 'course-kit', 'get_data.py');

if (!existsSync(canonical)) {
  console.log('check-kit-sync: course-kit/ not present — skipping (served copy stands alone)');
  process.exit(0);
}
if (!existsSync(served)) {
  console.error('check-kit-sync: FAIL — public/get_data.py is missing');
  process.exit(1);
}

const a = readFileSync(served);
const b = readFileSync(canonical);
if (!a.equals(b)) {
  console.error(
    'check-kit-sync: FAIL — public/get_data.py and course-kit/get_data.py differ.\n' +
      '  Re-sync: cp ../course-kit/get_data.py public/get_data.py (or vice-versa).',
  );
  process.exit(1);
}
console.log('check-kit-sync: ok — served get_data.py matches the kit');
