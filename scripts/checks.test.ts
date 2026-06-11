import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  calloutAnchorErrors,
  checkSectionOrder,
  diagramIds,
  dialectViolations,
  filmStepErrors,
  hintLadderWarnings,
  type DialectPair,
  type FilmStepRef,
  type ScenarioStepRef,
  type SectionRef,
} from './checks';

const refs = (...names: string[]): SectionRef[] => names.map((name, i) => ({ name, line: i + 1 }));

const GOOD = ['Pain', 'WhyWhen', 'Mechanics', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'];

describe('checkSectionOrder', () => {
  it('accepts the six-section skeleton', () => {
    expect(checkSectionOrder(refs(...GOOD))).toEqual([]);
  });

  it('accepts the optional Quiz between Pitfalls and JournalPrompt', () => {
    expect(
      checkSectionOrder(
        refs('Pain', 'WhyWhen', 'Mechanics', 'Exercise', 'Pitfalls', 'Quiz', 'JournalPrompt', 'ParityNote'),
      ),
    ).toEqual([]);
  });

  it('rejects Quiz anywhere else', () => {
    const errs = checkSectionOrder(
      refs('Pain', 'Quiz', 'WhyWhen', 'Mechanics', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'),
    );
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/order broken/);
  });

  it('ignores untracked elements (TerminalScenario etc.)', () => {
    expect(
      checkSectionOrder(
        refs('Pain', 'WhyWhen', 'Mechanics', 'TerminalScenario', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'),
      ),
    ).toEqual([]);
  });

  it('flags a reordered section with its line', () => {
    const errs = checkSectionOrder(
      refs('Pain', 'Mechanics', 'WhyWhen', 'Exercise', 'Pitfalls', 'JournalPrompt', 'ParityNote'),
    );
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/^2: section order broken — found <Mechanics> where <WhyWhen>/);
  });

  it('flags missing and duplicate sections', () => {
    expect(checkSectionOrder(refs(...GOOD.filter((n) => n !== 'ParityNote')))).toEqual([
      '1: missing required section <ParityNote>',
    ]);
    const errs = checkSectionOrder(refs(...GOOD, 'Pain'));
    expect(errs[0]).toMatch(/duplicate <Pain>/);
  });
});

describe('dialectViolations (02-policy dialect table)', () => {
  const pairs = (
    JSON.parse(
      readFileSync(fileURLToPath(new URL('./dialect-pairs.json', import.meta.url)), 'utf8'),
    ) as { pairs: DialectPair[] }
  ).pairs;

  it('flags CLAUDE.md inside a cx tab, AGENTS.md inside a cc tab', () => {
    expect(dialectViolations('edit your CLAUDE.md first', 'cx', pairs)).toMatchObject([
      { belongsTo: 'cc', term: 'CLAUDE.md' },
    ]);
    expect(dialectViolations('per AGENTS.md convention', 'cc', pairs)).toMatchObject([
      { belongsTo: 'cx', term: 'AGENTS.md' },
    ]);
  });

  it('flags settings.json inside cx and config.toml inside cc', () => {
    expect(dialectViolations('add hooks to settings.json', 'cx', pairs)).toHaveLength(1);
    expect(dialectViolations('add hooks to config.toml', 'cc', pairs)).toHaveLength(1);
  });

  it('flags /name invocation inside cx and $name inside cc', () => {
    expect(dialectViolations('invoke /demanding-adviser now', 'cx', pairs)).toMatchObject([
      { concept: 'skill invocation' },
    ]);
    expect(dialectViolations('invoke $demanding-adviser now', 'cc', pairs)).toMatchObject([
      { concept: 'skill invocation' },
    ]);
  });

  it('accepts each dialect in its own tab', () => {
    expect(dialectViolations('CLAUDE.md + settings.json + /name', 'cc', pairs)).toEqual([]);
    expect(dialectViolations('AGENTS.md + config.toml + $name', 'cx', pairs)).toEqual([]);
  });

  it('does not false-positive on paths, R accessors or shell vars', () => {
    // multi-segment paths are not skill invocations
    expect(dialectViolations('run scripts/validate_contracts.py here', 'cx', pairs)).toEqual([]);
    expect(dialectViolations('see /home/lab/data for files', 'cx', pairs)).toEqual([]);
    // infix $ accessors (R) and uppercase shell vars are not $skill calls
    expect(dialectViolations('cols$column_type in R', 'cc', pairs)).toEqual([]);
    expect(dialectViolations('echo $HOME', 'cc', pairs)).toEqual([]);
  });
});

describe('calloutAnchorErrors (authoring §4: anchors resolve at build time)', () => {
  const step = (over: Partial<ScenarioStepRef> = {}): ScenarioStepRef => ({
    id: 'add-hook',
    frames: [
      { text: 'Adding a PostToolUse hook.' },
      {
        text: 'Bash(duckdb … avg(airport_fee IS NULL))',
        text_r: 'Bash(Rscript … avg(airport_fee IS NULL))',
        lang_sensitive: true,
      },
      { text: 'Hook installed.' },
    ],
    callouts: [],
    ...over,
  });

  it('accepts in-range frame anchors and matching line anchors', () => {
    expect(
      calloutAnchorErrors([
        step({ callouts: [{ anchor: 'frame:1' }, { anchor: 'frame:3' }, { anchor: 'line:/PostToolUse/' }] }),
      ]),
    ).toEqual([]);
  });

  it('fails frame anchors that dangle (0, out of range) with step id + anchor', () => {
    const errs = calloutAnchorErrors([step({ callouts: [{ anchor: 'frame:0' }, { anchor: 'frame:99' }] })]);
    expect(errs).toHaveLength(2);
    expect(errs[0]).toMatch(/step "add-hook" callout anchor "frame:0" dangles/);
    expect(errs[1]).toMatch(/"frame:99" dangles — the step has 3 main frame\(s\)/);
  });

  it('fails malformed anchors (the engine would silently drop them)', () => {
    const errs = calloutAnchorErrors([
      step({ callouts: [{ anchor: 'frames:1' }, { anchor: 'line:no-slashes' }, { anchor: 'line://' }] }),
    ]);
    expect(errs).toHaveLength(3);
    for (const e of errs) expect(e).toMatch(/is malformed/);
  });

  it('fails line anchors with invalid regexes', () => {
    const errs = calloutAnchorErrors([step({ callouts: [{ anchor: 'line:/((/' }] })]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/"line:\/\(\(\/" has an invalid regex/);
  });

  it('fails line anchors that match no main frame, naming the resolution', () => {
    const errs = calloutAnchorErrors([step({ callouts: [{ anchor: 'line:/BLOCKING/' }] })]);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/matches no main frame text in py or r resolution/);
  });

  it('requires a match in BOTH language resolutions of a lang_sensitive frame', () => {
    // matches the py text only — text_r replaces it in R mode
    const pyOnly = calloutAnchorErrors([step({ callouts: [{ anchor: 'line:/duckdb/' }] })]);
    expect(pyOnly).toHaveLength(1);
    expect(pyOnly[0]).toMatch(/matches no main frame text in r resolution/);
    // matches the text_r only
    const rOnly = calloutAnchorErrors([step({ callouts: [{ anchor: 'line:/Rscript/' }] })]);
    expect(rOnly).toHaveLength(1);
    expect(rOnly[0]).toMatch(/matches no main frame text in py resolution/);
    // matches the shared substring — fine in both
    expect(calloutAnchorErrors([step({ callouts: [{ anchor: 'line:/airport_fee IS NULL/' }] })])).toEqual([]);
  });

  it('ignores steps without callouts', () => {
    expect(calloutAnchorErrors([step({ callouts: undefined })])).toEqual([]);
  });
});

