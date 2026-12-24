import { describe, expect, it, vi } from 'vitest';
import { findFreeBooks } from './free-books';

const entry = (id: string, title: string, content: string) => `<entry><id>${id}</id><title>${title}</title><content type="text">${content}</content></entry>`;
const feed = (...entries: string[]) => `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Books</title>${entries.join('')}</feed>`;
const answer = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }));

describe('findFreeBooks', () => {
  it('finds books, and leaves out headings that aren’t any', async () => {
    const get = answer(feed(
      entry('https://www.gutenberg.org/ebooks/subjects/search.opds/?query=jane+eyre', 'Subjects', 'One subject heading matches your search.'),
      entry('https://www.gutenberg.org/ebooks/1260.opds', 'Jane Eyre: An Autobiography', 'Charlotte Brontë'),
      entry('https://www.gutenberg.org/ebooks/23077.opds', 'Jane Eyre &amp; friends', '967 downloads'),
    ));
    expect(await findFreeBooks(' jane eyre ', undefined, get)).toEqual([
      { id: 1260, title: 'Jane Eyre: An Autobiography', author: 'Charlotte Brontë', file: 'https://www.gutenberg.org/ebooks/1260.epub3.images' },
      { id: 23077, title: 'Jane Eyre & friends', author: undefined, file: 'https://www.gutenberg.org/ebooks/23077.epub3.images' },
    ]);
    expect(get).toHaveBeenCalledWith('https://www.gutenberg.org/ebooks/search.opds/?query=jane+eyre', expect.objectContaining({ credentials: 'omit' }));
  });
  it('says so when nothing’s there, or nobody answers', async () => {
    expect(await findFreeBooks('zzz', undefined, answer(feed(entry('https://www.gutenberg.org/ebooks/search.opds/?query=zzz', 'No records found.', ''))))).toEqual([]);
    await expect(findFreeBooks('x', undefined, answer('', 503))).rejects.toThrow('503');
    await expect(findFreeBooks('x', undefined, answer('<html><br></html>'))).rejects.toThrow();
  });
});
