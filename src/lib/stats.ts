import type { Reading, ReadingLog } from './reading-log';
import { dayKey, yearOf, type Activity, type YearDay } from './reading-year';
import type { BookMetadata, Highlight } from './storage';

const inYear = (log: ReadingLog, year: number) => Object.entries(log).filter(([day]) => day.startsWith(`${year}-`)).map(([, d]) => d);
const sum = (numbers: number[]) => numbers.reduce((a, b) => a + (b || 0), 0);

/** The seven days up to today, and how long was spent in the seven before. */
export function lastWeek(activity: Activity, now = new Date()) {
  const ago = (n: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - n, 12);
  const on = (date: Date) => activity[dayKey(date)] ?? 0;
  const days: YearDay[] = [6, 5, 4, 3, 2, 1, 0].map(n => ({ key: dayKey(ago(n)), date: ago(n), minutes: on(ago(n)), today: n === 0, future: false }));
  return { days, minutes: sum(days.map(d => d.minutes)), before: sum([7, 8, 9, 10, 11, 12, 13].map(n => on(ago(n)))) };
}

/** Books finished before bide kept the date go by the last sign of them. */
export const finishedAt = (book: BookMetadata) => book.finishedAt ?? book.lastRead ?? book.changedAt ?? book.addedAt;
export const finishedIn = (books: BookMetadata[], year: number) =>
  books.filter(b => b.status === 'finished' && new Date(finishedAt(b)).getFullYear() === year);

export const wordsOn = (log: ReadingLog, day: string) => sum(Object.values(log[day]?.books ?? {}).map(b => b.words));

interface Library {
  activity: Activity;
  log: ReadingLog;
  books: BookMetadata[];
  highlights: Highlight[];
}

export function yearStats({ activity, log, books, highlights }: Library, year: number, now = new Date()) {
  const { days, daysRead, minutes } = yearOf(activity, year, now);
  const marks = highlights.filter(h => new Date(h.created_at).getFullYear() === year);
  const best = days.reduce<YearDay | null>((a, b) => (b.minutes > (a?.minutes ?? 0) ? b : a), null);
  return {
    days,
    daysRead,
    minutes,
    best,
    perDay: daysRead ? minutes / daysRead : 0,
    words: sum(inYear(log, year).flatMap(d => Object.values(d.books).map(b => b.words))),
    finished: finishedIn(books, year).length,
    highlights: marks.length,
    notes: marks.filter(h => h.note).length,
  };
}

/** Less than this and one slow page would throw it off. */
const ENOUGH_MINUTES = 10;

/** How fast someone reads, in one book or all of them. Null until there's enough to tell. */
export function wordsPerMinute(log: ReadingLog, bookId?: string): number | null {
  const total: Reading = { minutes: 0, words: 0 };
  for (const { books } of Object.values(log)) {
    for (const [id, { minutes, words }] of Object.entries(books)) {
      if (!words || (bookId && id !== bookId)) continue;
      total.minutes += minutes;
      total.words += words;
    }
  }
  return total.minutes < ENOUGH_MINUTES ? null : Math.round(total.words / total.minutes);
}

export function minutesLeft(book: BookMetadata, log: ReadingLog): number | null {
  const left = (book.words ?? 0) * (1 - (book.progress ?? 0) / 100);
  const speed = wordsPerMinute(log, book.id) ?? wordsPerMinute(log);
  return left > 0 && speed ? left / speed : null;
}

const PARTS = [
  { when: 'late at night', hours: [23, 0, 1, 2, 3, 4] },
  { when: 'in the morning', hours: [5, 6, 7, 8, 9, 10, 11] },
  { when: 'in the afternoon', hours: [12, 13, 14, 15, 16, 17] },
  { when: 'in the evening', hours: [18, 19, 20, 21, 22] },
];

export function busiestHours(log: ReadingLog, year: number) {
  const days = inYear(log, year);
  const byHour = Array.from({ length: 24 }, (_, hour) => sum(days.map(d => d.hours[hour] ?? 0)));
  const parts = PARTS.map(({ when, hours }) => ({ when, minutes: sum(hours.map(h => byHour[h])) })).sort((a, b) => b.minutes - a.minutes);
  return { byHour, when: parts[0].minutes > 0 ? parts[0].when : null };
}

/** The books most time went into, longest first. */
export function bookTimes(log: ReadingLog, books: BookMetadata[], year: number) {
  const days = inYear(log, year);
  return books
    .map(book => ({ book, minutes: sum(days.map(d => d.books[book.id]?.minutes ?? 0)) }))
    .filter(b => b.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

/** 45 min, 2 h, 5 h 31 min. A moment still counts as a minute. */
export function timeSpent(minutes: number): string {
  const total = minutes > 0 ? Math.max(1, Math.round(minutes)) : 0;
  if (total < 60) return `${total} min`;
  return total % 60 ? `${Math.floor(total / 60)} h ${total % 60} min` : `${total / 60} h`;
}

/** How the last seven days went beside the seven before. */
export function comparedWithBefore({ minutes, before }: { minutes: number; before: number }): string {
  if (!before || !minutes) return '';
  const more = Math.round(minutes) - Math.round(before);
  if (Math.abs(more) < 5) return 'about the same as before';
  return `${more > 0 ? 'up' : 'down'} ${timeSpent(Math.abs(more))}`;
}

/** 843, 9,940, 12.4k, 1.2m. */
export function shortNumber(n: number): string {
  if (n < 10_000) return Math.round(n).toLocaleString('en');
  const [value, unit] = n < 999_500 ? [n / 1000, 'k'] : [n / 1_000_000, 'm'];
  return `${value < 100 ? value.toFixed(1).replace(/\.0$/, '') : Math.round(value)}${unit}`;
}
