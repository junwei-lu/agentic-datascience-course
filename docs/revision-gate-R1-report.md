# Round-1 Revision Gate — Acceptance Report

**Verdict: NO-GO** (3 blocker clusters, all WCAG-serious / horizontal-overflow; all PM-routed)

- **Scope:** Round-1 revision items R1–R9, all merged to `main`.
- **Tree under test:** `origin/main` @ `5b4428c` ("feat(roster): add a Manhattan mini-map locator to the Lab Roster drawer (#127)").
- **Worktree:** `qa/r1-gate` (clean — matches `origin/main` byte-for-byte; only this report is committed).
- **Env:** Node v22.22.3, pnpm 11.5.3, honest `pnpm build && pnpm preview` under base `/agentic-datascience-course/`. All scratch in `/tmp` (`/tmp/axe-landing`).
- **Note on self-fix:** I trialed a one-line `min-width:0` fix for the `/get-data/` overflow (BLOCKER-1), confirmed it clears the resize FAIL, but it **surfaced two new `scrollable-region-focusable` serious axe findings** on the now-scrollable `<pre>` blocks. Because the proper fix is a design call (wrap vs scroll-with-tabindex) and entangles with BLOCKER-2/3, I **reverted it** and routed the whole `/get-data/` cluster to the PM. The worktree is unmodified source.

---

## Gate checklist

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | `pnpm test` | **PASS** | 313 passed / 25 files |
| 1 | `pnpm validate:content` | **PASS** | OK — 16 lessons, 7 films, **73 diagram label(s) overflow-checked** (R7 validator active) |
| 1 | `pnpm check` (astro+tsc) | **PASS** | 0 errors, 0 warnings, 1 hint (unused `Props` interface — pre-existing, non-blocking) |
| 1 | `pnpm build` | **PASS** | exit 0; 32 pages, pagefind OK |
| 1 | `pnpm check:css` | **PASS** | max page 30.7KB gz ≤31; aggregate 34.3KB gz ≤36 |
| 1 | `build:atlas` ×2 → empty diff | **PASS** | `git status --porcelain` empty after both runs (deterministic) |
| 1 | Asset budgets | **PASS** | world-map 8.4KB gz ≤120; roster-map 5.6KB raw ≤6; favicon 1.7KB ≤8 |
| 2 | Lighthouse mobile a11y = 100 (all 4) | **PASS** | `/`=100, `/map/`=100, `/units/c/c1/`=100, `/units/f/f1/`=100 (landing route-ledger contrast fix confirmed) |
| 2 | Lighthouse perf/bp/seo (record) | **PASS (documented)** | bp=100, seo=100 everywhere. perf: `/`=97, `/map/`=94, c1=92, **f1=82** (LCP-driven, known/accepted — documented, not blocking) |
| 3 | axe wcag2a+aa 0 critical/serious | **FAIL** | `scrollable-region-focusable` (serious) on c2 ×1, f1 ×2; `link-in-text-block` (serious) on get-data ×2. See BLOCKER-2, BLOCKER-3. Other pages (`/`, `/map/`, hub, c1, cheatsheet, parity, journal, **command-palette OPEN**) = 0 critical/serious |
| 4 | Resize: scrollWidth ≤ clientWidth+1 (11 pages × 6 widths) | **FAIL** | 10/11 pages clean at 360/600/768/1024/1280/1440. **`/get-data/` overflows at ALL widths** (e.g. 360→scrollWidth 1082). See BLOCKER-1 |
| 4 | Instrument Plate never overlaps `.lesson-body` text | **PASS** | @1280/1440: plate is its own grid column beside prose (no overlap). @1024: plate `position:static`, in normal flow — **0** text-bearing elements (p/h2/h3/li/table) intersect its box on c1 & f1 |
| 4 | No film `<text>` overflow @360 on f1 (+spot f7) | **PASS** | f1 @360: 0 `<text>` overflowing any SVG card |
| 5 | R-item spot-checks | **PASS (with R6 caveat)** | see below |
| 6 | linkinator internal recurse → 0 broken | **PASS** | 77 links scanned, 0 broken |

### Item 5 — R-item spot-checks
- **R1 landing → /map/:** `/` has "Agentic Data Science", "Begin the course" CTA → `href="/agentic-datascience-course/map/"`. Map moved to `/map/`, cartouche "Atlas of Agents". **PASS**
- **R2 map zoom + removed lines:** built `/map/` SVG has Broadway/bridges/piers/Manhattan detail; cartouche "Atlas of Agents". Banned copy **absent** from entire built site: "The Expedition Atlas", "survey of weather", "shapefile your warehouse", "drawn from the same", "weather-mobility/starter" → all NONE. **PASS**
- **R3 switcher 2×2:** `InstrumentPlate` = two `role="radiogroup"` rows (tool cc/cx · lang py/r), ~158px. Right-rail grid column ≥1280; **static in normal flow <1280** (incl. 1024) — never overlaps text. **PASS**
- **R4 h3 subheadings:** a1 "Ask in Python, then in R" present and styled. **PASS**
- **R5 roster mini-map:** drawer on `/units/c/c1/` → mini-map present, **c1 stop highlighted** (`data-current` on `data-stop="c1"`), completed stops ink via `map.ts`; reduced-motion → static rubric ring (`animation:none`). **PASS**
- **R6 course-kit + get-data link:** a1 clones `github.com/junwei-lu/agentic-datascience-course-kit`, runs `python3 get_data.py`, links `/get-data/` (resolves 200). Fictional starter gone. **PASS** — but the `/get-data/` page itself has BLOCKER-1 (overflow) + BLOCKER-3 (link-in-text-block).
- **R7 film labels:** validator active (73 checked); f1 "ESTIMATION + ROBUSTNESS FLEET" present, no `<text>` clipping @360. **PASS**
- **R8 ruled tables:** `.lesson-body table` → `border-top/bottom: 3px double var(--ink-700)` (double-rule frame) + `1px solid var(--ink-hairline)` hairline rows; C1 & F1 tables present and wrap at 360 (page-level resize clean). **PASS**
- **R9 overflow sweep:** clean on 10/11 audited pages; **misses `/get-data/`** — see BLOCKER-1.

