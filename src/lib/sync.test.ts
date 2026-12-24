import { beforeEach, describe, expect, it } from 'vitest';
import { epubFile } from '../test/make-epub';
import { switchDevice } from '../test/setup';
import {
  addBookmark, createCustomList, deleteBook, deleteCustomList, getAllBookMetadata, getBookById, getBookmarks, getCustomLists, getHighlights, getReadingGoal, getReadingLog, getReadingPosition, getSavedWords, logReading,
  putHighlight, removeBookmark, removeHighlight, removeWord, saveBook, saveReadingPosition, saveWord, setReadingGoal, updateBookMetadataDetails, updateBookProgress, updateBookStatus, updateCustomListBooks,
} from './storage';
import type { Highlight } from './storage';
import { syncWith, type SyncFolder } from './sync';

/** A shared folder, like one kept in iCloud Drive or Dropbox. */
class MemoryFolder implements SyncFolder {
  files = new Map<string, Blob>();
  writes = 0;
  async list(directory: string) {
    const prefix = directory ? `${directory}/` : '';
    return [...this.files.keys()].filter(f => f.startsWith(prefix) && !f.slice(prefix.length).includes('/')).map(f => f.slice(prefix.length));
  }
  async read(path: string) { return this.files.get(path) ?? null; }
  async write(path: string, data: Blob) { this.writes += 1; this.files.set(path, data); }
}

let folder: MemoryFolder;
beforeEach(() => { folder = new MemoryFolder(); });

const tick = () => new Promise(r => setTimeout(r, 3));
const on = async <T>(device: string, task: () => Promise<T>) => { switchDevice(device); await tick(); return task(); };
const sync = (device: string) => on(device, () => syncWith(folder, device));
const mark = (book_id: string, id = 'h1', note?: string): Highlight => {
  const now = new Date().toISOString();
  return { id, book_id, cfi_range: 'epubcfi(/6/2!/4/2,/1:0,/1:5)', text: 'The water', color: '#f6cf57', created_at: now, updated_at: now, note };
};

