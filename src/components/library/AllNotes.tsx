import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileDown, Search, Undo2 } from '../common/icons';
import { IconButton } from '../common/IconButton';
import { downloadBlob } from '../../lib/backup';
import { describeBook, plural } from '../../lib/books';
import { inReadingOrder, libraryToMarkdown } from '../../lib/highlights';
import { arrange } from '../../lib/shelf';
import { putHighlight, removeHighlight, type BookMetadata, type Highlight } from '../../lib/storage';
import { findInText } from '../../reader/logic/text-search';
import { NoteItem } from '../../reader/ui/NoteItem';
import { QuoteCard } from '../../reader/ui/QuoteCard';
import { ON_PAGE } from '../landing/cast';
import { Sprite } from '../landing/Sprite';
import { Cover } from './Cover';

const UNDO_FOR = 6000;

interface Props {
  books: BookMetadata[];
  highlights: Highlight[];
  onChange: () => void;
}

/** Everything you've highlighted, book by book. */
export function AllNotes({ books, highlights, onChange }: Props) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const [card, setCard] = useState<{ text: string; title: string; author?: string } | null>(null);
  const [undo, setUndo] = useState<Highlight | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_FOR);
    return () => clearTimeout(timer);
  }, [undo]);

  const groups = useMemo(() => arrange(books, {}).map(book => ({
    book,
    named: describeBook(book),
    marks: inReadingOrder(highlights.filter(h => h.book_id === book.id
      && (!query.trim() || findInText(`${h.text}\n${h.note ?? ''}`, query).length > 0))),
  })).filter(g => g.marks.length), [books, highlights, query]);

  const saveAll = () => {
    const text = libraryToMarkdown(groups.map(g => ({ book: g.named, highlights: g.marks })));
    downloadBlob(new Blob([text], { type: 'text/markdown' }), 'bide notes.md');
  };

  if (!highlights.length) {
    return (
      <section className="lib-empty">
        <Sprite pose="prone" look={ON_PAGE.navy} height={150} seed={3} />
        <h1>No notes yet</h1>
        <p>Select a few words while you read to highlight them. They’ll all be here, from every book.</p>
      </section>
    );
  }

  return (
    <section className="lib-section">
      <header className="lib-head"><h1>Notes</h1></header>
      <div className="lib-find">
        <label className="lib-search">
          <Search size={18} />
          <input type="search" aria-label="Search notes" placeholder="Words you remember" value={query} onChange={e => setParams({ view: 'notes', ...(e.target.value && { q: e.target.value }) }, { replace: true })} />
        </label>
        <IconButton label="Save as Markdown" icon={FileDown} className="l-btn-quiet lib-export" disabled={!groups.length} onClick={saveAll} />
      </div>
      {!groups.length && <p className="lib-none">Nothing matches “{query}”.</p>}
      {groups.map(({ book, named, marks }) => (
        <article key={book.id} className="lib-notes-book">
          <Link to={`/read/${book.id}`} className="lib-notes-cover">
            <Cover book={book} />
            <span><strong>{named.title}</strong>{named.author}<br />{plural(marks.length, 'highlight')}</span>
          </Link>
          <ul className="rdr-notes">
            {marks.map((h, i) => (
              <li key={h.id}>
                {h.chapter && h.chapter !== marks[i - 1]?.chapter && <h3>{h.chapter}</h3>}
                <NoteItem
                  highlight={h}
                  href={`/read/${book.id}?note=${h.id}`}
                  onNote={async note => { await putHighlight({ ...h, note }); onChange(); }}
                  onCard={() => setCard({ text: h.text, ...named })}
                  onRemove={async () => { await removeHighlight(h); setUndo(h); onChange(); }}
                />
              </li>
            ))}
          </ul>
        </article>
      ))}
      {card && <QuoteCard text={card.text} book={card} onClose={() => setCard(null)} />}
      {undo && (
        <p className="l-undo" role="status">
          Highlight removed
          <button type="button" onClick={async () => { await putHighlight(undo); setUndo(null); onChange(); }}><Undo2 size={16} />Undo</button>
        </p>
      )}
    </section>
  );
}
