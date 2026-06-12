/**
 * ads:journal:v1 store tests: the derived-completion truth table, quiz
 * passed/mastered semantics, per-concept tallies, unlock logic (scenario
 * event / skip-link override), import round-trips that PRESERVE UNKNOWN
 * KEYS (the terminal bridge writes this key too), and the ads:journal
 * event-on-every-write contract.
 *
 * Same seam pattern as store.test.ts: modules are re-imported per test so
 * the lazy storage/cache state is fresh; localStorage + dispatchEvent are
 * stubbed globals (node environment).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

function makeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k: string) => (data.has(k) ? data.get(k)! : null),
    key: (i: number) => [...data.keys()][i] ?? null,
    removeItem: (k: string) => void data.delete(k),
    setItem: (k: string, v: string) => void data.set(k, String(v)),
  } as Storage;
}

let storage: Storage;
let dispatched: Event[];

beforeEach(() => {
  vi.resetModules();
  storage = makeStorage();
  dispatched = [];
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('dispatchEvent', (e: Event) => {
    dispatched.push(e);
    return true;
  });
});

const fresh = () => import('./journal');

const seed = (value: unknown) => storage.setItem('ads:journal:v1', JSON.stringify(value));
const stored = () => JSON.parse(storage.getItem('ads:journal:v1') ?? 'null');

/* ── derived completion ─────────────────────────────────────────────────── */

describe('derived lesson completion (read + quiz if present + scenarios + prompt)', () => {
  const reqs = { scenarioIds: ['c2-hook-drift-cc'], quizId: 'c2' };

  interface Row {
    name: string;
    lessons?: object;
    scenarios?: object;
    quizzes?: object;
    expected: { read: boolean; scenarios: boolean; quiz: boolean; prompt: boolean; complete: boolean };
  }

  const done = {
    lessons: { c2: { scrollMax: 0.95, promptChecked: true } },
    scenarios: { 'c2-hook-drift-cc': { completedAt: '2026-06-01T00:00:00Z' } },
    quizzes: { c2: { passed: true } },
  };

  const truthTable: Row[] = [
    {
      name: 'nothing done',
      expected: { read: false, scenarios: false, quiz: false, prompt: false, complete: false },
    },
    {
      name: 'everything done',
      ...done,
      expected: { read: true, scenarios: true, quiz: true, prompt: true, complete: true },
    },
    {
      name: 'scroll below the 90% threshold does not count as read',
      ...done,
      lessons: { c2: { scrollMax: 0.89, promptChecked: true } },
      expected: { read: false, scenarios: true, quiz: true, prompt: true, complete: false },
    },
    {
      name: 'explicit readAt counts without any scroll',
      ...done,
      lessons: { c2: { readAt: '2026-06-01T00:00:00Z', promptChecked: true } },
      expected: { read: true, scenarios: true, quiz: true, prompt: true, complete: true },
    },
    {
      name: 'quiz attempted but not passed blocks completion',
      ...done,
      quizzes: { c2: { passed: false, attempts: 3 } },
      expected: { read: true, scenarios: true, quiz: false, prompt: true, complete: false },
    },
    {
      name: 'scenario missing blocks completion',
      ...done,
      scenarios: {},
      expected: { read: true, scenarios: false, quiz: true, prompt: true, complete: false },
    },
    {
      name: 'prompt unchecked blocks completion',
      ...done,
      lessons: { c2: { scrollMax: 1 } },
      expected: { read: true, scenarios: true, quiz: true, prompt: false, complete: false },
    },
  ];

  for (const row of truthTable) {
    it(row.name, async () => {
      const { emptyJournal, lessonCompletion } = await fresh();
      const state = {
        ...emptyJournal(),
        lessons: row.lessons ?? {},
        scenarios: row.scenarios ?? {},
        quizzes: row.quizzes ?? {},
      };
      expect(lessonCompletion(state as never, 'c2', reqs)).toEqual(row.expected);
    });
  }

  it('quizId null means the quiz leg is vacuously satisfied', async () => {
    const { emptyJournal, lessonCompletion } = await fresh();
    const state = {
      ...emptyJournal(),
      lessons: { a2: { readAt: 'x', promptChecked: true } },
    };
    const c = lessonCompletion(state as never, 'a2', { scenarioIds: [], quizId: null });
    expect(c).toEqual({ read: true, scenarios: true, quiz: true, prompt: true, complete: true });
  });
});

