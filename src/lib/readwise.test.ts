import { beforeEach, describe, expect, it, vi } from 'vitest';
import { epubFile } from '../test/make-epub';
import { Readwise } from './readwise';
import { getHighlights, putHighlight, saveBook, saveHighlights, type Highlight } from './storage';

const mark = (book_id: string, id: string, more: Partial<Highlight> = {}): Highlight =>
  ({ id, book_id, text: `Line ${id}`, cfi_range: '', color: '#f6cf57', created_at: '2026-12-01T00:00:00.000Z', ...more });

let status = 200;
const get = vi.fn(async (url: string, _init?: RequestInit) => new Response(url.endsWith('/auth/') ? null : '[]', { status: status === 200 && url.endsWith('/auth/') ? 204 : status }));
const sent = () => get.mock.calls.filter(([url]) => url.endsWith('/highlights/')).map(([, init]) => JSON.parse(init!.body as string).highlights as Record<string, unknown>[]);
beforeEach(() => { get.mockClear(); status = 200; });

describe('Readwise', () => {
  it('sends every highlight once, then only what changed', async () => {
    const book = await saveBook(epubFile());
    await putHighlight(mark(book.id, '1', { note: 'Nice', chapter: 'Low Tide' }));
    const readwise = new Readwise(get);
    await readwise.connect(' secret ');
    expect(readwise.state).toMatchObject({ status: 'on' });
    expect(sent()).toEqual([[expect.objectContaining({ text: 'Line 1', title: 'The Quiet Shore', author: 'Ada Finch', note: 'Nice', category: 'books', source_type: 'bide', highlighted_at: '2026-12-01T00:00:00.000Z' })]]);
    expect(new Headers(get.mock.calls[0][1]!.headers).get('Authorization')).toBe('Token secret');

    await readwise.run();
    expect(sent()).toHaveLength(1);
    await putHighlight(mark(book.id, '2'));
    const later = new Readwise(get);
    await later.start();
    expect(sent()[1].map(h => h.text)).toEqual(['Line 2']);
  });

  it('sends what turns up late, like highlights from a Kindle', async () => {
    const book = await saveBook(epubFile());
    await putHighlight(mark(book.id, '1'));
    const readwise = new Readwise(get);
    await readwise.connect('x');
    await saveHighlights(book.id, [...(await getHighlights(book.id)), mark(book.id, 'old', { created_at: '2020-01-01T00:00:00.000Z' })]);
    await readwise.run();
    expect(sent()[1].map(h => h.text)).toEqual(['Line old']);
    // Its color is of no interest to Readwise, but its note is.
    await putHighlight(mark(book.id, '1', { color: '#8cc4e8' }));
    await readwise.run();
    expect(sent()).toHaveLength(2);
    await putHighlight(mark(book.id, '1', { note: 'Changed' }));
    await readwise.run();
    expect(sent()[2]).toMatchObject([{ note: 'Changed' }]);
  });

  it('sends a lot in parts', async () => {
    const book = await saveBook(epubFile());
    for (let i = 0; i < 5; i++) await putHighlight(mark(book.id, String(i)));
    await new Readwise(get, 2).connect('x');
    expect(sent().map(part => part.length)).toEqual([2, 2, 1]);
  });

  it('turns down a token Readwise doesn’t know, and doesn’t keep it', async () => {
    status = 401;
    const readwise = new Readwise(get);
    await expect(readwise.connect('wrong')).rejects.toThrow(/doesn’t know/);
    const later = new Readwise(get);
    await later.start();
    expect(later.state).toEqual({ status: 'off' });
  });

  it('tries again later when Readwise is down, without losing anything', async () => {
    const book = await saveBook(epubFile());
    const readwise = new Readwise(get);
    await readwise.connect('x');
    await putHighlight(mark(book.id, '1'));
    status = 500;
    await readwise.run();
    expect(readwise.state.status).toBe('trouble');
    status = 200;
    await readwise.run();
    expect(readwise.state.status).toBe('on');
    expect(sent().at(-1)!.map(h => h.text)).toEqual(['Line 1']);
  });
});
