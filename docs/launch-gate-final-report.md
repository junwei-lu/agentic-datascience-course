# Final full-site launch gate (#103) — GO / NO-GO report

**Scope:** GO/NO-GO sign-off for the finished 16-lesson interactive course (A1–F1 + A7 polish), `main` @ `a0e4af5`.
**Environment:** `pnpm build && pnpm preview` under base `/agentic-datascience-course/` (base-path-correct). Node v22.22.3, pnpm 11.5.3. axe via `@axe-core/playwright`; Lighthouse mobile via local Chrome with `devtools` throttling (matches `lighthouserc.cjs`). All scratch in `/tmp/final-gate`.

---

## VERDICT: **NO-GO (conditional)** — 1 hard CI-gating blocker

One launch blocker remains: the **per-page CSS budget is exceeded on 3 lesson pages** (c2/d3/f1 at 30.2KB gz vs the 30KB hard budget), which makes `pnpm check:css` exit non-zero — and that script is a **hard gate in `.github/workflows/lighthouse-ci.yml`**. This is a clean A7 regression introduced by the print-stylesheet merge (#110), not pre-existing. It needs a PM decision (trim print CSS, code-split it, or amend the documented budget). See **BLOCKER-1**.

One real launch blocker was found **and fixed in this PR** (trivial, unambiguous): an **f1 360px horizontal overflow** (+16px) from the final-exam order-quiz row. See **FIX-1**.

Everything else passes. Two minor, pre-existing, non-blocking findings are documented for the backlog.

---

## PASS / FAIL table

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | `pnpm test` | **PASS** | 306 passed / 25 files (incl. `journal-bridge.test.ts` F1 charter payoff against real YAML). |
| 1 | `pnpm validate:content` | **PASS** | 16 lessons, 32 scenarios, 7 films, 17 quiz banks, 16 roster rows, 16 milestones — all anchors resolved. |
| 1 | `pnpm check` (astro check + tsc) | **PASS** | 0 errors, 0 warnings, 1 hint (unused `Props` interface — cosmetic). |
| 1 | `pnpm build` | **PASS** | 30 pages built; pagefind indexed 30 pages. |
| 1 | `pnpm check:css` (per-page CSS budget) | **FAIL** | c2/d3/f1 = **30.2KB gz > 30KB** budget → non-zero exit (CI-gated). **BLOCKER-1.** Aggregate 35.3KB ≤ 36KB OK. |
| 2 | Lighthouse mobile (perf/a11y/bp/seo) | **PASS** | home 99·100·100·100 · hub-c 97·100·100·100 · c2 96·100·100·100 · d3 96·100·100·100 · f1 95·100·100·100 · cheatsheet 96·100·100·100. **a11y=100 everywhere.** CLS 0.004–0.007 (cheatsheet 0.102, known ToC-island debt, documented in lhci config). |
| 3 | axe (wcag2a+wcag2aa) 0 critical/serious | **PASS** | 0 critical/serious across home, hub-c, c1, b3, c2, d3, f1, cheatsheet, parity-matrix, journal, playground, **command-palette-open**. |
| 4 | 360px no horizontal overflow | **PASS** (after FIX-1) | home/hub/cheatsheet/parity/journal = 0. Lessons (c1/b3/c2/d3/f1) = exactly **1px** residual, attributable 100% to the `transform: rotate(-0.4deg)` journal-slip (overflow = **0** under `prefers-reduced-motion`). f1's +16px regression **fixed** (FIX-1). MINOR-1. |
| 5 | linkinator `--recurse` + prod-skip | **PASS** | 73/73 links OK, **0 broken**, 0 skipped-broken. All 16 lessons + 6 hubs + reference pages return 200. |
| 6 | Full learner journey (switcher 4-state, reload, deep-link, no-JS) | **PASS** | 4 deep-link states (cc/py, cc/r, cx/py, cx/r) all set + persist across reload. no-JS: no `data-tool`, all variants stacked-visible. |
| 6 | F1 capstone — research loop → charter | **PASS** | Live charter renders + **prints** (print-emulated `visibility:visible`): *"The research loop ran **2** iterations unattended; referee severity fell from **2** to **0**; a human was gated **1** time."* Exact match. Backed by `journal-bridge.test.ts` driving the real `f1-research-loop-cc.yaml` on_complete → loopLog → deriveCharter. |
| 7 | Print: charter prints w/ numbers; normal lesson NOT blank; variant-only | **PASS** | c2 prints 18,318 visible chars (990 blocks, h1 visible); d3 prints 14,832 chars — **blank-page leak (#110) fixed**. f1 charter prints loop line. Variant-only: with cc/py, `cx`+`r` variants are `display:none` in print; flips correctly for cx/r. |
| 8 | OG cards (absolute + base-correct; PNGs 200) | **PASS** | 27 `dist/og/*.png` exist; spot-checked f1/home/cheatsheet emit absolute base-correct `og:image`/`twitter:image`/`canonical` (`https://junwei-lu.github.io/agentic-datascience-course/og/...`). `/og/lesson-f1.png` + `/og/home.png` return 200 under base path. |

### A7-specific verifications (since A6 gate)

| Change | Result | Evidence |
|--------|--------|----------|
| F1 chip contrast fix (#107) | **PASS** | 3 `.cyb-stretch` chips on /units/f/f1/ compute `rgb(138,96,18)` = `--warning-ink` `#8a6012`; axe color-contrast = **0** violations on f1. |
| F1 360px overflow fix (#107) | **PARTIAL → fixed** | #107 fixed the RosterTotaling/FailureLog tables, but the **final-exam order-quiz row** still overflowed +16px at 360px. Fixed here (FIX-1). |
| OG cards (#97/#109) | **PASS** | See checklist #8. |
| Print + charter fix (#100/#110) | **PASS** | See checklist #7. (But this merge introduced BLOCKER-1.) |
| Decision-rubric widget (#101/#112) | **PASS** | c1 + b3: keyboard-operable (focus branch → Enter advances; reaches `role="status"` outcome, b3 "Ruling: Deny"; reset button focusable). axe 0 serious on both. (But this merge introduced BLOCKER-1's final 0.2KB — see note.) |
| CommandPalette label fix (#98/#108) | **PASS** | `.search-button` passes axe `label-content-name-mismatch` (the fix target). a11y=100. (Note: an *unrelated* experimental flag exists on map nodes — MINOR-2.) |

---

## BLOCKER-1 (NO-GO) — per-page CSS budget exceeded on c2/d3/f1

- **Symptom:** `pnpm check:css` → `FAIL /units/c/c2/: 30.2KB gz`, same for d3 + f1. Script exits non-zero. Gated in `.github/workflows/lighthouse-ci.yml:47`.
- **Repro:** `pnpm build && pnpm check:css`.
- **Root cause (bisected):** Building at `7addff6` (pre-#110/#112) gives c2/d3/f1 = **29.3KB gz**. Current `main` = **30.2KB gz** (+0.9KB). The increase is the **site-wide `@media print` block added to `src/styles/global.css` by #110** (the print stylesheet, ~+685B gz), which bundles into the shared `_slug_` lesson sheet loaded on every lesson — including print-light pages. (The rubric merge #112 adds the remaining tiny delta via shared `--rubric` token refs; the dominant cause is the print CSS.) These 3 pages were already the closest to the cap at A6.
- **Why not auto-fixed:** Not trivial/unambiguous — the fix is a design trade-off the PM owns. Options, in order of least risk:
  1. **Amend the per-page budget** 30KB → 31KB in `scripts/check-css-budget.mjs` + `design/01-tech-stack.md` (the print sheet is genuinely useful and 0.7KB over is cosmetic; aggregate is still under budget). 1-line + doc.
  2. **Trim the print `@media print` block** in `src/styles/global.css` (it is verbose; ~0.7KB gz of savings is achievable).
  3. **Code-split the print sheet** so it isn't in the always-loaded lesson chunk.
- **Impact if shipped as-is:** the `lighthouse-ci` workflow goes red on every push. Not a user-facing defect, but it breaks the CI gate.

---

## FIX-1 (applied in this PR) — f1 360px horizontal overflow

- **File:** `src/components/quiz/quiz.css` (`.cyb-row-text`).
- **Symptom:** /units/f/f1/ at 360px had `scrollWidth=376 > clientWidth=360` (+16px). Worst element: the order-quiz move buttons (`.cyb-move`) pushed to right=376 on the **first row of the final-exam order question** (fx-05), whose text contains the unbreakable path token `data/processed/panel.parquet`.
- **Root cause:** `.cyb-row-text` is a flex item with the default `min-width:auto`; an unbreakable token forces its min-content width wider than the row, pushing `.cyb-move` past the viewport. (#107 wrapped the F1 tables but not the quiz rows.)
- **Fix (minimal, scoped, no behavior change):**
  ```css
  .cyb-row-text {
    max-width: var(--measure);
    min-width: 0;            /* allow the flex item to shrink */
    overflow-wrap: anywhere; /* wrap long path/token strings */
  }
  ```
- **Verified:** f1 360px overflow now 0 (under reduced-motion) / 1px residual (journal-slip rotation only, same as every other lesson). `pnpm check` 0 errors. Does not change the CSS budget number.

---

## Minor, non-blocking findings (for the backlog — NOT launch blockers)

- **MINOR-1 — 1px journal-slip overflow on all lessons.** `.journal-prompt` in `src/components/section/JournalPrompt.astro` uses `transform: rotate(-0.4deg)` (intentional decorative tilt, present since A1 #12). Its rotated bounding box is ~1px wider than the viewport at 360px → `scrollWidth=361`. **Overflow is exactly 0 under `prefers-reduced-motion: reduce`** (the tilt is disabled there), so the accessible path is clean. Sub-pixel, no usable horizontal scroll, passed every prior gate. *Suggested follow-up (optional): wrap the slip in a tiny `overflow-x:clip` container or shave 1–2px of inline margin so the rotated box stays inside 360px.*
- **MINOR-2 — experimental `label-content-name-mismatch` on the 16 map-node links.** When axe's **experimental** rule (NOT in the default `wcag2a/wcag2aa` tagset, so absent from the standard scan + CI; weight-0 in Lighthouse; a11y score stays 100) is force-enabled, the home map landmarks `a[data-id="a1..f1"]` flag because the SVG `<title>` "Lesson A1" isn't a substring of the `aria-label` ("A1 — Day One…"). Pre-existing (the map predates A7); unrelated to the #98 search-button fix (which **passes** this rule). *Suggested follow-up (optional): drop the `<title>` from each node, or align it to start with the visible "A1" string.*

---

## Process attestation

- Worked in worktree `qa/final-gate-103` off `origin/main` @ `a0e4af5`. All probes/screenshots/drivers in `/tmp/final-gate` — none in the worktree. Only commit here is this report + the one-line FIX-1.
- Preview servers killed; worktree clean.
