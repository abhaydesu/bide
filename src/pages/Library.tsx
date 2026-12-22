import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { DatabaseBackup, House, Library as Books, List, Moon, Plus, Sun } from 'lucide-react';
import { describeBook, plural } from '../lib/books';
import {
  addOrFindBook, deleteBook, ensureCoverImage, getAllBookMetadata, getReadingActivity,
  isSupportedBookFile, updateBookMetadataDetails, updateBookStatus,
} from '../lib/storage';
import type { BookMetadata } from '../lib/storage';
import { useTheme } from '../components/ThemeProvider';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ON_PAGE } from '../components/landing/cast';
import { Shelf } from '../components/landing/Shelf';
import { Sprite } from '../components/landing/Sprite';
import { BackupDialog } from '../components/library/BackupDialog';
import { BackupReminder } from '../components/library/BackupReminder';
import { BookGrid } from '../components/library/BookCard';
import type { BookActions } from '../components/library/BookMenu';
import { EditBookDialog } from '../components/library/EditBookDialog';
import { InstallBanner } from '../components/library/InstallBanner';
import { ReadingLists } from '../components/library/ReadingLists';
import { TrackingOverview } from '../components/library/TrackingOverview';
import '../lexiq.css';
import '../components/library/library.css';

const VIEWS = [
  { id: 'overview', label: 'Overview', icon: House },
  { id: 'books', label: 'Books', icon: Books },
  { id: 'lists', label: 'Lists', icon: List },
] as const;
type View = (typeof VIEWS)[number]['id'];

const newestFirst = (books: BookMetadata[]) => [...books].sort((a, b) => b.addedAt - a.addedAt);

