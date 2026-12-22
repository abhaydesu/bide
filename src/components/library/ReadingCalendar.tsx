import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { plural } from '../../lib/books';

const key = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const toDate = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const DAY = 86_400_000;

function streaks(activity: Record<string, number>) {
  const days = Object.keys(activity).filter(d => activity[d] > 0).sort();
  let run = 0;
  let best = 0;
  let bestEnd = '';
  days.forEach((d, i) => {
    // Rounding absorbs the hour that clocks changing can add or remove.
    run = i > 0 && Math.round((toDate(d).getTime() - toDate(days[i - 1]).getTime()) / DAY) === 1 ? run + 1 : 1;
    if (run > best) [best, bestEnd] = [run, d];
  });
  const last = days.at(-1);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const alive = last && Math.round((today.getTime() - toDate(last).getTime()) / DAY) <= 1;
  return { current: alive ? run : 0, best, bestEnd };
}

/** One month at a time, with the days you read marked. */
export function ReadingCalendar({ activity }: { activity: Record<string, number> }) {
  const now = new Date();
  const [shown, setShown] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const { current, best, bestEnd } = useMemo(() => streaks(activity), [activity]);

  const first = new Date(shown.y, shown.m, 1);
  const count = new Date(shown.y, shown.m + 1, 0).getDate();
  const days = Array.from({ length: count }, (_, i) => key(shown.y, shown.m, i + 1));
  const read = days.filter(d => activity[d] > 0).length;
  const today = key(now.getFullYear(), now.getMonth(), now.getDate());
  const isNow = shown.y === now.getFullYear() && shown.m === now.getMonth();
  const month = first.toLocaleDateString(undefined, { month: 'long', year: shown.y === now.getFullYear() ? undefined : 'numeric' });
  const move = (by: number) => {
    const d = new Date(shown.y, shown.m + by, 1);
    setShown({ y: d.getFullYear(), m: d.getMonth() });
  };

  let summary = 'Open a book and today gets its first mark.';
  if (current > 1) summary = `${plural(current, 'day')} in a row${current === best ? ', your longest yet.' : `. Your longest is ${best}.`}`;
  else if (best > 1) summary = `Your longest run is ${plural(best, 'day')}, up to ${toDate(bestEnd).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.`;
  else if (best === 1) summary = 'Read again tomorrow to start a run.';

  return (
    <article className="l-panel l-panel-days">
      <h2>Days you read</h2>
      <p>{summary}</p>
      <div className="l-days">
        <div className="lib-month">
          <strong aria-live="polite">{month}</strong>
          <span>{plural(read, 'day')}</span>
          <button type="button" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={18} strokeWidth={1.75} /></button>
          <button type="button" aria-label="Next month" disabled={isNow} onClick={() => move(1)}><ChevronRight size={18} strokeWidth={1.75} /></button>
        </div>
        <div className="l-days-grid">
          {days.map((d, i) => (
            <span
              key={d}
              data-read={activity[d] > 0 || undefined}
              data-today={d === today || undefined}
              title={activity[d] > 0 ? `Read for ${Math.max(1, Math.round(activity[d]))} min` : undefined}
              style={i === 0 ? { gridColumnStart: first.getDay() + 1 } : undefined}
            >
              {i + 1}
            </span>
          ))}
        </div>
      </div>
    </article>
  );
}