/* ── quiz attempts: passed / mastered / per-concept tallies ─────────────── */

describe('recordQuizAttempt', () => {
  it('first attempt at ≥ threshold records passed AND mastered', async () => {
    const { recordQuizAttempt, readJournal } = await fresh();
    recordQuizAttempt('c2', { firstTryPct: 0.8, finalPct: 1, passThreshold: 0.8 });
    expect(readJournal().quizzes.c2).toMatchObject({
      attempts: 1,
      passed: true,
      mastered: true,
      firstAttemptPct: 0.8,
    });
  });

  it('shaky first run then clean retake: passed sticks, mastered stays false', async () => {
    const { recordQuizAttempt, readJournal } = await fresh();
    recordQuizAttempt('c2', { firstTryPct: 0.6, finalPct: 1, passThreshold: 0.8 });
    expect(readJournal().quizzes.c2).toMatchObject({
      attempts: 1,
      passed: true, // eventually-correct run: 1.0 ≥ 0.8
      mastered: false, // 0.6 first-try < 0.8 — mastery is first-attempt only
      firstAttemptPct: 0.6,
    });
    recordQuizAttempt('c2', { firstTryPct: 1, finalPct: 1, passThreshold: 0.8 });
    expect(readJournal().quizzes.c2).toMatchObject({
      attempts: 2,
      passed: true,
      mastered: false, // a later perfect run never rewrites first-attempt mastery
      firstAttemptPct: 0.6, // attempt #1's number is preserved
    });
  });

  it('an abandoned-below-threshold run does not set passed', async () => {
    const { recordQuizAttempt, readJournal } = await fresh();
    recordQuizAttempt('c2', { firstTryPct: 0.5, finalPct: 0.5, passThreshold: 0.8 });
    expect(readJournal().quizzes.c2!.passed).toBe(false);
  });

  it('accumulates per-concept seen/firstCorrect tallies across attempts', async () => {
    const { recordQuizAttempt, readJournal } = await fresh();
    recordQuizAttempt('c2', {
      firstTryPct: 0.5,
      finalPct: 1,
      passThreshold: 0.8,
      concepts: {
        'hooks.exit-codes': { seen: 2, firstCorrect: 1 },
        'hooks.events': { seen: 1, firstCorrect: 1 },
      },
    });
    recordQuizAttempt('c2', {
      firstTryPct: 1,
      finalPct: 1,
      passThreshold: 0.8,
      concepts: { 'hooks.exit-codes': { seen: 2, firstCorrect: 2 } },
    });
    expect(readJournal().concepts).toEqual({
      'hooks.exit-codes': { seen: 4, firstCorrect: 3 },
      'hooks.events': { seen: 1, firstCorrect: 1 },
    });
  });
});

/* ── spot-the-bug benches (contract-v1.1 additive) ──────────────────────── */

