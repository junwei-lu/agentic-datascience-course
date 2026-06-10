// @ts-check
import { readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import expressiveCode from 'astro-expressive-code';
import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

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
  integrations: [expressiveCode(), mdx(), react()],
  vite: {
    plugins: [tailwindcss()],
  },
  // MDX inherits these because @astrojs/mdx's `extendMarkdownConfig`
  // defaults to true (deliberately not overridden).
  markdown: {
    remarkPlugins: [remarkMath],
    rehypePlugins: [rehypeKatex],
  },
});
