import { describe, expect, it } from 'vitest';
import { describeRun, lineOfTheDay, pace, runFigure, runs, yearOf } from './reading-year';
import type { Highlight } from './storage';

const on = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);

describe('yearOf', () => {
  it('has every day of the year, with how long you read', () => {
    const year = yearOf({ '2026-01-02': 30, '2026-03-01': 45, '2025-12-31': 99 }, 2026, on(2026, 3, 2));
    expect(year.days).toHaveLength(365);
    expect(year.days[1]).toMatchObject({ key: '2026-01-02', minutes: 30, future: false });
    expect(year.days[60]).toMatchObject({ key: '2026-03-02', today: true, future: false });
    expect(year.days[61].future).toBe(true);
    expect([year.daysRead, year.minutes]).toEqual([2, 75]);
  });
  it('knows leap years', () => expect(yearOf({}, 2028, on(2028, 1, 1)).days).toHaveLength(366));
});

describe('runs', () => {
  it('counts a run that reached yesterday as still going', () => {
    expect(runs({ '2026-03-28': 5, '2026-03-29': 5, '2026-03-30': 5 }, on(2026, 3, 31))).toEqual({ current: 3, best: 3 });
  });
  it('ends a run after a missed day and remembers the longest', () => {
    expect(runs({ '2026-01-01': 5, '2026-01-02': 5, '2026-02-01': 5 }, on(2026, 2, 3))).toEqual({ current: 0, best: 2 });
  });
  it('ignores days with no reading on them', () => {
    expect(runs({ '2026-01-01': 0 }, on(2026, 1, 1))).toEqual({ current: 0, best: 0 });
  });
  it('is put into words without scolding anyone', () => {
    expect(describeRun({ current: 5, best: 5 })).toBe('5 days in a row, your longest yet.');
    expect(describeRun({ current: 2, best: 9 })).toBe('2 days in a row. Your longest is 9.');
    expect(describeRun({ current: 0, best: 9 })).toBe('Your longest run is 9 days.');
    expect(describeRun({ current: 0, best: 0 })).toBe('');
  });
  it('fits in one figure, and looks back fondly once it’s over', () => {
    expect(runFigure({ current: 5, best: 9 })).toEqual({ value: 5, label: 'days in a row' });
    expect(runFigure({ current: 1, best: 1 })).toEqual({ value: 1, label: 'day in a row' });
    expect(runFigure({ current: 0, best: 9 })).toEqual({ value: 9, label: 'days, your longest run' });
    expect(runFigure({ current: 0, best: 0 })).toEqual({ value: 0, label: 'days in a row' });
  });
});

describe('pace', () => {
  it('says what it takes to get there', () => {
    expect(pace(12, 6, on(2026, 7, 2))).toBe('On pace. About 1 a month gets you there.');
    expect(pace(12, 1, on(2026, 7, 2))).toBe('About 1.8 a month gets you there.');
  });
  it('counts days near the end of the year', () => {
    expect(pace(12, 10, on(2026, 12, 23))).toBe('2 to go, with 9 days left this year.');
  });
  it('celebrates', () => {
    expect(pace(12, 12, on(2026, 7, 2))).toBe('You did it. Anything else is a bonus.');
    expect(pace(12, 14, on(2026, 7, 2))).toBe('That’s 2 more than you planned.');
  });
});

describe('lineOfTheDay', () => {
  const h = (id: string, text: string) => ({ id, text }) as Highlight;
  const lines = [h('a', 'A line that is long enough to stand by itself.'), h('b', 'quay'), h('c', 'Another line that is long enough to stand alone.'), h('d', 'x'.repeat(600))];

  it('stays the same all day and moves on tomorrow', () => {
    const today = lineOfTheDay(lines, on(2026, 3, 1));
    expect(lineOfTheDay(lines, new Date(2026, 2, 1, 23))).toBe(today);
    expect(lineOfTheDay(lines, on(2026, 3, 2))).not.toBe(today);
  });
  it('skips single words and whole pages', () => {
    for (let d = 1; d < 9; d++) expect(['a', 'c']).toContain(lineOfTheDay(lines, on(2026, 3, d))!.id);
    expect(lineOfTheDay([h('b', 'quay')], on(2026, 3, 1))).toBeNull();
  });
  it('can offer another', () => {
    expect(lineOfTheDay(lines, on(2026, 3, 1), 1)).not.toBe(lineOfTheDay(lines, on(2026, 3, 1)));
  });
});
