import { describe, expect, it } from 'vitest';
import type { ReadingLog } from './reading-log';
import { bookTimes, busiestHours, comparedWithBefore, finishedAt, finishedIn, lastWeek, minutesLeft, shortNumber, timeSpent, wordsPerMinute, yearStats } from './stats';
import type { BookMetadata, Highlight } from './storage';

const now = new Date(2026, 2, 12, 15); // Thursday 12 March
const book = (over: Partial<BookMetadata>): BookMetadata => ({ id: 'a', name: 'a.epub', type: 'epub', size: 1, addedAt: new Date(2026, 0, 2).getTime(), ...over });
const day = (books: ReadingLog[string]['books'], hours = {}) => ({ hours, books });

describe('the last week', () => {
  const week = lastWeek({ '2026-03-12': 20, '2026-03-10': 40, '2026-03-06': 10, '2026-03-05': 30, '2026-02-27': 60, '2026-02-26': 500 }, now);
  it('has the seven days up to today', () => {
    expect(week.days.map(d => d.minutes)).toEqual([10, 0, 0, 0, 40, 0, 20]);
    expect(week.days.at(-1)).toMatchObject({ key: '2026-03-12', today: true });
    expect(week.minutes).toBe(70);
  });
  it('knows the seven days before those', () => expect(week.before).toBe(90));
});

describe('when a book was finished', () => {
  it('uses the day it was finished, and the last sign of it for older books', () => {
    expect(finishedAt(book({ finishedAt: 5, lastRead: 9 }))).toBe(5);
    expect(finishedAt(book({ lastRead: 9, changedAt: 12 }))).toBe(9);
    expect(finishedAt(book({ changedAt: 12 }))).toBe(12);
  });
  it('counts only books finished in that year', () => {
    const books = [
      book({ id: 'a', status: 'finished', finishedAt: new Date(2026, 1, 1).getTime() }),
      book({ id: 'b', status: 'finished', finishedAt: new Date(2025, 11, 31, 23).getTime() }),
      book({ id: 'c', status: 'reading', lastRead: new Date(2026, 1, 1).getTime() }),
    ];
    expect(finishedIn(books, 2026).map(b => b.id)).toEqual(['a']);
    expect(finishedIn(books, 2025).map(b => b.id)).toEqual(['b']);
  });
});

describe('a year in numbers', () => {
  const activity = { '2026-01-05': 30, '2026-02-01': 90, '2025-12-31': 60 };
  const log: ReadingLog = {
    '2026-02-01': day({ a: { minutes: 90, words: 20_000 } }),
    '2025-12-31': day({ a: { minutes: 60, words: 9000 } }),
  };
  const marks = [{ created_at: '2026-02-01T12:00:00Z', note: 'yes' }, { created_at: '2026-02-02T12:00:00Z' }, { created_at: '2025-06-02T12:00:00Z' }] as Highlight[];
  it('adds up that year only', () => {
    expect(yearStats({ activity, log, books: [], highlights: marks }, 2026)).toMatchObject({
      minutes: 120, daysRead: 2, words: 20_000, finished: 0, highlights: 2, notes: 1, perDay: 60, best: { key: '2026-02-01', minutes: 90 },
    });
  });
  it('has no best day in a year without reading', () => {
    expect(yearStats({ activity, log, books: [], highlights: [] }, 2024)).toMatchObject({ minutes: 0, perDay: 0, best: null });
  });
});

describe('reading speed', () => {
  it('waits until there’s enough to go on', () => {
    expect(wordsPerMinute({ '2026-03-01': day({ a: { minutes: 6, words: 1500 } }) })).toBeNull();
    expect(wordsPerMinute({ '2026-03-01': day({ a: { minutes: 20, words: 5000 } }) })).toBe(250);
  });
  it('leaves out time in books whose words can’t be counted, like scans', () => {
    expect(wordsPerMinute({ '2026-03-01': day({ a: { minutes: 20, words: 5000 }, scan: { minutes: 300, words: 0 } }) })).toBe(250);
  });
  it('can look at one book', () => {
    const log = { '2026-03-01': day({ a: { minutes: 20, words: 5000 }, b: { minutes: 20, words: 2000 } }) };
    expect(wordsPerMinute(log, 'b')).toBe(100);
  });
});

describe('time left in a book', () => {
  const log = { '2026-03-01': day({ a: { minutes: 20, words: 5000 }, b: { minutes: 20, words: 2000 } }) };
  it('goes by how fast this book is going, or else reading in general', () => {
    expect(minutesLeft(book({ id: 'b', words: 40_000, progress: 50 }), log)).toBe(200);
    expect(minutesLeft(book({ id: 'new', words: 35_000, progress: 0 }), log)).toBe(200);
  });
  it('says nothing it doesn’t know', () => {
    expect(minutesLeft(book({ words: 0, progress: 50 }), log)).toBeNull();
    expect(minutesLeft(book({ progress: 50 }), log)).toBeNull();
    expect(minutesLeft(book({ words: 40_000, progress: 50 }), {})).toBeNull();
    expect(minutesLeft(book({ words: 40_000, progress: 100 }), log)).toBeNull();
  });
});

describe('when and what', () => {
  const log: ReadingLog = {
    '2026-03-01': day({ a: { minutes: 20, words: 1 }, gone: { minutes: 99, words: 1 } }, { 22: 15, 7: 5 }),
    '2026-03-02': day({ b: { minutes: 50, words: 1 }, a: { minutes: 5, words: 1 } }, { 22: 55 }),
    '2025-03-02': day({ b: { minutes: 500, words: 1 } }, { 3: 500 }),
  };
  it('adds up each hour of the day, and says when most of it happens', () => {
    const hours = busiestHours(log, 2026);
    expect(hours.byHour).toHaveLength(24);
    expect(hours.byHour[22]).toBe(70);
    expect(hours.byHour[3]).toBe(0);
    expect(hours.when).toBe('in the evening');
    expect(busiestHours({}, 2026).when).toBeNull();
  });
  it('lists books by time spent, leaving out ones that were deleted', () => {
    const books = [book({ id: 'a' }), book({ id: 'b' }), book({ id: 'c' })];
    expect(bookTimes(log, books, 2026).map(b => [b.book.id, b.minutes])).toEqual([['b', 50], ['a', 25]]);
  });
});

describe('big numbers', () => {
  it.each([[0, '0'], [842.6, '843'], [9_940, '9,940'], [12_440, '12.4k'], [128_600, '129k'], [1_240_000, '1.2m']])('%d is %s', (n, s) => {
    expect(shortNumber(n)).toBe(s);
  });
});

describe('time in words', () => {
  it.each([[0, '0 min'], [0.2, '1 min'], [45.4, '45 min'], [59.7, '1 h'], [331, '5 h 31 min']])('%d is %s', (n, words) => {
    expect(timeSpent(n)).toBe(words);
  });
  it('compares a week with the one before, when there’s something to compare', () => {
    expect(comparedWithBefore({ minutes: 90, before: 30 })).toBe('up 1 h');
    expect(comparedWithBefore({ minutes: 30, before: 90 })).toBe('down 1 h');
    expect(comparedWithBefore({ minutes: 30, before: 32 })).toBe('about the same as before');
    expect(comparedWithBefore({ minutes: 30, before: 0 })).toBe('');
    expect(comparedWithBefore({ minutes: 0, before: 30 })).toBe('');
  });
});