describe('recordBenchResult', () => {
  it('records {found, guesses}, attempts, and freezes firstRunFound', async () => {
    const { recordBenchResult, readJournal } = await fresh();
    recordBenchResult('c2-schema-diff', { found: false, guesses: 3 });
    expect(readJournal().benches['c2-schema-diff']).toMatchObject({
      attempts: 1,
      found: false,
      guesses: 3,
      firstRunFound: false, // productive failure, recorded honestly
    });
    recordBenchResult('c2-schema-diff', { found: true, guesses: 1 });
    expect(readJournal().benches['c2-schema-diff']).toMatchObject({
      attempts: 2,
      found: true, // sticky once true
      guesses: 1, // most recent run
      firstRunFound: false, // a later success never rewrites the first encounter
    });
  });

  it('feeds the shared concepts ledger like recordQuizAttempt does', async () => {
    const { recordBenchResult, recordQuizAttempt, readJournal } = await fresh();
    recordBenchResult('c2-schema-diff', {
      found: true,
      guesses: 2,
      concepts: { 'project.schema-drift': { seen: 1, firstCorrect: 0 } },
    });
    recordQuizAttempt('c2', {
      firstTryPct: 1,
      finalPct: 1,
      passThreshold: 0.8,
      concepts: { 'project.schema-drift': { seen: 1, firstCorrect: 1 } },
    });
    expect(readJournal().concepts['project.schema-drift']).toEqual({
      seen: 2,
      firstCorrect: 1,
    });
  });

  it('a v1 export without benches migrates to an empty container; unknown keys survive a bench write', async () => {
    seed({
      version: 1,
      quizzes: { c2: { passed: true } },
      futureTopLevel: { keep: 'me' },
    });
    const { recordBenchResult, readJournal } = await fresh();
    expect(readJournal().benches).toEqual({});
    recordBenchResult('c2-schema-diff', { found: true, guesses: 1 });
    expect(stored().futureTopLevel).toEqual({ keep: 'me' });
    expect(stored().quizzes.c2.passed).toBe(true);
    expect(stored().benches['c2-schema-diff'].found).toBe(true);
  });
});

/* ── unlock logic ───────────────────────────────────────────────────────── */

describe('isQuizUnlocked', () => {
  const ids = ['c2-hook-drift-cc', 'c2-hook-drift-cx'];

  it('locked while the lesson has scenarios and none are complete', async () => {
    const { isQuizUnlocked, readJournal } = await fresh();
    expect(isQuizUnlocked(readJournal(), 'c2', ids)).toBe(false);
  });

  it('no declared scenarios → never locked', async () => {
    const { isQuizUnlocked, readJournal } = await fresh();
    expect(isQuizUnlocked(readJournal(), 'c2', [])).toBe(true);
  });

  it('a scenario-completion event (any declared variant) unlocks', async () => {
    const { isQuizUnlocked, readJournal, recordScenarioComplete } = await fresh();
    expect(isQuizUnlocked(readJournal(), 'c2', ids)).toBe(false);
    recordScenarioComplete('c2-hook-drift-cc', { mode: 'typed', hintsUsed: 1 });
    expect(isQuizUnlocked(readJournal(), 'c2', ids)).toBe(true);
  });

  it('a completion written by ANOTHER writer (terminal bridge shape) unlocks', async () => {
    seed({
      version: 1,
      scenarios: { 'c2-hook-drift-cc': { completedAt: '2026-06-10T12:00:00Z', extra: 'kept' } },
    });
    const { isQuizUnlocked, readJournal } = await fresh();
    expect(isQuizUnlocked(readJournal(), 'c2', ids)).toBe(true);
  });

  it('the skip link records an override flag that unlocks without a scenario', async () => {
    const { isQuizUnlocked, readJournal, recordQuizUnlockOverride } = await fresh();
    recordQuizUnlockOverride('c2');
    expect(readJournal().quizzes.c2!.unlockOverride).toBe(true);
    expect(isQuizUnlocked(readJournal(), 'c2', ids)).toBe(true);
  });
});

/* ── tolerant parse + unknown-key preservation ──────────────────────────── */

