/**
 * Lab Charter derivation tests (lib/charter): roles absorbed vs OPEN
 * POSITIONS, the honesty-line N (failure-log interventions + loop human
 * gates), the loop's improvement record from loopLog, milestones reached, the
 * failure-log filter, and the roster totaling math. Pure functions over a
 * journal state — no storage seam needed.
 */
import { describe, expect, it } from 'vitest';

import {
  deriveCharter,
  failureLog,
  isFailureEntry,
  loopRecord,
  rosterTotals,
  type CharterInputs,
  type CharterSeat,
  type RosterTotalInput,
} from './charter';
import {
  emptyJournal,
  type JournalEntry,
  type JournalState,
  type LessonRequirements,
  type LoopLogEntry,
} from './journal';

/* ── Fixtures ─────────────────────────────────────────────────────────────── */

const reqsC2: LessonRequirements = { scenarioIds: ['c2-hook-drift-cc'], quizId: 'c2' };
const reqsD4: LessonRequirements = { scenarioIds: ['d4-fleet-cc'], quizId: 'd4' };

/** A journal where a given lesson is fully complete. */
function withComplete(
  lessons: string[],
  reqs: Record<string, LessonRequirements>,
): JournalState {
  const s = emptyJournal();
  for (const id of lessons) {
    s.lessons[id] = { readAt: '2026-06-01T00:00:00Z', promptChecked: true };
    for (const sc of reqs[id].scenarioIds) s.scenarios[sc] = { completedAt: '2026-06-01T00:00:00Z' };
    if (reqs[id].quizId) s.quizzes[reqs[id].quizId!] = { passed: true };
  }
  return s;
}

const seats: CharterSeat[] = [
  {
    role: 'the data manager',
    lesson: 'c2',
    lessons: ['c2'],
    feature: 'write-time contract hooks',
    mastery: 'You can enforce schema contracts mechanically.',
    reqs: { c2: reqsC2 },
  },
  {
    role: 'the referee',
    lesson: 'd4',
    lessons: ['d4'],
    feature: 'an isolated adversarial referee',
    mastery: 'You can stand up an adversarial referee.',
    reqs: { d4: reqsD4 },
  },
];

const inputs: CharterInputs = {
  seats,
  milestones: [
    { code: 'C2', lesson: 'c2', reqs: reqsC2 },
    { code: 'D4', lesson: 'd4', reqs: reqsD4 },
  ],
  incidents: [
    { lesson: 'c2', title: 'schema drift', mechanism: 'caught by the hook' },
    { lesson: 'd4', title: 'an endogenous control', mechanism: 'caught by the referee' },
  ],
};

/* ── Roles: absorbed vs OPEN POSITIONS ────────────────────────────────────── */

describe('deriveCharter — roles', () => {
  it('an incomplete lesson prints its role as an OPEN POSITION', () => {
    const c = deriveCharter(emptyJournal(), inputs);
    expect(c.roles.every((r) => !r.absorbed)).toBe(true);
    expect(c.absorbedCount).toBe(0);
    expect(c.openCount).toBe(2);
  });

  it('a completed lesson absorbs its role, carrying feature + mastery', () => {
    const s = withComplete(['c2'], { c2: reqsC2 });
    const c = deriveCharter(s, inputs);
    const dm = c.roles.find((r) => r.role === 'the data manager')!;
    expect(dm.absorbed).toBe(true);
    expect(dm.feature).toBe('write-time contract hooks');
    expect(dm.mastery).toMatch(/enforce schema contracts/);
    // the other seat stays open
    expect(c.roles.find((r) => r.role === 'the referee')!.absorbed).toBe(false);
    expect(c.absorbedCount).toBe(1);
  });

  it('a seat union absorbs when ANY claiming lesson is complete', () => {
    const unionSeat: CharterSeat = {
      role: 'the data manager',
      lesson: 'c2',
      lessons: ['c2', 'b3'],
      feature: 'hooks',
      mastery: 'You can enforce contracts.',
      reqs: { c2: reqsC2, b3: { scenarioIds: [], quizId: null } },
    };
    // only b3 complete (no scenarios/quiz, just read + prompt)
    const s = emptyJournal();
    s.lessons.b3 = { readAt: '2026-06-01T00:00:00Z', promptChecked: true };
    const c = deriveCharter(s, { ...inputs, seats: [unionSeat] });
    expect(c.roles[0].absorbed).toBe(true);
    expect(c.roles[0].lesson).toBe('b3');
  });
});

/* ── Milestones + incidents ───────────────────────────────────────────────── */

describe('deriveCharter — milestones and incidents', () => {
  it('reports only milestones whose lessons are complete, in order', () => {
    const s = withComplete(['d4'], { d4: reqsD4 });
    const c = deriveCharter(s, inputs);
    expect(c.milestonesReached).toEqual(['D4']);
  });

  it('marks an incident caught when an incident entry exists for its lesson', () => {
    const s = emptyJournal();
    s.journal.push({ at: '2026-06-01T00:00:00Z', lesson: 'c2', kind: 'incident', text: 'drift' });
    const c = deriveCharter(s, inputs);
    expect(c.incidents.find((i) => i.title === 'schema drift')!.caught).toBe(true);
    expect(c.incidents.find((i) => i.title === 'an endogenous control')!.caught).toBe(false);
  });
});

/* ── Honesty-line N + failure log ─────────────────────────────────────────── */

