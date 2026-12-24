import { useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from '../common/icons';
import { describeBook, openLabel, timeAgo } from '../../lib/books';
import type { ReadingLog } from '../../lib/reading-log';
import { readingTime } from '../../lib/reading-year';
import { arrange } from '../../lib/shelf';
import { finishedIn, minutesLeft } from '../../lib/stats';
import type { BookMetadata, Highlight } from '../../lib/storage';
import type { Light } from '../landing/LivingPainting';
import { BookMenu, type BookActions } from './BookMenu';
import { Cover } from './Cover';
import { KeptLine } from './KeptLine';
import { Lately } from './Lately';
import { OtherBooks } from './OtherBooks';
import { Year } from './Year';

function greeting(hour: number) {
  if (hour < 5) return 'Still up?';
  if (hour < 12) return 'Good morning.';
  return hour < 18 ? 'Good afternoon.' : 'Good evening.';
}

/** Night belongs to the dark theme. On a white page the field is always lit. */
function lightAt(hour: number, dark: boolean): Light {
  if (dark) return 'night';
  return hour >= 17 && hour < 21 ? 'evening' : 'day';
}

interface Props {
  books: BookMetadata[];
  highlights: Highlight[];
  activity: Record<string, number>;
  log: ReadingLog;
  actions: BookActions;
  dark: boolean;
  /** What can't wait, above everything. */
  alerts: ReactNode;
  /** What can, below the books. */
  notices: ReactNode;
  onShowBooks: () => void;
}

/** The first thing you see: the book you're in beside how the reading is going, then every other book, then the year and the rest. */
export function Overview({ books, highlights, activity, log, actions, dark, alerts, notices, onShowBooks }: Props) {
  const year = useRef<HTMLElement>(null);
  const showYear = () => year.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const hour = new Date().getHours();
  const reading = arrange(books, { status: 'reading' });
  const waiting = arrange(books, { status: 'want-to-read' });
  const current = reading[0] ?? waiting[0] ?? arrange(books, {})[0];
  const others = books.filter(b => b !== current);

  const { title, author } = describeBook(current);
  const started = reading.length > 0;
  const progress = Math.round(current.progress ?? 0);
  const left = started ? minutesLeft(current, log) : null;
  const line = started ? 'Here’s where you left off.' : waiting.length ? 'Here’s one you’ve been meaning to read.' : 'Ready to read something again?';

  return (
    <>
      {alerts}
      <div className="lib-top">
        <section className="lib-now" aria-label="Current book">
          <Link to={`/read/${current.id}`} aria-label={openLabel(current)} className="lib-now-cover"><Cover book={current} /></Link>
          <div className="lib-now-info">
            <p>{greeting(hour)} {line}</p>
            <h1>{title}</h1>
            {author && <p className="lib-now-author">{author}</p>}
          </div>
          <div className="lib-now-go">
            {started && (
              <div className="lib-now-progress">
                <div className="l-goal"><span style={{ width: `${progress}%` }} /></div>
                <p>
                  {progress}%
                  {current.currentPage !== undefined && current.totalPages ? `, page ${current.currentPage} of ${current.totalPages}` : ''}
                  {current.lastRead ? `. Last read ${timeAgo(current.lastRead)}` : ''}
                </p>
                {left !== null && <p>About {readingTime(left)} left at your pace</p>}
              </div>
            )}
            <div className="lib-now-actions">
              <Link to={`/read/${current.id}`} className="l-btn"><BookOpen size={19} />{started ? 'Keep reading' : 'Start reading'}</Link>
              <BookMenu book={current} actions={actions} />
            </div>
          </div>
        </section>
        <Lately activity={activity} log={log} finishedHere={finishedIn(books, new Date().getFullYear()).length} onShowYear={showYear} />
      </div>

      {others.length > 0 && <OtherBooks books={others} actions={actions} onShowAll={onShowBooks} />}
      {notices}
      <Year ref={year} books={books} highlights={highlights} activity={activity} log={log} />
      <KeptLine books={books} highlights={highlights} light={lightAt(hour, dark)} />
    </>
  );
}
