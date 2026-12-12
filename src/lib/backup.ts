import { Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8, unzip } from 'fflate';
import type { Unzipped } from 'fflate';
import {
  getAllBookMetadata,
  getBookFile,
  getCustomLists,
  getHighlights,
  getManualFinishedCount,
  getReadingActivity,
  getReadingGoal,
  getReadingPosition,
  markBackupDone,
  saveAllBookMetadata,
  saveCustomLists,
  saveHighlights,
  saveReadingPosition,
  setManualFinishedCount,
  setReadingActivity,
  setReadingGoal,
  storeBookFile,
} from './storage';
import type { BookMetadata, CustomList, Highlight, ReadingPosition } from './storage';

const FORMAT = 'lexiq-backup';
const VERSION = 1;
const DATA_FILE = 'lexiq-backup.json';
const PREFERENCE_PREFIX = 'lexiq-';

export interface BackupData {
  format: typeof FORMAT;
  version: number;
  kind: 'full' | 'notes';
  createdAt: string;
  books: BookMetadata[];
  highlights: Record<string, Highlight[]>;
  positions: Record<string, ReadingPosition>;
  activity: Record<string, number>;
  readingGoal: number | null;
  manualFinishedCount: number;
  customLists: CustomList[];
  /** Reader/app preferences that live in localStorage (theme, fonts, view modes). */
  preferences: Record<string, string>;
}

export interface RestoreSummary {
  booksAdded: number;
  booksUpdated: number;
  booksSkipped: number; // in a notes-only backup, but not in this library
  highlightsAdded: number;
}

// ==========================================
// EXPORT
// ==========================================

function readPreferences(): Record<string, string> {
  const prefs: Record<string, string> = {};
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PREFERENCE_PREFIX)) continue;
      const value = localStorage.getItem(key);
      if (value !== null) prefs[key] = value;
    }
  } catch {
    // localStorage unavailable; preferences are optional
  }
  return prefs;
}

async function collectData(kind: BackupData['kind']): Promise<BackupData> {
  const books = await getAllBookMetadata();
  const highlights: BackupData['highlights'] = {};
  const positions: BackupData['positions'] = {};

  for (const book of books) {
    const [bookHighlights, position] = await Promise.all([
      getHighlights(book.id),
      getReadingPosition(book.id),
    ]);
    if (bookHighlights.length > 0) highlights[book.id] = bookHighlights;
    if (position !== null) positions[book.id] = position;
  }

  return {
    format: FORMAT,
    version: VERSION,
    kind,
    createdAt: new Date().toISOString(),
    // Covers are regenerated from the book file, so leave them out of the
    // lightweight notes export to keep it small and readable.
    books: kind === 'notes' ? books.map(({ coverImage: _cover, ...rest }) => rest) : books,
    highlights,
    positions,
    activity: await getReadingActivity(),
    readingGoal: await getReadingGoal(),
    manualFinishedCount: await getManualFinishedCount(),
    customLists: await getCustomLists(),
    preferences: readPreferences(),
  };
}

const bookPath = (book: BookMetadata) => `books/${book.id}.${book.type}`;

/** Everything: book files, notes, progress, stats and preferences, as one .zip. */
export async function createFullBackup(): Promise<Blob> {
  const data = await collectData('full');
  const chunks: Uint8Array[] = [];
  let finish!: () => void;
  let fail!: (err: Error) => void;
  const done = new Promise<void>((resolve, reject) => { finish = resolve; fail = reject; });

  const zip = new Zip((err, chunk, final) => {
    if (err) return fail(err);
    chunks.push(chunk);
    if (final) finish();
  });

  const json = new ZipDeflate(DATA_FILE, { level: 6 });
  zip.add(json);
  json.push(strToU8(JSON.stringify(data, null, 2)), true);

  for (const book of data.books) {
    const file = await getBookFile(book);
    if (!file) {
      console.warn('Skipping book with missing file in backup:', book.id);
      continue;
    }
    // EPUBs and PDFs are already compressed; store them as-is.
    const entry = new ZipPassThrough(bookPath(book));
    zip.add(entry);
    entry.push(new Uint8Array(await file.arrayBuffer()), true);
  }

  zip.end();
  await done;
  await markBackupDone();
  return new Blob(chunks as BlobPart[], { type: 'application/zip' });
}

/** Notes, progress and stats without book files, as a small .json. */
export async function createNotesExport(): Promise<Blob> {
  const data = await collectData('notes');
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}

export function backupFileName(kind: BackupData['kind']): string {
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return kind === 'full' ? `lexiq-backup-${date}.zip` : `lexiq-notes-${date}.json`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// ==========================================
// RESTORE
// ==========================================

export class BackupError extends Error {}

function unzipAsync(bytes: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => {
    unzip(bytes, (err, files) => (err ? reject(err) : resolve(files)));
  });
}

function parseData(json: string): BackupData {
  let data: BackupData;
  try {
    data = JSON.parse(json);
  } catch {
    throw new BackupError('This file is not a valid Lexiq backup.');
  }
  if (data?.format !== FORMAT || !Array.isArray(data.books)) {
    throw new BackupError('This file is not a Lexiq backup.');
  }
  if (data.version > VERSION) {
    throw new BackupError('This backup was made by a newer version of Lexiq. Please update and try again.');
  }
  return data;
}

