import localforage from 'localforage';
import { v4 as uuidv4 } from 'uuid';
import { mergeHighlights } from './highlights';
import { createQueue } from './queue';
import { addReading, type Reading, type ReadingLog } from './reading-log';
import { dayKey } from './reading-year';

export type BookStatus = 'want-to-read' | 'reading' | 'finished' | 'abandoned';

export interface BookMetadata {
  id: string;
  name: string;
  title?: string;
  author?: string;
  type: 'pdf' | 'epub';
  size: number;
  addedAt: number;
  /** Data URL. Saved apart from the rest, so only there when asked for, see getBooksWithCovers. */
  coverImage?: string;
  status?: BookStatus; // Made optional for backward compatibility
  progress?: number; // 0 to 100
  currentPage?: number;
  totalPages?: number;
  lastRead?: number; // Timestamp of last read/interaction
  /** Roughly how many words are in it, counted once it's been opened. 0 when there's no text to count, as in a scan. */
  words?: number;
  finishedAt?: number;
  /** When the title, author or status was last changed by hand. */
  changedAt?: number;
  /** The file has been opened once to look for its title, author and cover. */
  detailsRead?: boolean;
}

export interface Book extends BookMetadata {
  file: File;
}

/** Looking inside a book takes an unzipper, which nothing else here needs. */
const readBookDetails = async (file: File, type: BookMetadata['type']) => (await import('./book-details')).readBookDetails(file, type);

const METADATA_KEY = 'bide_library_metadata';
const ACTIVITY_KEY = 'bide_reading_activity';
const LOG_KEY = 'bide_reading_log';
const GOAL_KEY = 'bide_reading_goal';

function toStoredBlob(file: File): Blob {
  return file.slice(0, file.size, file.type || 'application/octet-stream');
}

function toBookFile(value: unknown, metadata: BookMetadata): File | null {
  if (value instanceof File) {
    return value;
  }

  if (value instanceof Blob) {
    const mimeType = value.type || (metadata.type === 'epub' ? 'application/epub+zip' : 'application/pdf');
    return new File([value], metadata.name, {
      type: mimeType,
      lastModified: metadata.addedAt,
    });
  }

  if (
    value &&
    typeof value === 'object' &&
    'size' in value &&
    'type' in value &&
    typeof (value as { size?: unknown }).size === 'number'
  ) {
    const maybeBlob = value as Blob;
    const mimeType = maybeBlob.type || (metadata.type === 'epub' ? 'application/epub+zip' : 'application/pdf');
    return new File([maybeBlob], metadata.name, {
      type: mimeType,
      lastModified: metadata.addedAt,
    });
  }

  if (value instanceof ArrayBuffer || (value && (value as any).buffer instanceof ArrayBuffer)) {
    const mimeType = metadata.type === 'epub' ? 'application/epub+zip' : 'application/pdf';
    return new File([value as BlobPart], metadata.name, {
      type: mimeType,
      lastModified: metadata.addedAt,
    });
  }

  console.warn('Failed to parse stored book file:', value);

  return null;
}

/**
 * Every change reads a list, edits it and writes it back. Running them in order keeps two changes
 * made at the same moment, like turning a page while renaming a book, from undoing each other.
 */
const inOrder = createQueue();

/** For changes that touch several lists at once. Don't call this module's other changing functions inside it. */
export const exclusively = inOrder;

/** The same file has the same name and size, whichever device or day it was added on. */
export const sameFile = (book: Pick<BookMetadata, 'name' | 'size'>) => `${book.size}:${book.name}`;

const coverKey = (bookId: string) => `bide_cover_${bookId}`;

/** Every book, without its cover. */
export async function getAllBookMetadata(): Promise<BookMetadata[]> {
  return (await localforage.getItem<BookMetadata[]>(METADATA_KEY)) ?? [];
}

export async function getBooksWithCovers(): Promise<BookMetadata[]> {
  const books = await getAllBookMetadata();
  return Promise.all(books.map(async book => ({
    ...book,
    coverImage: book.coverImage ?? (await localforage.getItem<string>(coverKey(book.id))) ?? undefined,
  })));
}

/** The list is written again on every page turn. Covers are most of its size and never change, so they're kept out of it. */
export async function saveAllBookMetadata(books: BookMetadata[]): Promise<void> {
  for (const { id, coverImage } of books) if (coverImage) await localforage.setItem(coverKey(id), coverImage);
  await localforage.setItem(METADATA_KEY, books.map(({ coverImage: _, ...book }) => book));
}

function changeLibrary(change: (books: BookMetadata[]) => BookMetadata[]): Promise<void> {
  return inOrder(async () => saveAllBookMetadata(change(await getAllBookMetadata())));
}

const changeBook = (id: string, change: (book: BookMetadata) => Partial<BookMetadata>) =>
  changeLibrary(books => books.map(b => (b.id === id ? { ...b, ...change(b) } : b)));

