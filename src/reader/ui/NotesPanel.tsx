import { useMemo, useState } from 'react';
import { Bookmark as BookmarkIcon, Check, Copy, FileDown, X } from '../../components/common/icons';
import { IconButton } from '../../components/common/IconButton';
import { downloadBlob } from '../../lib/backup';
import { bookmarksInOrder } from '../../lib/bookmarks';
import { plural } from '../../lib/books';
import { fileNameFor, inReadingOrder, toMarkdown, type NamedBook } from '../../lib/highlights';
import type { Bookmark, Highlight, ReadingPosition } from '../../lib/storage';
import { NoteItem } from './NoteItem';
import { Panel } from './Panel';

interface Props {
  book: NamedBook;
  highlights: Highlight[];
  bookmarks: Bookmark[];
  onGo: (highlight: Highlight) => void;
  onGoTo: (position: ReadingPosition) => void;
  onRemoveBookmark: (bookmark: Bookmark) => void;
  onNote: (highlight: Highlight, note: string) => void;
  onCard: (highlight: Highlight) => void;
  onRemove: (highlight: Highlight) => void;
  onClose: () => void;
}

export function NotesPanel({ book, highlights, bookmarks, onGo, onGoTo, onRemoveBookmark, onNote, onCard, onRemove, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const ordered = useMemo(() => inReadingOrder(highlights), [highlights]);
  const places = useMemo(() => bookmarksInOrder(bookmarks), [bookmarks]);
  const markdown = () => toMarkdown(book, highlights);

  const actions = highlights.length > 0 && (
    <>
      <IconButton label="Save as Markdown" icon={FileDown} className="l-icon-btn" onClick={() => downloadBlob(new Blob([markdown()], { type: 'text/markdown' }), `${fileNameFor(book.title)}.md`)} />
      <IconButton
        label={copied ? 'Copied' : 'Copy all'}
        icon={copied ? Check : Copy}
        className="l-icon-btn"
        onClick={async () => {
          await navigator.clipboard.writeText(markdown());
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      />
    </>
  );

  return (
    <Panel title="Notes" onClose={onClose} actions={actions}>
      {places.length > 0 && (
        <ul className="rdr-places" aria-label="Bookmarks">
          {places.map(b => (
            <li key={b.id}>
              <button type="button" onClick={() => onGoTo(b.position)}>
                <BookmarkIcon size={18} />
                <span>{b.text || b.chapter || 'Bookmark'}<small>{[b.text && b.chapter, b.page && `Page ${b.page}`].filter(Boolean).join(', ')}</small></span>
              </button>
              <IconButton label="Remove bookmark" icon={X} size={17} onClick={() => onRemoveBookmark(b)} />
            </li>
          ))}
        </ul>
      )}
      {!highlights.length && <p className="rdr-empty">Select a few words on the page to highlight them. They’ll be kept here, with any notes you add.</p>}
      {highlights.length > 0 && <p className="rdr-notes-count">{plural(highlights.length, 'highlight')}</p>}
      <ul className="rdr-notes">
        {ordered.map((h, i) => (
          <li key={h.id}>
            {h.chapter && h.chapter !== ordered[i - 1]?.chapter && <h3>{h.chapter}</h3>}
            <NoteItem highlight={h} onGo={h.cfi_range || h.pdf ? () => onGo(h) : undefined} onNote={note => onNote(h, note)} onCard={() => onCard(h)} onRemove={() => onRemove(h)} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
