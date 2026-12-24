import { describe, expect, it } from 'vitest';
import { epubFile } from '../test/make-epub';
import { importClippings, looksLikeClippings, parseClippings } from './clippings';
import { deleteBook, getAllBookMetadata, getHighlights, putHighlight, removeHighlight, saveBook } from './storage';

const CLIPPINGS = `\uFEFFThe Quiet Shore (Finch, Ada)
- Your Highlight on page 12 | Location 170-172 | Added on Monday, April 3, 2023 10:11:12 PM

The water went out before
==========
The Quiet Shore (Finch, Ada)
- Your Highlight on page 12 | Location 170-173 | Added on Monday, April 3, 2023 10:11:40 PM

The water went out before anyone was awake.
==========
The Quiet Shore (Finch, Ada)
- Your Note on page 12 | Location 173 | Added on Monday, April 3, 2023 10:12:00 PM

So calm
==========
The Quiet Shore (Finch, Ada)
- Your Bookmark on page 20 | Location 300 | Added on Monday, April 3, 2023 10:14:00 PM


==========
Thinking, Fast and Slow (Penguin (UK)) (Daniel Kahneman)
- Your Highlight at location 1170-72 | Added on Tuesday, 4 April 2023 07:00:01

Nothing in life is as important as you think it is.
==========
`.replace(/\n/g, '\r\n');

describe('parseClippings', () => {
  it('reads books, highlights and the notes on them', () => {
    const [shore, slow] = parseClippings(CLIPPINGS);
    expect(shore).toMatchObject({ title: 'The Quiet Shore', author: 'Ada Finch' });
    expect(shore.highlights).toEqual([{ text: 'The water went out before anyone was awake.', location: 170, note: 'So calm', at: Date.parse('2023-04-03T22:11:40') }]);
    expect(slow).toMatchObject({ title: 'Thinking, Fast and Slow (Penguin (UK))', author: 'Daniel Kahneman' });
    expect(slow.highlights[0]).toMatchObject({ location: 1170, at: Date.parse('2023-04-04T07:00:01') });
  });

  it('reads them from a Kindle in another language', () => {
    const [book] = parseClippings(`Der Zauberberg (Mann, Thomas)
- Ihre Markierung auf Seite 7 | bei Position 88-90 | Hinzugefügt am Montag, 3. April 2023 22:11:12

Ein einfacher junger Mensch reiste.
==========
Der Zauberberg (Mann, Thomas)
- Ihre Notiz auf Seite 7 | bei Position 90 | Hinzugefügt am Montag, 3. April 2023 22:11:12

Anfang
==========`);
    expect(book.highlights).toMatchObject([{ text: 'Ein einfacher junger Mensch reiste.', location: 88, note: 'Anfang' }]);
  });

  it('keeps a note that isn’t on any highlight', () => {
    const [book] = parseClippings('A (B)\n- Your Note on Location 5 | Added on Monday, April 3, 2023 10:12:00 PM\n\nHm\n==========');
    expect(book.highlights).toMatchObject([{ text: 'Hm', location: 5 }]);
  });

  it('knows its own kind', () => {
    expect(looksLikeClippings(CLIPPINGS)).toBe(true);
    expect(looksLikeClippings('Dear diary,\n==========\nHello')).toBe(false);
  });
});

describe('importClippings', () => {
  it('adds them to a book that’s here, and keeps the rest under their own name', async () => {
    const book = await saveBook(epubFile());
    expect(await importClippings(CLIPPINGS)).toEqual({ highlights: 2, books: 2 });
    const [mark] = await getHighlights(book.id);
    expect(mark).toMatchObject({ text: 'The water went out before anyone was awake.', note: 'So calm', cfi_range: '', location: 170, created_at: new Date('2023-04-03T22:11:40').toISOString() });
    const other = (await getAllBookMetadata()).find(b => b.id !== book.id)!;
    expect(other).toMatchObject({ title: 'Thinking, Fast and Slow (Penguin (UK))', author: 'Daniel Kahneman', notesOnly: true });
    expect(await getHighlights(other.id)).toHaveLength(1);
  });

  it('adds nothing twice, changes nothing made here, and brings nothing back', async () => {
    const book = await saveBook(epubFile());
    await importClippings(CLIPPINGS);
    const [mark] = await getHighlights(book.id);
    await putHighlight({ ...mark, note: 'Changed here' });
    const other = (await getAllBookMetadata()).find(b => b.notesOnly)!;
    await removeHighlight((await getHighlights(other.id))[0]);
    expect(await importClippings(CLIPPINGS)).toEqual({ highlights: 0, books: 0 });
    expect((await getHighlights(book.id)).map(h => h.note)).toEqual(['Changed here']);
    expect(await getHighlights(other.id)).toEqual([]);
  });

  it('hands them over once the book itself is added', async () => {
    await importClippings(CLIPPINGS);
    const book = await saveBook(epubFile());
    expect((await getHighlights(book.id)).map(h => [h.book_id, h.note])).toEqual([[book.id, 'So calm']]);
    expect((await getAllBookMetadata()).map(b => b.title).sort()).toEqual(['The Quiet Shore', 'Thinking, Fast and Slow (Penguin (UK))']);
  });

  it('starts again after its book was deleted', async () => {
    await importClippings(CLIPPINGS);
    for (const b of await getAllBookMetadata()) await deleteBook(b.id);
    expect((await importClippings(CLIPPINGS)).highlights).toBe(2);
  });
});
