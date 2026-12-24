import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Books, FolderSync, House, List, Moon, Notebook, Plus, Sun } from '../components/common/icons';
import { ACCEPT, describeBook, isSupportedBookFile, UNSUPPORTED } from '../lib/books';
import { importClippings, looksLikeClippings } from '../lib/clippings';
import { runConnections } from '../lib/connections';
import { folderSync } from '../lib/folder';
import { isFull, whyNotAdded } from '../lib/room';
import type { ReadingLog } from '../lib/reading-log';
import {
  addOrFindBook, deleteBook, getAllHighlights, getBooksWithCovers, getReadingActivity, getReadingLog, getSavedWords,
  exclusively, readMissingDetails, updateBookMetadataDetails, updateBookStatus,
} from '../lib/storage';
import type { BookMetadata, Highlight, SavedWord } from '../lib/storage';
import { onOtherTabs } from '../lib/tabs';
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
import { FreeBooks } from '../components/library/FreeBooks';
import { EditBookDialog } from '../components/library/EditBookDialog';
import { InstallBanner } from '../components/library/InstallBanner';
import { NoRoomDialog } from '../components/library/NoRoomDialog';
import { Overview } from '../components/library/Overview';
import { ReadingLists } from '../components/library/ReadingLists';
import { useConnection } from '../components/library/useConnection';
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
  // Coming back from signing in to Dropbox, the dialog it started in says how it went.
  const cameBack = useLocation().state as { backup?: boolean } | null;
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
  const [words, setWords] = useState<SavedWord[]>([]);
  const [activity, setActivity] = useState<Record<string, number>>({});
  const [log, setLog] = useState<ReadingLog>({});
  const [editing, setEditing] = useState<BookMetadata | null>(null);
  const [deleting, setDeleting] = useState<BookMetadata | null>(null);
  const [backupOpen, setBackupOpen] = useState(() => !!cameBack?.backup);
  const [backupChecks, setBackupChecks] = useState(0);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');
  /** Books that didn't fit. */
  const [noRoom, setNoRoom] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const sync = useConnection(folderSync);

  const load = async () => {
    try {
      // In line behind whatever the reader is still saving.
      const [data, days, reading] = await exclusively(() => Promise.all([getBooksWithCovers(), getReadingActivity(), getReadingLog()]));
      setHighlights(await getAllHighlights(data));
      setBooks(data);
      setActivity(days);
      setLog(reading);
      setWords(await getSavedWords());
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
    void runConnections();
    // And other tabs. A hidden one waits until it's looked at, since a page turn elsewhere is a change too.
    let missed = false;
    const catchUp = () => {
      if (document.hidden) missed = true;
      else void load();
    };
    const onVisible = () => {
      if (!document.hidden && missed) void load();
      if (!document.hidden) missed = false;
    };
    const stopTabs = onOtherTabs(catchUp);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stop();
      stopTabs();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  useEffect(() => {
    document.title = `bide - ${VIEWS.find(v => v.id === view)!.label}`;
  }, [view]);

  const addFiles = async (files: File[]) => {
    const supported = files.filter(isSupportedBookFile);
    if (!supported.length) {
      const text = files.length === 1 && /\.txt$/i.test(files[0].name) ? await files[0].text() : '';
      if (looksLikeClippings(text)) {
        await importClippings(text);
        await load();
        return show('notes');
      }
      if (files.length) setError(UNSUPPORTED);
      return;
    }
    setError('');
    setNoRoom([]);
    setAdding(true);
    const added: BookMetadata[] = [];
    try {
      for (const file of supported) added.push(await addOrFindBook(file));
      if (added.length === 1) return navigate(`/read/${added[0].id}`);
      await load();
      show('books');
    } catch (err) {
      console.error('Failed to add book:', err);
      if (isFull(err)) setNoRoom(supported.slice(added.length));
      else setError(whyNotAdded(err));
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

  // A Kindle's highlights can be here without the book. There's nothing to open, so it's only on the Notes page.
  const shelf = books?.filter(b => !b.notesOnly);
  const onShelf = new Set(shelf?.map(b => b.id));
  const empty = shelf?.length === 0 && !(view === 'notes' && (books!.length || words.length));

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
      <InstallBanner hasBooks={!!shelf?.length} />
      {sync.status === 'off' && <BackupReminder books={shelf ?? []} refreshKey={backupChecks} onBackup={() => setBackupOpen(true)} />}
    </div>
  );
  const showTabs = !!books?.length || words.length > 0;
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
        accept={ACCEPT}
        className="hidden"
        onChange={e => {
          void addFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />

      <header className="l-nav">
        <Link to="/" className="l-mark" aria-label="bide, home"><span aria-hidden className="l-mark-icon" />bide</Link>
        {showTabs && tabs('lib-tabs')}
        <div className="lib-tools">
          <IconButton label={dark ? 'Switch to day' : 'Switch to night'} icon={dark ? Sun : Moon} className="l-icon-btn" onClick={toggleTheme} />
          <IconButton label="Backup and sync" icon={FolderSync} className="l-icon-btn" onClick={() => setBackupOpen(true)} />
          <button type="button" className="l-btn lib-add" onClick={pick} disabled={adding}>
            <Plus size={18} />{adding ? 'Adding…' : 'Add book'}
          </button>
        </div>
      </header>

      <main>
        {empty && (
          <>
            <section className="lib-empty">
              <Sprite pose="sit" look={ON_PAGE.straw} height={160} seed={3} />
              <h1>Your shelf is empty</h1>
              <p>Open an EPUB, PDF, Kindle file or comic to start reading. <span className="lib-drag-hint">You can also drop a file anywhere on this page.</span></p>
              <button type="button" className="l-btn" onClick={pick} disabled={adding}>{adding ? 'Adding…' : 'Open a book'}</button>
              <button type="button" className="lib-link" onClick={() => setBackupOpen(true)}>Sync or restore a library</button>
            </section>
            <section className="lib-free">
              <h2>Or start with a classic</h2>
              <p>Free to download from Project Gutenberg, with 70,000 more.</p>
              <Shelf />
              <FreeBooks />
            </section>
          </>
        )}

        {!!shelf?.length && view === 'overview' && (
          <Overview books={shelf} highlights={highlights.filter(h => onShelf.has(h.book_id))} activity={activity} log={log} actions={actions} dark={dark} alerts={alerts} notices={notices} onShowBooks={() => show('books')} />
        )}
        {!!shelf?.length && view === 'books' && <AllBooks books={shelf} actions={actions} />}
        {!!shelf?.length && view === 'lists' && <ReadingLists key={visit} books={shelf} actions={actions} />}
        {books && !empty && view === 'notes' && <AllNotes books={books} highlights={highlights} words={words} onChange={load} />}
      </main>

      {showTabs && tabs('lib-bar')}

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
      {noRoom.length > 0 && shelf && <NoRoomDialog files={noRoom} books={shelf} onDelete={setDeleting} onRetry={() => void addFiles(noRoom)} onClose={() => setNoRoom([])} />}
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
              if (cameBack?.backup) navigate({ search: params.toString() }, { replace: true, state: null });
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