export function Library() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const dark = theme === 'dark';
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.find(v => v.id === params.get('view'))?.id ?? 'overview';
  // Bumped when the current tab is chosen again, so an open list goes back to all lists.
  const [visit, setVisit] = useState(0);
  const show = (id: View) => {
    setParams(id === 'overview' ? {} : { view: id });
    setVisit(v => v + 1);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const [books, setBooks] = useState<BookMetadata[] | null>(null);
  const [activity, setActivity] = useState<Record<string, number>>({});
  const [editing, setEditing] = useState<BookMetadata | null>(null);
  const [deleting, setDeleting] = useState<BookMetadata | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupChecks, setBackupChecks] = useState(0);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const [data, days] = await Promise.all([getAllBookMetadata(), getReadingActivity()]);
      setBooks(newestFirst(data));
      setActivity(days);
      // Books added by early versions may still be missing a cover.
      let found = false;
      for (const book of data.filter(b => !b.coverImage)) {
        if (await ensureCoverImage(book.id)) found = true;
      }
      if (found) setBooks(newestFirst(await getAllBookMetadata()));
    } catch (err) {
      console.error('Failed to load books:', err);
      setBooks(b => b ?? []);
      setError('Couldn’t load your library. Reload the page to try again.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    document.title = `lexiq - ${VIEWS.find(v => v.id === view)!.label}`;
  }, [view]);

  const addFiles = async (files: File[]) => {
    const supported = files.filter(isSupportedBookFile);
    if (!supported.length) {
      if (files.length) setError('Lexiq opens EPUB and PDF files. Try another file.');
      return;
    }
    setError('');
    setAdding(true);
    try {
      const added = [];
      for (const file of supported) added.push(await addOrFindBook(file));
      if (added.length === 1) return navigate(`/read/${added[0].id}`);
      await load();
      show('books');
    } catch (err) {
      console.error('Failed to add book:', err);
      setError('Couldn’t add that book. Check the file isn’t damaged and try again.');
      await load();
    } finally {
      setAdding(false);
    }
  };

  const actions: BookActions = {
    onEdit: setEditing,
    onDelete: setDeleting,
    onStatus: async (book, status) => {
      await updateBookStatus(book.id, status);
      await load();
    },
  };

  const pick = () => fileInput.current?.click();
  const notices = (
    <div className="lib-notices">
      <InstallBanner hasBooks={!!books?.length} />
      <BackupReminder books={books ?? []} refreshKey={backupChecks} onBackup={() => setBackupOpen(true)} />
    </div>
  );
  const tabs = (className: string) => (
    <nav aria-label="Library" className={className}>
      {VIEWS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-current={view === id ? 'page' : undefined} onClick={() => show(id)}>
          <Icon size={22} strokeWidth={1.75} aria-hidden />
          {label}
        </button>
      ))}
    </nav>
  );

  return (
    <div
      className="lexiq lib"
      onDragEnter={e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={e => e.preventDefault()}
      onDragLeave={() => {
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={e => {
        e.preventDefault();
        dragDepth.current = 0;
        setDragging(false);
        void addFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <input
        ref={fileInput}
        type="file"
        multiple
        accept=".epub,.pdf,application/epub+zip,application/pdf"
        className="hidden"
        onChange={e => {
          void addFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />

      <header className="l-nav">
        <Link to="/" className="l-mark" aria-label="lexiq, home"><span aria-hidden className="l-mark-icon" />lexiq</Link>
        {!!books?.length && tabs('lib-tabs')}
        <div className="lib-tools">
          <button type="button" className="l-icon-btn" onClick={toggleTheme} aria-label={dark ? 'Switch to day' : 'Switch to night'} title={dark ? 'Day' : 'Night'}>
            {dark ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
          </button>
          <button type="button" className="l-icon-btn" onClick={() => setBackupOpen(true)} aria-label="Back up and restore" title="Back up and restore">
            <DatabaseBackup size={18} strokeWidth={1.75} />
          </button>
          <button type="button" className="l-btn lib-add" onClick={pick} disabled={adding}>
            <Plus size={18} strokeWidth={2} aria-hidden />{adding ? 'Adding…' : 'Add book'}
          </button>
        </div>
      </header>

      <main>
        {books?.length === 0 && (
          <>
            <section className="lib-empty">
              <Sprite pose="sit" look={ON_PAGE.straw} height={160} seed={3} />
              <h1>Your shelf is empty</h1>
              <p>Open an EPUB or PDF to start reading. <span className="lib-drag-hint">You can also drop a file anywhere on this page.</span></p>
              <button type="button" className="l-btn" onClick={pick} disabled={adding}>{adding ? 'Adding…' : 'Open a book'}</button>
              <button type="button" className="lib-link" onClick={() => setBackupOpen(true)}>Restore a backup</button>
            </section>
            <section className="lib-free">
              <h2>Or start with a classic</h2>
              <p>Free to download as EPUBs from Project Gutenberg.</p>
              <Shelf />
            </section>
          </>
        )}

        {!!books?.length && view === 'overview' && (
          <TrackingOverview books={books} activity={activity} actions={actions} dark={dark} notices={notices} onShowBooks={() => show('books')} />
        )}
        {!!books?.length && view === 'books' && (
          <>
            {notices}
            <section className="lib-section">
              <header className="lib-head"><div><h1>Books</h1><p>{plural(books.length, 'book')}</p></div></header>
              <BookGrid books={books} actions={actions} />
            </section>
          </>
        )}
        {!!books?.length && view === 'lists' && <ReadingLists key={visit} books={books} actions={actions} />}
      </main>

      {!!books?.length && tabs('lib-bar')}

      {editing && (
        <EditBookDialog
          book={editing}
          onCancel={() => setEditing(null)}
          onSave={async (title, author) => {
            await updateBookMetadataDetails(editing.id, title, author);
            setEditing(null);
            await load();
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`Delete “${describeBook(deleting).title}”?`}
          message="This removes the book with its highlights and notes. It can’t be undone."
          confirmLabel="Delete book"
          onCancel={() => setDeleting(null)}
          onConfirm={async () => {
            await deleteBook(deleting.id);
            setDeleting(null);
            await load();
          }}
        />
      )}
      {backupOpen && (
        <BackupDialog
          onRestored={load}
          onClose={() => {
            setBackupOpen(false);
            setBackupChecks(k => k + 1);
          }}
        />
      )}
      {error && <p role="alert" className="l-toast" onClick={() => setError('')}>{error}</p>}
      {dragging && <div className="l-drop"><p>Drop it to add it to your shelf</p></div>}
    </div>
  );
}
