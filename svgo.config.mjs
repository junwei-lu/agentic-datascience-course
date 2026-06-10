/**
 * SVGO pass for the Atlas asset kit (runs inside `pnpm build:atlas`).
 *
 * Non-negotiables:
 *  - ids are a public contract (#layer-*, #lm-*, data hooks target them) —
 *    cleanupIds off;
 *  - viewBox stays (assets size via CSS);
 *  - the Engraver's Rules header survives (`<!--!` legal comments are
 *    preserved by removeComments' default pattern);
 *  - <title> elements are the accessibility/lore layer — never removed
 *    (not in preset-default; do not add removeTitle);
 *  - the favicon's internal <style> (dark-tab flip) must not be inlined.
 */
export default {
  multipass: true,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          cleanupIds: false,
          inlineStyles: false,
        },
      },
    },
  ],
};
