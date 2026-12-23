import { useMemo, useState, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { describeBook, plural } from '../../lib/books';
import type { ReadingLog } from '../../lib/reading-log';
import { readingTime, runs, type Activity } from '../../lib/reading-year';
import { bookTimes, busiestHours, shortNumber, timeSpent, wordsPerMinute, yearStats } from '../../lib/stats';
import type { BookMetadata, Highlight } from '../../lib/storage';
import { Award, BookCheck, Calendar, ChevronLeft, ChevronRight, Clock, Flame, Gauge, Pen, Quill, Sun, type Icon } from '../common/icons';
import { IconButton } from '../common/IconButton';
import { Bars } from './Bars';
import { Cover } from './Cover';
import { Meadow } from './Meadow';
import './year.css';

/** Words on a page of an ordinary paperback. */
const WORDS_A_PAGE = 275;
const MOST_BOOKS = 4;

const hourName = (hour: number) => new Date(2026, 0, 1, hour).toLocaleTimeString(undefined, { hour: 'numeric' });

function Figure({ icon: Icon, value, unit, children }: { icon: Icon; value: ReactNode; unit?: string; children?: ReactNode }) {
  return (
    <li>
      <Icon size={24} />
      <p><strong>{value}</strong> {unit}</p>
      {children && <p>{children}</p>}
    </li>
  );
}

interface Props {
  books: BookMetadata[];
  highlights: Highlight[];
  activity: Activity;
  log: ReadingLog;
  ref?: Ref<HTMLElement>;
}

/** A year of reading: every day as a meadow, what it adds up to, when it happens and which books it went into. */
export function Year({ books, highlights, activity, log, ref }: Props) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const now = year === thisYear;
  const first = useMemo(() => Math.min(thisYear, ...Object.keys(activity).filter(k => activity[k] > 0).map(k => Number(k.slice(0, 4)))), [activity, thisYear]);

  const run = useMemo(() => runs(activity), [activity]);
  const stats = useMemo(() => yearStats({ activity, log, books, highlights }, year), [activity, log, books, highlights, year]);
  const hours = useMemo(() => busiestHours(log, year), [log, year]);
  const times = useMemo(() => bookTimes(log, books, year).slice(0, MOST_BOOKS), [log, books, year]);
  const speed = wordsPerMinute(log);

  const soFar = stats.days.filter(d => !d.future).length;
  const inHours = stats.minutes >= 90;
  const summary = stats.daysRead ? `You read on ${plural(stats.daysRead, 'day')} in ${year}, for ${readingTime(stats.minutes)} in all.` : now ? 'Every day you read, something will grow here.' : 'No reading that year.';

  return (
    <section ref={ref} className="yr" aria-labelledby="yr">
      <header>
        <h2 id="yr">{now ? 'This year' : year}</h2>
        {first < thisYear && (
          <span>
            <IconButton label="Year before" icon={ChevronLeft} disabled={year <= first} onClick={() => setYear(y => y - 1)} />
            <IconButton label="Year after" icon={ChevronRight} disabled={now} onClick={() => setYear(y => y + 1)} />
          </span>
        )}
      </header>
      <div className="yr-meadow">
        <Meadow days={stats.days} label={summary} />
        {!stats.daysRead && <p>{summary}</p>}
      </div>

      {stats.daysRead > 0 && (
        <ul className="yr-figures">
          <Figure icon={Clock} value={inHours ? Math.round(stats.minutes / 60) : Math.ceil(stats.minutes)} unit={inHours ? 'hours' : 'min'}>
            {soFar > 13 && `About ${timeSpent(stats.minutes / (soFar / 7))} a week`}
          </Figure>
          {stats.words > 0 && (
            <Figure icon={Quill} value={shortNumber(stats.words)} unit="words">
              {stats.words >= WORDS_A_PAGE * 2 && `Like ${shortNumber(stats.words / WORDS_A_PAGE)} pages of a paperback`}
            </Figure>
          )}
          <Figure icon={Calendar} value={stats.daysRead} unit={stats.daysRead === 1 ? 'day' : 'days'}>With a book, out of {soFar}</Figure>
          {!now && <Figure icon={BookCheck} value={stats.finished} unit={stats.finished === 1 ? 'book finished' : 'books finished'} />}
          {now && speed && <Figure icon={Gauge} value={speed} unit="words a minute">Your reading speed</Figure>}
          {stats.daysRead > 1 && <Figure icon={Sun} value={Math.round(stats.perDay)} unit="min a day">On the days you read</Figure>}
          {stats.daysRead > 1 && stats.best && (
            <Figure icon={Award} value={timeSpent(stats.best.minutes)}>Your best day, {stats.best.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</Figure>
          )}
          {now && run.best > 1 && <Figure icon={Flame} value={run.best} unit="days in a row">{run.current === run.best ? 'Your longest run, still going' : 'Your longest run'}</Figure>}
          {stats.highlights > 0 && (
            <Figure icon={Pen} value={stats.highlights} unit={stats.highlights === 1 ? 'highlight' : 'highlights'}>{stats.notes > 0 && `${stats.notes} with a note`}</Figure>
          )}
        </ul>
      )}
      {now && stats.daysRead > 0 && !stats.words && <p className="yr-soon">Words, reading speed and time of day count from the next time you read.</p>}

      {hours.when && (
        <div className="yr-more">
          <div>
            <h3>You mostly read {hours.when}</h3>
            <Bars
              thin
              label="Time read in each hour of the day"
              bars={hours.byHour.map((minutes, hour) => ({
                key: String(hour),
                minutes,
                name: `${hourName(hour)} to ${hourName((hour + 1) % 24)}`,
                label: hour % 6 === 0 ? hourName(hour) : '',
              }))}
            />
          </div>
          {times.length > 0 && (
            <div>
              <h3>Where the time went</h3>
              <ol>
                {times.map(({ book, minutes }) => (
                  <li key={book.id}>
                    <Link to={`/read/${book.id}`}>
                      <Cover book={book} />
                      <span>{describeBook(book).title}</span>
                      <span>{timeSpent(minutes)}</span>
                      <i style={{ width: `${(minutes / times[0].minutes) * 100}%` }} />
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
