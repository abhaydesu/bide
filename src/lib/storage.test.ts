import { describe, expect, it, vi } from 'vitest';
import localforage from 'localforage';
import { epubFile } from '../test/make-epub';
import {
  addOrFindBook, deleteBook, getAllBookMetadata, getBookById, getBooksWithCovers, getDeletions, getHighlights, getReadingLog, logReading,
  getReadingActivity, putHighlight, readMissingDetails, removeHighlight, saveAllBookMetadata, saveBook, storeBookFile,
  updateBookMetadataDetails, updateBookProgress, updateBookStatus,
} from './storage';
import type { Highlight } from './storage';

const mark = (over: Partial<Highlight> = {}): Highlight => ({
  id: 'h1', book_id: 'b', cfi_range: 'epubcfi(/6/2!/4/2,/1:0,/1:5)', text: 'The water', color: '#f6cf57', created_at: '2026-01-01T00:00:00.000Z', ...over,
});

describe('adding a book', () => {
  it('reads the title and author from inside the file', async () => {
    const book = await saveBook(epubFile());
    expect(book).toMatchObject({ title: 'The Quiet Shore', author: 'Ada Finch', name: 'shore.epub', status: 'want-to-read' });
  });

  it('still adds a file whose insides can’t be read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const book = await saveBook(new File(['not a zip'], 'broken.epub'));
    expect(book.title).toBeUndefined();
    expect(await getAllBookMetadata()).toHaveLength(1);
  });

  it('finds the same file again instead of adding it twice, even after it was renamed', async () => {
    const first = await addOrFindBook(epubFile());
    await updateBookMetadataDetails(first.id, 'My name for it', 'Someone');
    const second = await addOrFindBook(epubFile());
    expect(second.id).toBe(first.id);
    expect(await getAllBookMetadata()).toHaveLength(1);
  });

  it('gives back the stored file', async () => {
    const { id } = await saveBook(epubFile());
    const book = await getBookById(id);
    expect(book?.file.size).toBe(epubFile().size);
  });
});

describe('changing books', () => {
  it('keeps every change when several happen at once', async () => {
    const a = await saveBook(epubFile({ title: 'A' }, 'a.epub'));
    const b = await saveBook(epubFile({ title: 'B' }, 'b.epub'));
    await Promise.all([
      updateBookProgress(a.id, 40, undefined, 12, 30),
      updateBookStatus(b.id, 'finished'),
      updateBookMetadataDetails(a.id, 'New A', ''),
    ]);
    const books = Object.fromEntries((await getAllBookMetadata()).map(x => [x.id, x]));
    expect(books[a.id]).toMatchObject({ progress: 40, currentPage: 12, totalPages: 30, title: 'New A', status: 'reading' });
    expect(books[b.id].status).toBe('finished');
  });

  it('marks a book finished at 100% and keeps it finished when it’s opened again', async () => {
    const { id } = await saveBook(epubFile());
    await updateBookProgress(id, 100);
    await updateBookProgress(id, 3);
    expect((await getAllBookMetadata())[0]).toMatchObject({ status: 'finished', progress: 3 });
  });

  it('remembers the day a book was finished, until it isn’t', async () => {
    const { id } = await saveBook(epubFile());
    const when = async () => (await getAllBookMetadata())[0].finishedAt;
    await updateBookProgress(id, 60);
    expect(await when()).toBeUndefined();
    await updateBookProgress(id, 100);
    const first = await when();
    expect(first).toBeGreaterThan(Date.now() - 5000);
    await new Promise(r => setTimeout(r, 3));
    await updateBookProgress(id, 100);
    await updateBookStatus(id, 'finished');
    expect(await when()).toBe(first);
    await updateBookStatus(id, 'reading');
    expect(await when()).toBeUndefined();
  });

  it('adds up reading time without losing any', async () => {
    await Promise.all([logReading('a', { minutes: 2, words: 400 }), logReading('b', { minutes: 3, words: 0 }), logReading('a', { minutes: -1, words: 0 })]);
    expect(Object.values(await getReadingActivity())).toEqual([5]);
    expect(Object.values(await getReadingLog())[0].books).toEqual({ a: { minutes: 2, words: 400 }, b: { minutes: 3, words: 0 } });
  });
});

describe('books from earlier versions', () => {
  it('get their real title once, without touching one that was typed in', async () => {
    const file = epubFile();
    const old = { type: 'epub' as const, size: file.size, addedAt: 1 };
    await storeBookFile('old', file);
    await storeBookFile('named', file);
    await saveAllBookMetadata([{ id: 'old', name: 'shore.epub', ...old }, { id: 'named', name: 'x.epub', title: 'Mine', ...old }]);
    expect(await readMissingDetails()).toBe(true);
    const books = await getAllBookMetadata();
    expect(books.map(b => b.title)).toEqual(['The Quiet Shore', 'Mine']);
    expect(books[0].author).toBe('Ada Finch');
    expect(await readMissingDetails()).toBe(false);
  });
});

describe('covers', () => {
  const book = (id: string, coverImage?: string) => ({ id, name: `${id}.epub`, type: 'epub' as const, size: 1, addedAt: 1, coverImage });

  it('are kept apart from the list, so turning a page doesn’t write them all again', async () => {
    await saveAllBookMetadata([book('a', 'data:a'), book('b')]);
    const write = vi.spyOn(localforage, 'setItem');
    await updateBookProgress('a', 10);
    expect(JSON.stringify(write.mock.calls)).not.toContain('data:a');
    expect((await getAllBookMetadata())[0].coverImage).toBeUndefined();
    expect((await getBooksWithCovers()).map(b => b.coverImage)).toEqual(['data:a', undefined]);
  });

  it('that were saved inside the list still show, and move out with the next change', async () => {
    await localforage.setItem('bide_library_metadata', [book('a', 'data:a')]);
    expect((await getBooksWithCovers())[0].coverImage).toBe('data:a');
    await updateBookProgress('a', 10);
    expect(await localforage.getItem('bide_library_metadata')).toEqual([expect.not.objectContaining({ coverImage: 'data:a' })]);
    expect((await getBooksWithCovers())[0]).toMatchObject({ coverImage: 'data:a', progress: 10 });
  });

  it('go with their book', async () => {
    await saveAllBookMetadata([book('a', 'data:a')]);
    await deleteBook('a');
    expect(await localforage.keys()).not.toContain('bide_cover_a');
  });
});

describe('highlights', () => {
  it('are added, changed and removed one at a time', async () => {
    await Promise.all([putHighlight(mark()), putHighlight(mark({ id: 'h2' }))]);
    await putHighlight(mark({ note: 'Lovely' }));
    expect((await getHighlights('b')).find(h => h.id === 'h1')?.note).toBe('Lovely');
    await removeHighlight(mark());
    expect((await getHighlights('b')).map(h => h.id)).toEqual(['h2']);
  });

  it('remember being removed, and putting one back makes it newer than that', async () => {
    await putHighlight(mark());
    await removeHighlight(mark());
    const { 'highlight:h1': at } = await getDeletions();
    expect(at).toBeGreaterThan(0);
    expect(Date.parse((await putHighlight(mark())).updated_at!)).toBeGreaterThanOrEqual(at);
  });

  it('go when their book is deleted, and the deletion is remembered', async () => {
    const { id } = await saveBook(epubFile());
    await putHighlight(mark({ book_id: id }));
    await deleteBook(id);
    expect(await getHighlights(id)).toEqual([]);
    expect(await getAllBookMetadata()).toEqual([]);
    expect(await getDeletions()).toHaveProperty([`book:${epubFile().size}:shore.epub`]);
  });
});