export async function saveBook(file: File): Promise<BookMetadata> {
  const type = file.type === 'application/epub+zip' || file.name.toLowerCase().endsWith('.epub') ? 'epub' : 'pdf';
  const book: BookMetadata = {
    id: uuidv4(),
    name: file.name,
    type,
    size: file.size,
    addedAt: Date.now(),
    status: 'want-to-read',
    progress: 0,
    detailsRead: true,
    ...(await readBookDetails(file, type)),
  };

  // Persist a Blob instead of a File for better browser compatibility.
  await localforage.setItem(`bide_file_${book.id}`, toStoredBlob(file));
  await changeLibrary(books => [book, ...books].sort((a, b) => b.addedAt - a.addedAt));

  // The library now holds something worth protecting from eviction.
  void requestPersistentStorage();
  return book;
}

export async function getBookById(id: string): Promise<Book | null> {
  const metadataList = await getAllBookMetadata();
  const metadata = metadataList.find(b => b.id === id);
  
  if (!metadata) return null;

  const storedFile = await localforage.getItem<unknown>(`bide_file_${id}`);
  
  if (storedFile === null) {
    console.error('Book file not found in storage for id:', id);
    return null;
  }
  
  const file = toBookFile(storedFile, metadata);
  if (!file) {
    console.error('Could not reconstruct file from storage for id:', id, 'storedFile:', storedFile);
    return null;
  }

  return { ...metadata, file };
}

export async function removeBookData(id: string): Promise<void> {
  await Promise.all([`bide_file_${id}`, coverKey(id), highlightsKey(id), positionKey(id)].map(key => localforage.removeItem(key)));
}

export async function deleteBook(id: string): Promise<void> {
  const book = (await getAllBookMetadata()).find(b => b.id === id);
  if (!book) return;
  await changeLibrary(books => books.filter(b => b.id !== id));
  await removeBookData(id);
  await rememberDeletion(`book:${sameFile(book)}`);
}

/** Fills in titles, authors and covers for books added before bide read them. True if anything changed. */
export async function readMissingDetails(): Promise<boolean> {
  const unread = (await getAllBookMetadata()).filter(b => !b.detailsRead);
  for (const book of unread) {
    const file = await getBookFile(book);
    const found = file ? await readBookDetails(file, book.type) : {};
    await changeBook(book.id, now => ({
      detailsRead: true,
      coverImage: found.coverImage ?? now.coverImage,
      ...(now.title ? {} : { title: found.title, author: found.author ?? now.author }),
    }));
  }
  return unread.length > 0;
}

export function updateBookMetadataDetails(id: string, title: string, author: string): Promise<void> {
  // The file name stays as it was: it's how the same file is recognized when it's added again.
  return changeBook(id, () => ({ title: title.trim(), author: author.trim(), changedAt: Date.now() }));
}

/** The day a book was finished, kept when it's opened again and dropped if it turns out not to be. */
const finishing = (book: BookMetadata, status?: BookStatus) =>
  (status !== 'finished' ? undefined : book.status === 'finished' ? book.finishedAt : Date.now());

export function updateBookProgress(
  id: string,
  progress: number,
  status?: BookStatus,
  currentPage?: number,
  totalPages?: number,
): Promise<void> {
  return changeBook(id, book => {
    const percent = Math.max(0, Math.min(100, Math.round(progress)));
    let next = status ?? book.status;
    if (percent >= 100) next = 'finished';
    else if (percent > 0 && (!next || next === 'want-to-read')) next = 'reading';
    return {
      progress: percent,
      status: next,
      finishedAt: finishing(book, next),
      lastRead: Date.now(),
      currentPage: currentPage ?? book.currentPage,
      totalPages: totalPages ?? book.totalPages,
    };
  });
}

export function updateBookStatus(id: string, status: BookStatus): Promise<void> {
  return changeBook(id, book => ({ status, finishedAt: finishing(book, status), changedAt: Date.now() }));
}

export async function getReadingActivity(): Promise<Record<string, number>> {
  const activity = await localforage.getItem<Record<string, number>>(ACTIVITY_KEY);
  return activity || {};
}

/** Which books, how many words, and at what time of day. Kept since December 2026; the minutes above go back further. */
export async function getReadingLog(): Promise<ReadingLog> {
  return (await localforage.getItem<ReadingLog>(LOG_KEY)) ?? {};
}

export async function setReadingLog(log: ReadingLog): Promise<void> {
  await localforage.setItem(LOG_KEY, log);
}

