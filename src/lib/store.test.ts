/**
 * The codec contract: the persistent atoms and the inline no-flash head
 * script in Base.astro share localStorage keys and a PLAIN-STRING format
 * ('cc', never '"cc"'). These tests simulate each side writing raw strings
 * and assert the other side reads them verbatim.
 *
 * @nanostores/persistent accesses the storage engine via raw property
 * reads/writes (localStorage supports both APIs), so the double exposes the
 * Web-Storage methods AND stores values as own string properties; the
 * engine is injected per-test with setPersistentEngine (the library's
 * documented test seam — it captures the real localStorage at import time).
 */
import { setPersistentEngine } from '@nanostores/persistent';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** localStorage double: raw own-property storage + Web Storage methods. */
interface StorageDouble {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  [key: string]: unknown;
}

function makeStorage(): StorageDouble {
  return {
    getItem(key: string) {
      const v = this[key];
      return typeof v === 'string' ? v : null;
    },
    setItem(key: string, value: string) {
      this[key] = String(value);
    },
  };
}

const noEvents = { addEventListener() {}, removeEventListener() {} };

let storage: StorageDouble;

beforeEach(() => {
  // Re-evaluate ./store per test so the atoms re-read the fresh engine
  // (persistentAtom snapshots storage at creation).
  vi.resetModules();
  storage = makeStorage();
  setPersistentEngine(storage as never, noEvents);
});

/** Fresh copies of the atoms bound to the current engine. */
const freshStore = () => import('./store');

describe('store ↔ inline-script codec round-trip (plain strings)', () => {
  it('reads raw strings the inline script persisted (no JSON quotes)', async () => {
    // The inline script does localStorage.setItem('ads:tool', 'cx') — raw.
    storage.setItem('ads:tool', 'cx');
    storage.setItem('ads:lang', 'r');
    const { $tool, $lang } = await freshStore();
    expect($tool.get()).toBe('cx');
    expect($lang.get()).toBe('r');
  });

  it('writes raw strings the inline script can read back', async () => {
    const { $tool, $lang } = await freshStore();
    $tool.set('cx');
    $lang.set('r');
    // Exactly what the inline script's localStorage.getItem must see:
    expect(storage.getItem('ads:tool')).toBe('cx');
    expect(storage.getItem('ads:lang')).toBe('r');
    // and NOT the JSON-encoded forms a custom codec would produce.
    expect(storage.getItem('ads:tool')).not.toBe('"cx"');
  });

  it('falls back to cc/py defaults when storage is empty', async () => {
    const { $tool, $lang } = await freshStore();
    expect($tool.get()).toBe('cc');
    expect($lang.get()).toBe('py');
  });

  it('getPrefs() sanitizes garbage values from other tabs', async () => {
    storage.setItem('ads:tool', 'vim');
    storage.setItem('ads:lang', 'julia');
    const { getPrefs } = await freshStore();
    expect(getPrefs()).toEqual({ tool: 'cc', lang: 'py' });
  });

  it('validates allowed values with the same guards the script uses', async () => {
    const { isTool, isLang } = await freshStore();
    expect(isTool('cc') && isTool('cx')).toBe(true);
    expect(isTool('"cc"')).toBe(false); // JSON-quoted = wrong codec
    expect(isLang('py') && isLang('r')).toBe(true);
    expect(isLang('R')).toBe(false);
  });
});
