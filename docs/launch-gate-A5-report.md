# A5 LAUNCH GATE — Acceptance Report (Unit D)

- **Branch / artifact:** `qa/gate-a5`
- **Commit gated:** `34fbbc7` (`A5: Unit D lesson D4 — fleets, referee, Incident Report #2 (#71)`), `origin/main`
- **Tooling:** Node v22.22.3, pnpm 11.5.3, system Google Chrome 149 (headless `--headless=new`), puppeteer-core 25.1.0, lighthouse 13.4.0, @axe-core/cli 4.11.3 (axe-core engine driven over CDP), linkinator 6.3.0.
- **Method:** full `pnpm build` + `pnpm preview --port 4330` serving the **real base path** `/agentic-datascience-course/`; every browser check run against that preview.
- **Date:** 2026-06-11
- **Scope:** Unit D (D1–D4) joining the launched A–C site.

## Overall recommendation: **NO-LAUNCH (conditional)**

Unit D is substantively complete and high quality: build is green, **257** unit tests pass, axe is **zero critical / zero serious** on all five D pages, **all 12 D scenarios reach `complete`** in both tools, the **D4 referee climax chain fires end-to-end** (spot-the-bug → fleet board → spec curve → F4 film → referee → Incident Report #2 with file/line/number → spec-curve figure + cost calculator), the map has Grand Central uncovered with d1–d4 live, and the 4-way switcher works (whole page follows; no-JS stacks). **Three gate criteria fail and must clear before Unit D is launched:**

- **D3 quiz never renders** (`<Quiz>` MDX tag missing from `d3.mdx`, though `quizId: d3` is set and the d3 bank exists). The D3 scenario *emits* `unlock: quiz/d3`, but there is no quiz on the page to unlock — the D3 checkpoint is unreachable. → **launch-blocker (items 3 & 4).**
- **Lighthouse mobile perf < 95** on the two heaviest D lessons: **d1 = 86, d4 = 86** (bar ≥ 95). Driven by CLS ≈ 0.18 (lesson header/grid settling as React islands hydrate) + elevated LCP. Hub passes at 95. → **launch-blocker (item 1).**
- **Horizontal overflow at 360px** on all four D lessons: d1 **+1px**, d2 **+25px**, d3 **+1px**, **d4 +100px**. Root cause: `.dual-spotlight` grid items (`.spotlight`) keep implicit `min-width:auto`, so wide code blocks / the spec table push the track past the viewport instead of the `<pre>` scrolling internally. → **launch-blocker (item 6); same class of defect as A4 #55, new surface (DualSpotlight + D's heavy code).**

axe, scenarios, the climax beats, the map, build integrity, CSS budget, and the switcher all pass. The three failures are localized (one missing MDX tag; one CLS/layout-shift fix; one `min-width:0` on the spotlight grid item). Re-run items 1, 3, 4, 6 after the fixes and this flips to **LAUNCH**.

---

## PASS / FAIL summary

| # | Gate item | Verdict |
|---|---|---|
| 1 | Lighthouse mobile ≥95 perf / 100 a11y / 100 bp / 100 seo (hub, d1, d4) | **FAIL** — d1 & d4 perf = 86 (bar ≥95); a11y/bp/seo all 100; hub perf 95 passes |
| 2 | axe zero critical/serious (4 lessons + hub) | **PASS** — 0 critical, 0 serious (1 moderate `landmark-unique`/lesson, pre-existing debt) |
| 3 | All 12 D scenarios playable both tools; stubs land; quizzes unlock | **PASS (12/12 complete)** — but D3's `unlock: quiz/d3` fires into a quiz that does not render (see item 4 / blocker) |
| 4 | Unit D climax beats (D1 adviser, D2 worktree/F3, D3 loop-vs-Goal, D4 full referee) + D1→D4 milestone chain | **PARTIAL FAIL** — D1/D2/D4 beats all fire; **D3 quiz checkpoint missing from page** |
| 5 | Map: Grand Central uncovered, d1–d4 LIVE, route to D, E/F fogged | **PASS** |
| 6 | 360px mobile: no horizontal overflow on 4 lessons + hub | **FAIL** — hub 0px; d1 +1, d2 +25, d3 +1, **d4 +100px** |
| 7 | Build integrity: suite green, linkinator 0 broken, CSS per-page <30KB gz | **PASS** — build green, 257 tests, linkinator 0 broken, D4 CSS 24.69 KB gz app (28.31 incl. ec) < 30 KB |
| 8 | 4-way switcher on a D lesson (whole page follows; no-JS stacks) | **PASS** |

---

## Item 1 — Lighthouse mobile (4 scores × 3 pages)

Mobile form-factor, simulated throttling, headless Chrome 149. Re-run on d1/d4 for stability.

| page | URL | **perf** | **a11y** | **best-practices** | **seo** |
|---|---|:--:|:--:|:--:|:--:|
| hub | `/units/d/` | **95** | 100 | 100 | 100 |
| d1 (heaviest non-D4) | `/units/d/d1/` | **86** ❌ (re-run 88) | 100 | 100 | 100 |
| d4 (10-embed climax) | `/units/d/d4/` | **86** ❌ (re-run 81) | 100 | 100 | 100 |

**FAIL: d1 perf 86, d4 perf 86** (stable across two runs each). The bar is ≥95. Dominant culprits:
- **Cumulative Layout Shift ≈ 0.18** (d1 0.19, d4 0.183) → CLS audit scores 0.64/0.66. The shifting node is the lesson header/grid (`<header class="lesson-header">` on d1, `<div class="lesson-grid">` on d4) settling as the React islands hydrate (d4 has 10 islands).
- **LCP 2.6–3.6 s** under the simulated-mobile model.
- render-blocking + unused-JS insights (≤35 KiB) round out the gap.

Hub (`/units/d/`) at 95 just clears the bar (FCP 1.9s / LCP 2.7s, no CLS). a11y, best-practices, seo are **100 on all three** pages.

> Note: Lighthouse surfaces `label-content-name-mismatch` (score 0) on all three pages — the global header **search button** (`aria-label="Search and commands"` with no matching visible text). It is **weight-0** in the a11y category (a11y still = 100, bar met) and is **site-wide / not Unit-D-specific** (pre-existing). Recorded as quality debt, not an A5 blocker.

---

## Item 2 — axe (zero critical/serious) — **PASS**

axe-core, tags wcag2a/2aa/21a/21aa + best-practice, run after island hydration (1.5 s settle).

| page | critical | serious | moderate | minor |
|---|:--:|:--:|:--:|:--:|
| hub `/units/d/` | 0 | 0 | 0 | 0 |
| d1 `/units/d/d1/` | 0 | 0 | **1** | 0 |
| d2 `/units/d/d2/` | 0 | 0 | **1** | 0 |
| d3 `/units/d/d3/` | 0 | 0 | **1** | 0 |
| d4 `/units/d/d4/` | 0 | 0 | **1** | 0 |
| **TOTAL** | **0** | **0** | **4** | **0** |

**PASS — zero critical, zero serious.** The new D islands — **fleet board, cost calculator, SpotTheBug bench, IncidentReport, F4 film player, spec-curve figure** — introduce **no** critical/serious violation. The single moderate per lesson is `landmark-unique` (1 node) — the same axe-debt pattern flagged at A4 (repeated landmark roles needing unique accessible names); non-blocking.

---

## Item 3 — All 12 D scenarios playable — **PASS (12/12 complete)**

Each variant loaded from its real YAML through the **pure tsim/v1 engine** (`reduce` over auto-synthesized accepting inputs per step, pumping frames/approval/predict) to terminal `phase: complete`. on_complete effects read from the schema.

| logical scenario | cc | cx | unlocks | journal stub |
|---|:--:|:--:|---|:--:|
| d1-eda-fleet | ✅ complete (3) | ✅ complete (3) | — | ✅ lands |
| d1-adviser | ✅ complete (3) | ✅ complete (3) | quiz/d1 | ✅ lands |
| d2-worktrees | ✅ complete (3) | ✅ complete (3) | quiz/d2 | ✅ lands |
| d3-loop-goal | ✅ complete (6) | ✅ complete (6) | **quiz/d3** | ✅ lands |
| d4-fleet | ✅ complete (5) | ✅ complete (5) | — | ✅ lands |
| d4-referee | ✅ complete (5) | ✅ complete (5) | quiz/d4 | ✅ lands |

**12/12 reach `complete`** in both tool twins. Journal stubs land for all twelve; quiz unlocks fire on the lesson's terminal scenario (d1-adviser→d1, d2→d2, d3→d3, d4-referee→d4).

**Caveat tying into the D3 blocker:** `d3-loop-goal` correctly emits `unlock: quiz/d3`, but **the D3 lesson page renders no quiz** (item 4) — so the D3 checkpoint cannot actually be taken even though the scenario is playable and the unlock fires. The *scenario* passes; the *checkpoint round-trip* does not.

---

## Item 4 — Unit D climax beats + milestone chain — **PARTIAL FAIL**

Verified in the **built** pages (island hydration + static markup).

| beat | lesson | evidence in built site | verdict |
|---|---|---|---|
| **D1 — isolated adviser (cold critique)** | D1 | `d1-adviser-cc/cx` scenario; SystemPlayer **F6 (subagent isolation)**; FigureExhibit `d1-eda-fleet`; copy: "Its critique is colder and better" | ✅ |
| **D2 — worktree collision counterfactual (F3)** | D2 | SystemPlayer **F3 (worktree-collision)**; `d2-worktrees-cc/cx`; DualSpotlight cc/cx; F3 watch-the-collision-then-fix framing | ✅ |
| **D3 — loop-vs-Goal contrast + rubric** | D3 | DualSpotlight `/loop` vs Goal Mode; FigureExhibit `d3-event-study`; comparison memo / decision rubric; `d3-loop-goal-cc/cx` | ✅ beat; **checkpoint missing** |
| **D4 — full referee beat** | D4 | **SpotTheBug `d4-endogenous-control`** → **FleetBoard** (s13 off-trend) → spec curve assembles → **SystemPlayer F4 (fleet-contracts)** → **referee scenario `d4-referee-cc`** → **IncidentReport #2** (`Location: src/specs/build_rhs.py:47`, `s13`, `+0.009→+0.004`, control β `+0.685`) → **FigureExhibit `d4-spec-curve`** + **CostCalculator** | ✅ |

**D4's 10 islands all hydrate** in the built page: CommandPalette, CostCalculator, FleetBoard, JournalDots, MilestoneGate, Quiz, SpotTheBug, SystemPlayer (F4), Terminal ×2 (d4-referee + d4-fleet). The Incident Report renders with the precise **file / line / number** (`build_rhs.py:47`, s13, the +0.009/+0.004 elasticities, the +0.685 control coefficient).

**Milestone chain D1→D4:** roster rows `d1.yaml…d4.yaml` (12 total) and milestones `D1…D4` all present and resolved (`validate:content` OK); every lesson renders a `<MilestoneGate>` that punches its ticket when all items are checked (covered by green unit tests + present in built HTML).

**FAIL — D3 checkpoint missing.** `d3.mdx` sets `quizId: d3` and a valid d3 quiz bank exists (`src/content/quizzes/d3.yaml`), **but the body has no `<Quiz id="d3" />` tag** — and the quiz renders *only* from that in-body MDX tag (the layout's `quizId` prop feeds `JournalDots`, not the quiz). All eleven other lessons (a1,a2,b1,b2,b3,c1,c2,c3,d1,d2,d4) carry the tag. Built-HTML proof: d1/d2/d4 each emit quiz markers (`data-quiz`/`quiz-card`, 4 each); **d3 emits 0**. `validate:content` does not catch this (it resolves quiz *source_anchors*, never asserts the tag's presence). Result: the D3 "Check Your Bearings" checkpoint cannot be reached. → **blocker.**

---

## Item 5 — Map (Grand Central uncovered, d1–d4 live, E/F fogged) — **PASS**

Built `dist/index.html` (the inlined world-map SVG + the mobile itinerary):

| sub-criterion | result |
|---|---|
| Unit D landmark **Grand Central** uncovered | ✅ — D hub is a real `<a href=".../units/d/">` (×2: map + itinerary) |
| d1–d4 **LIVE** links (resolve, not 404) | ✅ — `units/d/d1…d4/` anchors present (×2 each) and all return **200** off the preview |
| route inked to D | ✅ — D hub + four D stops in route order on the expedition line |
| **E/F still fogged** | ✅ — **zero** `units/e/*` or `units/f/*` lesson links in the page; `HIC SVNT DRACONES` fog present |

---

## Item 6 — 360px mobile (no horizontal overflow) — **FAIL**

Viewport 360×800, deviceScaleFactor 2, isMobile; measured `documentElement.scrollWidth − clientWidth` after hydration. Screenshots: `docs/gate-screenshots/{d-hub,d1,d2,d3,d4}-360.png`.

| page | clientW | scrollW | overflow | verdict |
|---|:--:|:--:|:--:|:--:|
| hub | 360 | 360 | **0px** | ✅ |
| d1 | 360 | 361 | **+1px** | ❌ |
| d2 | 360 | 385 | **+25px** | ❌ |
| d3 | 360 | 361 | **+1px** | ❌ |
| d4 | 360 | 460 | **+100px** | ❌ |

**Root cause (d2 +25, d4 +100):** the **DualSpotlight** layout. `.dual-spotlight` is a single-column CSS grid on mobile, and its grid items (`.spotlight-cc` / `.spotlight-cx`) keep the default `min-width: auto`. A wide expressive-code block (or, on d4, the spec table) inside a spotlight therefore forces the **grid track** wider than the viewport — the `<pre overflow-x:auto; min-width:0>` would scroll internally, but the spotlight container around it does not shrink. Computed at 360px: `.spotlight` measured **389px** wide (> 360). Fix: add `min-width: 0` to `.spotlight` (and/or `.dual-spotlight > *`) so the track may shrink and the `<pre>` becomes the scroll boundary. d1/d3 (+1px) are marginal sub-pixel rounding on the same code-block path and clear with the same fix. **The fleet board / cost calc themselves fit; the overflow is the spotlight code blocks + the d4 spec table.**

---

## Item 7 — Build integrity — **PASS**

| check | result |
|---|---|
| `pnpm check` (astro check + tsc) | **0 errors**, 0 warnings, 1 hint (unused `Props` in `TerminalScenario.astro` — cosmetic, pre-existing) |
| `pnpm test` (vitest) | **257 passed** / 21 files |
| `pnpm validate:content` | **OK** — 12 lessons, 24 scenarios (136 anchors), 5 films (71 ids), 12 quiz banks (48 anchors), 12 roster rows, 12 milestones, 12 figures |
| `pnpm build` + pagefind | **green** — 24 pages, 4023 words indexed |
| `pnpm lint:base` | **OK** — 39 files, all absolute URLs base-prefixed |
| **linkinator** (whole built site, `--recurse`) | **0 broken** — 61 links / 20 content pages crawled (home, all 12 lessons, 4 hubs, journal, parity-matrix, cheatsheet); all D assets (d1-eda-fleet, d3-event-study, d4-spec-curve SVGs) 200 |

### CSS gz budget (per-page, D4 measured) — **PASS**

design/01 budget = **30 KB gz** per page. D4 is the embed-heavy climax; all four D lessons share one CSS payload:

- **D4 app CSS (excl. expressive-code vendor `ec.css`): 24.69 KB gz** — **under** the 30 KB bar.
- Including `ec.css`: **28.31 KB gz** — still under 30 KB.

The embed-heavy D4 page does **not** blow the per-page CSS budget. (The A4 *total-app* +5.66 KB watch-item, issue #38, is a separate aggregate reading and unchanged here.)

---

## Item 8 — 4-way switcher on a D lesson — **PASS**

The **Instrument Plate** (tool × language → `<html data-tool data-lang>`) drives the page. Tested on `/units/d/d2/`.

| sub-criterion | result |
|---|---|
| 4-way control present | ✅ — tool options `[cc, cx]` × lang options `[py, r]` = 4 states |
| whole page follows (JS on) | ✅ — clicking **Codex** flips `<html data-tool>` `cc → cx`; panels re-resolve site-wide |
| no-JS stacks | ✅ — with JS disabled, both `.spotlight-cc` and `.spotlight-cx` render (`display:block`), stacked under their variant headings |

(D is `rCoverage: none`, so the lang axis is inert on D content by design; the 4-way control itself is present and functional.)

---

## Launch-blockers (must clear before Unit D launch)

| issue | item | summary | severity |
|---|---|---|---|
| **#73** | 3 & 4 | D3 quiz never renders — `<Quiz id="d3" />` missing from `d3.mdx`; checkpoint unreachable, `unlock: quiz/d3` fires into nothing | content/wiring fail (checkpoint must be reachable) |
| **#74** | 1 | d1 & d4 Lighthouse mobile perf = 86 (CLS ≈0.18 on header/grid hydration + LCP); bar ≥95 | gate-bar fail (perf must ≥95) |
| **#75** | 6 | 360px horizontal overflow on all 4 D lessons (d4 +100px) — `.spotlight` grid items lack `min-width:0` | "no horizontal overflow" criterion fail |

## Non-blocking debt (recommend, quality)

- axe **moderate** `landmark-unique` (1/lesson) — fold into the running landmark-unique sweep (carried from A4).
- Lighthouse `label-content-name-mismatch` on the global **search button** (weight-0; site-wide, not D) — give the button visible text matching its aria-label or use `aria-label` that contains the visible name.
- `validate:content` gap: it resolves `quizId` source-anchors but never asserts the lesson body actually renders `<Quiz>`. Adding that assertion would have caught the D3 blocker at build time — recommend before E/F land.
- `astro check` hint: unused `Props` interface in `TerminalScenario.astro` (pre-existing, cosmetic).

## Evidence

- Lighthouse JSON: `/tmp/gate5/lh/*.json` (transient); scores tabulated above.
- axe JSON: `/tmp/gate5/axe-summary.json` (transient); results tabulated above.
- Scenario driver: `scripts/gate5-drive-scenarios.ts` (committed) → 12/12 `complete`.
- Screenshots (committed): `docs/gate-screenshots/{d-hub,d1,d2,d3,d4}-360.png`, `home-map-d-live-1440.png`, `d4-climax-1000.png`.

---

## Resolution — LAUNCH

All three blockers cleared (PRs #77, #78; scratch cleanup #79):
- **#73** D3 checkpoint: `<Quiz>` added; new validator rule `quizPresenceErrors` makes quizId⟺`<Quiz>` a CI failure so the class can't recur.
- **#74** CLS: root cause was the top-strip Ledger/Roster reveal + JournalDots hydration growing the header ~9px (a site-wide regression introduced by #60, after A4's C2 measurement). Reserved the settled header height. **d1/d4 → perf 95 / CLS 0.004**; the A–C regression repaired too.
- **#75** 360px: `minmax(0,1fr)` fleet/cost grids, scrollable TranslationGuide table, IncidentReport stamp wrap, `min-width:0` on DualSpotlight/mgate — all D pages 0 overflow.

Already-passing at first gate: 12/12 scenarios both tools; the climax beats (isolated adviser, worktree counterfactual, loop-vs-Goal, CAUGHT BY THE REFEREE + Incident Report #2); Grand Central live with d1–d4 link-resolving; axe 0 critical/serious; linkinator 0 broken; CSS per-page <30KB.

**Unit D LAUNCHED.** Deploy green; all D pages live.
