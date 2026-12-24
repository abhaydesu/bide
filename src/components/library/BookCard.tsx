import { Link } from 'react-router-dom';
import { describeBook, openLabel, STATUSES } from '../../lib/books';
import type { BookMetadata } from '../../lib/storage';
import { BookMenu, type BookActions } from './BookMenu';
import { Cover } from './Cover';

function BookCard({ book, actions }: { book: BookMetadata; actions: BookActions }) {
  const { title, author } = describeBook(book);
  const progress = Math.round(book.progress ?? 0);
  const reading = book.status === 'reading';
  return (
    <li className="lib-book">
      <Link to={`/read/${book.id}`} aria-label={openLabel(book)} className="lib-book-cover"><Cover book={book} /></Link>
      <div className="lib-book-info">
        <div>
          <h3 title={title}>{title}</h3>
          {author && <p title={author}>{author}</p>}
          <p className="lib-book-status">
            {reading ? `${progress}% read` : STATUSES.find(s => s.value === (book.status ?? 'want-to-read'))?.label}
            {book.type === 'pdf' && ', PDF'}
          </p>
        </div>
        <BookMenu book={book} actions={actions} />
      </div>
    </li>
  );
}

export function BookGrid({ books, actions }: { books: BookMetadata[]; actions: BookActions }) {
  return <ul className="lib-grid">{books.map(b => <BookCard key={b.id} book={b} actions={actions} />)}</ul>;
}
