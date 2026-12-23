import { describe, expect, it } from 'vitest';
import { addReading, mergeLogs, type ReadingLog } from './reading-log';

const at = (hour: number, day = 5) => new Date(2026, 2, day, hour, 30);

describe('the reading log', () => {
  it('adds up time and words by day, hour and book', () => {
    let log: ReadingLog = {};
    log = addReading(log, { bookId: 'a', minutes: 10, words: 2000, at: at(9) });
    log = addReading(log, { bookId: 'a', minutes: 5, words: 1000, at: at(9) });
    log = addReading(log, { bookId: 'b', minutes: 20, words: 0, at: at(22) });
    log = addReading(log, { bookId: 'b', minutes: 1, words: 100, at: at(0, 6) });
    expect(log).toEqual({
      '2026-03-05': { hours: { 9: 15, 22: 20 }, books: { a: { minutes: 15, words: 3000 }, b: { minutes: 20, words: 0 } } },
      '2026-03-06': { hours: { 0: 1 }, books: { b: { minutes: 1, words: 100 } } },
    });
  });

  it('merges another device’s copy without counting anything twice', () => {
    const mine = addReading({}, { bookId: 'a', minutes: 10, words: 2000, at: at(9) });
    const theirs = addReading(addReading({}, { bookId: 'x', minutes: 12, words: 1500, at: at(9) }), { bookId: 'c', minutes: 3, words: 10, at: at(8, 7) });
    const once = mergeLogs(mine, theirs, id => (id === 'x' ? 'a' : id));
    expect(once).toEqual({
      '2026-03-05': { hours: { 9: 12 }, books: { a: { minutes: 12, words: 2000 } } },
      '2026-03-07': { hours: { 8: 3 }, books: { c: { minutes: 3, words: 10 } } },
    });
    expect(mergeLogs(once, theirs, id => (id === 'x' ? 'a' : id))).toEqual(once);
  });

  it('leaves the copies it was given alone', () => {
    const mine = addReading({}, { bookId: 'a', minutes: 10, words: 1, at: at(9) });
    const before = structuredClone(mine);
    addReading(mine, { bookId: 'a', minutes: 1, words: 1, at: at(9) });
    mergeLogs(mine, addReading({}, { bookId: 'a', minutes: 99, words: 9, at: at(9) }), id => id);
    expect(mine).toEqual(before);
  });
});