describe('defensive read + round-tripping of foreign data', () => {
  it('malformed JSON yields a fresh journal instead of throwing', async () => {
    storage.setItem('ads:journal:v1', '{not json');
    const { readJournal } = await fresh();
    expect(readJournal().version).toBe(1);
    expect(readJournal().journal).toEqual([]);
  });

  it('a write preserves unknown keys at every level it touches', async () => {
    seed({
      version: 1,
      futureTopLevel: { written: 'by the terminal bridge' },
      lessons: { c2: { scrollMax: 0.5, bridgeField: 'kept' } },
      scenarios: { 'c2-hook-drift-cc': { completedAt: 'x', framesSeen: 42 } },
      roster: { observedHours: { d4: 9.5 }, futureRosterKey: true },
      settings: { reduceFlourish: true, bridgeSetting: 'kept' },
    });
    const { recordScrollMax } = await fresh();
    recordScrollMax('c2', 0.97);
    const out = stored();
    expect(out.futureTopLevel).toEqual({ written: 'by the terminal bridge' });
    expect(out.lessons.c2.bridgeField).toBe('kept');
    expect(out.lessons.c2.scrollMax).toBe(0.97);
    expect(out.lessons.c2.readAt).toBeTruthy();
    expect(out.scenarios['c2-hook-drift-cc'].framesSeen).toBe(42);
    expect(out.roster.futureRosterKey).toBe(true);
    expect(out.roster.observedHours.d4).toBe(9.5);
    expect(out.settings.bridgeSetting).toBe('kept');
  });

  it('export → import round-trips unknown keys intact', async () => {
    seed({
      version: 1,
      quizzes: { c2: { passed: true, vendorNote: 'kept' } },
      futureKey: [1, 2, 3],
    });
    const { exportJournal, importJournal, readJournal } = await fresh();
    const blob = exportJournal();
    storage.removeItem('ads:journal:v1');
    const state = importJournal(blob);
    expect(state.quizzes.c2).toMatchObject({ passed: true, vendorNote: 'kept' });
    expect(readJournal().futureKey).toEqual([1, 2, 3]);
    expect(stored().futureKey).toEqual([1, 2, 3]);
  });

  it('import rejects non-journal input with a readable error', async () => {
    const { importJournal } = await fresh();
    expect(() => importJournal('not json')).toThrow(/could not parse/i);
    expect(() => importJournal('"a string"')).toThrow(/expected a JSON object/i);
  });
});

/* ── events, milestones, journal entries, hours ─────────────────────────── */

describe('writes and raw events', () => {
  it('dispatches an ads:journal CustomEvent on every write', async () => {
    const { addNote, checkMilestoneItem, logHours } = await fresh();
    addNote('c2', 'a note');
    checkMilestoneItem('C2', 0, true, 5);
    logHours('c2', 2.5);
    expect(dispatched.map((e) => e.type)).toEqual(['ads:journal', 'ads:journal', 'ads:journal']);
  });

  it('checkMilestoneItem punches checkedAt only when ALL items are true', async () => {
    const { checkMilestoneItem, readJournal } = await fresh();
    checkMilestoneItem('C2', 0, true, 3);
    checkMilestoneItem('C2', 2, true, 3);
    expect(readJournal().milestones.C2!.items).toEqual([true, false, true]);
    expect(readJournal().milestones.C2!.checkedAt).toBeUndefined();
    checkMilestoneItem('C2', 1, true, 3);
    expect(readJournal().milestones.C2!.checkedAt).toBeTruthy();
    checkMilestoneItem('C2', 1, false, 3); // un-certifying un-punches
    expect(readJournal().milestones.C2!.checkedAt).toBeUndefined();
  });

  it('checkJournalPrompt files one dated prompt entry and withdraws it on uncheck', async () => {
    const { checkJournalPrompt, readJournal } = await fresh();
    checkJournalPrompt('c2', true, 'Log the incident.');
    checkJournalPrompt('c2', true, 'Log the incident.'); // idempotent
    let s = readJournal();
    expect(s.lessons.c2!.promptChecked).toBe(true);
    expect(s.journal.filter((e) => e.kind === 'prompt')).toHaveLength(1);
    checkJournalPrompt('c2', false);
    s = readJournal();
    expect(s.lessons.c2!.promptChecked).toBe(false);
    expect(s.journal).toHaveLength(0);
  });

  it('logHours stores positive hours and clears on invalid input', async () => {
    const { logHours, readJournal } = await fresh();
    logHours('d4', 9.5);
    expect(readJournal().roster.observedHours).toEqual({ d4: 9.5 });
    logHours('d4', Number.NaN);
    expect(readJournal().roster.observedHours).toEqual({});
  });

  it('recordScrollMax ratchets and stamps readAt at the threshold', async () => {
    const { recordScrollMax, readJournal } = await fresh();
    recordScrollMax('c2', 0.5);
    expect(readJournal().lessons.c2!.readAt).toBeUndefined();
    recordScrollMax('c2', 0.3); // never down
    expect(readJournal().lessons.c2!.scrollMax).toBe(0.5);
    recordScrollMax('c2', 0.93);
    expect(readJournal().lessons.c2!.scrollMax).toBe(0.93);
    expect(readJournal().lessons.c2!.readAt).toBeTruthy();
  });
});

