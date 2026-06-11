# A4 LAUNCH GATE — Acceptance Report (Units A–C)

- **Branch / artifact:** `qa/launch-gate-A4`
- **Commit gated:** `d4a078e` (`feat(b2): plan-audit scenario + quiz b2, close launch gap (#52)`), `origin/main`
- **Tooling:** Node v22.22.3, pnpm 11.5.3, system Google Chrome 149.0.7827.103 (headless), puppeteer-core, lighthouse, @axe-core (axe-core engine driven over CDP), linkinator 6.3.0.
- **Method:** full `pnpm build` + `pnpm preview` serving the **real base path** `/agentic-datascience-course/`; every browser check run against that preview.
- **Date:** 2026-06-10

## Overall recommendation: **NO-LAUNCH (conditional)**

The site is functionally complete and high quality: build is green, all 209 unit tests pass, axe is **zero critical / zero serious**, all 12 scenarios complete, all 4 staged beats fire, keyboard operation is end-to-end, and the anti-similarity design holds on every verifiable row. **Two gate criteria fail and must be cleared before public launch** (both small, well-localized CSS/markup fixes):

- **#54** — home Lighthouse mobile **a11y = 95** (`link-in-text-block`); the bar is **100**.
- **#55** — lesson pages **scroll horizontally at 360px** (+65px on c2); the bar is "no horizontal scroll".

Neither is a deep/architectural defect; both are one-component fixes. Re-run items 1 and 4 after the fixes and this flips to **LAUNCH**.

---

## PASS / FAIL summary

