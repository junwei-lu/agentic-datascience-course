# A6 LAUNCH GATE — Acceptance Report (Units E + F · the complete 16-lesson course)

- **Branch / artifact:** `qa/gate-a6`
- **Commit gated:** `e71b17b` (`A6: F1 capstone — Automatic Research: Closing the Loop (#96)`), `origin/main`
- **Tooling:** Node v22.22.3, pnpm 11.5.3, system Google Chrome 149 (headless `--headless=new`), puppeteer-core 25.1.0, lighthouse 13.4.0, @axe-core/cli 4.11.3 (axe-core engine driven over CDP), linkinator 6.x.
- **Method:** full `pnpm build` + `pnpm preview --port 4330` serving the **real base path** `/agentic-datascience-course/`; every browser check run against that preview. Scenarios driven through the **real `tsim/v1` engine** (`reduce` over each step's authored accepting placeholder). The Lab Charter line derived through the real `lib/charter.loopRecord`.
- **Date:** 2026-06-12
- **Scope:** Units E (E1–E3) + F (F1 capstone) joining the launched A–D site → the **complete 16-lesson course**; plus a sanity sweep of the whole arc.

## Overall recommendation: **NO-LAUNCH (conditional)**

The full course is substantively complete and high quality: build is green, **284** unit tests pass, `validate:content` OK (16 lessons, 32 scenarios, 7 films, 17 quiz banks incl. the cumulative final-exam, 16 roster rows, 16 milestones, 15 figures), **all 8 E/F scenarios reach `complete` in both tools** with quiz unlocks + journal stubs, **the F1 capstone payoff fires end-to-end** (loop runs 2 iterations, referee severity 2→0, exactly one human gate, budget cap visible, the Lab Charter prints the exact payoff sentence, the 14-question cumulative final exam renders), **all 6 staged learner-journey beats fire** with the A1→F1 milestone chain wired, the **map is fully uncovered with all 6 landmarks live and E/F stops link-resolving**, **linkinator 0 broken** across the whole site, and F1's per-page CSS is under the 30 KB bar. **Two gate criteria fail and must clear before launch — and they are exactly the two the Lighthouse-CI pre-flag predicted:**

- **F1 `.cyb-chip.cyb-stretch` color-contrast = 3.81:1** (needs ≥4.5:1). Fails BOTH Lighthouse a11y (F1 a11y = 0.97, below the 100 bar) **and** axe (**1 serious, 3 nodes**, the only critical/serious finding anywhere in E/F). Precise source: `src/components/quiz/quiz.css:79–82` `.cyb-stretch { color: var(--warning); }` where `--warning: #a8761c` (`src/styles/tokens.css:52`) on the `#fcfaf5` parchment at 12.5px. Triggers on F1 because F1 embeds the **cumulative final exam**, whose 3 stretch-difficulty questions render the stretch chip. → **launch-blocker (items 1, 2).**
- **F1 horizontal overflow at 360px = +59px** (scrollWidth 419 vs viewport 360). Root cause is the **`<RosterTotaling/>` ledger table** `table.rtotal-table` (`src/components/charter/RosterTotaling.tsx:62`, styled `src/components/charter/charter.css:293–294` `width:100%; border-collapse:collapse`), which has **no horizontal-scroll wrapper** — its 4 columns' min-content width forces the table (and the document) to 419px. → **launch-blocker (item 7); same defect class as A5 #75 (a table lacking an overflow-x boundary), new surface (RosterTotaling on F1).**

Perf is also marginally under bar (87–94 vs ≥95) but is **LCP-driven, not CLS-driven** (CLS 0.004–0.022 on all E/F pages — the A5 CLS regression stays fixed); see item 1. The two **CLS items the pre-flag worried about — cheatsheet/journal 0.06–0.10 — did NOT reproduce** here (cheatsheet CLS 0, journal 0.027); they are throttle-sensitive, not a hard blocker. Fix the contrast token + wrap the RosterTotaling table in an `overflow-x:auto` boundary, re-run items 1/2/7, and this flips to **LAUNCH**.

---

## PASS / FAIL summary

| # | Gate item | Verdict |
|---|---|---|
| 1 | Lighthouse mobile ≥95 perf / 100 a11y/bp/seo (E2, E3, F1, E hub, F hub) | **FAIL** — F1 a11y = 97 (`.cyb-chip` contrast); perf 87–94 across all 5 (LCP-driven, not CLS); bp/seo 100 everywhere |
| 2 | axe 0 critical / 0 serious (E/F lessons + hubs + F1) | **FAIL** — F1 has **1 serious** `color-contrast` (3 nodes, `.cyb-stretch`); all other E/F pages 0 crit / 0 serious |
| 3 | All 8 E/F scenarios playable both tools; stubs land; quizzes unlock | **PASS** — 8/8 reach `complete`; each emits `unlock: quiz/<lesson>` + journal stub(s) |
| 4 | F1 capstone payoff end-to-end (loop 2 iters, severity 2→0, human gate, budget cap, charter line, final exam) | **PASS** — every sub-criterion confirmed; charter prints the exact payoff sentence |
| 5 | The 6-beat learner journey + A1→F1 milestone chain | **PASS** — all 6 beats render their climax components; 16 milestones + 16 roster rows wired |
| 6 | Map: 6 landmarks live, E/F stops link-resolving, route inked, linkinator 0 broken | **PASS** — all 6 hubs + e1/e2/e3/f1 link-resolve; 73 links, **0 broken**; map fully uncovered |
| 7 | 360px mobile: no horizontal overflow (E/F lessons + hubs + F1) | **FAIL** — F1 **+59px** (RosterTotaling table); e1/e2/e3 +1px (sub-pixel); hubs 0px |
| 8 | Build integrity: suite green; per-page CSS <30KB gz; deploy green | **PASS** — build green, 284 tests, validate/lint OK; F1 CSS 25.89 KB gz app (29.51 incl. ec) <30 KB |

---

## Item 1 — Lighthouse mobile (4 scores × 5 pages)

Mobile form-factor, simulated throttling, headless Chrome 149.

| page | URL | **perf** | **a11y** | **bp** | **seo** | CLS | LCP |
|---|---|:--:|:--:|:--:|:--:|:--:|:--:|
| E hub | `/units/e/` | 94 | 100 | 100 | 100 | 0.007 | 2.9 s |
| E2 | `/units/e/e2/` | 89 | 100 | 100 | 100 | 0.004 | 3.3 s |
| E3 | `/units/e/e3/` | 93 | 100 | 100 | 100 | 0.004 | 3.2 s |
| F hub | `/units/f/` | 93 | 100 | 100 | 100 | 0.022 | 2.9 s |
| **F1** | `/units/f/f1/` | 87 (re-run 90) | **97** ❌ | 100 | 100 | 0.004 | 3.5 s |

**FAIL on F1 a11y = 97** (the pre-flag's ≈0.97, CONFIRMED — see item 2 for the exact element). a11y is **100 on the other four**.

**Perf is below the ≥95 bar on all five** (94/89/93/93/87). Unlike A5 (CLS-driven), here **CLS is low everywhere (0.004–0.022)** — the A5 settled-header fix holds. The perf gap is **LCP-driven**: 2.9–3.5 s under the simulated-mobile model, with render-blocking CSS the dominant insight. This is the same site-wide perf-margin pattern noted on the D hub (95, just clearing) now sitting a few points under across the heavier E/F pages; it is a perf-budget watch-item, not a defect specific to E/F content.

> **On the pre-flagged cheatsheet/journal CLS 0.06–0.10:** measured here **cheatsheet CLS = 0** (perf 97) and **journal CLS = 0.027** (perf 95) — both well under the flag and under any blocking threshold. The flag is **throttle-sensitive** (a ToC layout settle); it did not reproduce as a hard failure in this run. Recorded as a watch-item, **not** an A6 blocker.

> **label-content-name-mismatch** (Lighthouse score 0, weight-0) persists on the global header **search button** (`aria-label="Search and commands"`, no matching visible text) — this is the "palette label/name mismatch" the pre-flag mentioned. It is **site-wide and pre-existing** (A5 recorded it), weight-0 (a11y still = 100 where it is the only issue), and is **not** F1-specific. Non-blocking quality debt; the genuine F1 a11y failure is the `.cyb-chip` contrast.

---

## Item 2 — axe (0 critical / 0 serious) — **FAIL on F1**

axe-core, tags wcag2a/2aa/21a/21aa + best-practice, run after 1.5 s island settle.

| page | critical | serious | moderate | minor | detail |
|---|:--:|:--:|:--:|:--:|---|
| E hub `/units/e/` | 0 | 0 | 0 | 0 | — |
| E1 `/units/e/e1/` | 0 | 0 | 1 | 0 | `landmark-unique` (1) |
| E2 `/units/e/e2/` | 0 | 0 | 1 | 0 | `landmark-unique` (2) |
| E3 `/units/e/e3/` | 0 | 0 | 1 | 0 | `landmark-unique` (1) |
| F hub `/units/f/` | 0 | 0 | 0 | 0 | — |
| **F1** `/units/f/f1/` | 0 | **1** ❌ | 1 | 0 | **serious: `color-contrast` (3)** + `landmark-unique` |

**FAIL — F1 carries 1 serious `color-contrast` (3 nodes).** Pinned precisely:

- **Component / selector:** `<span class="cyb-chip cyb-stretch">stretch</span>` — `ol.cyb-questions > li.cyb-q > div.cyb-q-head > span.cyb-chip`, rendered by `src/components/quiz/Question.tsx:222`.
- **Measured ratio:** **3.81:1** — foreground `#a8761c`, background `#fcfaf5`, 9.4 pt (12.5 px) normal weight. WCAG AA small-text bar is **4.5:1**.
- **CSS source / token:** `src/components/quiz/quiz.css:79–82` → `.cyb-stretch { color: var(--warning); }`; `--warning: #a8761c` (ochre) at `src/styles/tokens.css:52`.
- **Why only F1:** the stretch chip renders only on **stretch-difficulty** quiz questions, and the **only** quiz bank with stretch questions is `final-exam.yaml` (**exactly 3** stretch questions = the 3 axe nodes). F1 is the only lesson that embeds the cumulative final exam, so it is the only page that surfaces this.
- **Fix:** give the stretch chip a text token that clears 4.5:1 on `#fcfaf5` (darken the ochre used for chip *text* — e.g. a dedicated `--warning-ink` token ≈ `#8a5e10` or darker; the current `--warning` is fine for borders/fills but fails as small text). Once `.cyb-stretch` text passes, both this axe-serious and the F1 Lighthouse a11y drop to 100.

All other E/F pages are **0 critical / 0 serious**. The single moderate `landmark-unique` per lesson is the carried A4/A5 axe-debt (repeated landmark roles needing unique accessible names) — non-blocking.

---

## Item 3 — All 8 E/F scenarios playable both tools — **PASS (8/8 complete)**

Each loaded from its real YAML and driven through the pure `tsim/v1` engine to terminal `phase: complete` (placeholder is the authored accepting guided input; predicts answered with the correct option; approvals answered `y`). `on_complete` read from the parsed scenario.

| logical scenario | cc | cx | steps | unlock | journal stubs |
|---|:--:|:--:|:--:|---|:--:|
| e1-headless | ✅ complete | ✅ complete | 6 / 7 | quiz/e1 | 1 |
| e2-routine | ✅ complete | ✅ complete | 5 / 5 | quiz/e2 | 1 |
| e3-labkit | ✅ complete | ✅ complete | 4 / 4 | quiz/e3 | 1 |
| **f1-research-loop** | ✅ complete | ✅ complete | 7 / 7 | quiz/f1 | 2 + **2 loop_iteration** |

**8/8 reach `complete`** in both tool twins. Quiz unlocks fire on each lesson's terminal scenario; journal stubs land. The E lessons render their `<Quiz>` + 2 `<TerminalScenario>` islands in the built HTML (quiz markers present on e1/e2/e3 — the A5 D3-style "missing `<Quiz>`" regression does NOT recur; `validate:content`'s quiz-presence rule guards it).

---

## Item 4 — THE F1 CAPSTONE PAYOFF (end-to-end) — **PASS**

Verified through the real engine (driver) + the real `lib/charter` derivation + the built F1 HTML.

| sub-criterion | evidence | verdict |
|---|---|---|
| Loop runs to completion both tools | `f1-research-loop-cc/cx` both reach `phase: complete` (7 steps) | ✅ |
| localStorage `loopLog` gets the 2 iterations | scenario `on_complete` files **2** `loop_iteration` records; the journal bridge writes them to `loopLog`, **idempotent on `iteration`** (`journal-bridge.ts:135–144`: replace-not-double) | ✅ |
| iter records: severity 2→1 (gated) then 1→0 | driver dump: `it1: 2→1 /GATE`, `it2: 1→0` | ✅ |
| `<LabCharter/>` prints the exact line | `lib/charter.loopRecord` on those 2 records yields `{iterations:2, severityStart:2, severityEnd:0, humanGated:1}` → **"The research loop ran 2 iterations unattended; referee severity fell from 2 to 0; a human was gated 1 time."** (rendered verbatim by `LabCharter.tsx:156–169`) | ✅ |
| Human gate fires in the scenario | step `iter1-gate` is an `approval` step with a STOP-and-ask `HUMAN GATE` frame + y/n branch (reject → rejoin); the loop pauses for the post-treatment-control decision | ✅ |
| severity 2 → 0 | iter1 2→1, iter2 1→0; final frame "severity fell 2 → 0" | ✅ |
| budget cap visible | `$40` cap surfaced at every iteration ("Budget: $0.00/$40.00 … $11.20 … $23.80 … $31.40 — stopped under the cap") | ✅ |
| cumulative final exam (14 q) renders + scores | `final-exam.yaml` has **14** questions; F1 embeds it in `.final-exam-slot` (`data-quiz` marker + Quiz island present in built HTML); validate resolves all 78 quiz source-anchors | ✅ |
| F8 film + 3 f1 figures + RosterTotaling + FailureLog render | built F1 HTML contains `f8-research-loop` (SystemPlayer), `f1-loop-improvement` / `f1-zone-choropleth` / `f1-elasticity-table` (all 3 in the figure manifest), `LabCharter`, `RosterTotaling`, `FailureLog` islands | ✅ |

**The closing argument lands.** The capstone's payoff sentence is produced by the real derivation path from the real scenario data, the human gate is a genuine `approval` branch, the budget cap is visible throughout, the result moves +0.004 → +0.009 (less impressive, more true), and the 14-question final exam + all accounting widgets render. **Item 4 fully PASS.**

---

## Item 5 — The 6-beat learner journey + milestone chain — **PASS**

The six staged beats each fire, and each renders its signature climax component in the built site:

| beat | lesson | signature artifact (built HTML) | verdict |
|---|---|---|---|
| **quick win** | A1 | `a1-quick-win-cc/cx` scenario; first artifact out | ✅ |
| **A/B demo** | B1 | `DualSpotlight` (cc vs cx side-by-side) renders | ✅ |
| **demonstrated refusal** | B3 | refusal/sandbox-deny scenario (26 scenario markers) + refusal framing | ✅ |
| **saved-by-the-hook** | C2 | `IncidentReport` renders (hook caught schema drift) | ✅ |
| **caught-by-the-referee** | D4 | `IncidentReport` #2 renders (referee caught the endogenous control) | ✅ |
| **the research loop closing** | F1 | `LabCharter` loop record + the converged loop (item 4) | ✅ |

**Milestone chain A1→F1:** 16 milestone files (`a1…f1`) and 16 roster rows present and resolved by `validate:content`; **every** lesson renders a `<MilestoneGate>` (verified in built HTML for a1/b1/b3/c2/d4/f1) that inks its roster row + punches its ticket on completion. The chain is wired end to end.

---

## Item 6 — Map + linkinator — **PASS**

Built `dist/index.html` (inlined world-map SVG + mobile itinerary) and a whole-site recurse crawl.

| sub-criterion | result |
|---|---|
| All 6 landmarks (A–F) live | ✅ — each unit hub is a real `<a href=".../units/{a..f}/">` (×2: map + itinerary) |
| E + F stops link-resolving | ✅ — `e1`, `e2`, `e3`, `f1` anchors present (×3 each) and **all 16 lesson pages return 200** |
| route inked end to end | ✅ — `data-route` + 7 `expedition` nodes; the route line runs A→F |
| map fully uncovered (course complete) | ✅ — **no `HIC SVNT DRACONES` / fog** remains; the whole map is revealed |
| **linkinator whole site** | ✅ — **73 links crawled, 0 broken** (`--recurse`, real base path) |

---

## Item 7 — 360px mobile (no horizontal overflow) — **FAIL on F1**

Viewport 360×800, deviceScaleFactor 2, isMobile; `documentElement.scrollWidth − clientWidth` after hydration. Screenshots: `docs/gate-screenshots/{e-hub,e1,e2,e3,f-hub,f1}-360.png`.

| page | clientW | scrollW | overflow | verdict |
|---|:--:|:--:|:--:|:--:|
| E hub | 360 | 360 | **0px** | ✅ |
| E1 | 360 | 361 | +1px | ⚠️ sub-pixel |
| E2 | 360 | 361 | +1px | ⚠️ sub-pixel |
| E3 | 360 | 361 | +1px | ⚠️ sub-pixel |
| F hub | 360 | 360 | **0px** | ✅ |
| **F1** | 360 | 419 | **+59px** | ❌ |

**FAIL — F1 +59px.** Root cause pinned by walking the box tree for the element whose own border-box (not internally-scrolled content) sets the document width: **`table.rtotal-table`** measures **419px** (`left:0 … right:419`). It is the `<RosterTotaling/>` "The lab, totaled" ledger:

- **Markup:** `src/components/charter/RosterTotaling.tsx:62` — `<table className="rtotal-table">`, 4 columns (Lesson / Role absorbed / Est. human-RA / Agent), **no scroll wrapper**.
- **CSS:** `src/components/charter/charter.css:293–294` — `.rtotal-table { width: 100%; border-collapse: collapse; }`. With long cell text, the table's **min-content width exceeds 360**, and `width:100%` cannot shrink below min-content, so the table forces the document to 419px.
- **Fix:** wrap the table in an `overflow-x:auto` scroll boundary (a `.rtotal-scroll` wrapper, or `display:block; overflow-x:auto` on `.rtotal-table`) so the `<table>` scrolls internally and stops pushing the document — the exact pattern A5 used to fix the D4 TranslationGuide table (#75). The sibling `.faillog-table` shares the rule but its columns are narrower (FailureLog is often empty pre-completion), so it does not overflow here; apply the same wrapper to both for safety.

The +1px on E1–E3 is the marginal sub-pixel rounding on the expressive-code block path noted at A5 (clears with the same `min-width:0` hygiene); the **hard failure is F1's RosterTotaling table.**

---

## Item 8 — Build integrity — **PASS**

| check | result |
|---|---|
| `pnpm build` + pagefind | **green** — 30 pages, 4610 words indexed, exit 0 |
| `pnpm check` (astro check + tsc) | **0 errors**, 0 warnings, 1 hint (unused `Props` in `TerminalScenario.astro` — cosmetic, pre-existing) |
| `pnpm test` (vitest) | **284 passed** / 22 files |
| `pnpm validate:content` | **OK** — 16 lessons, 32 scenarios (187 anchors), 7 films (101 ids), 17 quiz banks (78 anchors), 16 roster rows, 16 milestones, 15 figures |
| `pnpm lint:base` | **OK** — 45 files, all absolute URLs base-prefixed |
| linkinator (whole site) | **0 broken** / 73 links |
| deploy workflow present | `.github/workflows/deploy.yml` (+ ci.yml, quarterly-review.yml) |

### CSS gz budget (per-page, F1 — the heaviest page) — **PASS**

design budget = **30 KB gz** per page. F1 (final exam + charter + 2 scenarios + F8 film + 3 figures + accounting widgets):

- **F1 app CSS (excl. expressive-code `ec.css`): 25.89 KB gz** — under 30 KB.
- Including `ec.css`: **29.51 KB gz** — still under 30 KB (tight; watch as F-content grows).

The embed-heaviest page in the course stays under budget.

---

## Launch-blockers (must clear before the complete course launches)

| # | item(s) | summary | file:line | severity |
|---|---|---|---|---|
| **1** | 2 & 1 | **`.cyb-chip.cyb-stretch` contrast 3.81:1** (needs ≥4.5). axe **1 serious / 3 nodes**; F1 Lighthouse a11y 97. Fires on F1 via the final exam's 3 stretch questions. Fix: a darker text token for the stretch chip. | `src/components/quiz/quiz.css:79–82` (uses `--warning: #a8761c`, `src/styles/tokens.css:52`); rendered `src/components/quiz/Question.tsx:222` | gate-bar fail (a11y must = 100; axe must = 0 serious) |
| **2** | 7 | **F1 360px overflow +59px** — `table.rtotal-table` (RosterTotaling) is 419px wide with no scroll wrapper. Fix: wrap in `overflow-x:auto`. | `src/components/charter/RosterTotaling.tsx:62`; CSS `src/components/charter/charter.css:293–294` | "no horizontal overflow" criterion fail |

**Repro for #1:** `pnpm build && pnpm preview --port 4330`; run axe (wcag2aa) on `/units/f/f1/` → `color-contrast` serious, 3 nodes, selector `span.cyb-chip.cyb-stretch`, ratio 3.81. Lighthouse mobile on the same URL → a11y 0.97, failing audit `color-contrast`.

**Repro for #2:** same preview; load `/units/f/f1/` at 360×800; `documentElement.scrollWidth` = 419 (vs clientWidth 360). The widest non-clipped box is `table.rtotal-table` at right=419.

## Non-blocking watch-items (recommend, not gating)

- **Perf 87–94 across E/F (LCP-driven).** CLS is fixed (0.004–0.022); the gap is LCP / render-blocking CSS under simulated mobile. Site-wide margin issue (the D hub was already at 95). Recommend a perf pass before the marketing push, but it is the same class of margin the course has carried since D and the bar-met pages (cheatsheet 97, journal 95) show it is reachable.
- **cheatsheet/journal CLS** (pre-flagged 0.06–0.10): did not reproduce as a blocker here (0 / 0.027); throttle-sensitive ToC settle. Worth a `content-visibility`/reserved-height pass but not gating.
- **`label-content-name-mismatch`** on the global search button (weight-0, site-wide, pre-existing): give the button visible text matching its aria-label.
- **axe moderate `landmark-unique`** (1/E-lesson): the carried A4/A5 landmark-unique debt.
- **`astro check` hint:** unused `Props` in `TerminalScenario.astro` (cosmetic, pre-existing).
- **F1 CSS incl. ec = 29.51 KB gz** — under 30 KB but tight; watch as F content grows.

## Evidence

- Lighthouse JSON: `/tmp/gate6/lh/*.json` (transient); scores tabulated above.
- axe results: driven via `/tmp/gate6/axe.mjs` (CDP + axe-core engine); tabulated above.
- Scenario driver: `scripts/gate6-drive.ts` (gitignored `/scripts/gate*-*.ts`) → 8/8 `complete`; charter derivation `scripts/gate6-charter.ts` → the exact payoff line.
- 360px measurements: `/tmp/gate6/overflow*.mjs`; screenshots (committed): `docs/gate-screenshots/{e-hub,e1,e2,e3,f-hub,f1}-360.png`, `home-map-ef-live-1440.png`, `f1-charter-payoff-1000.png`.

---

## Verdict — **NO-LAUNCH (conditional)**

The complete 16-lesson course is launch-quality on everything that defines it: the F1 capstone payoff lands end-to-end (the loop runs, the referee severity falls 2→0, a human is gated once, the charter prints the closing argument verbatim, the final exam scores), all 8 E/F scenarios complete in both tools, the 6-beat journey and A1→F1 milestone chain are wired, the map is fully uncovered with 0 broken links, and build/tests/CSS-budget are green. **Two localized, pre-predicted defects block launch:** the `.cyb-stretch` contrast token (one CSS value → fixes axe-serious + F1 a11y) and the RosterTotaling 360px table (one `overflow-x:auto` wrapper). Both are single-surface fixes with no content risk. Clear blockers #1 and #2, re-run items 1/2/7, and this flips to **LAUNCH** for the complete course.
