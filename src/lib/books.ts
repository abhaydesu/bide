import type { BookMetadata, BookStatus } from './storage';

/** Every kind of book bide opens, with the first ending being the usual one. */
export const FORMATS = {
  epub: { endings: ['.epub'], mime: 'application/epub+zip' },
  pdf: { endings: ['.pdf'], mime: 'application/pdf' },
  mobi: { endings: ['.mobi', '.azw3', '.azw', '.prc'], mime: 'application/x-mobipocket-ebook' },
  fb2: { endings: ['.fb2', '.fb2.zip', '.fbz'], mime: 'application/x-fictionbook+xml' },
  cbz: { endings: ['.cbz'], mime: 'application/vnd.comicbook+zip' },
} as const;
export type BookType = keyof typeof FORMATS;
const TYPES = Object.keys(FORMATS) as BookType[];
const ENDING = /\.(epub|pdf|mobi|azw3?|prc|fb2(\.zip)?|fbz|cbz)$/i;

/** For file pickers. Phones don't know what most of these are, and would grey them out if it weren't for the last one. */
export const ACCEPT = [...TYPES.flatMap(t => [...FORMATS[t].endings, FORMATS[t].mime]), 'application/octet-stream'].join(',');
export const UNSUPPORTED = 'Bide opens EPUB, PDF, MOBI, AZW3, FB2 and CBZ files. Try another file.';

/** What kind of book a file is, going by its name first. Null if it isn't one. */
export function bookType({ name, type }: Pick<File, 'name' | 'type'>): BookType | null {
  const lower = name.toLowerCase();
  return TYPES.find(t => FORMATS[t].endings.some(e => lower.endsWith(e))) ?? TYPES.find(t => FORMATS[t].mime === type) ?? null;
}

export const STATUSES: { value: BookStatus; label: string }[] = [
  { value: 'reading', label: 'Reading' },
  { value: 'want-to-read', label: 'Want to read' },
  { value: 'finished', label: 'Finished' },
  { value: 'abandoned', label: 'Did not finish' },
];

/** The title and author someone typed in, or the best guess from the file name ("Title - Author.epub"). */
export function describeBook(book: BookMetadata): { title: string; author?: string } {
  if (book.title) return { title: book.title, author: book.author || undefined };
  const clean = book.name.replace(ENDING, '').replace(/_/g, ' ').trim();
  // The spaces matter: "Catch-22" is one title.
  const [title, ...rest] = clean.split(/\s+[-–—]\s+/);
  return { title: title.trim() || clean, author: rest.join(', ').trim() || book.author || undefined };
}

/** What a link to a book is called. It says everything a drawn cover does. */
export function openLabel(book: BookMetadata): string {
  const { title, author } = describeBook(book);
  return `Open ${[title, author].filter(Boolean).join(', ')}`;
}

export function timeAgo(timestamp: number): string {
  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return `on ${new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const isSupportedBookFile = (file: File) => bookType(file) !== null;
