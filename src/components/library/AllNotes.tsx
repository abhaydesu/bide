import '../../lib/polyfills';
import { lazy, memo, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FileDown, Search, Share, Undo2 } from '../common/icons';
import { IconButton } from '../common/IconButton';
import { downloadBlob } from '../../lib/backup';
import { describeBook, plural } from '../../lib/books';
import { toAnki } from '../../lib/saved-words';
import { inReadingOrder, libraryToMarkdown, type NamedBook } from '../../lib/highlights';
import { arrange } from '../../lib/shelf';
import { putHighlight, removeHighlight, type BookMetadata, type Highlight, type SavedWord } from '../../lib/storage';
import { findInText } from '../../reader/logic/text-search';
import { NoteItem } from '../../reader/ui/NoteItem';
import { QuoteCard } from '../../reader/ui/QuoteCard';
import { ON_PAGE } from '../landing/cast';
import { Sprite } from '../landing/Sprite';
import { Cover } from './Cover';
import { SavedWords } from './SavedWords';
import { useNearEnd } from './useNearEnd';

const NotesDialog = lazy(() => import('./NotesDialog').then(m => ({ default: m.NotesDialog })));

const UNDO_FOR = 6000;
/** How many highlights to add each time the end comes near. */
const STEP = 80;

/** The ones a search finds, latest first. */
const wordsMatching = (words: SavedWord[], query: string) =>
  words
    .filter(w => !query.trim() || findInText(`${w.word}\n${w.meaning}\n${w.sentence ?? ''}`, query).length > 0)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

interface Props {
  books: BookMetadata[];
  highlights: Highlight[];
  words: SavedWord[];
  onChange: () => void;
}

interface BookNotesProps {
  book: BookMetadata;
  named: NamedBook;
  marks: Highlight[];
  /** All of them, including any that aren't drawn yet. */
  total: number;
  onChange: () => void;
  onCard: (card: { text: string } & NamedBook) => void;
  onRemoved: (highlight: Highlight) => void;
}

/** One book's highlights. Remembered, so adding more books below doesn't draw this one again. */
const BookNotes = memo(function BookNotes({ book, named, marks, total, onChange, onCard, onRemoved }: BookNotesProps) {
  const heading = (
    <>
      <Cover book={book} />
      <div><h2>{named.title}</h2>{named.author}<br />{plural(total, 'highlight')}</div>
    </>
  );
  return (
    <article className="lib-notes-book">
      {book.notesOnly ? <div className="lib-notes-cover">{heading}</div> : <Link to={`/read/${book.id}`} className="lib-notes-cover">{heading}</Link>}
      <ul className="rdr-notes">
        {marks.map((h, i) => (
          <li key={h.id}>
            {h.chapter && h.chapter !== marks[i - 1]?.chapter && <h3>{h.chapter}</h3>}
            <NoteItem
              highlight={h}
              href={book.notesOnly ? undefined : `/read/${book.id}?note=${h.id}`}
              onNote={async note => { await putHighlight({ ...h, note }); onChange(); }}
              onCard={() => onCard({ text: h.text, ...named })}
              onRemove={async () => { await removeHighlight(h); onRemoved(h); onChange(); }}
            />
          </li>
        ))}
      </ul>
    </article>
  );
});

/** Everything you've highlighted, book by book. */
export function AllNotes({ books, highlights, words, onChange }: Props) {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const showing = words.length && (params.get('show') === 'words' || !highlights.length) ? 'words' : 'highlights';
  const set = (key: string, value: string | null) => setParams(before => {
    const next = new URLSearchParams(before);
    if (value) next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });
  const [card, setCard] = useState<({ text: string } & NamedBook) | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [undo, setUndo] = useState<Highlight | null>(null);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_FOR);
    return () => clearTimeout(timer);
  }, [undo]);

  const groups = useMemo(() => {
    const byBook = Map.groupBy(highlights, h => h.book_id);
    const matches = (h: Highlight) => !query.trim() || findInText(`${h.text}\n${h.note ?? ''}`, query).length > 0;
    return arrange(books, {})
      .map(book => ({ book, named: describeBook(book), marks: inReadingOrder((byBook.get(book.id) ?? []).filter(matches)) }))
      .filter(g => g.marks.length);
  }, [books, highlights, query]);

  const [limit, setLimit] = useState(STEP);
  useEffect(() => setLimit(STEP), [query]);
  const end = useNearEnd(limit, () => setLimit(n => n + STEP));
  const shown = [];
  let room = limit;
  for (const { marks, ...group } of groups) {
    if (room <= 0) break;
    shown.push({ ...group, total: marks.length, marks: marks.length > room ? marks.slice(0, room) : marks });
    room -= marks.length;
  }

  const found = useMemo(() => wordsMatching(words, query), [words, query]);
  const nothing = showing === 'words' ? !found.length : !groups.length;

  const saveAll = () => {
    if (showing === 'words') return downloadBlob(new Blob([toAnki(found)], { type: 'text/plain' }), 'bide words.txt');
    const text = libraryToMarkdown(groups.map(g => ({ book: g.named, highlights: g.marks })));
    downloadBlob(new Blob([text], { type: 'text/markdown' }), 'bide notes.md');
  };

  const dialog = connecting && <Suspense fallback={null}><NotesDialog onChange={onChange} onClose={() => setConnecting(false)} /></Suspense>;

  if (!highlights.length && !words.length) {
    return (
      <section className="lib-empty">
        <Sprite pose="prone" look={ON_PAGE.navy} height={150} seed={3} />
        <h1>No notes yet</h1>
        <p>Select a few words while you read to highlight them. They’ll all be here, from every book.</p>
        <button type="button" className="lib-link" onClick={() => setConnecting(true)}>Bring in Kindle highlights</button>
        {dialog}
      </section>
    );
  }

  return (
    <section className="lib-section">
      <header className="lib-head"><h1>Notes</h1></header>
      <div className="lib-find">
        <label className="lib-search">
          <Search size={18} />
          <input type="search" aria-label="Search notes" placeholder="Words you remember" value={query} onChange={e => set('q', e.target.value)} />
        </label>
        {words.length > 0 && highlights.length > 0 && (
          <div className="lib-filters" role="group" aria-label="Show">
            <button type="button" aria-pressed={showing === 'highlights'} onClick={() => set('show', null)}>Highlights <span>{highlights.length}</span></button>
            <button type="button" aria-pressed={showing === 'words'} onClick={() => set('show', 'words')}>Words <span>{words.length}</span></button>
          </div>
        )}
        <div className="lib-export">
          <IconButton label="Notes in other apps" icon={Share} className="l-btn-quiet" onClick={() => setConnecting(true)} />
          <IconButton label={showing === 'words' ? 'Save for Anki' : 'Save as Markdown'} icon={FileDown} className="l-btn-quiet" disabled={nothing} onClick={saveAll} />
        </div>
      </div>
      {nothing && <p className="lib-none">Nothing matches “{query}”.</p>}
      {showing === 'words' && <SavedWords words={found} onChange={onChange} />}
      {showing === 'highlights' && shown.map(group => <BookNotes key={group.book.id} {...group} onChange={onChange} onCard={setCard} onRemoved={setUndo} />)}
      {showing === 'highlights' && room <= 0 && <div ref={end} />}
      {dialog}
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
