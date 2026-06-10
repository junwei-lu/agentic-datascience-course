/**
 * Base-path helper for GitHub Pages project-site deployment.
 *
 * This is the ONLY file in the codebase allowed to read
 * `import.meta.env.BASE_URL`. Every internal href/src must go through
 * `withBase()` so that swapping the deploy target (custom domain → drop
 * `base`) is a one-file change. `scripts/lint-base-paths.mjs` enforces the
 * output convention against the built dist.
 */

/**
 * Join the configured base path with a site-internal path.
 *
 * - Accepts paths with or without a leading slash.
 * - Never produces double slashes.
 * - Preserves the trailing-slash convention of the input
 *   (`trailingSlash: 'always'` — page links should end in `/`,
 *   file assets like `/favicon.svg` keep their extension as-is).
 */
export const withBase = (path: string): string => {
  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  return `${base}/${path.replace(/^\/+/, '')}`;
};
