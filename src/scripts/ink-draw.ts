/**
 * Ink-draw trigger — the Tier-M quill (design/02 §Motion language: "spot
 * illustration ink-draws once on first view").
 *
 * All of the *drawing* lives in CSS (src/styles/global.css `.ink-draw`)
 * over hooks baked into the Atlas openers (`pathLength="1"`, `data-draw`,
 * `data-fade`); this script only decides WHEN: the first time an element
 * enters the viewport it gains `.is-inked` and is never observed again —
 * the draw runs once, ever, per page view.
 *
 * Reduced motion needs no branching here: CSS collapses the draw to a
 * 150ms fade under `prefers-reduced-motion` and under the journal's
 * persisted reduce-flourish toggle, which scripts/map.ts (loaded on every
 * surface that carries an opener) paints onto `html[data-reduce-flourish]`
 * exactly as the map's route inking does.
 */

const targets = document.querySelectorAll('.ink-draw');

if (targets.length > 0) {
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-inked');
          io.unobserve(entry.target); // once, ever
        }
      },
      // A fifth of the plate visible = the reader has "arrived" at it.
      { threshold: 0.2 },
    );
    for (const el of targets) io.observe(el);
  } else {
    for (const el of targets) el.classList.add('is-inked');
  }
}

export {};
