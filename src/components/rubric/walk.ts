/**
 * Pure walk logic for the decision-rubric navigator, kept side-effect-free
 * for unit testing (walk.test.ts). The island owns React state; this owns the
 * deterministic tree traversal — given a rubric and a path of chosen branch
 * indices, what is the current node, the trail, and any reached outcome.
 */
import type { RubricBranch, RubricEntry, RubricNode, RubricOutcome } from '../../schemas/rubric';

export interface TrailStep {
  /** The node the question was asked at. */
  node: RubricNode;
  /** The branch index chosen there. */
  choice: number;
  /** The chosen branch (its label is the trail crumb). */
  branch: RubricBranch;
}

export interface WalkState {
  /** Crumbs already chosen, in order. */
  trail: TrailStep[];
  /** The node currently awaiting an answer, or undefined once at an outcome. */
  current?: RubricNode;
  /** The reached ruling, or undefined while still walking. */
  outcome?: RubricOutcome;
}

const nodeById = (rubric: RubricEntry, id: string): RubricNode => {
  const n = rubric.nodes.find((x) => x.id === id);
  if (!n) throw new Error(`rubric "${rubric.id}": node "${id}" not found`);
  return n;
};

/**
 * Resolve a path of branch choices into a WalkState. A choice index out of
 * range, or one extending past a reached outcome, truncates the walk at that
 * point (defensive — a corrupt path never throws). The schema guarantees
 * every branch has exactly one of goto / outcome and that gotos resolve, so a
 * valid path always terminates at a question node or an outcome.
 */
export function walk(rubric: RubricEntry, path: number[]): WalkState {
  const trail: TrailStep[] = [];
  let node = nodeById(rubric, rubric.start);
  for (const choice of path) {
    const branch = node.branches[choice];
    if (!branch) break; // out-of-range choice: stop here, await re-answer
    trail.push({ node, choice, branch });
    if (branch.outcome) return { trail, outcome: branch.outcome };
    node = nodeById(rubric, branch.goto as string);
  }
  return { trail, current: node };
}

/** Stamp class suffix for an outcome tone (mirrors the callout/verdict family). */
export const TONE_LABEL: Record<RubricOutcome['tone'], string> = {
  recommend: 'Recommended',
  caution: 'Use with care',
  avoid: 'Not this',
  info: 'Ruling',
};
