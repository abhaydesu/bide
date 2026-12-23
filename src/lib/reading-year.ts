import { plural } from './books';
import type { Highlight } from './storage';

/** Minutes read on each day, by local date ("2026-03-01"). */
export type Activity = Record<string, number>;

const DAY = 86_400_000;
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// Counting in UTC keeps days the same length when clocks change.
const dayNumber = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
};

export interface YearDay {
  key: string;
  date: Date;
  minutes: number;
  today: boolean;
  future: boolean;
}

export function yearOf(activity: Activity, year: number, now = new Date()) {
  const today = dayKey(now);
  const days: YearDay[] = [];
  for (const date = new Date(year, 0, 1, 12); date.getFullYear() === year; date.setDate(date.getDate() + 1)) {
    const key = dayKey(date);
    days.push({ key, date: new Date(date), minutes: activity[key] ?? 0, today: key === today, future: key > today });
  }
  const read = days.filter(d => d.minutes > 0);
  return { days, daysRead: read.length, minutes: read.reduce((sum, d) => sum + d.minutes, 0) };
}

export const readingTime = (minutes: number) =>
  (minutes < 60 ? `${Math.max(1, Math.round(minutes))} min` : plural(Math.round(minutes / 60), 'hour'));

export interface Runs {
  current: number;
  best: number;
}

/** Days in a row. A run is still going if it reached yesterday, since today isn't over. */
export function runs(activity: Activity, now = new Date()): Runs {
  const days = Object.keys(activity).filter(k => activity[k] > 0).map(dayNumber).sort((a, b) => a - b);
  let run = 0;
  let best = 0;
  days.forEach((d, i) => {
    run = i > 0 && d - days[i - 1] === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return { current: days.length && dayNumber(dayKey(now)) - days.at(-1)! <= 1 ? run : 0, best };
}

export function describeRun({ current, best }: Runs): string {
  if (current > 1) return `${plural(current, 'day')} in a row${current === best ? ', your longest yet.' : `. Your longest is ${best}.`}`;
  return best > 1 ? `Your longest run is ${plural(best, 'day')}.` : '';
}

/** The run as one number. A run that's over shows the best one instead of a zero. */
export function runFigure({ current, best }: Runs): { value: number; label: string } {
  if (!current && best > 1) return { value: best, label: 'days, your longest run' };
  return { value: current, label: current === 1 ? 'day in a row' : 'days in a row' };
}

const short = (n: number) => n.toFixed(1).replace('.0', '');

/** What it takes to finish the year's goal. */
export function pace(goal: number, finished: number, now = new Date()): string {
  const left = goal - finished;
  if (left < 0) return `That’s ${-left} more than you planned.`;
  if (left === 0) return 'You did it. Anything else is a bonus.';
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const end = new Date(now.getFullYear() + 1, 0, 1).getTime();
  const daysLeft = Math.max(1, Math.ceil((end - now.getTime()) / DAY));
  if (daysLeft < 45) return `${left} to go, with ${plural(daysLeft, 'day')} left this year.`;
  const monthly = left / (daysLeft / 30.4);
  const rate = monthly > 4 ? `${short(left / (daysLeft / 7))} a week` : `${short(monthly)} a month`;
  const onPace = finished >= (goal * (now.getTime() - start)) / (end - start);
  return `${onPace ? 'On pace. ' : ''}About ${rate} gets you there.`;
}

/** A highlight worth meeting again, the same one all day. "step" moves on to others. */
export function lineOfTheDay(highlights: Highlight[], now = new Date(), step = 0): Highlight | null {
  const good = highlights.filter(h => h.text.length >= 32 && h.text.length <= 280);
  if (!good.length) return null;
  return good[(dayNumber(dayKey(now)) + step) % good.length];
}
