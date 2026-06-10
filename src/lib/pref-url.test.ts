import { describe, expect, it } from 'vitest';

import { applyPrefParams } from './pref-url';

describe('applyPrefParams (deep-link mirror for history.replaceState)', () => {
  it('appends both params to a bare path', () => {
    expect(applyPrefParams('http://x.test/units/c/c2/', 'cx', 'r')).toBe(
      '/units/c/c2/?tool=cx&lang=r',
    );
  });

  it('overwrites existing params and keeps the hash', () => {
    expect(applyPrefParams('http://x.test/units/c/c2/?tool=cc&lang=py#mechanics', 'cx', 'r')).toBe(
      '/units/c/c2/?tool=cx&lang=r#mechanics',
    );
  });

  it('preserves unrelated query params', () => {
    expect(applyPrefParams('http://x.test/p/?q=hooks', 'cc', 'py')).toBe(
      '/p/?q=hooks&tool=cc&lang=py',
    );
  });
});
