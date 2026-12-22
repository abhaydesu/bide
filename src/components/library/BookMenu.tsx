import { useEffect, useRef, useState } from 'react';
import { Check, Ellipsis } from 'lucide-react';
import { describeBook, STATUSES } from '../../lib/books';
import type { BookMetadata, BookStatus } from '../../lib/storage';

/** What can be done to a book, wherever it's shown. */
export interface BookActions {
  onEdit: (book: BookMetadata) => void;
  onDelete: (book: BookMetadata) => void;
  onStatus: (book: BookMetadata, status: BookStatus) => void;
}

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
        <Ellipsis size={20} strokeWidth={1.75} />
      </button>
      {open && (
        <div className="lib-menu-list">
          {STATUSES.map(s => (
            <button key={s.value} type="button" aria-pressed={s.value === status} onClick={run(() => actions.onStatus(book, s.value))}>
              {s.label}
              {s.value === status && <Check size={16} aria-hidden />}
            </button>
          ))}
          <hr />
          <button type="button" onClick={run(() => actions.onEdit(book))}>Edit title and author</button>
          <button type="button" className="lib-menu-danger" onClick={run(() => actions.onDelete(book))}>Delete</button>
        </div>
      )}
    </div>
  );
}
