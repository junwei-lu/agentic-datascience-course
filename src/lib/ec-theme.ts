/**
 * "Surveyor's Inks" — the course's single, LIGHT syntax theme
 * (design/02 §Tokens: keywords plum, functions steel, strings verdigris,
 * numbers ochre, comments Plex-Mono italic, all on --paper-2). No dark
 * surfaces anywhere — light terminals/code are an anti-similarity asset.
 *
 * Hex values mirror the --syntax-* custom properties in src/styles/tokens.css
 * (Shiki needs literal colors at build time, so the tokens are restated here;
 * tokens.css remains the on-page source of truth).
 */
import { ExpressiveCodeTheme } from 'astro-expressive-code';

const INK = {
  paper2: '#f6f1e3', // --paper-2: code-block ground
  ink900: '#2b1f17',
  ink700: '#52402c',
  ink500: '#7a6953',
  keyword: '#56376f', // plum
  func: '#214b70', // steel
  string: '#2f6b3e', // verdigris
  number: '#8a5e12', // ochre
  comment: '#8c7a60', // italic
  gilt: '#c9a227',
} as const;

export const surveyorsInks = new ExpressiveCodeTheme({
  name: 'surveyors-inks',
  type: 'light',
  colors: {
    'editor.background': INK.paper2,
    'editor.foreground': INK.ink900,
    'editorLineNumber.foreground': INK.ink500,
    'titleBar.activeBackground': INK.paper2,
    'titleBar.activeForeground': INK.ink700,
  },
  tokenColors: [
    {
      scope: ['keyword', 'storage.type', 'storage.modifier', 'keyword.operator.new'],
      settings: { foreground: INK.keyword },
    },
    {
      scope: [
        'entity.name.function',
        'support.function',
        'meta.function-call.generic',
        'entity.name.tag',
      ],
      settings: { foreground: INK.func },
    },
    {
      scope: ['string', 'string.quoted', 'punctuation.definition.string'],
      settings: { foreground: INK.string },
    },
    {
      scope: ['constant.numeric', 'constant.language', 'support.constant'],
      settings: { foreground: INK.number },
    },
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: INK.comment, fontStyle: 'italic' },
    },
    {
      scope: ['variable', 'variable.parameter'],
      settings: { foreground: INK.ink900 },
    },
    {
      scope: ['entity.name.type', 'support.type', 'support.class'],
      settings: { foreground: INK.func },
    },
  ],
});

/**
 * Style overrides shared with astro.config.mjs: gilt line-highlight wash +
 * gilt left rule, light diff washes, Plex Mono at the 14.5px token size,
 * 8px code-card radius, warm-umber shadow.
 */
export const surveyorsInksStyleOverrides = {
  borderRadius: '8px', // --radius-code
  borderColor: 'rgba(43, 31, 23, 0.25)', // --ink-hairline
  codeFontFamily: "'IBM Plex Mono', 'IBM Plex Mono Fallback', Menlo, monospace",
  codeFontSize: '14.5px', // --text-code
  uiFontFamily: "'IBM Plex Mono', 'IBM Plex Mono Fallback', Menlo, monospace",
  frames: {
    shadowColor: 'rgba(43, 31, 23, 0.18)', // --shadow-umber
  },
  textMarkers: {
    markBackground: 'rgba(201, 162, 39, 0.16)', // gilt wash (--syntax-highlight)
    markBorderColor: INK.gilt, // the 2px gilt left rule
    insBackground: '#e6efe0', // --syntax-diff-add
    delBackground: '#f6e4e0', // --syntax-diff-del
  },
} as const;
