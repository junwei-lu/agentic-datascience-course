# The Expedition Atlas asset kit

The site's drawn layer: one hand, one contract. Everything under
`src/assets/atlas/` (plus `public/favicon.svg`) is **generated** from
`scripts/atlas/` by `pnpm build:atlas` — edit the source modules, never the
SVG files. The build runs SVGO and enforces the byte budgets
(`scripts/check-asset-budgets.mjs`).

Review surface: **`/design-gallery/`** (prod-unlinked, like
`/dev/kitchen-sink/`) renders every asset at target size; audit new work
there at 100% and 200% zoom.

## The Engraver's Rules (the consistency contract, enforced in review)

| Rule | Value |
|---|---|
| Grids | 24px (stop icons, small furniture) · 48px (landmarks, stamps, marginalia, the map's icon scale) · 96px (opener crops, seals) |
| Strokes | **two weights per grid, ever**: primary 1.75px on 24 / 2.5px on 48; detail = 60% (1.05 / 1.5) |
| Caps & joins | butt caps (SVG default — never set `stroke-linecap="round"`), `stroke-linejoin="round"` |
| Shading | only the three shared `<pattern>` defs — `pat-hatch`, `pat-stipple`, `pat-contour` — sourced from `scripts/atlas/svg.mjs` (no sprite yet; identical parameters by construction). SVGO drops unused defs, so each shipped file carries only the patterns it uses: `pat-hatch` is byte-identical in every file that shades; `pat-stipple`/`pat-contour` ship where used |
| Fills | parchment tones + **max one accent** per asset (gilt, rubric, or wax); no gradients; no filters (the two texture recipes are the only sanctioned feTurbulence sources) |
| Color | every paint is `var(--token, #literal)` so assets render standalone (`<img>`, favicon) *and* re-ink from `tokens.css` when inlined |
| Text | real text, never outlines: EB Garamond for map labels/cartouche (small caps via `font-variant`), IBM Plex Mono for stamps/codes — both via the font tokens with system fallbacks |
| Header | every SVG carries the `<!--! ENGRAVER'S RULES … -->` legal comment (survives SVGO); XML comments must not contain `--` |

One derived map-local tone: `var(--map-park-fill, #C5C49A)` — parchment-300
tinted ~18% toward verdigris for `#layer-parks` (define `--map-park-fill`
site-side to retune).

## Inventory (60 SVGs + 2 WebP)

| Group | Files | Size | Notes |
|---|---|---|---|
| Map | `world-map.svg` | 1200×1400, ~8.4KB gz (budget 120KB) | zoomed to Manhattan; layered, see contract below |
| Landmarks | `landmarks/{harbor,library,waterworks,grand-central,lighthouse,printing-house}.svg` + `…-96.svg` | 48px icon · 96px opener crop | crop = same artwork at native stroke scale in a map-vignette ring |
| Unit openers | `openers/{a,b,c,d,e,f}.svg` | 340×200 plates, ≤14KB raw each | the hub spot illustrations (Harbor arrival · Library · Waterworks · Grand Central concourse · the Lighthouse beacon · the Printing House press-on-a-loop); **stroke-drawable**: every line carries `pathLength="1"` + `data-draw="1\|2"`, fills/accent carry `data-fade` — the `.ink-draw` utility (global.css + `src/scripts/ink-draw.ts`) draws them once on first view; inert without JS |
| Role emblems | `emblems/{data-manager,methodologist,data-engineer,ra-pool,overnight-ra,adviser,referee,lab-manager,reproducibility-checker}.svg` | 64px ovals, ≤4KB raw each | the Roster's engraved positions — oval frame (`[data-emblem-frame]`) around the instrument glyph (`[data-emblem-glyph]`); Roster CSS re-inks them per state (vacant = dotted POSITION VACANT oval + ghost glyph) |
| Lesson stops | `stops/{a1,a2,b1,b2,b3,c1,c2,c3,d1,d2,d3,d4,e1,e2,e3,f1}.svg` | 24px | instrument/object glyphs |
| Stamps & seals | `stamps/{correct,try-again,passed,blocked,caught-by-the-hook,caught-by-the-referee,absorbed,date-stamp,wax-seal,milestone-ticket}.svg` | native | worn-edge frames via controlled dash gaps; verdict colors are the asset's one accent; `date-stamp` exposes `#date-text` for the parity colophon |
| Furniture | `furniture/{fleuron-1,fleuron-2,fleuron-3,asterism,compass-rose,cartouche,deckle-edge-bottom,deckle-edge-top}.svg` | 28px / 48-grid / 480×220 / 1200×32 | deckle files are black-on-transparent **alpha masks** for CSS `mask-image` (`preserveAspectRatio="none"`, stretch with `mask-size: 100% 100%`) |
| Brand | `public/favicon.svg` | 96 viewBox | compass rose; literal hex + dark-tab flip (favicons can't resolve site tokens) |
| Textures | `src/assets/textures/{parchment-mottle,paper-tooth}.webp` (recipes in `textures/src/`) | 1.7KB combined (budget 80KB) | see below |

## The map's layer contract (stable ids — A3 wiring targets these)

```
#layer-water       parchment-50 sea + pat-hatch at 10%
#layer-land        boroughs traced from taxi_zones.zip derivatives
                   (#land-manhattan … #land-new-jersey)
#layer-parks       on-sheet parks from the zone features (verdigris tint);
                   Central Park lands wholly inside the Manhattan crop
#layer-route       #route-main > path[data-segment="a".."f"] (dotted 2.5px;
                   ink per-segment for completion states) +
                   #route-ferry[data-route="ferry"] (the C1 shortcut)
#layer-stops       g[data-lesson="a1".."f1"] — circle + mono code, <title>
#layer-landmarks   g#lm-*[data-unit="a".."f"] — 48px buildings, <title>
#layer-labels      EB Garamond real text; g[data-unit-label] per unit
#layer-marginalia  g[data-curiosity] — weather + crossing curiosities (eight
                   weather motifs + bridge-toll/el-train), <title> lore
#layer-uncharted   HIC SVNT DRACONES fog, g[data-uncharted-for="…"] removed
                   per unit as it ships (D at A5, E+F at A6). All six units
                   are now uncovered, so the layer carries no fog groups and
                   SVGO drops the empty layer. E/F landmarks + stops still
                   render as plain engravings (not anchors) until their
                   lessons publish — that gate lives in the route data /
                   lib/map-inline.ts, not in the fog.
#layer-plate       neatline, #cartouche, #map-compass, #scale-of-miles
```

Progress states (gilt glow, wax seals, solid route inking, "you are here")
are **runtime CSS/JS** on these hooks, not baked into the asset.

### Geography liberties (documented, deliberate)

- The plate is zoomed onto downtown Manhattan (lon −74.035…−73.896, lat
  40.688…40.812, ~1.58× tighter than the old Inwood crop; 1 mile ≈ 157px):
  the Hudson and an NJ sliver on the left, the East River and the
  Brooklyn/Queens waterfront on the right, an Upper-Bay margin below the
  Battery up to just past Central Park's top — the park (~263×390px) crowns
  the sheet as the dominant northern feature. Inwood, Harlem and the Bronx
  run off the sheet, as do Staten Island, the Rockaways and outer Queens —
  period survey plates crop, and the itinerary never goes there. EWR is
  excluded.
- New Jersey is a hand-drawn parchment-200 wedge along the left neatline (no
  zone data west of the Hudson), widening northward as the river narrows; the
  cartouche floats over it, as cartouches do.
- Landmarks are *narrative geography*: placed at their real anchors (the
  Battery; Bryant Park; the East-River works at ~E 14th; 42nd St; the
  Roosevelt Island light; Printing-House Square at Park Row), then nudged a
  few dozen px apart so six 48px buildings read at map scale. The route runs
  south at the Battery, up the island's spine through the Library, drops to
  the Waterworks, climbs the riverside to Grand Central, loops east to the
  Lighthouse, then takes the long Hudson return down to the Printing House;
  the E-leg stops ride the channel west of Roosevelt Island (the expedition
  boards a boat to the light).
- Cartographic detail (in-style ink-500 hairlines on #layer-land): a named
  street layer — Broadway's full downtown run (dashed, kinking at Union
  Square, italic textPath caption); Fifth/Park/Seventh Avenues with italic
  captions; named cross streets (14th · 23rd · 34th · 42nd · 57th) labelled
  in tiny mono small-caps at the Hudson end, with an unnamed grid *hint*
  (opacity .22) interpolated between them and flanking Central Park; the
  downtown irregulars (Wall St, Canal St, the Bowery); Union/Madison/Times
  Square glyphs; the engraved East-River bridges re-anchored to the real
  channel midpoints (Brooklyn, Manhattan, Williamsburg on the lower river;
  Queensboro across Roosevelt Island); a Hudson pier comb along the real
  shore. The named streets give structure, the hint gives texture — none of
  it competes with the route or the stops.
- Equirectangular projection (x scaled by cos mid-lat), rings clipped at the
  neatline, coordinates quantized to integers. Not for spatial joins — the
  warehouse uses zone IDs, never this geometry (`figures-pipeline` note).

## Textures

Recipes (`src/assets/textures/src/*.svg`) are the only sanctioned
feTurbulence: parchment mottle `baseFrequency 0.012 0.017, octaves 3`;
paper tooth `baseFrequency 0.04` (the spec ceiling), octaves 2. Strength is
**baked into the tiles** (mottle luminance [0.88, 1] ≈ the spec's 0.30–0.35
multiply over parchment; tooth [0.96, 1] inside the 4% contrast margin), so
CSS applies them at full opacity with `background-blend-mode: multiply` via
the `.texture-parchment` / `.texture-paper` utilities in `global.css`.
`pnpm render:textures` re-bakes (sharp), writes 2×2 seam composites to
`$TMPDIR`, and fails over 80KB combined. `stitchTiles="stitch"` keeps tiles
seamless; the gallery tiles them live as the standing seam check.

Texture stays banned behind code, terminals, data tables, quiz inputs,
diagrams, math. The Pain band and the unit-hub opener band (which now also
carries the unit's `openers/*` spot illustration) are the wired-up
parchment surfaces.

## Figure exhibits (`src/assets/figures/` + `src/content/figures/`)

The real-data exhibits are **not** drawn here — they are rendered by
`figures-pipeline` (matplotlib, design-system tokens, `svg.fonttype=none`
so text stays text) and committed in three verbatim pieces:

- `src/assets/figures/<id>-{720,1000}.svg` — both plate widths, SVGO'd
  with the repo config (`pnpm exec svgo -rf src/assets/figures`); budget
  **≤60KB gzipped each**, enforced by `scripts/check-asset-budgets.mjs`;
- `src/content/figures/manifest.json` — the pipeline manifest (captions,
  data window, honesty notes), copied unmodified;
- `src/content/figures/receipts/<id>.json` — the per-figure sidecars
  (generating queries + row counts), copied unmodified.

Lessons embed by manifest id only — `<FigureExhibit id="c2-cascade" />`
(injected via LessonPage's components map, never imported). The
component is a typed-import + Zod parse (`src/lib/figures.ts` +
`src/schemas/figures.ts`), deliberately not a content collection: one
manifest document, 1:1 receipt satellites. `pnpm validate:content`
rule 10 fails CI on any id that doesn't resolve, and on manifest entries
whose SVGs or receipts are missing. To re-sync after a pipeline run:
copy the three pieces, re-run SVGO, done — no transformation step.

## How to add an asset

1. Draw it in `scripts/atlas/artwork.mjs` (or a new module) **on a 24 or 48
   grid**, using only `T.*` paints, the two stroke weights for that grid,
   and—if it shades—the shared patterns via `patternDefs(...)`.
2. Emit it from `scripts/build-atlas.mjs` with `doc({ viewBox, grid,
   accent, title, body })`; the Engraver's header and SVGO/budget pass come
   free. Give it a `<title>` (the lore layer is also the a11y layer).
3. `pnpm build:atlas` — regenerates everything deterministically (deckle
   wobble is seeded), optimizes, checks budgets.
4. Add it to `/design-gallery/` and audit at 100%/200% zoom: stroke weights,
   caps/joins, one-accent rule, pattern params.
5. The map's geometry only changes via `scripts/atlas/geo.mjs` +
   `figures-pipeline/out/geo/` (set `ATLAS_GEO_DIR` if relocated).
