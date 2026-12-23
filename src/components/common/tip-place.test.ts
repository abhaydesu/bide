import { describe, expect, it } from 'vitest';
import { placeTip } from './tip-place';

const view = { width: 1000, height: 700 };
const tip = { width: 80, height: 30 };
const button = (left: number, top: number) => ({ left, top, width: 40, height: 40 });

describe('placeTip', () => {
  it('sits centered above what it names', () => {
    expect(placeTip(button(500, 400), tip, view)).toEqual({ left: 480, top: 362 });
  });

  it('goes below when there’s no room above', () => {
    expect(placeTip(button(500, 10), tip, view)).toEqual({ left: 480, top: 58 });
  });

  it('stays inside the window at either side', () => {
    expect(placeTip(button(4, 400), tip, view).left).toBe(8);
    expect(placeTip(button(956, 400), tip, view).left).toBe(912);
  });
});
