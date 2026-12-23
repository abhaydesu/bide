import { beforeEach, vi } from 'vitest';

/** An in-memory stand-in for IndexedDB that, like the real one, copies values and answers a little later. */
const { devices } = vi.hoisted(() => ({ devices: { all: new Map<string, Map<string, unknown>>(), current: 'a' } }));
const { storeOf } = vi.hoisted(() => ({
  storeOf: (d: { all: Map<string, Map<string, unknown>>; current: string }) => {
    if (!d.all.has(d.current)) d.all.set(d.current, new Map());
    return d.all.get(d.current)!;
  },
}));

/** Switches to another device's storage, for testing sync. Every test starts on "a". */
export const switchDevice = (name: string) => { devices.current = name; };

vi.mock('localforage', () => {
  const later = () => new Promise(resolve => setTimeout(resolve, 0));
  // jsdom's files can't be cloned, and never change anyway. Folders are stored by reference.
  const isFolder = (value: unknown) => (value as { kind?: string } | null)?.kind === 'directory';
  const copy = (value: unknown) => (value instanceof Blob || isFolder(value) ? value : structuredClone(value));
  return {
    default: {
      getItem: async (key: string) => { await later(); return copy(storeOf(devices).get(key)) ?? null; },
      setItem: async (key: string, value: unknown) => { await later(); storeOf(devices).set(key, copy(value)); return value; },
      removeItem: async (key: string) => { await later(); storeOf(devices).delete(key); },
      keys: async () => { await later(); return [...storeOf(devices).keys()]; },
    },
  };
});

beforeEach(() => {
  devices.all.clear();
  devices.current = 'a';
  localStorage.clear();
});
