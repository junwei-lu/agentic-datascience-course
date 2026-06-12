# v2 backlog — the Expedition Atlas, second voyage

What v1 deliberately deferred, and the cheapest credible path to each. v1 is
a single light "paper & ink" identity with scripted (non-executing) terminals
and a flat 2D layered SVG map; every item below was a conscious cut to ship
the pedagogy first. Captured here so the next voyage starts from a plan, not
from re-reading `design/00-roadmap.md`.

Priority key: **N** now-ready (groundwork already in the tree) · **M** medium
(new component, contained) · **L** large (new dependency / second QA axis).

---

## 1. Night Survey — the dark theme · **M**

A second identity: **umber paper, parchment ink** (the inverse of the v1
paper-and-ink). Deferred because a credible dark mode doubles texture + QA
cost and the v1 page is already uniformly low-glare (paper is `#FCFAF5`, not
white; terminals are light tractor-feed by design, so there is no bright-slab
to escape).

**Why it's mostly a token swap.** Every component consumes semantic tokens
(`--ink-700`, `--parchment-100`, `--rubric`, `--gilt`, `--wax`, …) from day
one — there are no hard-coded hexes in component CSS. Night Survey is a second
`:root` token block plus the texture-tile inversions.

Plan:
- New token set behind `html[data-theme="night"]` (and the persisted toggle
  already in the journal `settings`, alongside `reduceFlourish`). **Do not**
  honor `prefers-color-scheme` silently — v1's colophon/FAQ states light-only;
  Night Survey is an explicit opt-in until the audit below is green.
- Re-tint the two texture tiles (`scripts/render-textures.mjs`) for an umber
  ground; texture layers still never animate.
- The atlas SVGs reference tokens via the build (`scripts/atlas/svg.mjs` `T`),
  so a `T.night` palette regenerates every plate; keep `build:atlas`
  deterministic and re-run the byte-budget check (dark fills are similar size).
- **Second contrast axis in CI:** the v1 contrast gate (`scripts/checks.ts`
  token pairs, incl. the 4% texture-darkening margin) must run for the night
  palette too. Gilt stays non-text and never the sole state signal; rubric/
  ochre/tool-inks keep their ≥18px-or-bold restriction.
- `forced-colors` and `prefers-reduced-motion` continue to be honored.

Done when: axe + the contrast gate are clean on both palettes, the toggle
persists, and the design-gallery renders the full asset kit in both.

## 2. Pyodide runnable-code slots · **L**

Opt-in in-browser Python on **2–3 designated pages only** — never the default
(Pyodide is ~15–20 MB even optimized). v1 ships scripted terminal simulation
everywhere; the component slots are reserved, not wired. webR stays rejected
(R outputs are pre-rendered).

Designated pages (the swap-the-sim-for-real candidates):
- **A1** — the first quick-win clean: run the defensive-parse on a tiny
  bundled trip sample, see the outlier rows actually drop. The §1 Pain made
  concrete, executably.
- **C2** — the hook/contract filter cascade: let the learner edit a filter
  threshold and re-run, watching the gate's pass/block verdict change for
  real (the scripted version is the fallback).
- **F1 (capstone)** — a single compressed loop iteration on bundled data:
  re-run the elasticity estimate after a fix and watch the number move. The
  one page where "the research improves itself" earns a live cell.

Plan:
- An **opt-in "Load Python" button** that lazy-imports Pyodide; nothing loads
  until clicked. The scripted Field Terminal stays the no-load / no-JS path.
- Ship a tiny pinned data sample with each slot (keep payload sane; reuse the
  figures-pipeline derivatives, not the full TLC month).
- The light tractor-feed terminal chrome is reused for output; real stdout
  styles as ledger entries exactly like the simulation, so the visual
  language doesn't fork.
- Sandbox: Pyodide runs in a worker; no network; a wall-clock + output cap.

Done when: the three slots load Python only on demand, degrade to the scripted
sim with JS off or load declined, and add **zero** bytes to the default page
weight.

## 3. 2.5D map pointer-parallax · **N**

A ≤6px, transform-only pointer-tilt across the map's existing SVG layers
(water+hatch / land / parks / route / landmarks / labels / marginalia) — the
"living parchment" depth cue. **Map page only; never lesson pages.** The SVG
was authored in discrete layers (stable `#layer-*` ids) specifically so this
can layer on as pure enhancement.

Plan:
- A 2-layer (foreground/background) `translate3d` driven by pointer position,
  clamped to ≤6px, animating `transform` only.
