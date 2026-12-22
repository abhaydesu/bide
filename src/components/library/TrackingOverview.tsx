import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { describeBook, timeAgo } from '../../lib/books';
import type { BookMetadata } from '../../lib/storage';
import { IN_THE_LIBRARY } from '../landing/cast';
import { LivingPainting, type Light } from '../landing/LivingPainting';
import { POPPIES } from '../landing/paintings';
import { BookGrid } from './BookCard';
import { BookMenu, type BookActions } from './BookMenu';
import { Cover } from './Cover';
import { ReadingCalendar } from './ReadingCalendar';
import { ReadingGoal } from './ReadingGoal';

function greeting(hour: number) {
  if (hour < 5) return 'Still up?';
  if (hour < 12) return 'Good morning.';
  return hour < 18 ? 'Good afternoon.' : 'Good evening.';
}

function lightAt(hour: number, dark: boolean): Light {
  if (dark || hour < 5 || hour >= 21) return 'night';
  return hour >= 17 ? 'evening' : 'day';
}

interface Props {
  books: BookMetadata[];
  activity: Record<string, number>;
  actions: BookActions;
  dark: boolean;
  /** Reminders, shown under the current book. */
  notices: ReactNode;
  onShowBooks: () => void;
}

export function TrackingOverview({ books, activity, actions, dark, notices, onShowBooks }: Props) {
  const hour = new Date().getHours();
  const reading = books
    .filter(b => b.status === 'reading')
    .sort((a, b) => (b.lastRead ?? b.addedAt) - (a.lastRead ?? a.addedAt));
  const waiting = books.filter(b => (b.status ?? 'want-to-read') === 'want-to-read');
  const current = reading[0] ?? waiting[0] ?? books[0];
  const others = reading.slice(1, 5);
  const upNext = waiting.filter(b => b !== current).slice(0, 5);

  const { title, author } = describeBook(current);
  const started = reading.length > 0;
  const progress = Math.round(current.progress ?? 0);
  const line = started ? 'Here’s where you left off.' : waiting.length ? 'Here’s one you’ve been meaning to read.' : 'Ready to read something again?';

  return (
    <>
      <LivingPainting
        painting={POPPIES}
        people={IN_THE_LIBRARY}
        label="People reading in a field of poppies, after a painting by Claude Monet"
        focus={[0.5, 0.86]}
        light={lightAt(hour, dark)}
        className="lib-sky"
      />
      <section className="lib-now" data-others={others.length > 0 || undefined}>
        <Link to={`/read/${current.id}`} aria-label={`Open ${title}`} className="lib-now-cover"><Cover book={current} /></Link>
        <div className="lib-now-info">
          <p>{greeting(hour)} {line}</p>
          <h1>{title}</h1>
          {author && <p className="lib-now-author">{author}</p>}
          {started && (
            <div className="lib-now-progress">
              <div className="l-goal"><span style={{ width: `${progress}%` }} /></div>
              <p>
                {progress}%
                {current.currentPage !== undefined && current.totalPages ? `, page ${current.currentPage} of ${current.totalPages}` : ''}
                {current.lastRead ? `. Last read ${timeAgo(current.lastRead)}` : ''}
              </p>
            </div>
          )}
          <div className="lib-now-actions">
            <Link to={`/read/${current.id}`} className="l-btn">{started ? 'Keep reading' : 'Start reading'}</Link>
            <BookMenu book={current} actions={actions} />
          </div>
        </div>
        {others.length > 0 && (
          <div className="lib-others">
            <h2>Also open</h2>
            <ul>
              {others.map(b => {
                const d = describeBook(b);
                return (
                  <li key={b.id}>
                    <Link to={`/read/${b.id}`}>
                      <Cover book={b} />
                      <span><strong>{d.title}</strong>{Math.round(b.progress ?? 0)}% read</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {notices}

      <section aria-label="Your reading" className="l-panels lib-panels">
        <ReadingGoal finishedHere={books.filter(b => b.status === 'finished').length} />
        <ReadingCalendar activity={activity} />
      </section>

      {upNext.length > 0 && (
        <section className="lib-section">
          <header className="lib-head">
            <h2>Up next</h2>
            <button type="button" className="lib-link" onClick={onShowBooks}>See all books</button>
          </header>
          <BookGrid books={upNext} actions={actions} />
        </section>
      )}
    </>
  );
}
