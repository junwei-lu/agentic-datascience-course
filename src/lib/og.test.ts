import { afterEach, describe, expect, it, vi } from 'vitest';

import { LESSONS, UNITS } from './course';
import {
  OG_CARDS,
  OG_FALLBACK_SLUG,
  OG_SLUGS,
  ogImageUrl,
  ogSlugForLesson,
  ogSlugForUnit,
} from './og';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('OG card set', () => {
  it('covers home + map + every unit + every lesson + the five reference pages', () => {
    // home(1) + map(1) + units(6) + lessons(16) + reference pages(5)
    expect(OG_CARDS).toHaveLength(2 + UNITS.length + LESSONS.length + 5);
    expect(OG_SLUGS).toContain(OG_FALLBACK_SLUG);
    for (const u of UNITS) expect(OG_SLUGS).toContain(ogSlugForUnit(u.unit));
    for (const l of LESSONS) expect(OG_SLUGS).toContain(ogSlugForLesson(l.code));
    for (const slug of ['map', 'get-data', 'cheatsheet', 'parity-matrix', 'journal', 'playground']) {
      expect(OG_SLUGS).toContain(slug);
    }
  });

  it('uses unique slugs (filenames must not collide)', () => {
    expect(new Set(OG_SLUGS).size).toBe(OG_SLUGS.length);
  });

  it('gives every card non-empty kicker/title/subtitle (no blank cards)', () => {
    for (const c of OG_CARDS) {
      expect(c.kicker.trim()).not.toBe('');
      expect(c.title.trim()).not.toBe('');
      expect(c.subtitle.trim()).not.toBe('');
    }
  });
});

describe('ogImageUrl', () => {
  const stub = () => vi.stubEnv('BASE_URL', '/agentic-datascience-course/');

  it('builds a base-path-correct /og/<slug>.png URL for a known slug', () => {
    stub();
    expect(ogImageUrl('lesson-c2')).toBe(
      '/agentic-datascience-course/og/lesson-c2.png',
    );
    expect(ogImageUrl(ogSlugForUnit('d'))).toBe(
      '/agentic-datascience-course/og/unit-d.png',
    );
  });

  it('falls back to the home card for unknown or missing slugs', () => {
    stub();
    expect(ogImageUrl(undefined)).toBe(
      `/agentic-datascience-course/og/${OG_FALLBACK_SLUG}.png`,
    );
    expect(ogImageUrl('does-not-exist')).toBe(
      `/agentic-datascience-course/og/${OG_FALLBACK_SLUG}.png`,
    );
  });

  it('tracks the base on a future root deploy', () => {
    vi.stubEnv('BASE_URL', '/');
    expect(ogImageUrl('home')).toBe('/og/home.png');
  });
});
