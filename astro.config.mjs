// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import expressiveCode from 'astro-expressive-code';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

import { surveyorsInks, surveyorsInksStyleOverrides } from './src/lib/ec-theme';

// Base path single source of truth lives in package.json `config.base`
// (scripts/lint-base-paths.mjs reads the same field).
const pkg = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
);

// https://astro.build/config
export default defineConfig({
  site: 'https://junwei-lu.github.io',
  base: pkg.config.base,
  trailingSlash: 'always',
  // Order matters: expressive-code must register before MDX so that fenced
  // code blocks inside .mdx are rendered by expressive-code.
  integrations: [
    expressiveCode({
      // Single light theme by design: "Surveyor's Inks" (design/02 §Tokens).
      // No dark surfaces — light code/terminals are an anti-similarity asset.
      themes: [surveyorsInks],
      useDarkModeMediaQuery: false,
      styleOverrides: surveyorsInksStyleOverrides,
    }),
    mdx(),
    react(),
  ],
  vite: {
    plugins: [tailwindcss()],
    ssr: {
      // Importing astro-expressive-code/components (kitchen sink) bundles
      // @expressive-code/core's CJS postcss dep into the SSR chunk, where
      // Rollup's `import default from 'nanoid/non-secure'` interop breaks
      // (no default export). Keeping postcss external avoids the rewrite.
      external: ['postcss'],
    },
  },
  // MDX inherits these because @astrojs/mdx's `extendMarkdownConfig`
  // defaults to true (deliberately not overridden).
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
  },
});