describe('keeping two devices in step through a folder', () => {
  it('carries books, places and notes across', async () => {
    const book = await on('a', () => saveBook(epubFile()));
    await putHighlight(mark(book.id));
    await saveReadingPosition(book.id, 'epubcfi(/6/4!/4/2)');
    await updateBookProgress(book.id, 50);
    await sync('a');
    expect(await sync('b')).toMatchObject({ booksAdded: 1 });
    const there = await getBookById(book.id);
    expect(there).toMatchObject({ title: 'The Quiet Shore', progress: 50 });
    expect(there?.file.size).toBe(book.size);
    expect(await getHighlights(book.id)).toHaveLength(1);
    expect(await getReadingPosition(book.id)).toBe('epubcfi(/6/4!/4/2)');
  });

  it('continues from whichever device read last', async () => {
    const book = await on('a', () => saveBook(epubFile()));
    await sync('a');
    await sync('b');
    await on('a', async () => { await updateBookProgress(book.id, 20); await saveReadingPosition(book.id, 'early'); });
    await on('b', async () => { await updateBookProgress(book.id, 60); await saveReadingPosition(book.id, 'late'); });
    await sync('b');
    await sync('a');
    expect(await getReadingPosition(book.id)).toBe('late');
    expect((await getAllBookMetadata())[0].progress).toBe(60);
    await sync('b');
    expect(await getReadingPosition(book.id)).toBe('late');
  });

  it('keeps one count of reading for a file that was added on both devices', async () => {
    const a = await on('a', () => saveBook(epubFile()));
    await logReading(a.id, { minutes: 20, words: 5000 });
    const b = await on('b', () => saveBook(epubFile()));
    await logReading(b.id, { minutes: 30, words: 4000 });
    await updateBookProgress(b.id, 100);
    await sync('b');
    await sync('a');
    await sync('b');
    await sync('a');
    expect(Object.values(await getReadingLog())[0].books).toEqual({ [a.id]: { minutes: 30, words: 5000 } });
    expect((await getAllBookMetadata())[0].finishedAt).toBeGreaterThan(0);
  });

  it('passes on deleted highlights and edited notes', async () => {
    const book = await on('a', () => saveBook(epubFile()));
    await putHighlight(mark(book.id, 'h1'));
    await putHighlight(mark(book.id, 'h2'));
    await sync('a');
    await sync('b');
    await on('b', async () => { await removeHighlight(mark(book.id, 'h1')); await putHighlight(mark(book.id, 'h2', 'From b')); });
    await sync('b');
    await sync('a');
    expect((await getHighlights(book.id)).map(h => [h.id, h.note])).toEqual([['h2', 'From b']]);
  });

  it('passes on bookmarks, and taking them away', async () => {
    const book = await on('a', () => saveBook(epubFile()));
    const marks = [1, 2].map(n => ({ id: `m${n}`, book_id: book.id, position: `epubcfi(/6/${n * 2}!/4/2)`, created_at: new Date().toISOString() }));
    for (const m of marks) await addBookmark(m);
    await sync('a');
    await sync('b');
    const there = (await getAllBookMetadata())[0].id;
    expect((await getBookmarks(there)).map(b => b.id).sort()).toEqual(['m1', 'm2']);
    await tick();
    await removeBookmark(marks[0]);
    await sync('b');
    await sync('a');
    expect((await getBookmarks(book.id)).map(b => b.id)).toEqual(['m2']);
  });

  it('passes on saved words, and taking them away', async () => {
    await on('a', () => saveWord({ id: 'en:quay', word: 'quay', language: 'en', meaning: 'A wharf.', created_at: new Date().toISOString() }));
    await sync('a');
    await sync('b');
    expect((await getSavedWords()).map(w => w.word)).toEqual(['quay']);
    await tick();
    await removeWord('en:quay');
    await sync('b');
    await sync('a');
    expect(await getSavedWords()).toEqual([]);
  });

  it('passes on a deleted book, unless it was read elsewhere since', async () => {
    const one = await on('a', () => saveBook(epubFile({ title: 'One' }, 'one.epub')));
    const two = await saveBook(epubFile({ title: 'Two, longer' }, 'two.epub'));
    await sync('a');
    await sync('b');
    await on('a', async () => { await deleteBook(one.id); await deleteBook(two.id); });
    await on('b', () => updateBookProgress(two.id, 10));
    await sync('a');
    await sync('b');
    expect((await getAllBookMetadata()).map(b => b.title)).toEqual(['Two, longer']);
    await sync('a');
    expect((await getAllBookMetadata()).map(b => b.title)).toEqual(['Two, longer']);
  });

  it('lets a deleted book be added again', async () => {
    const book = await on('a', () => saveBook(epubFile()));
    await sync('a');
    await sync('b');
    await on('a', () => deleteBook(book.id));
    await sync('a');
    await sync('b');
    expect(await getAllBookMetadata()).toEqual([]);
    await on('a', () => saveBook(epubFile()));
    await sync('a');
    await sync('b');
    expect(await getAllBookMetadata()).toHaveLength(1);
  });

  it('recognizes the same file added on both, and shares one copy', async () => {
    await on('a', () => saveBook(epubFile()));
    const other = await on('b', () => saveBook(epubFile()));
    await on('b', () => putHighlight(mark(other.id)));
    await sync('a');
    await sync('b');
    const [here] = await on('a', async () => { await syncWith(folder, 'a'); return getAllBookMetadata(); });
    expect(await getAllBookMetadata()).toHaveLength(1);
    expect(await getHighlights(here.id)).toHaveLength(1);
    expect(await folder.list('books')).toHaveLength(1);
  });

  it('carries titles, statuses, lists and the goal, latest change first', async () => {
    const book = await on('a', () => saveBook(epubFile()));
    const list = await createCustomList('Beach');
    await updateCustomListBooks(list.id, [book.id]);
    await setReadingGoal(10);
    await sync('a');
    await sync('b');
    await on('b', async () => {
      await updateBookMetadataDetails(book.id, 'Shore', 'A. Finch');
      await updateBookStatus(book.id, 'abandoned');
      await updateCustomListBooks(list.id, []);
      await setReadingGoal(15);
    });
    await sync('b');
    await sync('a');
    expect((await getAllBookMetadata())[0]).toMatchObject({ title: 'Shore', author: 'A. Finch', status: 'abandoned' });
    expect((await getCustomLists())[0].bookIds).toEqual([]);
    expect(await getReadingGoal()).toBe(15);
    await on('a', () => deleteCustomList(list.id));
    await sync('a');
    await sync('b');
    expect(await getCustomLists()).toEqual([]);
  });

  it('writes nothing when nothing changed', async () => {
    await on('a', () => saveBook(epubFile()));
    await sync('a');
    await sync('b');
    await sync('a');
    await sync('b');
    const before = folder.writes;
    await sync('a');
    await sync('b');
    expect(folder.writes).toBe(before);
  });

  it('ignores files it doesn’t understand, including half-written ones', async () => {
    folder.files.set('bide-c.json', new Blob(['{"format":"bide-ba']));
    folder.files.set('notes.txt', new Blob(['hi']));
    await on('a', () => saveBook(epubFile()));
    await expect(sync('a')).resolves.toMatchObject({ booksAdded: 0 });
  });

  it('waits for a book’s file that hasn’t arrived yet', async () => {
    await on('a', () => saveBook(epubFile()));
    await sync('a');
    const [name] = await folder.list('books');
    const file = folder.files.get(`books/${name}`)!;
    folder.files.delete(`books/${name}`);
    expect(await sync('b')).toMatchObject({ booksAdded: 0, booksWaiting: 1 });
    folder.files.set(`books/${name}`, file);
    expect(await sync('b')).toMatchObject({ booksAdded: 1, booksWaiting: 0 });
  });
});
