import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { getBookById, getBookmarks, getHighlights, getReadingPosition } from '../lib/storage';
import type { Book, Bookmark, Highlight, ReadingPosition } from '../lib/storage';
import { Reader } from '../reader/Reader';
import '../bide.css';

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; book: Book; highlights: Highlight[]; bookmarks: Bookmark[]; position: ReadingPosition | null };

/** Finds the book in the address and hands it to the reader. */
export function ReaderPage() {
  const { id = '' } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    Promise.all([getBookById(id), getHighlights(id), getReadingPosition(id), getBookmarks(id)]).then(
      ([book, highlights, position, bookmarks]) => {
        if (current) setState(book ? { status: 'ready', book, highlights, bookmarks, position } : { status: 'missing' });
      },
      err => {
        console.error('Couldn’t load the book:', err);
        if (current) setState({ status: 'missing' });
      },
    );
    return () => { current = false; };
  }, [id]);

  if (state.status === 'ready') {
    const { book, highlights, bookmarks, position } = state;
    const note = highlights.find(h => h.id === params.get('note'));
    return <Reader key={id} book={book} highlights={highlights} bookmarks={bookmarks} position={position} visit={note && (note.pdf?.[0].page ?? (note.cfi_range || undefined))} seek={note?.id} />;
  }
  if (state.status === 'loading') return <div className="bide" />;
  return (
    <div className="bide l-message">
      <h1>That book isn’t here</h1>
      <p>It may have been deleted, or added in a different browser. Books stay on the device you added them to.</p>
      <Link to="/library" className="l-btn">Back to library</Link>
    </div>
  );
}
