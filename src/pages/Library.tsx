import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Books, FolderSync, House, List, Moon, Notebook, Plus, Sun } from '../components/common/icons';
import { describeBook, isSupportedBookFile } from '../lib/books';
import { folderSync } from '../lib/folder';
import type { ReadingLog } from '../lib/reading-log';
import {
  addOrFindBook, deleteBook, getAllHighlights, getBooksWithCovers, getReadingActivity, getReadingLog,
  exclusively, readMissingDetails, updateBookMetadataDetails, updateBookStatus,
} from '../lib/storage';
import type { BookMetadata, Highlight } from '../lib/storage';
import { useTheme } from '../components/ThemeProvider';
import { IconButton } from '../components/common/IconButton';
import { Tips } from '../components/common/Tips';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { ON_PAGE } from '../components/landing/cast';
import { Shelf } from '../components/landing/Shelf';
import { Sprite } from '../components/landing/Sprite';
import { AllBooks } from '../components/library/AllBooks';
import { AllNotes } from '../components/library/AllNotes';
import { BackupReminder } from '../components/library/BackupReminder';
import type { BookActions } from '../components/library/BookMenu';
import { EditBookDialog } from '../components/library/EditBookDialog';
import { InstallBanner } from '../components/library/InstallBanner';
import { Overview } from '../components/library/Overview';
import { ReadingLists } from '../components/library/ReadingLists';
import { useFolderSync } from '../components/library/useFolderSync';
import '../bide.css';
import '../components/library/library.css';

const BackupDialog = lazy(() => import('../components/library/BackupDialog').then(m => ({ default: m.BackupDialog })));

const VIEWS = [
  { id: 'overview', label: 'Home', icon: House },
  { id: 'books', label: 'Books', icon: Books },
  { id: 'lists', label: 'Lists', icon: List },
  { id: 'notes', label: 'Notes', icon: Notebook },
] as const;
type View = (typeof VIEWS)[number]['id'];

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
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [activity, setActivity] = useState<Record<string, number>>({});
  const [log, setLog] = useState<ReadingLog>({});
  const [editing, setEditing] = useState<BookMetadata | null>(null);
  const [deleting, setDeleting] = useState<BookMetadata | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupChecks, setBackupChecks] = useState(0);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const sync = useFolderSync();

  const load = async () => {
    try {
      // In line behind whatever the reader is still saving.
      const [data, days, words] = await exclusively(() => Promise.all([getBooksWithCovers(), getReadingActivity(), getReadingLog()]));
      setHighlights(await getAllHighlights(data));
      setBooks(data);
      setActivity(days);
      setLog(words);
      // Books added by earlier versions may still be missing a title or a cover.
      if (await readMissingDetails()) setBooks(await getBooksWithCovers());
    } catch (err) {
      console.error('Failed to load books:', err);
      setBooks(b => b ?? []);
      setError('Couldn’t load your library. Reload the page to try again.');
    }
  };

  useEffect(() => {
    void load();
    // Whatever other devices have been up to.
    const stop = folderSync.onChange(load);
    void folderSync.run();
    return stop;
  }, []);

  useEffect(() => {
    document.title = `bide - ${VIEWS.find(v => v.id === view)!.label}`;
  }, [view]);

  const addFiles = async (files: File[]) => {
    const supported = files.filter(isSupportedBookFile);
    if (!supported.length) {
      if (files.length) setError('Bide opens EPUB and PDF files. Try another file.');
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
  const alerts = (
    <div className="lib-notices">
      {sync.status === 'asleep' && (
        <aside className="lib-notice">
          <p><strong>Syncing is paused.</strong> Your browser wants you to allow the folder “{sync.folder}” again.</p>
          <button type="button" className="l-btn-quiet" onClick={() => folderSync.wake()}>Allow</button>
        </aside>
      )}
      {sync.status === 'trouble' && (
        <aside className="lib-notice">
          <p><strong>Syncing stopped.</strong> {sync.message}</p>
          <button type="button" className="l-btn-quiet" onClick={() => setBackupOpen(true)}>Fix it</button>
        </aside>
      )}
    </div>
  );
  const notices = (
    <div className="lib-notices">
      <InstallBanner hasBooks={!!books?.length} />
      {sync.status === 'off' && <BackupReminder books={books ?? []} refreshKey={backupChecks} onBackup={() => setBackupOpen(true)} />}
    </div>
  );
  const tabs = (className: string) => (
    <nav aria-label="Library" className={className}>
      {VIEWS.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-current={view === id ? 'page' : undefined} onClick={() => show(id)}>
          <Icon size={22} />
          {label}
        </button>
      ))}
    </nav>
  );

  return (
    <div
      className="bide lib"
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
        <Link to="/" className="l-mark" aria-label="bide, home"><span aria-hidden className="l-mark-icon" />bide</Link>
        {!!books?.length && tabs('lib-tabs')}
        <div className="lib-tools">
          <IconButton label={dark ? 'Switch to day' : 'Switch to night'} icon={dark ? Sun : Moon} className="l-icon-btn" onClick={toggleTheme} />
          <IconButton label="Backup and sync" icon={FolderSync} className="l-icon-btn" onClick={() => setBackupOpen(true)} />
          <button type="button" className="l-btn lib-add" onClick={pick} disabled={adding}>
            <Plus size={18} />{adding ? 'Adding…' : 'Add book'}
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
              <button type="button" className="lib-link" onClick={() => setBackupOpen(true)}>Sync or restore a library</button>
            </section>
            <section className="lib-free">
              <h2>Or start with a classic</h2>
              <p>Free to download as EPUBs from Project Gutenberg.</p>
              <Shelf />
            </section>
          </>
        )}

        {!!books?.length && view === 'overview' && (
          <Overview books={books} highlights={highlights} activity={activity} log={log} actions={actions} dark={dark} alerts={alerts} notices={notices} onShowBooks={() => show('books')} />
        )}
        {!!books?.length && view === 'books' && <AllBooks books={books} actions={actions} />}
        {!!books?.length && view === 'lists' && <ReadingLists key={visit} books={books} actions={actions} />}
        {!!books?.length && view === 'notes' && <AllNotes books={books} highlights={highlights} onChange={load} />}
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
        <Suspense fallback={null}>
          <BackupDialog
            onRestored={load}
            onClose={() => {
              setBackupOpen(false);
              setBackupChecks(k => k + 1);
            }}
          />
        </Suspense>
      )}
      {error && <p role="alert" className="l-toast" onClick={() => setError('')}>{error}</p>}
      <Tips />
      {dragging && <div className="l-drop"><p>Drop it to add it to your shelf</p></div>}
    </div>
  );
}
