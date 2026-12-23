import { useEffect, useRef, useState } from 'react';
import { BookCheck, Bookmark, BookOpen, BookX, Check, Ellipsis, Pen, Trash, type Icon } from '../common/icons';
import { describeBook, STATUSES } from '../../lib/books';
import type { BookMetadata, BookStatus } from '../../lib/storage';

/** What can be done to a book, wherever it's shown. */
export interface BookActions {
  onEdit: (book: BookMetadata) => void;
  onDelete: (book: BookMetadata) => void;
  onStatus: (book: BookMetadata, status: BookStatus) => void;
}

const STATUS_ICONS: Record<BookStatus, Icon> = { reading: BookOpen, 'want-to-read': Bookmark, finished: BookCheck, abandoned: BookX };
const ICON = { size: 18 };

export function BookMenu({ book, actions }: { book: BookMetadata; actions: BookActions }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (action: () => void) => () => {
    setOpen(false);
    button.current?.focus();
    action();
  };
  const status = book.status ?? 'want-to-read';

  return (
    <div
      ref={root}
      className="lib-menu"
      onBlur={e => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button ref={button} type="button" className="lib-menu-btn" aria-label={`Options for ${describeBook(book).title}`} aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Ellipsis size={20} />
      </button>
      {open && (
        <div className="lib-menu-list">
          {STATUSES.map(({ value, label }) => {
            const Icon = STATUS_ICONS[value];
            return (
              <button key={value} type="button" aria-pressed={value === status} onClick={run(() => actions.onStatus(book, value))}>
                <Icon {...ICON} />
                {label}
                {value === status && <Check size={16} />}
              </button>
            );
          })}
          <hr />
          <button type="button" onClick={run(() => actions.onEdit(book))}><Pen {...ICON} />Edit title and author</button>
          <button type="button" className="lib-menu-danger" onClick={run(() => actions.onDelete(book))}><Trash {...ICON} />Delete</button>
        </div>
      )}
    </div>
  );
}
