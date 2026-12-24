import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from '../common/icons';
import { plural, STATUSES } from '../../lib/books';
import { arrange, countByStatus, SORTS, type Sort } from '../../lib/shelf';
import type { BookMetadata, BookStatus } from '../../lib/storage';
import { BookGrid } from './BookCard';
import type { BookActions } from './BookMenu';
import { FreeBooks } from './FreeBooks';

/** Every book, with ways to find one. What's shown lives in the address, so going back brings it back. */
export function AllBooks({ books, actions }: { books: BookMetadata[]; actions: BookActions }) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const status = STATUSES.find(s => s.value === params.get('status'))?.value ?? null;
  const sort: Sort = SORTS.find(s => s.value === params.get('sort'))?.value ?? 'recent';
  const set = (key: string, value: string | null) => setParams(before => {
    const next = new URLSearchParams(before);
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });

  const shown = useMemo(() => arrange(books, { query, status, sort }), [books, query, status, sort]);
  const counts = useMemo(() => countByStatus(books), [books]);
  const filters: { value: BookStatus | null; label: string; count: number }[] = [
    { value: null, label: 'All', count: books.length },
    ...STATUSES.map(s => ({ ...s, count: counts[s.value] })).filter(s => s.count > 0),
  ];

  return (
    <section className="lib-section">
      <header className="lib-head"><h1>Books</h1></header>
      <div className="lib-find">
        <label className="lib-search">
          <Search size={18} />
          <input type="search" aria-label="Search books" placeholder="Title or author" value={query} onChange={e => set('q', e.target.value)} />
        </label>
        <div className="lib-filters" role="group" aria-label="Show">
          {filters.map(f => (
            <button key={f.label} type="button" aria-pressed={f.value === status} onClick={() => set('status', f.value)}>{f.label} <span>{f.count}</span></button>
          ))}
        </div>
        <label className="lib-sort">
          <span>Sort by</span>
          <select value={sort} onChange={e => set('sort', e.target.value === 'recent' ? null : e.target.value)}>
            {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </label>
      </div>
      <p className="l-sr" role="status">{plural(shown.length, 'book')} shown</p>
      <h2 className="l-sr">Your books</h2>
      {shown.length > 0 ? <BookGrid books={shown} actions={actions} /> : (
        <div className="lib-none">
          <p>No books match{query && ` “${query}”`}.</p>
          <button type="button" className="l-btn-quiet" onClick={() => setParams({ view: 'books' }, { replace: true })}>Show all books</button>
        </div>
      )}
      <section className="lib-more" aria-labelledby="free-books">
        <h2 id="free-books">Find a free one</h2>
        <p>Project Gutenberg has more than 70,000 classics.</p>
        {/* Typing above fills this in as well, for when the book isn't here. */}
        <FreeBooks key={shown.length ? '' : query} start={shown.length ? '' : query} />
      </section>
    </section>
  );
}
