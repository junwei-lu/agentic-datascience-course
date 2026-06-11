import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  calloutAnchorErrors,
  checkSectionOrder,
  COMPONENT_ANCHOR_IDS,
  diagramIds,
  dialectViolations,
  filmStepErrors,
  hintLadderWarnings,
  incidentReportErrors,
  lessonHeadingSlugs,
  quizAnchorErrors,
  quizPresenceErrors,
  type DialectPair,
  type FilmStepRef,
  type QuizAnchorRef,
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

  // #47: built-in / shared slash commands are exempt from the skill rule.
  it('exempts built-in slash commands in a cx tab (#47 carve-out)', () => {
    for (const cmd of ['/approvals', '/model', '/compact', '/new', '/clear', '/skills', '/status']) {
      expect(dialectViolations(`run ${cmd} now`, 'cx', pairs)).toEqual([]);
    }
    // delimiter-prefixed forms (parenthesised, quoted) are normalised too
    expect(dialectViolations('(/new would have reset)', 'cx', pairs)).toEqual([]);
    expect(dialectViolations('the daily set: /help /model /approvals /new', 'cx', pairs)).toEqual([]);
  });

  it('still flags a genuinely-custom /name in a cx tab', () => {
    expect(dialectViolations('invoke /clean-trips first', 'cx', pairs)).toMatchObject([
      { concept: 'skill invocation', term: '/clean-trips', belongsTo: 'cc' },
    ]);
    // a built-in next to a custom skill: only the custom one flags
    expect(dialectViolations('run /model then /paper-summary', 'cx', pairs)).toMatchObject([
      { term: '/paper-summary' },
    ]);
  });
});

describe('dialect lint over diff/scenario YAML text (rule 3)', () => {
  const pairs = (
    JSON.parse(
      readFileSync(fileURLToPath(new URL('./dialect-pairs.json', import.meta.url)), 'utf8'),
    ) as { pairs: DialectPair[] }
  ).pairs;

  it('flags a cx-tagged frame naming CLAUDE.md / settings.json', () => {
    expect(dialectViolations('Loaded CLAUDE.md: TLC schema-drift warnings', 'cx', pairs)).toMatchObject([
      { belongsTo: 'cc', term: 'CLAUDE.md' },
    ]);
    expect(dialectViolations('Adding a hook to .claude/settings.json.', 'cx', pairs)).toEqual(
      expect.arrayContaining([expect.objectContaining({ belongsTo: 'cc' })]),
    );
  });

  it('flags a cc-tagged frame naming AGENTS.md / config.toml', () => {
    expect(dialectViolations('Loaded AGENTS.md: warnings', 'cc', pairs)).toMatchObject([
      { belongsTo: 'cx', term: 'AGENTS.md' },
    ]);
    expect(dialectViolations('edit the [hooks] table of config.toml', 'cc', pairs)).toEqual(
      expect.arrayContaining([expect.objectContaining({ belongsTo: 'cx' })]),
    );
  });

  it('leaves a correctly-tagged frame alone (the shipped golden scenarios)', () => {
    expect(dialectViolations('Loaded AGENTS.md · config.toml · $name', 'cx', pairs)).toEqual([]);
    expect(dialectViolations('Loaded CLAUDE.md · .claude/settings.json · /model', 'cc', pairs)).toEqual([]);
  });
});

describe('lessonHeadingSlugs (github-slugger parity with Astro anchors)', () => {
  it('drops commas and keeps the em-dash as a double hyphen', () => {
    expect(
      lessonHeadingSlugs([
        'The MCP model, and the honest sidebar',
        'Sources without an API — the in-app browser',
      ]),
    ).toEqual([
      'the-mcp-model-and-the-honest-sidebar',
      'sources-without-an-api--the-in-app-browser', // the escaped-bug shape
    ]);
  });

  it('dedups repeated headings with a -1 suffix (slugger statefulness)', () => {
    expect(lessonHeadingSlugs(['Registering a server', 'Registering a server'])).toEqual([
      'registering-a-server',
      'registering-a-server-1',
    ]);
  });

  it('slugs inline-code / punctuation headings the way rehype does', () => {
    expect(lessonHeadingSlugs(['/clean-trips — a procedure with rationales'])).toEqual([
      'clean-trips--a-procedure-with-rationales',
    ]);
  });
});