/* ── loopLog slice (contract-v1.2) + charter name ───────────────────────── */

describe('loopLog + charter name (additive slice, back-compat)', () => {
  it('a v1 export without loopLog migrates to an empty array; unknown keys survive a loop write', async () => {
    seed({ version: 1, quizzes: { c2: { passed: true } }, futureTopLevel: { keep: 'me' } });
    const { recordLoopIteration, readJournal } = await fresh();
    expect(readJournal().loopLog).toEqual([]);
    recordLoopIteration({ iteration: 1, severityBefore: 2, severityAfter: 0, humanGated: true });
    expect(stored().futureTopLevel).toEqual({ keep: 'me' });
    expect(stored().quizzes.c2.passed).toBe(true);
    expect(stored().loopLog[0]).toMatchObject({ iteration: 1, severityBefore: 2, severityAfter: 0 });
  });

  it('recordLoopIteration is idempotent on iteration and keeps the log sorted', async () => {
    const { recordLoopIteration, readJournal } = await fresh();
    recordLoopIteration({ iteration: 2, severityBefore: 1, severityAfter: 0 });
    recordLoopIteration({ iteration: 1, severityBefore: 2, severityAfter: 1 });
    recordLoopIteration({ iteration: 2, severityBefore: 1, severityAfter: 0, humanGated: true }); // replace, not append
    const log = readJournal().loopLog;
    expect(log.map((e) => e.iteration)).toEqual([1, 2]);
    expect(log[1].humanGated).toBe(true);
  });

  it('a loopLog written by the bridge (raw shape) parses; non-iteration junk is dropped', async () => {
    seed({
      version: 1,
      loopLog: [
        { iteration: 1, severityBefore: 2, severityAfter: 1, humanGated: false },
        { notALoopEntry: true },
        'garbage',
      ],
    });
    const { readJournal } = await fresh();
    expect(readJournal().loopLog).toHaveLength(1);
    expect(readJournal().loopLog[0].iteration).toBe(1);
  });

  it('setCharterName persists in settings and clears on blank, preserving other settings', async () => {
    seed({ version: 1, settings: { reduceFlourish: true, bridgeSetting: 'kept' } });
    const { setCharterName, readJournal } = await fresh();
    setCharterName('  Ada Lovelace  ');
    expect(readJournal().settings.charterName).toBe('Ada Lovelace');
    expect(readJournal().settings.reduceFlourish).toBe(true);
    expect(stored().settings.bridgeSetting).toBe('kept');
    setCharterName('   ');
    expect(readJournal().settings.charterName).toBeUndefined();
    expect(readJournal().settings.reduceFlourish).toBe(true);
  });

  it('export → import round-trips the loopLog slice intact', async () => {
    const { recordLoopIteration, exportJournal, importJournal, readJournal } = await fresh();
    recordLoopIteration({ iteration: 1, severityBefore: 2, severityAfter: 0, humanGated: true });
    const blob = exportJournal();
    storage.removeItem('ads:journal:v1');
    importJournal(blob);
    expect(readJournal().loopLog[0]).toMatchObject({
      iteration: 1,
      severityBefore: 2,
      severityAfter: 0,
      humanGated: true,
    });
  });
});
