import { describe, expect, it } from 'vitest';
import { ReadingClock } from './reading-clock';

const min = 60_000;

describe('ReadingClock', () => {
  it('counts time while someone is reading', () => {
    const clock = new ReadingClock(0);
    clock.active(1 * min);
    expect(clock.take(2 * min)).toBeCloseTo(2);
    expect(clock.take(2 * min)).toBe(0);
  });
  it('doesn’t count time the tab was hidden', () => {
    const clock = new ReadingClock(0);
    clock.pause(1 * min);
    clock.resume(61 * min);
    expect(clock.take(62 * min)).toBeCloseTo(2);
  });
  it('stops a while after the last page turn, so an open book on an empty chair doesn’t count', () => {
    const clock = new ReadingClock(0);
    expect(clock.take(120 * min)).toBeCloseTo(5);
    clock.active(120 * min);
    expect(clock.take(121 * min)).toBeCloseTo(1);
  });
  it('ignores a clock that moves backwards', () => {
    const clock = new ReadingClock(10 * min);
    expect(clock.take(5 * min)).toBe(0);
  });
});