describe('failure log + honesty line', () => {
  const intervention: JournalEntry = {
    at: '2026-06-02T00:00:00Z',
    lesson: 'c2',
    kind: 'incident',
    text: 'a human had to relabel a column',
    intervention: true,
    predicted: 'schema diff',
    mechanism: 'PostToolUse hook',
  };
  const plainStub: JournalEntry = {
    at: '2026-06-01T00:00:00Z',
    lesson: 'c2',
    kind: 'incident',
    text: 'drift caught at write time',
  };

  it('isFailureEntry counts interventions / mechanism / predicted, not plain stubs', () => {
    expect(isFailureEntry(intervention)).toBe(true);
    expect(isFailureEntry(plainStub)).toBe(false);
    expect(isFailureEntry({ ...plainStub, mechanism: 'referee' })).toBe(true);
    expect(isFailureEntry({ at: 'x', lesson: 'c2', kind: 'note', text: 'n' })).toBe(false);
  });

  it('failureLog returns only intervention rows, newest first', () => {
    const s = emptyJournal();
    s.journal.push(plainStub, intervention);
    const rows = failureLog(s);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ predicted: 'schema diff', mechanism: 'PostToolUse hook' });
  });

  it('the honesty-line N sums failure-log interventions and loop human gates', () => {
    const s = emptyJournal();
    s.journal.push(intervention); // 1 failure-log intervention
    s.loopLog.push(
      { iteration: 1, severityBefore: 2, severityAfter: 1, humanGated: false },
      { iteration: 2, severityBefore: 1, severityAfter: 0, humanGated: true }, // 1 gate
    );
    const c = deriveCharter(s, inputs);
    expect(c.interventions).toBe(2);
  });
});

/* ── Loop record (the rescope's second axis) ──────────────────────────────── */

describe('loopRecord', () => {
  it('empty loopLog → did-not-run record', () => {
    expect(loopRecord([])).toEqual({
      iterations: 0,
      severityStart: 0,
      severityEnd: 0,
      humanGated: 0,
      ran: false,
    });
  });

  it('reads start severity from the first iteration and end from the last', () => {
    const log: LoopLogEntry[] = [
      { iteration: 2, severityBefore: 1, severityAfter: 0, humanGated: true },
      { iteration: 1, severityBefore: 2, severityAfter: 1, humanGated: false }, // out of order
    ];
    const r = loopRecord(log);
    expect(r).toEqual({
      iterations: 2,
      severityStart: 2, // iteration 1's before
      severityEnd: 0, // iteration 2's after
      humanGated: 1,
      ran: true,
    });
  });

  it('the charter renders the loop line from the record', () => {
    const s = emptyJournal();
    s.loopLog.push(
      { iteration: 1, severityBefore: 2, severityAfter: 1 },
      { iteration: 2, severityBefore: 1, severityAfter: 0, humanGated: true },
    );
    const c = deriveCharter(s, inputs);
    expect(c.loop).toMatchObject({ iterations: 2, severityStart: 2, severityEnd: 0, humanGated: 1, ran: true });
  });
});

/* ── Roster totaling math ─────────────────────────────────────────────────── */

describe('rosterTotals', () => {
  const rows: RosterTotalInput[] = [
    { lesson: 'c2', role: 'data manager', feature: 'hooks', humanTime: '2 weeks', agentTime: 'half a day', reqs: reqsC2 },
    { lesson: 'd4', role: 'referee', feature: 'fan-out', humanTime: '2 days', agentTime: 'an afternoon', reqs: reqsD4 },
  ];

  it('counts absorbed seats and totals observed hours', () => {
    const s = withComplete(['c2'], { c2: reqsC2 });
    s.roster.observedHours = { c2: 4, d4: 6.5 };
    const t = rosterTotals(s, rows);
    expect(t.total).toBe(2);
    expect(t.absorbed).toBe(1); // only c2 complete
    expect(t.measuredCount).toBe(2);
    expect(t.observedHoursTotal).toBe(10.5);
    expect(t.rows.find((r) => r.lesson === 'c2')!.observedHours).toBe(4);
    expect(t.rows.find((r) => r.lesson === 'd4')!.observedHours).toBe(6.5);
  });

  it('rows without measured hours report null and stay out of the hours total', () => {
    const t = rosterTotals(emptyJournal(), rows);
    expect(t.observedHoursTotal).toBe(0);
    expect(t.measuredCount).toBe(0);
    expect(t.rows.every((r) => r.observedHours === null)).toBe(true);
    expect(t.absorbed).toBe(0);
  });

  it('a union row is absorbed when a unioned lesson completes', () => {
    const unionRows: RosterTotalInput[] = [
      {
        lesson: 'c2',
        role: 'data manager',
        feature: 'hooks',
        humanTime: '2 weeks',
        agentTime: 'half a day',
        reqs: reqsC2,
        unionLessons: ['b3'],
        unionReqs: { b3: { scenarioIds: [], quizId: null } },
      },
    ];
    const s = emptyJournal();
    s.lessons.b3 = { readAt: '2026-06-01T00:00:00Z', promptChecked: true };
    expect(rosterTotals(s, unionRows).absorbed).toBe(1);
  });

  it('surfaces the failure-log intervention count as the honest column', () => {
    const s = emptyJournal();
    s.journal.push({ at: 'x', lesson: 'c2', kind: 'incident', text: 't', mechanism: 'hook' });
    expect(rosterTotals(s, rows).interventions).toBe(1);
  });
});
