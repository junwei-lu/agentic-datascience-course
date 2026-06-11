# The Authoring Contract — `contract-v1`

**Frozen at anchor A1.** Every lesson, scenario, and quiz bank from here to F1 is
authored against this document. Changing anything in it after the freeze means
re-auditing every page written since — don't. Additions are fine; semantic
changes need a PM decision and a version bump.

The three golden lessons are the normative examples, one per tier shape:

| Tier | Example | Shape |
|---|---|---|
| 1 — parity | `src/content/lessons/unit-c/c2.mdx` | `<ToolTabs>` hard toggle |
| 2 — same job, different primitive | `src/content/lessons/unit-d/d3.mdx` | `<DualSpotlight>` — never hidden |
| 3 — one-sided | `src/content/lessons/unit-b/b2.mdx` | `<Spotlight>` + `<NearestEquivalent>` |

When in doubt, copy the golden lesson, not your memory of it.

## 1. Lesson files

One MDX file per lesson at `src/content/lessons/unit-<a–f>/<code>.mdx`
(lowercase code: `c2.mdx`). **No import statements, ever** — section, variant,
and furniture components are injected by `LessonPage.astro`. If you need a
component that isn't injected, that's a platform ticket, not an import.

### Frontmatter (validated by `content.config.ts`)

```yaml
title: Rules That Enforce Themselves
unit: c
lesson: "C2"            # renders the engraved plate chip
level: intermediate      # beginner | intermediate | advanced | capstone
duration: 60             # minutes
absorbs: "the data manager / QA who never sleeps"   # or null
milestone: "C2"
tier: tabs               # tabs | dual-spotlight | spotlight | mixed | shared
spotlightOwner: null     # cc | cx | null — required when tier: spotlight
rCoverage: full          # full | partial | none — BE HONEST, CI checks 'full'
features: [hooks, enforcement]
scenarioIds: [c2-hook-drift-cc]   # must resolve, CI-checked
quizId: c2               # must resolve, or null
math: false              # true only if the body contains $…$
draft: false             # true = excluded from production builds
```

`rCoverage` rules: `full` requires ≥1 `<Lang lang="r">` in the body (CI).
`none` puts a dismissible R-mode banner on the page; `partial` a quiet chip.
Don't claim coverage the page doesn't have — fake parity is the one sin the
whole design exists to avoid.

### Section order (CI-enforced, exact)

```
<Pain> → <WhyWhen> → <Mechanics> → <TerminalScenario?> → <Exercise>
→ <Pitfalls> → <Quiz?> → <JournalPrompt> → <ParityNote>
```

- **Pain**: 150–300 words, a day-in-the-life vignette of the role this feature
  absorbs, set inside the weather-mobility project. **No tool names** — the
  policy's rule 1 covers Pain and WhyWhen both. Literary register (it renders
  in EB Garamond on parchment). No code.
- **WhyWhen**: what the feature *is* conceptually (no syntax), the pipeline
  stage + lab role, and the mandatory `notFor=` prop — every feature gets an
  honest non-use case.
- **Mechanics**: the tool split lives here and only here (see §2). Give
  sub-sections explicit stable heading ids (`### Blocking vs advisory` →
  `#blocking-vs-advisory`) — quiz `source_anchor`s point at them and may not
  break.
- **Exercise**: the milestone task, `artifact=` prop naming the verifiable
  artifact (`make check-c2 passes`). State what it feeds next.
- **Pitfalls**: 3–7 `<Pitfall tool="cc|cx|both">` items, ≥1 with
  `research` flag (CI). Listed once with badges, never duplicated per tab.
- **Quiz**: `<Quiz id="c2" />` where a bank exists.
- **JournalPrompt**: one line, what to record in `journal/`.
- **ParityNote**: `date="2026-06"`, one honest paragraph, asymmetries named.
  The component links to the parity matrix — don't restate version claims
  elsewhere without a date.

## 2. The variant rules (what hides, what never hides)

- **Tier 1**: `<ToolTabs>` with exactly two `<ToolTab tool="cc|cx">` children.
  Both tabs must accomplish the **same project task** — different dialect,
  same destination. Non-selected tool is hidden (hard toggle).
- **Tier 2**: `<DualSpotlight>` with two `<Spotlight tool=…>` children +
  `<TranslationGuide rows={…}>`. **Nothing is ever hidden** — the contrast is
  the lesson. The user's tool gets a CSS "your tool" ring automatically.
- **Tier 3**: `<Spotlight tool=…>` (the owner) + `<NearestEquivalent tool=…>`
  (the workaround, visually subordinate — dashed border, mono label). Add
  `watchThisSpace` — vendors converge. CI requires a NearestEquivalent in any
  `tier: spotlight` lesson.
