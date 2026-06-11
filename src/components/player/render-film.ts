/**
 * Build-time film rendering: film/v1 YAML (schemas/film.ts) → the island's
 * RenderedFilm. Runs ONLY inside SystemPlayer.astro at build, so the client
 * bundle carries no markdown code and no file I/O — captions arrive as
 * HTML, code arrives as plain text lines (React escapes them on render).
 */
import type { Film } from '../../schemas/film';
import { mdBlock } from '../quiz/render-md';

export interface RenderedCode {
  lang: string;
  /** Raw source lines (NOT HTML — the island renders them as text). */
  lines: string[];
  /** 1-based highlighted line, in lockstep with the step. */
  line: number;
}

export interface RenderedFilmStep {
  captionHtml: string;
  active: string[];
  code?: RenderedCode;
}

export interface RenderedFilm {
  id: string;
  title: string;
  steps: RenderedFilmStep[];
}

/**
 * @param readRef resolver for `code.ref` repo-relative paths — the .astro
 * wrapper passes an fs reader rooted at the repo; ref existence is already
 * CI-proven by validate-content.
 */
export function renderFilm(film: Film, readRef: (ref: string) => string): RenderedFilm {
  const steps = film.steps.map((s) => {
    const step: RenderedFilmStep = { captionHtml: mdBlock(s.caption_md), active: s.active };
    if (s.code) {
      const source = s.code.content ?? readRef(s.code.ref as string);
      step.code = {
        lang: s.code.lang,
        lines: source.replace(/\n$/, '').split('\n'),
        line: s.code.line,
      };
    }
    return step;
  });
  return { id: film.id, title: film.title, steps };
}
