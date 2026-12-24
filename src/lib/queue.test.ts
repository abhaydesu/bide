import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQueue } from './queue';

const later = () => new Promise(resolve => setTimeout(resolve, 1));

/** What browsers do between tabs: one holder of a name at a time. */
function shareLocks() {
  const held = new Map<string, Promise<unknown>>();
  vi.stubGlobal('navigator', {
    locks: {
      request: (name: string, task: () => Promise<unknown>) => {
        const turn = (held.get(name) ?? Promise.resolve()).then(task, task);
        held.set(name, turn.catch(() => {}));
        return turn;
      },
    },
  });
}
afterEach(() => vi.unstubAllGlobals());

/** Reads a number, waits as storage does, and writes it back one higher. */
function counter() {
  let value = 0;
  return { add: async () => { const now = value; await later(); value = now + 1; }, get value() { return value; } };
}

describe('changing things in order', () => {
  it('keeps changes in one tab from undoing each other, with or without locks', async () => {
    const queue = createQueue('bide-test');
    const count = counter();
    await Promise.all(Array.from({ length: 20 }, () => queue(count.add)));
    expect(count.value).toBe(20);
  });

  it('keeps changes in two tabs from undoing each other', async () => {
    shareLocks();
    const [one, two] = [createQueue('bide-test'), createQueue('bide-test')];
    const count = counter();
    await Promise.all(Array.from({ length: 20 }, (_, i) => (i % 2 ? one : two)(count.add)));
    expect(count.value).toBe(20);
  });

  it('carries on after one of them fails, and says which', async () => {
    shareLocks();
    const queue = createQueue('bide-test');
    const failing = queue(async () => { throw new Error('full'); });
    const next = queue(async () => 'fine');
    await expect(failing).rejects.toThrow('full');
    await expect(next).resolves.toBe('fine');
  });
});
