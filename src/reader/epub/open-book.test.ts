import { strToU8, zipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { epubFile } from '../../test/make-epub';
import { FB2, makeCbz, makeMobi } from '../../test/make-other-books';
import { openBook } from './open-book';

// jsdom has no addresses for blobs, so keep them here.
const blobs = new Map<string, Blob>();
URL.createObjectURL = vi.fn((blob: Blob) => {
  const url = `blob:${blobs.size}`;
  blobs.set(url, blob);
  return url;
}) as typeof URL.createObjectURL;
URL.revokeObjectURL = vi.fn((url: string) => { blobs.delete(url); });
vi.stubGlobal('fetch', async (url: string) => ({ text: () => blobs.get(url)!.text(), headers: new Headers({ 'Content-Type': blobs.get(url)!.type }) }));

const file = (data: BlobPart, name: string) => new File([data], name);
const textOf = async (book: Awaited<ReturnType<typeof openBook>>, index: number) =>
  (await book.sections[index].createDocument!()).body!.textContent!.replace(/\s+/g, ' ').trim();

describe('openBook', () => {
  it('opens an EPUB', async () => {
    const book = await openBook(epubFile(), 'epub');
    expect(book.metadata.title).toBe('The Quiet Shore');
    expect(book.sections).toHaveLength(2);
  });

  it('opens a MOBI', async () => {
    const book = await openBook(file(makeMobi(), 'shore.mobi'), 'mobi');
    expect(book.metadata).toMatchObject({ title: 'The Quiet Shore', author: ['Ada Finch'], language: 'en' });
    expect(book.sections).toHaveLength(2);
    expect(await textOf(book, 1)).toContain('By noon it had come back');
  });

  it('says so when a Kindle book is locked', async () => {
    await expect(openBook(file(makeMobi({ locked: true }), 'x.azw'), 'mobi')).rejects.toThrow(/DRM/);
  });

  it('opens an FB2, and one in a zip', async () => {
    for (const data of [FB2, zipSync({ 'shore.fb2': strToU8(FB2) }) as BlobPart]) {
      const book = await openBook(file(data, 'shore.fb2'), 'fb2');
      expect(book.metadata.title).toBe('The Quiet Shore');
      expect(book.toc!.map(t => t.label).slice(0, 2)).toEqual(['Low Tide', 'High Tide']);
      expect(await textOf(book, 0)).toContain('The water went out');
    }
  });

  it('opens a comic, its pages in order and its chapters from folders', async () => {
    const book = await openBook(file(makeCbz(), 'comic.cbz'), 'cbz');
    expect(book.sections.map(s => s.id)).toEqual(['One/page2.png', 'One/page10.PNG', 'Two/page1.png']);
    expect(book.toc).toMatchObject([{ label: 'One', href: 'One/page2.png' }, { label: 'Two', href: 'Two/page1.png' }]);
    expect(book.rendition?.layout).toBe('pre-paginated');
    const flat = await openBook(file(makeCbz(['b.jpg', 'a.jpg']), 'comic.cbz'), 'cbz');
    expect(flat.toc).toEqual([]);
  });

  it('never lets a book run anything', async () => {
    const nasty = '<h1>Hi</h1><script>steal()</script><p onclick="steal()"><a href="javascript:steal()">x</a><img src="x" onerror="steal()"></p>';
    const book = await openBook(file(makeMobi({ pages: [nasty, nasty] }), 'x.mobi'), 'mobi');
    const page = await blobs.get(await book.sections[1].load!())!.text();
    expect(page).toContain('Hi');
    expect(page).not.toMatch(/steal|<script/);
    expect(await book.sections[1].load!()).toBe(await book.sections[1].load!());
    book.destroy!();
  });
});
