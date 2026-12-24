import { collectLibrary, mergeLibrary, parseLibrary, type LibraryData, type MergeSummary } from './library-data';
import { getAllBookMetadata, getBookFile, getDeletions, sameFile } from './storage';
import type { BookMetadata } from './storage';

/** A folder that something else, like iCloud Drive or Dropbox, copies between devices. */
export interface SyncFolder {
  /** File names in a directory, "" for the top. */
  list: (directory: string) => Promise<string[]>;
  read: (path: string) => Promise<Blob | null>;
  write: (path: string, data: Blob) => Promise<void>;
  remove?: (path: string) => Promise<void>;
}

export interface SyncSummary {
  booksAdded: number;
  highlightsAdded: number;
  /** Books other devices have, whose files haven't reached this folder yet. */
  booksWaiting: number;
  /** Whether anything here is different from before. */
  changed: boolean;
}

const DEVICE_FILE = /^bide-[\w-]+\.json$/;

/** A name people recognize in the folder. The size tells apart different files with the same name. */
function fileName(key: string): string {
  const [, size, name] = key.match(/^(\d+):(.*)$/s)!;
  const dot = name.lastIndexOf('.');
  const safe = (text: string) => text.replace(/[\\/:*?"<>|\p{Cc}]/gu, '_');
  return dot > 0 ? `${safe(name.slice(0, dot))} (${size})${safe(name.slice(dot))}` : `${safe(name)} (${size})`;
}
const bookPath = (book: BookMetadata) => `books/${fileName(sameFile(book))}`;

const contents = (data: LibraryData) => JSON.stringify({ ...data, createdAt: '' });

/**
 * Brings this device and a shared folder in step. Every device writes only its own file and reads
 * everyone else's, so two of them can never overwrite each other, whatever order the folder syncs in.
 */
export async function syncWith(folder: SyncFolder, deviceId: string): Promise<SyncSummary> {
  const mine = `bide-${deviceId}.json`;
  const summary: SyncSummary = { booksAdded: 0, highlightsAdded: 0, booksWaiting: 0, changed: false };
  const atFirst = contents(await collectLibrary('notes'));

  for (const name of await folder.list('')) {
    if (name === mine || !DEVICE_FILE.test(name)) continue;
    let merged: MergeSummary;
    try {
      const file = await folder.read(name);
      if (!file) continue;
      const data = parseLibrary(await file.text());
      merged = await mergeLibrary(data, { readBook: book => folder.read(bookPath(book)), honorDeletions: true });
    } catch (err) {
      console.warn(`Skipped ${name}, which may still be on its way:`, err);
      continue;
    }
    summary.booksAdded += merged.booksAdded;
    summary.highlightsAdded += merged.highlightsAdded;
    summary.booksWaiting += merged.booksSkipped;
  }

  // Books go first, so nobody reads about one that isn't there.
  const books = (await getAllBookMetadata()).filter(b => !b.notesOnly);
  const paths = new Set(books.map(bookPath));
  const there = new Set((await folder.list('books')).map(name => `books/${name}`));
  for (const book of books) {
    if (there.has(bookPath(book))) continue;
    const file = await getBookFile(book);
    if (file) await folder.write(bookPath(book), file);
  }
  for (const key of Object.keys(await getDeletions())) {
    const path = key.startsWith('book:') ? `books/${fileName(key.slice(5))}` : '';
    if (there.has(path) && !paths.has(path)) await folder.remove?.(path);
  }

  const data = await collectLibrary('notes');
  summary.changed = contents(data) !== atFirst;
  const before = await folder.read(mine);
  let same = false;
  try {
    same = !!before && contents(parseLibrary(await before.text())) === contents(JSON.parse(JSON.stringify(data)));
  } catch {
    // Damaged. Writing it again repairs it.
  }
  if (!same) await folder.write(mine, new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }));
  return summary;
}
