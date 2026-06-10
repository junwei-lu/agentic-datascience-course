/**
 * The build-time → island data contract. Quiz.astro renders every *_md
 * field to HTML at build (render-md.ts) and base-prefixes source_anchor,
 * so the client bundle ships ZERO markdown machinery — the island only
 * ever sees this pre-rendered shape.
 */

export type QuestionType =
  | 'mcq'
  | 'multi'
  | 'predict_output'
  | 'what_next'
  | 'config_read'
  | 'spot_flaw'
  | 'order'
  | 'match';

export interface RenderedOption {
  id: string;
  html: string;
  /** Required by policy — every option carries feedback. */
  feedbackHtml: string;
}

export interface RenderedItem {
  id: string;
  html: string;
}

export interface RenderedPair {
  /** Synthetic id (p0, p1, …) — doubles as the match answer token. */
  id: string;
  leftHtml: string;
  rightHtml: string;
  feedbackHtml?: string;
}

export interface RenderedQuestion {
  id: string;
  type: QuestionType;
  tool: 'cc' | 'cx' | 'both';
  difficulty: 'core' | 'stretch';
  conceptTags: string[];
  stemHtml: string;
  codeHtml?: string;
  /** what_next only: the transcript that ends mid-action. */
  transcriptHtml?: string;
  explanationHtml: string;
  /** Already routed through withBase() at build time. */
  sourceAnchor?: string;
  /** mcq / multi / predict_output / what_next / config_read / spot_flaw. */
  options?: RenderedOption[];
  /** order only. */
  items?: RenderedItem[];
  /** match only. */
  pairs?: RenderedPair[];
  /**
   * Correct answer tokens: option id(s) for choice types, item ids in
   * order for `order`, pair ids in pair order for `match`.
   */
  answer: string[];
}

export interface RenderedQuiz {
  id: string;
  lesson: string;
  passThreshold: number;
  questions: RenderedQuestion[];
}
