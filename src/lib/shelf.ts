import { describeBook } from './books';
import type { BookMetadata, BookStatus } from './storage';

export const SORTS = [
  { value: 'recent', label: 'Last read' },
  { value: 'added', label: 'Last added' },
  { value: 'title', label: 'Title' },
  { value: 'author', label: 'Author' },
] as const;
export type Sort = (typeof SORTS)[number]['value'];

export interface Arrangement {
  query?: string;
  status?: BookStatus | null;
  sort?: Sort;
}

const statusOf = (book: BookMetadata): BookStatus => book.status ?? 'want-to-read';
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const byText = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });

const titleKey = (b: BookMetadata) => describeBook(b).title.replace(/^(the|an?)\s+/i, '');
/** The last name of the first author. Books without an author go last. */
const authorKey = (b: BookMetadata) => describeBook(b).author?.split(/,|&| and /)[0].trim().split(/\s+/).at(-1) ?? '\uffff';

const ORDER: Record<Sort, (a: BookMetadata, b: BookMetadata) => number> = {
  recent: (a, b) => (b.lastRead ?? 0) - (a.lastRead ?? 0) || b.addedAt - a.addedAt,
  added: (a, b) => b.addedAt - a.addedAt,
  title: (a, b) => byText.compare(titleKey(a), titleKey(b)),
  author: (a, b) => byText.compare(authorKey(a), authorKey(b)) || byText.compare(titleKey(a), titleKey(b)),
};

/** The books that match, in order. */
export function arrange(books: BookMetadata[], { query = '', status, sort = 'recent' }: Arrangement): BookMetadata[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return books
    .filter(book => {
      if (status && statusOf(book) !== status) return false;
      const { title, author = '' } = describeBook(book);
      const text = plain(`${title} ${author}`);
      return words.every(w => text.includes(w));
    })
    .sort(ORDER[sort]);
}

export function countByStatus(books: BookMetadata[]): Record<BookStatus, number> {
  const counts = { reading: 0, 'want-to-read': 0, finished: 0, abandoned: 0 };
  for (const book of books) counts[statusOf(book)]++;
  return counts;
}
