import { describe, expect, it, vi } from 'vitest';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { epubFile } from '../test/make-epub';
import { switchDevice } from '../test/setup';
import { BackupError, createFullBackup, restoreBackup } from './backup';
import { collectLibrary } from './library-data';
import {
  createCustomList, deleteBook, getAllBookMetadata, getBookById, getBooksWithCovers, saveAllBookMetadata, getCustomLists, getHighlights, getReadingGoal, getReadingPosition,
  logReading, getReadingActivity, getReadingLog, putHighlight, removeHighlight, saveBook, saveReadingPosition, setReadingGoal, updateBookProgress, updateCustomListBooks,
} from './storage';
import type { Highlight } from './storage';

const mark = (book_id: string, over: Partial<Highlight> = {}): Highlight => ({
  id: 'h1', book_id, cfi_range: 'epubcfi(/6/2!/4/2,/1:0,/1:5)', text: 'The water', color: '#f6cf57', created_at: '2026-01-01T00:00:00.000Z', ...over,
});
const asFile = (blob: Blob, name: string) => new File([blob], name);

const notesFile = async () => new File([JSON.stringify(await collectLibrary('notes'))], 'n.json');

async function fillLibrary() {
  const book = await saveBook(epubFile());
  await putHighlight(mark(book.id));
  await saveReadingPosition(book.id, 'epubcfi(/6/4!/4/2)');
  await updateBookProgress(book.id, 42);
  await setReadingGoal(12);
  await logReading(book.id, { minutes: 20, words: 5000 });
  const list = await createCustomList('Beach');
  await updateCustomListBooks(list.id, [book.id]);
  return book;
}

describe('a full backup', () => {
  it('brings everything back on an empty device', async () => {
    const book = await fillLibrary();
    const zip = asFile(await createFullBackup(), 'b.zip');
    switchDevice('b');
    expect(await restoreBackup(zip)).toMatchObject({ booksAdded: 1, highlightsAdded: 1, booksSkipped: 0 });
    expect((await getBookById(book.id))?.file.size).toBe(book.size);
    expect((await getAllBookMetadata())[0]).toMatchObject({ title: 'The Quiet Shore', progress: 42, status: 'reading' });
    expect(await getHighlights(book.id)).toHaveLength(1);
    expect(await getReadingPosition(book.id)).toBe('epubcfi(/6/4!/4/2)');
    expect(await getReadingGoal()).toBe(12);
    expect(Object.values(await getReadingActivity())).toEqual([20]);
    expect(Object.values(await getReadingLog())[0].books[book.id]).toEqual({ minutes: 20, words: 5000 });
    expect((await getCustomLists())[0]).toMatchObject({ name: 'Beach', bookIds: [book.id] });
  });

  it('includes covers', async () => {
    const book = await fillLibrary();
    await saveAllBookMetadata([{ ...book, coverImage: 'data:cover' }]);
    const zip = asFile(await createFullBackup(), 'b.zip');
    switchDevice('b');
    await restoreBackup(zip);
    expect((await getBooksWithCovers())[0].coverImage).toBe('data:cover');
  });

  it('can be from when bide was called lexiq', async () => {
    const book = await fillLibrary();
    localStorage.setItem('bide-app-theme', 'dark');
    const { 'bide-backup.json': json, ...files } = unzipSync(new Uint8Array(await (await createFullBackup()).arrayBuffer()));
    const old = strToU8(strFromU8(json).replace('"bide-backup"', '"lexiq-backup"').replace('bide-app-theme', 'lexiq-app-theme'));
    localStorage.clear();
    switchDevice('b');
    expect(await restoreBackup(new File([zipSync({ 'lexiq-backup.json': old, ...files }) as Uint8Array<ArrayBuffer>], 'lexiq-backup-2026-12-01.zip'))).toMatchObject({ booksAdded: 1 });
    expect(await getHighlights(book.id)).toHaveLength(1);
    expect(localStorage.getItem('bide-app-theme')).toBe('dark');
  });

  it('changes nothing the second time', async () => {
    await fillLibrary();
    const zip = asFile(await createFullBackup(), 'b.zip');
    expect(await restoreBackup(zip)).toEqual({ booksAdded: 0, booksUpdated: 0, booksSkipped: 0, highlightsAdded: 0 });
    expect(await getAllBookMetadata()).toHaveLength(1);
  });

  it('brings back things that were deleted since, because that’s what it’s for', async () => {
    const book = await fillLibrary();
    const zip = asFile(await createFullBackup(), 'b.zip');
    await removeHighlight(mark(book.id));
    await restoreBackup(zip);
    expect(await getHighlights(book.id)).toHaveLength(1);
    await deleteBook(book.id);
    await restoreBackup(zip);
    expect(await getAllBookMetadata()).toHaveLength(1);
  });

  it('attaches notes to the same file added separately on another device', async () => {
    await fillLibrary();
    const notes = await notesFile();
    switchDevice('b');
    const here = await saveBook(epubFile());
    await restoreBackup(notes);
    expect((await getHighlights(here.id))[0].book_id).toBe(here.id);
    expect((await getCustomLists())[0].bookIds).toEqual([here.id]);
  });

  it('counts books it has notes for but not the file', async () => {
    await fillLibrary();
    const notes = await notesFile();
    switchDevice('b');
    expect(await restoreBackup(notes)).toMatchObject({ booksAdded: 0, booksSkipped: 1 });
  });
});

describe('a file that isn’t a backup', () => {
  it.each([['hello', 'x.json'], ['{"a":1}', 'x.json'], ['PK nonsense', 'x.zip']])('is turned down: %s', async (text, name) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(restoreBackup(new File([text], name))).rejects.toBeInstanceOf(BackupError);
  });
});
