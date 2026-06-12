/**
 * Lab Charter derivation (design/04 §Journal, roster, charter — the printable
 * client-side artifact). PURE: the journal state + the build-time roster/route
 * data go in; the charter's content comes out. No React, no astro, no storage
 * — so vitest covers the truth tables (roles absorbed vs OPEN POSITIONS, the
 * honesty-line N, the loop's improvement record, the roster totals).
 *
 * Taste guardrails (design/02 §Taste guardrails): the charter speaks in
 * descriptive capability language — no points, badges, streaks, percentages.
 * It is accurate, not aspirational: a role whose lesson is incomplete prints
 * as an OPEN POSITION, never a filled seat.
 */
import {
  lessonCompletion,
  type JournalEntry,
  type JournalState,
  type LessonRequirements,
  type LoopLogEntry,
} from './journal';

/* ── Inputs (assembled at build time from the route + roster collections) ── */

/** One canonical lab role and the lesson(s) whose completion absorbs it. */
export interface CharterSeat {
  /** Canonical role text, e.g. "the data manager". */
  role: string;
  /** The lesson that absorbs it (the seat's primary lesson code, lowercase). */
  lesson: string;
  /** All published lessons that claim this seat (union; A3 seat-folding). */
  lessons: string[];
  /** The feature that absorbs the role (from the roster row), if shipped. */
  feature: string | null;
  /** Capability statement in the learner's voice (no points/badges). */
  mastery: string | null;
  /** Completion requirements for each claiming lesson (for derivation). */
  reqs: Record<string, LessonRequirements>;
}

/** A milestone code (A1…F1) and the lesson that punches it. */
export interface CharterMilestone {
  code: string;
  lesson: string;
  reqs: LessonRequirements;
}

export interface CharterInputs {
  seats: CharterSeat[];
  milestones: CharterMilestone[];
  /** The two planted-bug incidents the system is designed to catch. */
  incidents: { lesson: string; title: string; mechanism: string }[];
}

/* ── Outputs ──────────────────────────────────────────────────────────────── */

export interface CharterRole {
  role: string;
  feature: string | null;
  mastery: string | null;
  /** The lesson that earned it (the first completed claiming lesson). */
  lesson: string;
  /** Filled (absorbed) vs an OPEN POSITION (accurate, not aspirational). */
  absorbed: boolean;
}

export interface CharterIncident {
  title: string;
  mechanism: string;
  /** Did the learner actually reach (complete) the lesson that catches it? */
  caught: boolean;
}

export interface LoopRecord {
  /** Iterations the loop ran unattended (loopLog length). */
  iterations: number;
  /** Max referee severity at the first iteration's start. */
  severityStart: number;
  /** Max referee severity at the last iteration's end. */
  severityEnd: number;
  /** How many iterations paused for a human gate. */
  humanGated: number;
  /** True when there is at least one recorded iteration. */
  ran: boolean;
}

export interface CharterData {
  /** The ~9 roles, each absorbed or an OPEN POSITION. */
  roles: CharterRole[];
  absorbedCount: number;
  openCount: number;
  /** Milestones actually reached, in route order (e.g. ["A1","A2",…]). */
  milestonesReached: string[];
  /** The two incidents the system caught. */
  incidents: CharterIncident[];
  /**
   * The honesty line's N: every place a human had to step in. Counts
   * failure-log interventions (journal incidents flagged `intervention`) plus
   * the loop's human-gated iterations.
   */
  interventions: number;
  /** The loop's improvement record (the rescope's second axis). */
  loop: LoopRecord;
}

/* ── Failure log (the honest accounting, made browsable) ──────────────────── */

export interface FailureLogRow {
  at: string;
  lesson: string;
  /** What went wrong / where the human stepped in. */
  text: string;
  /** The symptom that flagged it, if recorded. */
  predicted: string | null;
  /** What caught it (hook, referee, sandbox…), if recorded. */
  mechanism: string | null;
}

/**
 * The failure log: incident entries where a human intervened. An entry counts
 * when it is an `incident` kind AND either explicitly `intervention: true` or
 * carries a `mechanism`/`predicted` field (the bridge's failure-log shape).
 * Plain scenario auto-stubs without those fields stay out of the honest
 * column — they are the system working, not a human stepping in.
 */
export function isFailureEntry(e: JournalEntry): boolean {
  if (e.kind !== 'incident') return false;
  return (
    e.intervention === true ||
    typeof e.mechanism === 'string' ||
    typeof e.predicted === 'string'
  );
}

export function failureLog(state: JournalState): FailureLogRow[] {
  return state.journal
    .filter(isFailureEntry)
    .map((e) => ({
      at: e.at,
      lesson: e.lesson,
      text: e.text,
      predicted: typeof e.predicted === 'string' ? e.predicted : null,
      mechanism: typeof e.mechanism === 'string' ? e.mechanism : null,
    }))
    .sort((a, b) => (a.at < b.at ? 1 : -1));
}