export async function logReading(bookId: string, { minutes, words }: Reading, at = new Date()): Promise<void> {
  if (minutes <= 0 && words <= 0) return;
  await inOrder(async () => {
    const [activity, log] = await Promise.all([getReadingActivity(), getReadingLog()]);
    const day = dayKey(at);
    await setReadingActivity({ ...activity, [day]: (activity[day] ?? 0) + minutes });
    await setReadingLog(addReading(log, { bookId, minutes, words, at }));
  });
}

export const saveBookWords = (id: string, words: number): Promise<void> => changeBook(id, () => ({ words }));

export async function getReadingGoal(): Promise<number | null> {
  const goal = await localforage.getItem<number>(GOAL_KEY);
  return goal;
}

export async function getReadingGoalSetAt(): Promise<number> {
  return (await localforage.getItem<number>(`${GOAL_KEY}_set_at`)) ?? 0;
}

export async function setReadingGoal(goal: number, at = Date.now()): Promise<void> {
  await localforage.setItem(GOAL_KEY, goal);
  await localforage.setItem(`${GOAL_KEY}_set_at`, at);
}

export async function getManualFinishedCount(): Promise<number> {
  const count = await localforage.getItem<number>('bide_manual_finished_count');
  return count || 0;
}

export async function setManualFinishedCount(count: number): Promise<void> {
  await localforage.setItem('bide_manual_finished_count', count);
}

export interface CustomList {
  id: string;
  name: string;
  bookIds: string[];
  changedAt?: number;
}

const CUSTOM_LISTS_KEY = 'bide_custom_lists';

export async function getCustomLists(): Promise<CustomList[]> {
  const lists = await localforage.getItem<CustomList[]>(CUSTOM_LISTS_KEY);
  return lists || [];
}

const changeLists = (change: (lists: CustomList[]) => CustomList[]) =>
  inOrder(async () => saveCustomLists(change(await getCustomLists())));

export async function createCustomList(name: string): Promise<CustomList> {
  const list: CustomList = { id: uuidv4(), name, bookIds: [], changedAt: Date.now() };
  await changeLists(lists => [...lists, list]);
  return list;
}

export async function deleteCustomList(id: string): Promise<void> {
  await changeLists(lists => lists.filter(l => l.id !== id));
  await rememberDeletion(`list:${id}`);
}

export function updateCustomListBooks(id: string, bookIds: string[]): Promise<void> {
  return changeLists(lists => lists.map(l => (l.id === id ? { ...l, bookIds, changedAt: Date.now() } : l)));
}

// ==========================================
// HIGHLIGHTS & READING POSITIONS
// ==========================================

export interface Highlight {
  id: string;
  book_id: string;
  cfi_range: string; // EPUB CFI range pointing at the highlighted text
  text: string;
  note?: string;
  color: string;
  created_at: string;
  updated_at?: string;
  /** The chapter it's in, for grouping notes. */
  chapter?: string;
  /** Where it is in a PDF: boxes on each page it touches, as fractions of the page ([x, y, width, height]). */
  pdf?: { page: number; rects: [number, number, number, number][] }[];
  user_id?: string; // Legacy field from early builds; unused
}

/** EPUB positions are CFI strings, PDF positions are 1-based page numbers. */
export type ReadingPosition = string | number;

const highlightsKey = (bookId: string) => `bide_highlights_${bookId}`;
const positionKey = (bookId: string) => `bide_position_${bookId}`;

export async function getHighlights(bookId: string): Promise<Highlight[]> {
  const highlights = await localforage.getItem<Highlight[]>(highlightsKey(bookId));
  return Array.isArray(highlights) ? highlights : [];
}

/** Every highlight, from the books given. */
export async function getAllHighlights(books: BookMetadata[]): Promise<Highlight[]> {
  return (await Promise.all(books.map(b => getHighlights(b.id)))).flat();
}

export async function saveHighlights(bookId: string, highlights: Highlight[]): Promise<void> {
  await localforage.setItem(highlightsKey(bookId), highlights);
}

/** Adds a highlight, or replaces it if it's already there. Returns it as saved. */
export function putHighlight(highlight: Highlight): Promise<Highlight> {
  return inOrder(async () => {
    const saved = { ...highlight, updated_at: new Date().toISOString() };
    const others = (await getHighlights(highlight.book_id)).filter(h => h.id !== highlight.id);
    await saveHighlights(highlight.book_id, [...others, saved]);
    return saved;
  });
}

export async function removeHighlight(highlight: Highlight): Promise<void> {
  await inOrder(async () => {
    await saveHighlights(highlight.book_id, (await getHighlights(highlight.book_id)).filter(h => h.id !== highlight.id));
  });
  await rememberDeletion(`highlight:${highlight.id}`);
}

// What was deleted and when, so another device that still has it doesn't bring it back.
const DELETIONS_KEY = 'bide_deletions';

/** Keys look like "book:size:name", "highlight:id" and "list:id". */
export async function getDeletions(): Promise<Record<string, number>> {
  return (await localforage.getItem<Record<string, number>>(DELETIONS_KEY)) ?? {};
}

