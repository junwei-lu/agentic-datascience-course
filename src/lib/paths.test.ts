import { afterEach, describe, expect, it, vi } from 'vitest';

import { withBase } from './paths';

// `withBase` reads import.meta.env.BASE_URL lazily (inside the function
// body), so vi.stubEnv lets us exercise both deploy shapes.
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('withBase with a project-site base (/agentic-datascience-course/)', () => {
  const stub = () => vi.stubEnv('BASE_URL', '/agentic-datascience-course/');

  it('prefixes a leading-slash page path', () => {
    stub();
    expect(withBase('/units/c/c2/')).toBe('/agentic-datascience-course/units/c/c2/');
  });

  it('prefixes a path without a leading slash', () => {
    stub();
    expect(withBase('units/c/c2/')).toBe('/agentic-datascience-course/units/c/c2/');
  });

  it('never produces a double slash at the join point', () => {
    stub();
    // Interior slashes are the caller's responsibility; the join itself
    // must not double up regardless of leading slashes on the input.
    expect(withBase('//units//')).toBe('/agentic-datascience-course/units//');
    expect(withBase('/journal/')).toBe('/agentic-datascience-course/journal/');
    expect(withBase('journal/')).toBe('/agentic-datascience-course/journal/');
  });

  it('maps the root to the base with a trailing slash', () => {
    stub();
    expect(withBase('/')).toBe('/agentic-datascience-course/');
    expect(withBase('')).toBe('/agentic-datascience-course/');
  });

  it('preserves the trailing-slash convention of the input', () => {
    stub();
    expect(withBase('/journal/')).toMatch(/\/$/);
    expect(withBase('/favicon.svg')).toBe('/agentic-datascience-course/favicon.svg');
  });
});

describe('withBase with a root base (custom-domain future)', () => {
  const stub = () => vi.stubEnv('BASE_URL', '/');

  it('returns root-relative paths unchanged', () => {
    stub();
    expect(withBase('/units/c/c2/')).toBe('/units/c/c2/');
    expect(withBase('/')).toBe('/');
    expect(withBase('/favicon.svg')).toBe('/favicon.svg');
  });
});