describe('diagramIds (the data-node/data-edge highlight contract)', () => {
  const SVG =
    '<svg><g data-node="n-agent"><rect/></g><g data-node="n-tool"/>' +
    '<g class="pc-edge" data-edge="e-agent-tool"><path/></g></svg>';

  it('collects every data-node and data-edge id', () => {
    expect([...diagramIds(SVG)].sort()).toEqual(['e-agent-tool', 'n-agent', 'n-tool']);
  });

  it('reads the real shipped diagrams (the contract films validate against)', () => {
    const f2 = readFileSync(
      fileURLToPath(new URL('../src/assets/diagrams/f2-hook-lifecycle.svg', import.meta.url)),
      'utf8',
    );
    const ids = diagramIds(f2);
    for (const id of ['n-agent', 'n-hook', 'n-blocked', 'e-hook-pass', 'e-blocked-agent']) {
      expect(ids.has(id)).toBe(true);
    }
  });

  it('returns the empty set for an SVG without addressable elements', () => {
    expect(diagramIds('<svg><g id="layer"/></svg>').size).toBe(0);
  });
});

describe('filmStepErrors (film/v1: a dangling id fails CI, not the learner)', () => {
  const ids = new Set(['n-agent', 'n-tool', 'e-agent-tool']);
  const step = (over: Partial<FilmStepRef> = {}): FilmStepRef => ({
    active: ['n-agent'],
    ...over,
  });

  it('accepts steps whose active ids all resolve', () => {
    expect(
      filmStepErrors([step(), step({ active: ['e-agent-tool', 'n-tool'] })], ids),
    ).toEqual([]);
  });

  it('fails a dangling active id with its 1-based step and the id', () => {
    const errs = filmStepErrors([step(), step({ active: ['n-ghost'] })], ids);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/step 2 active id "n-ghost" dangles — no data-node\/data-edge/);
  });

  it('reports every dangling id, not just the first', () => {
    const errs = filmStepErrors([step({ active: ['n-ghost', 'e-ghost'] })], ids);
    expect(errs).toHaveLength(2);
  });

  it('bounds-checks inline code line highlights (1-based, trailing \\n ignored)', () => {
    const code = { content: 'a\nb\nc\n', line: 3 };
    expect(filmStepErrors([step({ code })], ids)).toEqual([]);
    const errs = filmStepErrors([step({ code: { ...code, line: 4 } })], ids);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/step 1 code line 4 is out of bounds — the snippet has 3 line\(s\)/);
  });

  it('leaves ref-based code to the caller (file bounds unknown here)', () => {
    expect(
      filmStepErrors([step({ code: { ref: 'src/x.json', line: 99 } })], ids),
    ).toEqual([]);
  });
});

describe('hintLadderWarnings (>2 authored hints are never shown)', () => {
  const withHints = (hints: string[]): ScenarioStepRef => ({
    id: 'launch',
    frames: [{ text: 'banner' }],
    input: { hints },
  });

  it('accepts 0–2 authored hints', () => {
    expect(hintLadderWarnings([withHints([]), withHints(['a']), withHints(['a', 'b'])])).toEqual([]);
  });

  it('warns on a 3rd authored hint with the step id', () => {
    const warns = hintLadderWarnings([withHints(['a', 'b', 'c'])]);
    expect(warns).toHaveLength(1);
    expect(warns[0]).toMatch(/step "launch" authors 3 hints — the ladder uses only the first 2/);
  });
});
