/**
 * emblems.mjs — the ~9 role emblems (design/02 §Lab Roster: "engraved role
 * emblems, not human portraits — oval frame around the role's instrument
 * glyph"). 64px plates at 48px-grid weights (2.5 primary / 1.5 detail).
 *
 * Hooks for the Roster's vacant/absorbed states (runtime CSS, never baked):
 *   [data-emblem-frame]  the outer oval — vacant cards re-stroke it dotted
 *                        ("POSITION VACANT");
 *   [data-emblem-glyph]  inner rule + instrument glyph — ghosted until the
 *                        absorbing lesson completes.
 *
 * Pure ink on parchment: no accent anywhere in this set (the wax ABSORBED
 * stamp supplies the roster's color moment).
 */

import { T, W } from './svg.mjs';

const P = `fill="none" stroke="${T.ink700}" stroke-width="${W.primary48}" stroke-linejoin="round"`;
const D = `fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}" stroke-linejoin="round"`;

/** Shared oval frame: parchment backing + primary oval; the inner detail
 *  oval rides with the glyph so vacant cards show a clean dotted ring. */
function plate(glyph) {
  return `<ellipse data-emblem-frame="oval" cx="32" cy="32" rx="27" ry="30" fill="${T.p50}" stroke="${T.ink700}" stroke-width="${W.primary48}"/>
<g data-emblem-glyph="instrument">
<ellipse cx="32" cy="32" rx="23.5" ry="26.5" fill="none" stroke="${T.ink700}" stroke-width="${W.detail48}"/>
${glyph}
</g>`;
}

export const emblems = {
  'data-manager': {
    role: 'the data manager',
    title: 'Role emblem — the data manager: the ledger and its key. Absorbed at C2.',
    art: plate(`<g ${P}><path d="M22 14h20v25H22zM27.8 47H44"/><circle cx="24" cy="47" r="3.8"/></g>
<g ${D}><path d="M27 14v25M31 21h7M31 26h7M31 31h7M40 47v4M36 47v3.4"/></g>`),
  },
  methodologist: {
    role: 'the methodologist',
    title: 'Role emblem — the methodologist: dividers over the protocol scroll. Absorbed at C1.',
    art: plate(`<g ${P}><path d="M32 17 24 40M32 17l8 23M18 42h28v8H18zM18 42a4 4 0 1 0 0 8M46 42a4 4 0 1 1 0 8"/><circle cx="32" cy="14.5" r="2.8"/></g>
<g ${D}><path d="M26.5 33q5.5 4 11 0M32 17v-2.5"/></g>`),
  },
  'data-engineer': {
    role: 'the data engineer',
    title: 'Role emblem — the data engineer: the pipe junction, plumbed in. Absorbed at C3.',
    art: plate(`<g ${P}><path d="M14 24h36M14 34h13M27 34v14M37 34h13M37 34v14"/></g>
<g ${D}><path d="M19 21v16M45 21v16M23 48h4M37 48h4"/></g>`),
  },
  'ra-pool': {
    role: 'the RA pool',
    title: 'Role emblem — the RA pool: three quills, sharpened and waiting. Absorbed at D1.',
    art: plate(`<defs><g id="em-quill"><path d="M32 49V20" ${P}/><path d="M32 20q-5 9-2 19M32 20q5 9 2 19M32 45l-2.5 3" ${D}/></g></defs>
<use href="#em-quill"/>
<use href="#em-quill" transform="rotate(-24 32 52)"/>
<use href="#em-quill" transform="rotate(24 32 52)"/>`),
  },
  'overnight-ra': {
    role: 'the overnight RA',
    title: 'Role emblem — the overnight RA: the lantern that works while you sleep. Absorbed at D3.',
    art: plate(`<g ${P}><path d="M24 20h16v18H24zM28 20l1.6-5h4.8L36 20M26 38h12l2 6H24z"/></g>
<g ${D}><path d="M32 26q3 3.5 0 7.5-3-4 0-7.5M24 29h16M32 15v-2.6"/><circle cx="32" cy="10" r="2.4"/></g>`),
  },
  adviser: {
    role: 'the adviser',
    title: 'Role emblem — the adviser: the lorgnette, raised for a closer look. Absorbed at D1.',
    art: plate(`<g ${P}><circle cx="24" cy="24" r="7.5"/><circle cx="40" cy="24" r="7.5"/><path d="M45 30l7 17"/></g>
<g ${D}><path d="M30.5 21.5q1.5-1.8 3 0M19.5 22a5 5 0 0 1 2.8-2.6M35.5 22a5 5 0 0 1 2.8-2.6"/><circle cx="52.8" cy="49.5" r="2"/></g>`),
  },
  referee: {
    role: 'the referee',
    title: 'Role emblem — the referee: the balance, read without mercy. Absorbed at D4.',
    art: plate(`<g ${P}><path d="M32 16v28M18 18h28M10 30a8.5 6 0 0 0 17 0M37 30a8.5 6 0 0 0 17 0M26 44h12l2 4H24z"/></g>
<g ${D}><path d="M18 18l-7.5 12M18 18l8.5 12M46 18l-8.5 12M46 18l8.5 12"/><circle cx="32" cy="14" r="2.4"/></g>`),
  },
  'lab-manager': {
    role: 'the lab manager',
    title: 'Role emblem — the lab manager: the schedule board and the keyring. Absorbed at E2.',
    art: plate(`<g ${P}><path d="M19 14h26v20H19z"/><circle cx="32" cy="45" r="5.5"/><path d="M36.5 48.5L44 53M41.5 51.5l1.5-2.4M27.5 48.5L21 54M23 51.8l-1.6-2.4"/></g>
<g ${D}><path d="M19 20h26M23 25.5h8M35 25.5h6M23 30h8M35 30h6M32 34v5.7"/></g>`),
  },
  'reproducibility-checker': {
    role: 'the reproducibility checker',
    title:
      'Role emblem — the reproducibility checker: twin stamps, one mark twice. Absorbed at E1.',
    art: plate(`<defs><g id="em-stamp"><path d="M19 38q0-6 5-8 5 2 5 8M17 38h14v5H17zM24 25v5" ${P}/><path d="M24 51v6M21.4 52.5l5.2 3M26.6 52.5l-5.2 3" ${D}/><circle cx="24" cy="22" r="3" ${P}/></g></defs>
<use href="#em-stamp"/>
<use href="#em-stamp" transform="translate(16 0)"/>`),
  },
};
