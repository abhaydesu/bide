import { Zip, ZipDeflate, ZipPassThrough, strFromU8, strToU8, unzip } from 'fflate';
import type { Unzipped } from 'fflate';
import { BackupError, collectLibrary, mergeLibrary, parseLibrary, type LibraryData, type MergeSummary } from './library-data';
import { getBookFile, markBackupDone } from './storage';
import type { BookMetadata } from './storage';
import { tellOtherTabs } from './tabs';

export { BackupError };
export type { MergeSummary as RestoreSummary };

const DATA_FILE = 'bide-backup.json';
/** From when bide was called lexiq. */
const OLD_DATA_FILE = 'lexiq-backup.json';

const bookPath = (book: BookMetadata) => `books/${book.id}.${book.type}`;

/** Everything: book files, notes, progress, stats and preferences, as one .zip. */
export async function createFullBackup(): Promise<Blob> {
  const data = await collectLibrary('full');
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
    if (book.notesOnly) continue;
    const file = await getBookFile(book);
    if (!file) {
      console.warn('Skipping book with missing file in backup:', book.id);
      continue;
    }
    // Nearly every book is already compressed; store them as-is.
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
  const data = await collectLibrary('notes');
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}

export function backupFileName(kind: LibraryData['kind']): string {
  const d = new Date();
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return kind === 'full' ? `bide-backup-${date}.zip` : `bide-notes-${date}.json`;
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

function unzipAsync(bytes: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => {
    unzip(bytes, (err, files) => (err ? reject(err) : resolve(files)));
  });
}

async function readBackupFile(file: File): Promise<{ data: LibraryData; files: Unzipped | null }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"

  if (!isZip) {
    return { data: parseLibrary(new TextDecoder().decode(bytes)), files: null };
  }

  let files: Unzipped;
  try {
    files = await unzipAsync(bytes);
  } catch {
    throw new BackupError('This backup archive is damaged and could not be opened.');
  }
  const json = files[DATA_FILE] ?? files[OLD_DATA_FILE];
  if (!json) throw new BackupError('This archive is not a bide backup.');
  return { data: parseLibrary(strFromU8(json)), files };
}

/** Adds a backup to this library. Nothing here is ever deleted, and things deleted since come back. */
export async function restoreBackup(file: File): Promise<MergeSummary> {
  const { data, files } = await readBackupFile(file);
  const summary = await mergeLibrary(data, {
    readBook: async book => {
      const bytes = files?.[bookPath(book)];
      return bytes ? new Blob([bytes as BlobPart]) : null;
    },
    honorDeletions: false,
  });
  tellOtherTabs();
  return summary;
}