- Gate it behind both `prefers-reduced-motion` **and** the persisted "reduce
  flourish" toggle (mirror the existing map-state guards in
  `WorldMap.astro`/`src/scripts/map.ts`).
- Must not perturb the roving-tabindex route, the curiosity hotspots, or the
  no-JS itinerary — it's a cosmetic transform on the frame, nothing focusable
  moves.

Done when: tilt is imperceptible to keyboard users, off under reduced-motion,
and the A7 headless route (Tab to a curiosity → Enter → Escape; arrow-key
roving) is byte-for-byte unaffected.

## 4. Three.js map mode · **L**

A fully 3D map as a *progressive enhancement*, with the v1 2D layered SVG as
the **required** fallback (crypticsy's Marauder's Map is the aesthetic
reference; we chose 2D SVG for v1 on performance, a11y, and mobile grounds).

Plan:
- Strictly opt-in, desktop + capable-GPU only; the SVG renders first and the
  Three.js layer hydrates over it (never blocks first paint).
- All navigation semantics (the real `<a>` route order, roving tabindex, the
  Curiosities dialogs) stay on the SVG/DOM; the WebGL canvas is decorative and
  `aria-hidden`. The itinerary ledger remains the real nav.
- Reuse the layer geometry from `scripts/atlas/map.mjs` (route points,
  landmark positions) so the 3D scene and the 2D plate share one source of
  geography.

Done when: feature-detection cleanly falls back to the SVG, axe is unchanged
(canvas is decorative), and there is no nav path that exists only in WebGL.

## 5. Deferred P2 interactive widgets

### 5a. Domain-swap mapper (F1) · **M**
Drag the project-contract slots — event stream, spatial frame, covariates,
cadence — onto **Citi Bike / EHR / a replication study**. Operationalizes the
course's actual thesis (methodology transfers) as the final interaction:
transfer-via-explicit-analogical-mapping, the F1 final-exam scaffold. May have
slipped from v1.1; lands here if not. Reuses the existing drag/drop quiz
plumbing; new content is the three target domains and their slot mappings.