export async function setDeletions(deletions: Record<string, number>): Promise<void> {
  await localforage.setItem(DELETIONS_KEY, deletions);
}

const rememberDeletion = (key: string) =>
  inOrder(async () => setDeletions({ ...(await getDeletions()), [key]: Date.now() }));

export async function getReadingPosition(bookId: string): Promise<ReadingPosition | null> {
  return localforage.getItem<ReadingPosition>(positionKey(bookId));
}

export async function saveReadingPosition(bookId: string, position: ReadingPosition): Promise<void> {
  await localforage.setItem(positionKey(bookId), position);
}

// ==========================================
// LEGACY MIGRATION & DURABILITY
// ==========================================

const LEGACY_HIGHLIGHTS_PREFIX = 'bide-highlights-';
const LEGACY_EPUB_POS_PREFIX = 'bide-pos-';
const LEGACY_PDF_PAGE_PREFIX = 'bide-pdf-page-';

/**
 * Early builds kept highlights and reading positions in localStorage, which
 * browsers (notably Safari) may evict and which is capped at ~5MB. Move them
 * into IndexedDB. Idempotent: each legacy key is removed only after its data
 * has been written, so an interrupted run simply resumes next launch.
 */
export async function migrateLegacyLocalStorage(): Promise<void> {
  let keys: string[];
  try {
    keys = Object.keys(localStorage);
  } catch {
    return; // localStorage unavailable (e.g. blocked site data)
  }

  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) continue;

      if (key.startsWith(LEGACY_HIGHLIGHTS_PREFIX)) {
        const bookId = key.slice(LEGACY_HIGHLIGHTS_PREFIX.length);
        const legacy = JSON.parse(raw);
        if (!Array.isArray(legacy)) continue;
        const existing = await getHighlights(bookId);
        await saveHighlights(bookId, mergeHighlights(existing, legacy));
        localStorage.removeItem(key);
      } else if (key.startsWith(LEGACY_EPUB_POS_PREFIX) || key.startsWith(LEGACY_PDF_PAGE_PREFIX)) {
        const isPdf = key.startsWith(LEGACY_PDF_PAGE_PREFIX);
        const bookId = key.slice((isPdf ? LEGACY_PDF_PAGE_PREFIX : LEGACY_EPUB_POS_PREFIX).length);
        const position: ReadingPosition = isPdf ? parseInt(raw, 10) : raw;
        if (isPdf && !Number.isFinite(position)) continue;
        // A position already in IndexedDB is newer than the legacy one.
        if ((await getReadingPosition(bookId)) === null) {
          await saveReadingPosition(bookId, position);
        }
        localStorage.removeItem(key);
      }
    } catch (err) {
      console.warn('Failed to migrate legacy storage key:', key, err);
    }
  }
}

/**
 * Ask the browser not to evict Bide's data under storage pressure. Chrome
 * decides silently; Firefox may show a one-time prompt, so we only ask once
 * the user has books worth keeping.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// ==========================================
// BULK ACCESS (used by backup / restore)
// ==========================================

export async function getBookFile(metadata: BookMetadata): Promise<File | null> {
  const stored = await localforage.getItem<unknown>(`bide_file_${metadata.id}`);
  return stored === null ? null : toBookFile(stored, metadata);
}

export async function storeBookFile(id: string, blob: Blob): Promise<void> {
  await localforage.setItem(`bide_file_${id}`, blob);
}

export async function setReadingActivity(activity: Record<string, number>): Promise<void> {
  await localforage.setItem(ACTIVITY_KEY, activity);
}

export async function saveCustomLists(lists: CustomList[]): Promise<void> {
  await localforage.setItem(CUSTOM_LISTS_KEY, lists);
}

const LAST_BACKUP_KEY = 'bide_last_backup_at';
const BACKUP_SNOOZE_KEY = 'bide_backup_reminder_snoozed_until';

export async function getLastBackupAt(): Promise<number | null> {
  return localforage.getItem<number>(LAST_BACKUP_KEY);
}

export async function markBackupDone(): Promise<void> {
  await localforage.setItem(LAST_BACKUP_KEY, Date.now());
}

export async function getBackupSnoozedUntil(): Promise<number | null> {
  return localforage.getItem<number>(BACKUP_SNOOZE_KEY);
}

export async function snoozeBackupReminder(days: number): Promise<void> {
  await localforage.setItem(BACKUP_SNOOZE_KEY, Date.now() + days * 24 * 60 * 60 * 1000);
}

/** Add a book, or return the existing one if this exact file is already in the library. */
export async function addOrFindBook(file: File): Promise<BookMetadata> {
  const existing = (await getAllBookMetadata()).find(b => sameFile(b) === sameFile(file));
  return existing ?? saveBook(file);
}