/* ── Loop record (the rescope: "the payoff, accounted" second axis) ───────── */

export function loopRecord(loopLog: LoopLogEntry[]): LoopRecord {
  const sorted = [...loopLog]
    .filter((e) => typeof e.iteration === 'number')
    .sort((a, b) => a.iteration - b.iteration);
  if (sorted.length === 0) {
    return { iterations: 0, severityStart: 0, severityEnd: 0, humanGated: 0, ran: false };
  }
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return {
    iterations: sorted.length,
    severityStart: Number(first.severityBefore) || 0,
    severityEnd: Number(last.severityAfter) || 0,
    humanGated: sorted.filter((e) => e.humanGated === true).length,
    ran: true,
  };
}

/* ── The charter ──────────────────────────────────────────────────────────── */

const completed = (state: JournalState, lesson: string, reqs: LessonRequirements): boolean =>
  lessonCompletion(state, lesson, reqs).complete;

export function deriveCharter(state: JournalState, inputs: CharterInputs): CharterData {
  // Roles: a seat is absorbed when ANY claiming lesson is complete (A3 union).
  const roles: CharterRole[] = inputs.seats.map((seat) => {
    const earnedLesson = seat.lessons.find((id) => completed(state, id, seat.reqs[id]));
    return {
      role: seat.role,
      feature: seat.feature,
      mastery: seat.mastery,
      lesson: earnedLesson ?? seat.lesson,
      absorbed: Boolean(earnedLesson),
    };
  });
  const absorbedCount = roles.filter((r) => r.absorbed).length;

  const milestonesReached = inputs.milestones
    .filter((m) => completed(state, m.lesson, m.reqs))
    .map((m) => m.code);

  const incidents: CharterIncident[] = inputs.incidents.map((inc) => ({
    title: inc.title,
    mechanism: inc.mechanism,
    caught: state.journal.some((e) => e.lesson === inc.lesson && e.kind === 'incident'),
  }));

  const loop = loopRecord(state.loopLog);
  // The honesty line: failure-log interventions + loop human gates.
  const interventions = failureLog(state).length + loop.humanGated;

  return {
    roles,
    absorbedCount,
    openCount: roles.length - absorbedCount,
    milestonesReached,
    incidents,
    interventions,
    loop,
  };
}

/* ── Roster totaling (the F1 TOTALED ledger) ──────────────────────────────── */

export interface RosterTotalRow {
  lesson: string;
  role: string;
  feature: string;
  humanTime: string;
  agentTime: string;
  /** Learner-measured hours override the agent estimate when present. */
  observedHours: number | null;
  /** The claiming lesson(s) for this row are complete (the seat is filled). */
  absorbed: boolean;
}

export interface RosterTotals {
  rows: RosterTotalRow[];
  absorbed: number;
  total: number;
  /** Lessons for which the learner logged observed hours. */
  measuredCount: number;
  /** Sum of learner-logged observed hours across all lessons. */
  observedHoursTotal: number;
  /** The honest column: count of failure-log interventions. */
  interventions: number;
}

export interface RosterTotalInput {
  lesson: string;
  role: string;
  feature: string;
  humanTime: string;
  agentTime: string;
  /** Completion requirements for the row's lesson. */
  reqs: LessonRequirements;
  /** Other published lessons that claim the same seat (union). */
  unionLessons?: string[];
  unionReqs?: Record<string, LessonRequirements>;
}

/**
 * Sum the per-lesson roster rows into the full lab (the F1 TOTALED ledger).
 * The A3 drawer shows per-lesson; F1 totals — running counts of positions
 * absorbed, the learner's own measured hours, and the honest column linking
 * the failure log.
 */
export function rosterTotals(state: JournalState, inputs: RosterTotalInput[]): RosterTotals {
  const rows: RosterTotalRow[] = inputs.map((row) => {
    const observed = state.roster.observedHours[row.lesson];
    const claiming = [row.lesson, ...(row.unionLessons ?? [])];
    const reqsFor = (id: string): LessonRequirements =>
      id === row.lesson ? row.reqs : (row.unionReqs?.[id] ?? row.reqs);
    return {
      lesson: row.lesson,
      role: row.role,
      feature: row.feature,
      humanTime: row.humanTime,
      agentTime: row.agentTime,
      observedHours: typeof observed === 'number' ? observed : null,
      absorbed: claiming.some((id) => completed(state, id, reqsFor(id))),
    };
  });
  const observedValues = rows
    .map((r) => r.observedHours)
    .filter((h): h is number => typeof h === 'number');
  return {
    rows,
    absorbed: rows.filter((r) => r.absorbed).length,
    total: rows.length,
    measuredCount: observedValues.length,
    observedHoursTotal: observedValues.reduce((a, b) => a + b, 0),
    interventions: failureLog(state).length,
  };
}