describe('quizAnchorErrors (#13/#47: source_anchor must resolve)', () => {
  const ids = (...h: string[]) => {
    const set = new Set([...lessonHeadingSlugs(h), ...COMPONENT_ANCHOR_IDS]);
    return set;
  };
  const c3 = ids('The MCP model, and the honest sidebar', 'Sources without an API — the in-app browser');
  const resolve = (lesson: string) => (lesson === 'c3' ? c3 : undefined);

  const ref = (sourceAnchor: string): QuizAnchorRef => ({
    quiz: 'c3',
    questionId: 'c3-q1',
    sourceAnchor,
  });

  it('accepts an anchor matching a real heading slug', () => {
    expect(
      quizAnchorErrors([ref('/units/c/c3/#the-mcp-model-and-the-honest-sidebar')], resolve),
    ).toEqual([]);
  });

  it('accepts an anchor matching a component-emitted id (#why-when)', () => {
    expect(quizAnchorErrors([ref('/units/c/c3/#why-when')], resolve)).toEqual([]);
  });

  it('fails the em-dash dead anchor naming quiz, question, and anchor', () => {
    // single hyphen where the slug yields a double hyphen — the escaped bug
    const errs = quizAnchorErrors(
      [ref('/units/c/c3/#sources-without-an-api-the-in-app-browser')],
      resolve,
    );
    expect(errs).toHaveLength(1);
    expect(errs[0].message).toMatch(/quiz "c3" question "c3-q1"/);
    expect(errs[0].message).toMatch(/#sources-without-an-api-the-in-app-browser/);
    expect(errs[0].message).toMatch(/resolves to no heading id/);
  });

  it('fails when the target lesson has no MDX', () => {
    const errs = quizAnchorErrors([ref('/units/z/z9/#anything')], (l) => (l === 'z9' ? undefined : c3));
    expect(errs).toHaveLength(1);
    expect(errs[0].message).toMatch(/has no MDX file/);
  });

  it('fails a malformed source_anchor', () => {
    const errs = quizAnchorErrors([ref('c3#the-mcp-model')], resolve);
    expect(errs).toHaveLength(1);
    expect(errs[0].message).toMatch(/is malformed/);
  });
});

describe('incidentReportErrors (#34: reserved for C2 / D4)', () => {
  it('allows IncidentReport in c2 and the not-yet-built d4', () => {
    expect(incidentReportErrors('C2', 1)).toEqual([]);
    expect(incidentReportErrors('D4', 2)).toEqual([]);
    expect(incidentReportErrors('d4', 1)).toEqual([]); // case-insensitive
  });

  it('rejects IncidentReport in any other lesson', () => {
    const errs = incidentReportErrors('C3', 1);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/reserved for the planted-bug beats \(C2, D4\)/);
    expect(errs[0]).toMatch(/lesson "C3" must not use it/);
  });

  it('is a no-op when the lesson does not use IncidentReport', () => {
    expect(incidentReportErrors('A1', 0)).toEqual([]);
    expect(incidentReportErrors('C2', 0)).toEqual([]);
  });
});

describe('quizPresenceErrors (the D3 escape: quizId without a <Quiz> tag)', () => {
  it('passes when quizId and a <Quiz> tag agree', () => {
    expect(quizPresenceErrors('C2', 'c2', 1)).toEqual([]);
  });

  it('passes when there is no quizId and no <Quiz>', () => {
    expect(quizPresenceErrors('B2', null, 0)).toEqual([]);
  });

  it('rejects a quizId with no <Quiz> tag (the D3 bug)', () => {
    const errs = quizPresenceErrors('D3', 'd3', 0);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/declares quizId "d3" but its body has no <Quiz> tag/);
  });

  it('rejects a <Quiz> with no quizId', () => {
    const errs = quizPresenceErrors('D3', null, 1);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toMatch(/renders a <Quiz> but declares no quizId/);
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
