import { useEffect, useRef, useState } from 'react';
import { Download, Search } from '../common/icons';
import { findFreeBooks, type FreeBook } from '../../lib/free-books';

/** How many are worth showing. Past these, the search was too wide. */
const MOST = 12;

/** Looks for a book at Project Gutenberg. Nothing is sent until someone asks. */
export function FreeBooks({ start = '' }: { start?: string }) {
  const [query, setQuery] = useState(start);
  const [found, setFound] = useState<{ query: string; books: FreeBook[] } | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle');
  const asked = useRef<AbortController | null>(null);
  useEffect(() => () => asked.current?.abort(), []);

  const search = async () => {
    if (!query.trim()) return;
    asked.current?.abort();
    const { signal } = (asked.current = new AbortController());
    setState('busy');
    try {
      const books = await findFreeBooks(query, signal);
      if (signal.aborted) return;
      setFound({ query: query.trim(), books: books.slice(0, MOST) });
      setState('idle');
    } catch (err) {
      if (signal.aborted) return;
      console.error('Couldn’t search Project Gutenberg:', err);
      setFound(null);
      setState('failed');
    }
  };

  return (
    <div className="lib-gutenberg">
      <form role="search" onSubmit={e => { e.preventDefault(); void search(); }}>
        <label className="lib-search">
          <Search size={18} />
          <input type="search" aria-label="Search Project Gutenberg" placeholder="Title or author" value={query} onChange={e => setQuery(e.target.value)} />
        </label>
        <button type="submit" className="l-btn-quiet" disabled={state === 'busy'}>{state === 'busy' ? 'Looking…' : 'Search'}</button>
      </form>
      <p role="status">
        {state === 'failed' ? (navigator.onLine ? 'Project Gutenberg isn’t answering. Try again in a moment.' : 'You’re offline. Searching needs a connection.')
          : found && !found.books.length ? `Project Gutenberg has nothing for “${found.query}”.`
            : found ? 'Download one, then add the file here.' : 'Your search goes to Project Gutenberg, and nothing else does.'}
      </p>
      {!!found?.books.length && (
        <ul>
          {found.books.map(b => (
            <li key={b.id}>
              <a href={b.file} rel="noreferrer" aria-label={`Download ${b.title}${b.author ? ` by ${b.author}` : ''}`}>
                <span><strong>{b.title}</strong>{b.author}</span>
                <Download size={20} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