- **Languages**: `<LangPair>` wraps a `<Lang lang="py">` and `<Lang lang="r">`
  pair for *statistical/data* code. A py-only `<LangPair>` renders the R-mode
  fallback note automatically — use it for orchestration code that would be
  identical in R. **Configs, TOML, JSON, shell, transcripts are
  language-neutral: never wrap them in LangPair** — they show in both modes.
- Dialect discipline is CI-linted (`scripts/dialect-pairs.json`): `CLAUDE.md`,
  `settings.json`, `/skill-name`, `.claude/…` paths only inside CC tabs;
  `AGENTS.md`, `config.toml`, `$skill-name`, `.codex/…`, `.agents/…` only
  inside CX tabs. Shared prose discusses concepts, not dialect tokens.
- Shared payload that both tools call identically (e.g. the validation suite
  itself) lives in shared Mechanics after the tabs — duplicating it per tab
  fakes a dialect difference that doesn't exist (the C2 pattern).

## 3. Code blocks

- Expressive Code meta: ` ```python title="scripts/validate_contracts.py" `
  for file-backed snippets; `{3-5}` line highlights for the gilt wash; `diff`
  language for diffs. Light theme only — never style code manually.
- Every snippet must be plausibly runnable against the project repo: real
  paths (`data/raw/yellow_2024-03.parquet`, `scripts/validate_contracts.py`),
  real column names (`airport_fee`, `tpep_pickup_datetime`), values consistent
  with the scenario YAMLs. **Test queries before committing** — a broken
  example in a tutorial is a P0 defect (we shipped `avg(BOOLEAN)` once; QA
  caught it; the cast is `(x IS NULL)::INT`).
- Shell: `set -euo pipefail`, download-to-tmp-then-move, checksums verified
  from the repo root.

## 4. tsim/v1 scenario rulings (semantic decisions, frozen)

File: `src/content/scenarios/unit-<x>/<lesson>-<slug>-<cc|cx>.yaml`, id =
filename stem, `variant_of` = the base id shared by twins.

- `placeholder` is **required** on every input: it doubles as the canonical
  guided-mode auto-input.
- `predict` frames show **after** a matched input, **before** the step's
  frames play.
- `branch: {"y": {goto: next}}` — `next` = the remaining frames of the current
  step; a step id = jump to that step. `"n"` branches play their frames, then
  **rejoin** the named step with a re-prompt; `fs_effects` apply **exactly
  once**, at successful step completion (never on a refused branch).
- `lang_sensitive: true` frames may carry `text_r:` — the R-mode override.
  No separate R scenario files.
- Callout anchors (`frame:<n>`, `line:/regex/`) are resolved at build time by
  the validator — a dangling anchor fails CI, not the user.
- Anchor resolution: `line:/regex/` lands on the **first** main frame whose
  language-resolved text matches (`text_r` in R mode — anchor a substring
  present in both), so anchor a unique substring; branch-detour frames can
  never carry anchors — anchors index the step's **main** frames only.
- The hint ladder is nudge → answer shape → ghost-type: at most the first
  **2** authored hints are shown; a 3rd is ignored (the validator warns).
- Free-type interjections answer from the **current derived fs state** and
  never consume an attempt.
- The CX twin reuses the CC beat structure; only dialect frames change
  (commands, config paths, tool-call surfaces). Budget 2–4h per variant.

## 5. quiz/v1 conventions

File: `src/content/quizzes/<lesson>.yaml`, one bank per lesson, 3–5 questions:
**2 shared-rationale + 1 CC + 1 CX** (+ optional stretch). ≥40% non-plain-MCQ
across the bank (`predict_output`, `config_read`, `order`, `match`,
`what_next`, `spot_flaw`, `multi`). `pass_threshold: 0.8`.

- **Every option carries `feedback_md`** — schema-enforced, no exceptions.
- `source_anchor` (`/units/<u>/<lesson>/#<fragment>`) **must resolve to a real
  anchor on the lesson page — CI-enforced** (validate-content rule: #13/#47).
  The fragment is matched against the `github-slugger` ids of the lesson's
  headings (the same slugger Astro mints anchor ids with) plus the fixed
  section ids (`#pain`, `#why-when`, `#mechanics`, `#exercise`, `#pitfalls`,
  `#quiz`, `#parity-note`). MDX has **no `{#explicit-id}` syntax** — the id is
  the auto-slug of the heading text, so punctuation matters: commas/quotes are
  dropped and an em-dash `—` collapses to a **double** hyphen (heading
  "Sources without an API — the in-app browser" →
  `#sources-without-an-api--the-in-app-browser`). A dead anchor fails CI naming
  the quiz, the question id, and the bad fragment.
- Never hard-code "(dialect check)" in stems — the engine labels the
  non-active tool's question dynamically.
- `concept_tags` come from the frozen taxonomy below. Unit-closer review
  sampling keys on these — **renaming a tag orphans mastery data**. Add new
  tags by PR that updates this list; never rename.

### Frozen concept-tag taxonomy (v1)

```
agents.loop · agents.subagents · agents.isolation · agents.fleets
context.instruction-files · context.memory · context.hygiene
hooks.events · hooks.exit-codes · hooks.config-layers · enforcement-vs-prompting
skills.anatomy · skills.triggers · skills.judgment
mcp.when-to-use · mcp.registration
safety.profiles · safety.refusal · safety.unattended
worktrees.isolation · contracts.results · contracts.provenance
headless.invocation · headless.ci · automation.routines
sessions.checkpoints · sessions.planning
project.schema-drift · project.leakage · project.replication
```

## 6. Supporting data files (all CI-required per lesson)

- `src/content/roster/<lesson>.yaml` — role, feature, honest est. human-RA
  time vs agent time. The numbers are dominant in the UI; make them specific
  and defensible.
- `src/content/milestones/<lesson>.yaml` — checklist mirroring
  `make check-<lesson>` from the capstone spec.
- `src/content/journal-prompts/<lesson>.yaml` — the prompt text (also inlined
  in the MDX; the data copy feeds the Journal page).

Addendum (contract-v1.1): author `<MilestoneGate code="<lesson>" />` as the
last element inside `<Exercise>` — it renders the milestone checklist as
interactive check-offs wired to the journal store.

Addendum (contract-v1.1, A4 interactives — all additive):

- **`<DiffExplorer id="b1-ab" />`** — the before/after transcript explorer
  (design/04 widget 7). Transcripts live in `src/content/diffs/<id>.yaml`
  (`diff/v1`, `src/schemas/diff.ts`): two sides `a`/`b` of typed lines
  (`kind: prompt|banner|system|agent|tool_call|tool_result|success|error|note`)
  plus a `divergence` map of 1-based inclusive `[start, end]` ranges per
  side (omit a side for an insertion). Inline alternative — each TOP-LEVEL
  element in a slot is one transcript line:

  ```mdx
  <DiffExplorer title="…" prompt="…" labelA="…" labelB="…"
    divergence={[{ a: [2, 2], b: [2, 4], note: '…' }]}>
    <Fragment slot="a"><p>line 1</p><p>line 2</p></Fragment>
    <Fragment slot="b">…</Fragment>
  </DiffExplorer>
  ```

- **`<SpotTheBug id="c2-schema-diff" />`** — the spot-the-bug review bench
  (design/04 widget 5; C2 + D4 planted-bug beats). Bench data lives in
  `src/content/benches/<id>.yaml` (`bench/v1`, `src/schemas/bench.ts`):
  `lines` (with `guilty: true` on the bug and `feedback` on innocents),
  `max_guesses` (default 3), `concept_tags` from the frozen taxonomy, and
  the `reveal`. Completed runs record `benches.<id> = {found, guesses,
  firstRunFound, attempts}` plus concept tallies via
  `recordBenchResult()` (journal store, additive container).

- **`<IncidentReport caught="hook|referee" number={…} date="…"
  subject="…" fields={[['Label', 'value'], …]}>`** — reserved furniture for
  the two planted-bug beats ONLY (design/02 §Callout family). The stamp
  animates on scroll-into-view; reduced motion / no JS show it statically.
  **CI-enforced (validate-content, #34): `<IncidentReport>` may appear only in
  lessons C2 (hook) and D4 (referee).** Using it in any other lesson fails CI —
  the device stays scarce. (D4 doesn't exist yet; it is pre-allowed for when it
  lands. Add a lesson to the allowlist only by amending the validator + this
  line together.)

## 7. Voice

A senior researcher writing for graduate students. Precise; dry wit earns its
place; zero hype. Banned: "simply", "just", "easily", "powerful", "magic"
(except the map). Numbers over adjectives. Honesty beats marketing — the
ParityNote and the notFor are where this site earns trust.

## 8. The per-lesson pipeline (checklist)

1. Read the unit curriculum file's beats for the lesson.
2. Draft MDX: Pain first (tool-free), then WhyWhen, Mechanics, Exercise.
3. CC scenario YAML → playtest in guided AND typed mode → CX twin (dialect
   frames only).
4. Quiz bank to policy; anchors against your real heading ids.
5. Roster row + milestone + journal-prompt YAML.
6. `pnpm validate:content && pnpm check && pnpm build && pnpm lint:base`.
7. Manual: all 4 switcher states × reload × deep-link × no-JS on the built page.
8. Screenshot into the anti-similarity folder (A4 gate input).
9. PR with the acceptance checklist; QA reviews; PM merges.
