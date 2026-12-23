import { mergeHighlights } from './highlights';
import { PREFERENCE_PREFIX, renamePreferences } from './preferences';
import { mergeLogs, type ReadingLog } from './reading-log';
import {
  exclusively, getAllBookMetadata, getBooksWithCovers, getCustomLists, getDeletions, getHighlights, getManualFinishedCount, getReadingActivity,
  getReadingGoal, getReadingGoalSetAt, getReadingLog, getReadingPosition, sameFile, saveAllBookMetadata, saveCustomLists, saveHighlights,
  saveReadingPosition, setDeletions, setManualFinishedCount, setReadingActivity, setReadingGoal, setReadingLog, storeBookFile, removeBookData,
} from './storage';
import type { BookMetadata, CustomList, Highlight, ReadingPosition } from './storage';

export const FORMAT = 'bide-backup';
const OLD_FORMAT = 'lexiq-backup';
export const VERSION = 1;

/** A whole library apart from the book files. What a backup and a synced folder contain. */
export interface LibraryData {
  format: typeof FORMAT;
  version: number;
  kind: 'full' | 'notes';
  createdAt: string;
  books: BookMetadata[];
  highlights: Record<string, Highlight[]>;
  positions: Record<string, ReadingPosition>;
  activity: Record<string, number>;
  /** Missing from backups made before bide counted words. */
  log?: ReadingLog;
  readingGoal: number | null;
  readingGoalSetAt?: number;
  manualFinishedCount: number;
  customLists: CustomList[];
  deletions?: Record<string, number>;
  /** Reader and app preferences that live in localStorage (theme, fonts, layout). */
  preferences: Record<string, string>;
}

export interface MergeSummary {
  booksAdded: number;
  booksUpdated: number;
  /** Known from the data, but without a file to open. */
  booksSkipped: number;
  highlightsAdded: number;
}

export class BackupError extends Error {}

export function parseLibrary(json: string): LibraryData {
  let data: Omit<LibraryData, 'format'> & { format: string };
  try {
    data = JSON.parse(json);
  } catch {
    throw new BackupError('This file is not a valid bide backup.');
  }
  if (![FORMAT, OLD_FORMAT].includes(data?.format) || !Array.isArray(data.books)) throw new BackupError('This file is not a bide backup.');
  if (data.version > VERSION) {
    throw new BackupError('This backup was made by a newer version of bide. Reload bide to update it, then try again.');
  }
  return { ...data, format: FORMAT, preferences: renamePreferences(data.preferences ?? {}) };
}

function readPreferences(): Record<string, string> {
  try {
    return Object.fromEntries(
      Object.keys(localStorage).filter(k => k.startsWith(PREFERENCE_PREFIX)).sort().map(k => [k, localStorage.getItem(k) ?? '']),
    );
  } catch {
    return {}; // localStorage unavailable; preferences are optional
  }
}

/** "notes" leaves out covers, which are made again from the book, to keep it small and readable. */
export async function collectLibrary(kind: LibraryData['kind']): Promise<LibraryData> {
  const books = await (kind === 'full' ? getBooksWithCovers() : getAllBookMetadata());
  const highlights: LibraryData['highlights'] = {};
  const positions: LibraryData['positions'] = {};
  for (const book of books) {
    const [marks, position] = await Promise.all([getHighlights(book.id), getReadingPosition(book.id)]);
    if (marks.length) highlights[book.id] = marks;
    if (position !== null) positions[book.id] = position;
  }
  return {
    format: FORMAT,
    version: VERSION,
    kind,
    createdAt: new Date().toISOString(),
    books: kind === 'notes' ? books.map(({ coverImage: _, ...rest }) => rest) : books,
    highlights,
    positions,
    activity: await getReadingActivity(),
    log: await getReadingLog(),
    readingGoal: await getReadingGoal(),
    readingGoalSetAt: await getReadingGoalSetAt(),
    manualFinishedCount: await getManualFinishedCount(),
    customLists: await getCustomLists(),
    deletions: await getDeletions(),
    preferences: readPreferences(),
  };
}

const readAt = (b: BookMetadata) => b.lastRead ?? 0;
const editedAt = (b: BookMetadata) => b.changedAt ?? 0;
const touchedAt = (b: BookMetadata) => Math.max(b.addedAt, readAt(b), editedAt(b));

/** Each part of a book's record comes from whichever copy changed it last. */
function mergeBook(mine: BookMetadata, theirs: BookMetadata): BookMetadata {
  const place = readAt(theirs) > readAt(mine) ? theirs : mine;
  const names = editedAt(theirs) > editedAt(mine) && theirs.title ? theirs : mine;
  const status = Math.max(readAt(theirs), editedAt(theirs)) > Math.max(readAt(mine), editedAt(mine)) ? theirs : mine;
  return {
    ...mine,
    progress: place.progress,
    currentPage: place.currentPage,
    totalPages: place.totalPages,
    lastRead: place.lastRead,
    title: names.title,
    author: names.author,
    status: status.status,
    finishedAt: status.finishedAt,
    words: mine.words ?? theirs.words,
    changedAt: Math.max(editedAt(mine), editedAt(theirs)) || undefined,
  };
}

export interface MergeOptions {
  readBook: (book: BookMetadata) => Promise<Blob | null>;
  /**
   * True when syncing: something deleted on one device goes from the others, unless it was used since.
   * False when restoring a backup, where getting deleted things back is the point.
   */
  honorDeletions: boolean;
}