---

## Blockers (PM-routed)

### BLOCKER-1 — `/get-data/` overflows horizontally at every width (gate item 4, R9 regression)
- **Repro:** `pnpm build && pnpm preview`; load `/agentic-datascience-course/get-data/`; at any viewport 360–1440, `document.scrollingElement.scrollWidth` exceeds `clientWidth` (360→1082, 768→1194, 1440→1530).
- **Cause:** `src/pages/get-data.astro` — `.routes` is `display:grid` and each `.route` is a grid item. The `.cmd` `<pre>` blocks use `white-space:pre` with long unbreakable strings (`git clone https://github.com/junwei-lu/agentic-datascience-course-kit.git`, the DuckDB CloudFront URL). A grid item's default `min-width:auto` lets that unbreakable content expand the track past the container, so `.cmd`'s `overflow-x:auto` never engages and the whole page widens. (This is the same class the LessonPage layout already defeats with `min-width:0` at `src/layouts/LessonPage.astro:341,460,490`.)
- **File:line:** `src/pages/get-data.astro:145` (`.route { … }` rule).
- **Minimal fix (design call — see caveat):** add `min-width: 0;` to `.route`. **Verified** this clears resize at all 6 widths. **BUT** it then makes the `<pre>` blocks genuinely scrollable, which **introduces 2 new `scrollable-region-focusable` serious axe findings** (`li > pre`). So the real fix should either (a) `min-width:0` **and** make the scrollable `<pre>` keyboard-focusable (`tabindex="0"` + accessible name), or (b) let long command lines wrap (`white-space:pre-wrap`/`overflow-wrap:anywhere`) to avoid scroll regions entirely. PM/design to choose — do not ship `min-width:0` alone.

### BLOCKER-2 — `scrollable-region-focusable` (WCAG 2.1.1 / 2.1.3, **serious**) on the Field Terminal file-tree
- **Pages affected (in gate axe list):** `/units/c/c2/` (×1), `/units/f/f1/` (×2). Present on every lesson page that renders a Field Terminal.
- **Repro:** axe-core wcag2a+aa at 390px → serious `scrollable-region-focusable`, target `.ft-fs[aria-label="Project files (simulated)"]`.
- **Cause:** `src/components/terminal/FsPanel.tsx:63` renders `<aside class="ft-fs">` with `overflow-y:auto` (`src/components/terminal/terminal.css:459`) but no `tabindex`, so keyboard-only users cannot scroll the project-tree pane.
- **File:line:** `src/components/terminal/FsPanel.tsx:63`.
- **Minimal fix:** add `tabIndex={0}` to the `<aside className="ft-fs" …>` (it already has `aria-label`, so it gets an accessible name). One-line JSX change; verify axe → 0 serious on c2/f1 after.
- **Note:** Lighthouse mobile a11y still scored f1 = 100 (its `scrollable-region-focusable` audit passed at the emulated mobile viewport where the pane isn't overflowing); the axe sweep at 390px is stricter and is the gate criterion that fails.

### BLOCKER-3 — `link-in-text-block` (WCAG 1.4.1, **serious**) on `/get-data/`
- **Repro:** axe-core wcag2a+aa on `/get-data/` → serious `link-in-text-block` ×2 (`.attrib > a`, `a[href$="open-meteo.com"]`); the in-route prose links (`.route p > a`, `.route-foot > a`) share the same defect and additionally surface once BLOCKER-1 is fixed.
- **Cause:** `src/pages/get-data.astro:244` — `.getdata a { color: var(--rubric); }` with **no underline / no non-color affordance**; prose text is `var(--ink-500)`. axe (and Lighthouse, weight 7) require links in text blocks to be distinguishable without color. This is the **exact defect class the A4 launch gate already blocked and fixed by adding an underline** (`docs/launch-gate-A4-report.md` #54); `/get-data/` (added in R6) reintroduced it.
- **File:line:** `src/pages/get-data.astro:244`.
- **Minimal fix:** give in-prose links a non-color affordance, e.g. `.getdata a { text-decoration: underline; text-underline-offset: 2px; }` (matching the A4 precedent). Verify axe → 0 serious on get-data.

---

## Non-blocking / documented
- **f1 perf = 82** (LCP-driven): below 90 but within the "known/accepted high-80s/90s" envelope per gate brief — documented, not blocking.
- **`check` hint:** unused `Props` interface in `src/components/terminal/TerminalScenario.astro:19` — pre-existing, cosmetic.
- **Lighthouse `label-content-name-mismatch`** appears in auditRefs on all 4 pages but the a11y **category score is 100** on each (not an actual failing audit) — no action.

## Process attestation
- Servers killed, worktree clean (only `docs/revision-gate-R1-report.md` added), all scratch in `/tmp`. PR "Round-1 revision gate" opened — **not merged**.
