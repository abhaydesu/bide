import { useEffect, useState } from 'react';
import { Trash } from '../common/icons';
import { Dialog } from '../common/Dialog';
import { IconButton } from '../common/IconButton';
import { describeBook } from '../../lib/books';
import { fileSize } from '../../lib/room';
import type { BookMetadata } from '../../lib/storage';
import { Cover } from './Cover';

/** Enough to find room among, without going through the whole library. */
const MOST = 8;

interface Props {
  /** The books that didn't fit. */
  files: File[];
  books: BookMetadata[];
  onDelete: (book: BookMetadata) => void;
  onRetry: () => void;
  onClose: () => void;
}

/** When the browser is out of space: what takes up the most, and a way to make some room. */
export function NoRoomDialog({ files, books, onDelete, onRetry, onClose }: Props) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    navigator.storage?.estimate?.().then(({ quota = 0, usage = 0 }) => setLeft(Math.max(0, quota - usage)), () => {});
  }, [books]);

  const needed = files.reduce((sum, f) => sum + f.size, 0);
  const name = files.length === 1 ? `“${files[0].name}” needs` : `These ${files.length} books need`;
  const largest = books.filter(b => b.size).sort((a, b) => b.size - a.size).slice(0, MOST);
  return (
    <Dialog title="There’s no room left" onClose={onClose}>
      <p>
        {name} {fileSize(needed)}
        {/* The browser's own number is a guess, and wrong when it's the device that's full. */}
        {left !== null && left < needed ? `, and this browser has ${left < 1e6 ? 'almost nothing' : `about ${fileSize(left)}`} left for bide.` : ', and this device doesn’t have it to spare.'}
        {largest.length ? ' These take up the most:' : ' Free up some space on it, then try again.'}
      </p>
      {largest.length > 0 && (
        <ul className="lib-largest">
          {largest.map(book => {
            const { title, author } = describeBook(book);
            return (
              <li key={book.id}>
                <Cover book={book} />
                <span><strong>{title}</strong>{author}</span>
                <span>{fileSize(book.size)}</span>
                <IconButton label={`Delete ${title}`} data-tip="Delete" icon={Trash} size={18} onClick={() => onDelete(book)} />
              </li>
            );
          })}
        </ul>
      )}
      <div className="lib-dialog-actions"><button type="button" data-autofocus className="l-btn" onClick={onRetry}>Try again</button></div>
    </Dialog>
  );
}