/** Combines another copy of a library with this one. Merging the same copy twice changes nothing more. */
export function mergeLibrary(data: LibraryData, { readBook, honorDeletions }: MergeOptions): Promise<MergeSummary> {
  return exclusively(async () => {
    const summary: MergeSummary = { booksAdded: 0, booksUpdated: 0, booksSkipped: 0, highlightsAdded: 0 };
    const now = Date.now();
    const deletions = await getDeletions();
    if (honorDeletions) {
      for (const [key, at] of Object.entries(data.deletions ?? {})) deletions[key] = Math.max(deletions[key] ?? 0, at);
      await setDeletions(deletions);
    }
    const deleted = (key: string, touched: number) => (deletions[key] ?? 0) > touched;

    // ── Books ──
    let library = await getAllBookMetadata();
    const localId = new Map<string, string>(); // their id -> our id
    const theirPlace = new Set<string>(); // their ids whose reading position should win
    for (const book of data.books) {
      // The same book is either the same id, or the same file added on both devices.
      const mine = library.find(b => b.id === book.id) ?? library.find(b => sameFile(b) === sameFile(book));
      if (mine) {
        localId.set(book.id, mine.id);
        if (readAt(book) > readAt(mine)) {
          theirPlace.add(book.id);
          summary.booksUpdated++;
        }
        library = library.map(b => (b === mine ? mergeBook(mine, book) : b));
        continue;
      }
      const wasDeleted = deleted(`book:${sameFile(book)}`, touchedAt(book));
      if (honorDeletions && wasDeleted) continue;
      const file = await readBook(book);
      if (!file) {
        summary.booksSkipped++;
        continue;
      }
      await storeBookFile(book.id, file.slice(0, file.size, book.type === 'epub' ? 'application/epub+zip' : 'application/pdf'));
      library.push({ ...book, detailsRead: !!book.coverImage, ...(wasDeleted ? { changedAt: now } : {}) });
      localId.set(book.id, book.id);
      theirPlace.add(book.id);
      summary.booksAdded++;
    }
    const gone = honorDeletions ? library.filter(b => deleted(`book:${sameFile(b)}`, touchedAt(b))) : [];
    for (const book of gone) await removeBookData(book.id);
    library = library.filter(b => !gone.includes(b)).sort((a, b) => b.addedAt - a.addedAt);
    await saveAllBookMetadata(library);

    // ── Highlights and places ──
    const kept = new Set(library.map(b => b.id));
    for (const [theirs, mine] of localId) {
      if (!kept.has(mine)) continue;
      const before = await getHighlights(mine);
      const known = new Set(before.map(h => h.id));
      const incoming = (data.highlights?.[theirs] ?? []).map(h => ({
        ...h,
        book_id: mine,
        // Brought back on purpose, so it has to be newer than its own deletion.
        ...(!honorDeletions && !known.has(h.id) && deletions[`highlight:${h.id}`] ? { updated_at: new Date(now).toISOString() } : {}),
      }));
      const after = mergeHighlights(before, incoming, honorDeletions ? deletions : {});
      summary.highlightsAdded += after.filter(h => !known.has(h.id)).length;
      if (incoming.length || after.length !== before.length) await saveHighlights(mine, after);

      const position = data.positions?.[theirs];
      if (position !== undefined && (theirPlace.has(theirs) || (await getReadingPosition(mine)) === null)) {
        await saveReadingPosition(mine, position);
      }
    }

    // ── Lists ──
    let lists = await getCustomLists();
    for (const list of data.customLists ?? []) {
      const bookIds = list.bookIds.map(id => localId.get(id)).filter(id => id !== undefined && kept.has(id)) as string[];
      const mine = lists.find(l => l.id === list.id);
      if (mine && honorDeletions) {
        if ((list.changedAt ?? 0) > (mine.changedAt ?? 0)) Object.assign(mine, { ...list, bookIds });
      } else if (mine) {
        mine.bookIds = [...new Set([...mine.bookIds, ...bookIds])];
      } else if (!honorDeletions || !deleted(`list:${list.id}`, list.changedAt ?? 0)) {
        lists.push({ ...list, bookIds, ...(honorDeletions ? {} : { changedAt: now }) });
      }
    }
    if (honorDeletions) lists = lists.filter(l => !deleted(`list:${l.id}`, l.changedAt ?? 0));
    await saveCustomLists(lists);

    // ── Reading days and goal ──
    // Two devices can't tell how much of a day they share, so keep the larger count rather than add them up.
    const activity = await getReadingActivity();
    for (const [day, minutes] of Object.entries(data.activity ?? {})) activity[day] = Math.max(activity[day] ?? 0, minutes);
    await setReadingActivity(activity);
    await setReadingLog(mergeLogs(await getReadingLog(), data.log ?? {}, id => localId.get(id) ?? id));

    const newerGoal = (data.readingGoalSetAt ?? 0) > (await getReadingGoalSetAt());
    if (typeof data.readingGoal === 'number' && (newerGoal || (await getReadingGoal()) === null)) {
      await setReadingGoal(data.readingGoal, data.readingGoalSetAt ?? 0);
    }
    if ((data.manualFinishedCount ?? 0) > (await getManualFinishedCount())) await setManualFinishedCount(data.manualFinishedCount);

    // ── Preferences: only what this browser hasn't set yet ──
    try {
      for (const [key, value] of Object.entries(data.preferences ?? {})) {
        if (key.startsWith(PREFERENCE_PREFIX) && localStorage.getItem(key) === null) localStorage.setItem(key, value);
      }
    } catch {
      // localStorage unavailable; preferences are optional
    }
    return summary;
  });
}