async function readBackupFile(file: File): Promise<{ data: BackupData; files: Unzipped | null }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"

  if (!isZip) {
    return { data: parseData(new TextDecoder().decode(bytes)), files: null };
  }

  let files: Unzipped;
  try {
    files = await unzipAsync(bytes);
  } catch {
    throw new BackupError('This backup archive is damaged and could not be opened.');
  }
  if (!files[DATA_FILE]) throw new BackupError('This archive is not a Lexiq backup.');
  return { data: parseData(strFromU8(files[DATA_FILE])), files };
}

function newerHighlight(a: Highlight, b: Highlight): Highlight {
  return (Date.parse(b.created_at) || 0) > (Date.parse(a.created_at) || 0) ? b : a;
}

/**
 * Merge a backup into the current library. Nothing local is ever deleted:
 * missing books are added, highlights are merged by id, and progress is taken
 * from whichever side was read more recently.
 */
export async function restoreBackup(file: File): Promise<RestoreSummary> {
  const { data, files } = await readBackupFile(file);
  const summary: RestoreSummary = { booksAdded: 0, booksUpdated: 0, booksSkipped: 0, highlightsAdded: 0 };

  const library = await getAllBookMetadata();
  const idMap = new Map<string, string>(); // backup book id -> local book id
  const backupIsNewer = new Set<string>(); // backup ids whose progress should win

  for (const book of data.books) {
    // Same book: same id (restoring onto the same browser), or the same file
    // re-added elsewhere (same name and size).
    const local =
      library.find(l => l.id === book.id) ??
      library.find(l => l.name === book.name && l.size === book.size && l.type === book.type);

    if (local) {
      idMap.set(book.id, local.id);
      if ((book.lastRead ?? 0) > (local.lastRead ?? 0)) {
        backupIsNewer.add(book.id);
        Object.assign(local, {
          status: book.status,
          progress: book.progress,
          currentPage: book.currentPage,
          totalPages: book.totalPages,
          lastRead: book.lastRead,
        });
        summary.booksUpdated++;
      }
      continue;
    }

    const bytes = files?.[bookPath(book)];
    if (!bytes) {
      summary.booksSkipped++;
      continue;
    }
    const mime = book.type === 'epub' ? 'application/epub+zip' : 'application/pdf';
    await storeBookFile(book.id, new Blob([bytes as BlobPart], { type: mime }));
    library.push(book);
    idMap.set(book.id, book.id);
    backupIsNewer.add(book.id);
    summary.booksAdded++;
  }

  library.sort((a, b) => b.addedAt - a.addedAt);
  await saveAllBookMetadata(library);

  // Highlights and positions
  for (const [backupId, localId] of idMap) {
    const incoming = data.highlights?.[backupId] ?? [];
    if (incoming.length > 0) {
      const merged = new Map((await getHighlights(localId)).map(h => [h.id, h]));
      for (const h of incoming) {
        const existing = merged.get(h.id);
        if (!existing) summary.highlightsAdded++;
        merged.set(h.id, { ...(existing ? newerHighlight(existing, h) : h), book_id: localId });
      }
      await saveHighlights(localId, [...merged.values()]);
    }

    const position = data.positions?.[backupId];
    if (position !== undefined && (backupIsNewer.has(backupId) || (await getReadingPosition(localId)) === null)) {
      await saveReadingPosition(localId, position);
    }
  }

  // Reading stats: a day's minutes can only have been logged on one device's
  // timeline, so keep the larger value rather than double counting.
  const activity = await getReadingActivity();
  for (const [day, minutes] of Object.entries(data.activity ?? {})) {
    activity[day] = Math.max(activity[day] ?? 0, minutes);
  }
  await setReadingActivity(activity);

  if ((await getReadingGoal()) === null && typeof data.readingGoal === 'number') {
    await setReadingGoal(data.readingGoal);
  }
  if ((data.manualFinishedCount ?? 0) > (await getManualFinishedCount())) {
    await setManualFinishedCount(data.manualFinishedCount);
  }

  // Reading lists: merge by id, remapping book ids and dropping unknown books.
  const lists = await getCustomLists();
  for (const list of data.customLists ?? []) {
    const bookIds = list.bookIds.map(id => idMap.get(id)).filter((id): id is string => !!id);
    const existing = lists.find(l => l.id === list.id);
    if (existing) {
      existing.bookIds = [...new Set([...existing.bookIds, ...bookIds])];
    } else {
      lists.push({ ...list, bookIds });
    }
  }
  await saveCustomLists(lists);

  // Preferences: only fill in what this browser hasn't set yet.
  try {
    for (const [key, value] of Object.entries(data.preferences ?? {})) {
      if (key.startsWith(PREFERENCE_PREFIX) && localStorage.getItem(key) === null) {
        localStorage.setItem(key, value);
      }
    }
  } catch {
    // localStorage unavailable; preferences are optional
  }

  return summary;
}
