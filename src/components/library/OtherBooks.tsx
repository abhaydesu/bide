import { useMemo, useState } from 'react';
import { ArrowRight, Search } from '../common/icons';
import { STATUSES } from '../../lib/books';
import { arrange, countByStatus } from '../../lib/shelf';
import type { BookMetadata, BookStatus } from '../../lib/storage';
import { BookGrid } from './BookCard';
import type { BookActions } from './BookMenu';

/** Two rows on a wide screen. The styles show fewer where there's less room. */
const MOST = 14;

/** Everything besides the current book, ready to open or narrow down without going anywhere. */
export function OtherBooks({ books, actions, onShowAll }: { books: BookMetadata[]; actions: BookActions; onShowAll: () => void }) {
  const [status, setStatus] = useState<BookStatus | null>(null);
  const [query, setQuery] = useState('');
  const counts = useMemo(() => countByStatus(books), [books]);
  // What's underway comes first, then what's next. A filter that has just run out goes back to everything.
  const shown = status && counts[status] ? [status] : STATUSES.map(s => s.value);
  const found = shown.flatMap(s => arrange(books, { status: s, query }));
  const filters = [{ value: null, label: 'All', count: books.length }, ...STATUSES.map(s => ({ ...s, count: counts[s.value] })).filter(s => s.count > 0)];

  return (
    <section className="lib-others" aria-label="Your other books">
      <header>
        <h2>Your other books</h2>
        <button type="button" className="lib-link" onClick={onShowAll}>See all books<ArrowRight size={17} /></button>
      </header>
      <div className="lib-find">
        <div className="lib-filters" role="group" aria-label="Show">
          {filters.map(f => (
            <button key={f.label} type="button" aria-pressed={f.value === (shown.length > 1 ? null : status)} onClick={() => setStatus(f.value)}>{f.label} <span>{f.count}</span></button>
          ))}
        </div>
        <label className="lib-search">
          <Search size={18} />
          <input type="search" aria-label="Search your other books" placeholder="Title or author" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
      </div>
      {found.length > 0
        ? <BookGrid books={found.slice(0, MOST)} actions={actions} />
        : <p className="lib-none">No other books match “{query}”.</p>}
    </section>
  );
}
