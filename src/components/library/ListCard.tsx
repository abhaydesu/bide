import { plural } from '../../lib/books';
import type { BookMetadata } from '../../lib/storage';
import { Cover } from './Cover';

interface ListCardProps {
  title: string;
  books: BookMetadata[];
  tint: string;
  onClick: () => void;
}

/** A list, with its first few books standing up behind the edge. */
export function ListCard({ title, books, tint, onClick }: ListCardProps) {
  return (
    <button type="button" onClick={onClick} className="lib-list" data-tint={tint}>
      <strong>{title}</strong>
      <span className="lib-list-count">{books.length ? plural(books.length, 'book') : 'Nothing here yet'}</span>
      <span className="lib-list-books" aria-hidden>
        {books.slice(0, 3).map(b => <Cover key={b.id} book={b} />)}
      </span>
    </button>
  );
}
