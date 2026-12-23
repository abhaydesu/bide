import { describe, expect, it } from 'vitest';
import { arrange, countByStatus } from './shelf';
import type { BookMetadata } from './storage';

const book = (title: string, author: string, more: Partial<BookMetadata> = {}) =>
  ({ id: title, name: `${title}.epub`, type: 'epub', size: 1, addedAt: 1, title, author, ...more }) as BookMetadata;
const books = [
  book('The Waves', 'Virginia Woolf', { addedAt: 3, status: 'finished' }),
  book('Emma', 'Jane Austen', { addedAt: 1, status: 'reading', lastRead: 50 }),
  book('Émile', 'Jean-Jacques Rousseau', { addedAt: 2 }),
];
const titles = (list: BookMetadata[]) => list.map(b => b.title);

describe('arrange', () => {
  it('puts what you read last first, then what you added last', () => {
    expect(titles(arrange(books, {}))).toEqual(['Emma', 'The Waves', 'Émile']);
  });
  it('sorts titles the way a library does, without the leading article', () => {
    expect(titles(arrange(books, { sort: 'title' }))).toEqual(['Émile', 'Emma', 'The Waves']);
  });
  it('sorts authors by last name', () => {
    expect(titles(arrange(books, { sort: 'author' }))).toEqual(['Emma', 'Émile', 'The Waves']);
  });
  it('sorts by when books were added', () => {
    expect(titles(arrange(books, { sort: 'added' }))).toEqual(['The Waves', 'Émile', 'Emma']);
  });
  it('finds every word in the title or the author, whatever the accents', () => {
    expect(titles(arrange(books, { query: 'emile' }))).toEqual(['Émile']);
    expect(titles(arrange(books, { query: 'woolf waves' }))).toEqual(['The Waves']);
    expect(titles(arrange(books, { query: 'woolf emma' }))).toEqual([]);
  });
  it('shows one status, counting books without one as want to read', () => {
    expect(titles(arrange(books, { status: 'want-to-read' }))).toEqual(['Émile']);
    expect(countByStatus(books)).toEqual({ reading: 1, 'want-to-read': 1, finished: 1, abandoned: 0 });
  });
  it('leaves the original order alone', () => {
    arrange(books, { sort: 'title' });
    expect(titles(books)).toEqual(['The Waves', 'Emma', 'Émile']);
  });
});
