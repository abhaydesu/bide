import { afterEach, describe, expect, it, vi } from 'vitest';

/** Channels with the same name hear each other, but never themselves. */
class FakeChannel extends EventTarget {
  static all = new Set<FakeChannel>();
  constructor() { super(); FakeChannel.all.add(this); }
  postMessage(data: unknown) {
    for (const other of FakeChannel.all) if (other !== this) other.dispatchEvent(new MessageEvent('message', { data }));
  }
}
const tab = async () => {
  vi.resetModules();
  return import('./tabs');
};
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); FakeChannel.all.clear(); });

describe('telling other tabs', () => {
  it('reaches the others once for a burst of changes, and not itself', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    const [one, two] = [await tab(), await tab()];
    const [mine, theirs] = [vi.fn(), vi.fn()];
    one.onOtherTabs(mine);
    two.onOtherTabs(theirs);
    for (let i = 0; i < 5; i++) one.tellOtherTabs();
    await vi.runAllTimersAsync();
    expect(mine).not.toHaveBeenCalled();
    expect(theirs).toHaveBeenCalledOnce();
  });

  it('stops when asked', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('BroadcastChannel', FakeChannel);
    const [one, two] = [await tab(), await tab()];
    const heard = vi.fn();
    two.onOtherTabs(heard)();
    one.tellOtherTabs();
    await vi.runAllTimersAsync();
    expect(heard).not.toHaveBeenCalled();
  });

  it('does nothing in browsers without channels', async () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const { tellOtherTabs, onOtherTabs } = await tab();
    expect(() => { onOtherTabs(() => {})(); tellOtherTabs(); }).not.toThrow();
  });
});
