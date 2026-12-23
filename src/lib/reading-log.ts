import { dayKey } from './reading-year';

export interface Reading {
  minutes: number;
  words: number;
}

/** What was read in a day: minutes in each hour, and time and words in each book. */
interface DayLog {
  hours: Record<string, number>;
  books: Record<string, Reading>;
}

/** By local date ("2026-03-01"). */
export type ReadingLog = Record<string, DayLog>;

export function addReading(log: ReadingLog, { bookId, minutes, words, at }: Reading & { bookId: string; at: Date }): ReadingLog {
  const key = dayKey(at);
  const { hours, books } = log[key] ?? { hours: {}, books: {} };
  const hour = at.getHours();
  const before = books[bookId] ?? { minutes: 0, words: 0 };
  return {
    ...log,
    [key]: {
      hours: { ...hours, [hour]: (hours[hour] ?? 0) + minutes },
      books: { ...books, [bookId]: { minutes: before.minutes + minutes, words: (before.words || 0) + words } },
    },
  };
}

/** Two devices can't tell how much of a day they share, so this keeps the larger of each count rather than adding them. */
export function mergeLogs(mine: ReadingLog, theirs: ReadingLog, bookId: (id: string) => string): ReadingLog {
  const merged = structuredClone(mine);
  for (const [day, { hours, books }] of Object.entries(theirs)) {
    const to = (merged[day] ??= { hours: {}, books: {} });
    for (const [hour, minutes] of Object.entries(hours)) to.hours[hour] = Math.max(to.hours[hour] ?? 0, minutes);
    for (const [id, { minutes, words }] of Object.entries(books)) {
      const before = to.books[bookId(id)] ?? { minutes: 0, words: 0 };
      to.books[bookId(id)] = { minutes: Math.max(before.minutes, minutes), words: Math.max(before.words, words) };
    }
  }
  return merged;
}