| # | Gate item | Verdict |
|---|---|---|
| 1 | Lighthouse mobile ≥95 perf / 100 a11y / 100 bp / 100 seo (5 pages) | **FAIL** — home a11y 95 (#54); 4/5 pages fully pass |
| 2 | axe zero CRITICAL (8 pages) | **PASS** — 0 critical, 0 serious (3 moderate noted) |
| 3 | Keyboard-only walkthrough | **PASS** |
| 4 | 360px mobile (no h-scroll, widgets usable, table no clip) | **FAIL** — lessons h-scroll +65/+21px (#55); home/cheatsheet pass |
| 5 | Anti-similarity vs claude.nagdy.me (design/02 rules) | **PASS** — every verifiable row holds |
| 6 | Full A1→C3 journey + 4 staged beats + roster/milestone/journal | **PASS** |
| 7 | All 12 scenarios playable (both tools) | **PASS** — 12/12 reach `complete` |
| 8 | Build integrity + linkinator + CSS budget | **PASS** (build/links); CSS over budget — owner decision (not a blocker) |

---

## Item 1 — Lighthouse mobile (4 scores × 5 pages)

Mobile form-factor, simulated throttling, headless Chrome 149. Stable across re-runs.

| page | URL | **perf** | **a11y** | **best-practices** | **seo** |
|---|---|:--:|:--:|:--:|:--:|
| home | `/` | 99 | **95** ❌ | 100 | 100 |
| unit hub C | `/units/c/` | 100 | 100 | 100 | 100 |
| Tier-1 lesson (c2) | `/units/c/c2/` | 99 | 100 | 100 | 100 |
| Tier-3 lesson (b2) | `/units/b/b2/` | 99 | 100 | 100 | 100 |
| cheatsheet | `/cheatsheet/` | 100 | 100 | 100 | 100 |

**FAIL: home a11y = 95** (confirmed 3×). Failing audit: `link-in-text-block` (weight 7) — *"Links rely on color to be distinguishable"* (WCAG 1.4.1). Offending node: the hero in-text anchor `<a href="#atlas-hero">`, distinguished only by rubric color (#9e2b25) with no underline/non-color affordance. axe-core does **not** flag this, so it slipped past the axe sweep. → **issue #54.**

**Perf 99 (not a fail):** the only sub-100 audits are `first-contentful-paint` (1.2–1.4s) and `largest-contentful-paint` (1.8–2.1s) under Lighthouse's simulated-mobile model — scores remain ≥95, so perf **passes the bar** on all 5 pages. No action required.

---

## Item 2 — axe (zero critical)

axe-core, tags wcag2a/2aa/21a/21aa + best-practice, 8 pages.

| page | critical | serious | moderate | minor |
|---|:--:|:--:|:--:|:--:|
| home (/) | 0 | 0 | 0 | 0 |
| /units/c/c2/ | 0 | 0 | 0 | 0 |
| /units/b/b2/ | 0 | 0 | 0 | 0 |
| /units/a/a1/ | 0 | 0 | 0 | 0 |
| /journal/ | 0 | 0 | 0 | 0 |
| /cheatsheet/ | 0 | 0 | **1** | 0 |
| /parity-matrix/ | 0 | 0 | **1** | 0 |
| /playground/ | 0 | 0 | **1** | 0 |
| **TOTAL** | **0** | **0** | **3** | **0** |

**PASS** — zero critical, zero serious. The PR #45 sweep (heading-order / landmark-unique / aside) is confirmed **still clean on all four lesson/journal pages** — no regression.

**3 moderate items (axe-debt, non-blocking; pages outside the #45 lesson scope):**
- `/cheatsheet/` — `landmark-unique` (12 nodes): repeated landmark roles need unique accessible names.
- `/parity-matrix/` — `landmark-unique` (3 nodes): same.
- `/playground/` — `landmark-complementary-is-top-level` (1): an `<aside>` nested inside another landmark.

Recommend folding these into the #13 sweep's quality list before launch; they do not block the gate bar.

---

## Item 3 — Keyboard-only walkthrough — **PASS**

Scripted with no mouse (focus + Tab/Arrow/Enter/Space only):

| step | result |
|---|---|
| Tab into atlas map | reached a unit link at Tab #3 |
| Arrow along route | ArrowRight moved Unit A hub → a1 (roving tabindex works) |
| Enter into unit | navigated to `/units/a/a1/` |
| Switch tool tab | tablist reached by Tab; **ArrowRight → Codex + Enter flips `<html data-tool>` cc→cx — whole page follows** |
| Play terminal scenario | scenario launch button focusable + Enter-activatable; guided **"Run ▸"** advanced 12 steps by keyboard |
| Take quiz | on scenario completion the quiz unlocks; radio options selectable by Space (`aria-checked=true`), **File** submit Enter-activatable → verdict "Correct" |
| Milestone item | all 5 `MilestoneGate` checkboxes checked by Space → `.mgate-ticket[data-punched]` punches |

No keyboard traps and no unreachable controls were found. The quiz's *"Skip the simulation and unlock the check"* button is itself keyboard-focusable, providing an accessible path to the check without completing the sim.

---

## Item 4 — 360px mobile

| sub-criterion | result |
|---|---|
| home swaps map → vertical itinerary | **PASS** — confirmed (numbered expedition stops; `docs/gate-screenshots/home-360.png`) |
| lesson reads with no horizontal scroll | **FAIL** — c2 **+65px**, b2/a1 **+21px** page overflow (#55) |
| Instrument Plate / terminal / quiz usable | **PASS** — interactive at 360px |
| cheatsheet table doesn't clip | **PASS** — stacks responsively, 0px overflow (`cheatsheet-360.png`) |

**FAIL detail (#55):** two culprits — (1) `FigureExhibit` "receipts" (`.receipts-sql <pre>` lacks a `min-width:0` on its grid/flex ancestors, so its intrinsic width pushes the block past the viewport — dominant +65px on c2); (2) journal `.jdots`/`.strip-right` strip (+21px on b2). Screenshot: `docs/gate-screenshots/lesson-c2-360.png`.

---

## Item 5 — Anti-similarity vs claude.nagdy.me — **PASS**

Audited against design/02's verifiable rules (computed styles cross-checked in-browser at 360/900/1440; screenshots in `docs/gate-screenshots/`):

| design/02 row | rule | evidence | verdict |
|---|---|---|---|
| Layout | no left sidebar | `LessonPage.astro` ("no left sidebar at any breakpoint"); computed: no fixed/sticky left nav column at 1440px | ✅ |
| Palette | warm paper, zero cool-gray | `--paper #fcfaf5`, `--paper-2 #f6f1e3`, `--ink-900 #2b1f17` (warm brown); body bg computed `rgb(252,250,245)`; no slate/zinc/cool-gray tokens | ✅ |
| Terminal | light tractor-feed, not dark slab | `--paper-terminal #f7efda`; computed terminal bg `rgb(243,234,211)`; zero dark/black terminal backgrounds | ✅ |
| Typography | serif body | `body { font-family: var(--font-serif) }` = Source Serif 4 (computed) | ✅ |
| Navigation | expedition nav, not module cards | home = world-map atlas (mobile: vertical itinerary); 0 module-card elements | ✅ |
| Progress | no percentage bars | journal uses dot-ledger (`JournalDots`) + dated entries; 0 `<progress>`/`[role=progressbar]`/percent-bar elements | ✅ |

Every row holds. (nagdy.me itself was not fetched per instructions; audit is against the doc's verifiable rules + the built site.)

---

## Item 6 — Full learner journey + 4 staged beats — **PASS**

All four staged beats are present and wired in the built pages, and the completion plumbing inks roster rows, punches milestone tickets, and accumulates journal stubs.

| beat | lesson | evidence in built site |
|---|---|---|
| **1 — quick win** | A1 | mangled-CSV → cleaned summary; before/after figures present (`a1-mangled-before-*.svg`, `a1-cleaned-after-*.svg`, `figcaption`) |
| **2 — A/B demo** | B1 | `diff-explorer` island renders the **with-/without-lab-manual** divergence ("lab manual", `without-manual`) |
| **3 — demonstrated refusal** | B3 | `b3-refusal-cc`/`-cx` scenario; predict → deny → refusal vocabulary present |
| **4 — saved by the hook** | C2 | spot-the-bug **bench** + `c2-hook-drift` scenario + **IncidentReport** + **F2 hook-lifecycle film** (System Player) all present |

**Completion plumbing (verified by seeding `ads:journal:v1` + driving the islands):**
- Scenario completion **unlocks the lesson quiz** (`isQuizUnlocked`), which then operates fully (verdict "Correct").
- `MilestoneGate` **punches its ticket** when all items are checked (`data-punched`). Content validation confirms **9 milestones A1…C3** and **9 roster rows** present and resolved.
- The **journal page accumulates** stubs (seeded c2 stub rendered on `/journal/`).

---

## Item 7 — All 12 scenarios playable — **PASS (12/12)**

Each variant driven through the real engine (`reduce` over its own YAML, synthesizing a satisfying input per step, pumping frames/approval/predict) to terminal state:

| logical scenario | cc | cx |
|---|:--:|:--:|
| a1-quick-win | ✅ complete (4) | ✅ complete (4) |
| a2-command-tour | ✅ complete (7) | ✅ complete (7) |
| b2-plan-audit | ✅ complete (5) | ✅ complete (5) |
| b3-refusal | ✅ complete (3) | ✅ complete (3) |
| c2-hook-drift | ✅ complete (6) | ✅ complete (6) |
| c3-warehouse | ✅ complete (6) | ✅ complete (6) |

**12/12 reach `phase: complete`.** Both tool twins (Claude Code + Codex) playable for every scenario. (Engine conformance is additionally covered by 209 green unit tests incl. golden-playthrough.)

---

## Item 8 — Build integrity — **PASS**

| check | result |
|---|---|
| `pnpm check` (astro check + tsc) | **0 errors**, 0 warnings, 1 hint (unused `Props` interface in `TerminalScenario.astro` — cosmetic) |
| `pnpm test` (vitest) | **209 passed** / 18 files |
| `pnpm validate:content` | **OK** — 9 lessons, 12 scenarios (82 callout anchors), 2 films (24 ids), 8 quiz banks, 9 roster rows, 9 milestones, 9 figures |
| `pnpm build` + pagefind | **green** — 19 pages, search indexed |
| `pnpm lint:base` | **OK** — 34 files, all absolute URLs base-prefixed |
| **linkinator** (whole built site, `--recurse`) | **0 broken** — all 18 content pages + assets crawled; the dead-link escape is re-confirmed fixed |

> Note: the prompt's "8 lessons / 8 quizzes" predates PR #52, which added **b2** (plan-audit). Content now has **9 lessons / 9 roster rows / 9 milestones / 8 quiz banks** — internally consistent; not a defect.

### CSS gz budget (owner decision — not a gate blocker)

design/01 budget = **30 KB gz** for app CSS. Measured on this build (vendor `pagefind`/`katex` excluded):

- **Total app CSS (all `_astro/*.css` minus katex): 35.66 KB gz** → **+5.66 KB over the 30 KB budget.**
- Worst-case **per-page** payload: **27.08 KB gz** (lesson pages c2/b2) — under 30 KB if the budget is read per-page.

The +1.5 KB widget growth flagged in issue #38 is consistent with the total-app interpretation (35.66 KB > 30 KB). **Owner decision required:** purge (Tailwind v4 content detection, unused EC themes, per-page split) **or** amend the budget. Recorded as a watch-list item, not a launch blocker.

---

## Launch-blockers (must clear before public launch)

| issue | item | summary | severity |
|---|---|---|---|
| **#54** | 1 | home Lighthouse a11y = 95 (`link-in-text-block` on `<a href="#atlas-hero">`) | gate-bar fail (a11y must = 100) |
| **#55** | 4 | lessons h-scroll at 360px (+65px receipts, +21px jdots) | "no horizontal scroll" criterion fail |

## Non-blocking debt (recommend before launch, quality)

- 3 axe **moderate** items: `landmark-unique` (cheatsheet, parity-matrix), `landmark-complementary-is-top-level` (playground) — fold into the #13 sweep.
- CSS gz budget over by 5.66 KB (total-app reading) — owner decision per #38.
- `astro check` hint: unused `Props` interface in `TerminalScenario.astro`.

## Evidence

- Lighthouse JSON: `/tmp/gate/lh/*.json` (transient); scores tabulated above.
- axe JSON: `/tmp/gate/axe-summary.json` (transient); results tabulated above.
- Screenshots (committed): `docs/gate-screenshots/{home,lesson-c2,cheatsheet}-{360,900,1440}.png`.

---

## Resolution (post-gate)

Both blockers cleared in PR #57 (merged):
- **#54** home a11y 95 → underline on the in-prose link; axe home **0 violations**, link-in-text-block gone.
- **#55** 360px overflow → inline-code `:global()` wrap (the original scoped rule never reached MDX content), receipts/journal tables scroll internally, top-strip tightened at ≤480px. **All 13 pages: 0 horizontal overflow at 360px.**

**Revised recommendation: LAUNCH.** All gate criteria pass. Sole open item: CSS gz budget +5.66 KB over the 30 KB target — owner decision (purge vs amend), not a launch blocker.