### 5b. Cheat-sheet recall mode (token-cost / command recall) · **M**
A flip-to-recall study mode over the cheat-sheet entries — **reuses the quiz
engine** (it's the same retrieval-practice mechanism, not a new widget).
Prompt with the situation, recall the command/flag/cost before revealing.
Cross-references back to the lesson that taught each entry (the cheat-sheets
are already cross-referenced to course content). Low cost precisely because
the quiz engine, scoring, and journal wiring already exist.

### 5c. Routine-builder (E2) · **M**
A config-builder for the unattended monthly routine (the cron/schedule that
wakes on a TLC drop, runs contracts, and opens a PR for human approval).
Mirrors the v1 config-builder pattern; the F7 "Month in the Life" film is the
narrated version, this is the hands-on counterpart.

---

## 6. A7 #101 — the P1 widgets NOT shipped in that wave

A7 #101 ("remaining P1 interactive widgets") shipped the **decision-rubric
navigator** (`<DecisionRubric>`, design/04 widget 10) with two instances —
C1 `c1-instruction-skill-hook` (instruction-vs-skill-vs-hook) and B3
`b3-allow-ask-deny` (the allow/ask/deny permission verdict). It is
switcher-aware (an outcome's `dialect` addendum swaps off `$tool`), keyboard-
accessible, axe-clean, and its CSS lives in the shared lesson bundle within
the 30KB per-page cap. The rest of the candidate list was triaged down for
**quality over quantity** (the explicit A7 instruction); here is what was cut
and why.

### 6a. Annotated-artifact explorer (`<ArtifactExplorer>`) · **N** — built, then deferred on CSS budget
design/04 widget 9 (specimen file with manuscript-style hotspots → margin
notes; C1 SKILL.md, B1 CLAUDE.md, D4 manifest, F1 referee report). **The
groundwork is already in the tree**: `src/schemas/artifact.ts` (artifact/v1,
registered as the `artifacts` collection), the `c1-skill-md` specimen data,
the pure `hotspots.ts` helper, and its passing unit tests. What was removed is
only the render layer (`ArtifactExplorer.tsx/.astro/.css`).

**Why deferred, specifically.** Astro compiles ALL lesson-page component CSS
(every island in `LessonPage.astro`'s components map) into one shared
`_slug_.*.css` set that links on *every* lesson — there is no per-lesson CSS
split, since all 16 lessons share the one `[slug]` route. The DiffExplorer,
SpotTheBug, fleet, and quiz CSS already fill that bundle to ~29.3KB gz against
the **30KB per-page cap** (the A4 amendment raised only the *aggregate* cap to
36KB; per-page stayed 30). The rubric's CSS fits (→29.9KB); rubric + artifact
together overflow it (→30.6KB) — and they overflow it on c2/f1 too, lessons
that use neither widget, because the cost is shared. Trimming was ineffective
(gzip dedupes the repeated token names), and importing the CSS from the `.tsx`
island rather than the `.astro` did not change Astro's route-level bundling.
The honest cut was to ship the higher-leverage widget (two instances, two core
"conditional knowledge" beats) and hold the single-instance one.

**The cheapest credible path in v2:** wire it back in two lines (re-add the
import + components-map entry in `LessonPage.astro`, restore the
`<ArtifactExplorer id="c1-skill-md" />` line in `c1.mdx` after the SKILL.md
anatomy block, and restore the three render files) **once there is per-page CSS
headroom** — most naturally after a shared-bundle audit, or paired with a
mechanism to route island CSS off the per-page `<link>` payload (e.g. a true
per-lesson CSS split, or a single consolidated "widget" stylesheet whose total
is re-budgeted). The component was authored to the full bar (static-first
listing, keyboard-cyclable hotspots with an aria-live announcement, wide-width
margin rail, no-JS static reference); it is a budget problem, not a design one.

### 6b. Config builders (CLAUDE.md / settings.json / hooks) · **M** — not built
design/04 widget 11 (form → generated file, live preview; B1 instruction file,
B3 profiles, C1 skill, C2 hook). Deferred as the lowest marginal pedagogical
return of the candidates for this wave: the same artifacts are already taught
as annotated specimens (the SKILL.md anatomy, B3's committed permission/profile
blocks, C2's PostToolUse recipe) and exercised in the terminal scenarios, so a
form-to-file builder reinforces *syntax* the lessons already show rather than a
*decision* the learner can't otherwise rehearse. Build it when there is CSS/JS
headroom; it shares the rubric's island plumbing and would pair naturally with
the annotated-artifact explorer (read the specimen → build your own).

### 6c. B3 attack console · **L** — remains deferred (launch-wave cut)
design/04 widget 8 (free-type destructive commands at a permission profile,
predict allow/ask/deny, watch the refusal). Already deferred at launch; the
new B3 `b3-allow-ask-deny` decision rubric now covers the *predict-the-verdict*
mechanic statically (situation → verdict + rationale), so the remaining unique
value of the console is the **free-type adversarial** surface — which is the
terminal engine's registry territory, not a new widget. Revisit as a registry
pack on the B3 refusal scenario rather than a standalone island.

### 6d. E2 routine-builder — see §5c above (unchanged).

---

## Watch this space (smaller carried items)

- **Marginalia, room to grow.** The map curiosities cap at **8** by design
  (enforced in `scripts/build-atlas.mjs`: 6–8). v1 ships all 8 (storm front,
  weather vane, sea serpent "here be outliers," pigeon-post MCP courier,
  ticker tape, survey balloon, **barometer** = the D3 event-study shock,
  **pilot chart** = "the itinerary is the real route"). If a future unit wants
  its own curiosity, retire one rather than exceed the cap — the group must
  stay skim-skippable.
- **§1 Pain spot illustrations.** The design (§Layout §1) calls for one ink
  line-art spot illustration per lesson that stroke-draws on first view. v1
  ships the **6 unit-opener** spots (`scripts/atlas/openers.mjs`), but
  `Pain.astro` has **no per-lesson spot slot** and no lesson MDX supplies one
  — so the per-lesson Pain spots are **not yet wired** (see the A7 PR note).
  v2: add a `spot` slot to `Pain.astro` (stroke-draw-on-view, mirroring the
  opener animation + the reduced-motion 150ms-fade fallback), draw the 16
  lesson spots in `scripts/atlas/` under the Engraver's Rules, and let a
  content pass embed them. Asset + component + content are three owners, which
  is why it slipped past polish.
- **`landmark-unique` axe debt.** A pre-existing moderate (1 node/lesson,
  carried since A4 — repeated landmark roles needing unique accessible names).
  Non-blocking, but fold the running sweep into v2 cleanup.
- **OG images / print stylesheet.** Per-page OG generation and the
  print-to-ink-on-white stylesheet (F1 is literally about producing a
  printable report) are A7-scoped polish; track any residual QA here.
